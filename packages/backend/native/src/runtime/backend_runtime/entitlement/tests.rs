use super::*;
use crate::runtime::{
  BackendRuntimeConfig, backend_runtime::tests::runtime_from_database_url, migrations::DATABASE_TEST_LOCK,
};

pub(super) async fn fixture(runtime: &BackendRuntime) -> (String, String) {
  let owner = uuid::Uuid::new_v4().to_string();
  let workspace = uuid::Uuid::new_v4().to_string();
  let pool = runtime.pool().await.unwrap();
  sqlx::query("INSERT INTO users(id,email,name) VALUES($1,$2,'Entitlement Test')")
    .bind(&owner)
    .bind(format!("{owner}@example.com"))
    .execute(&pool)
    .await
    .unwrap();
  sqlx::query("INSERT INTO workspaces(id) VALUES($1)")
    .bind(&workspace)
    .execute(&pool)
    .await
    .unwrap();
  sqlx::query("INSERT INTO workspace_members(id,workspace_id,user_id,role,state) VALUES($1,$2,$3,'owner','active')")
    .bind(uuid::Uuid::new_v4().to_string())
    .bind(&workspace)
    .bind(&owner)
    .execute(&pool)
    .await
    .unwrap();
  (owner, workspace)
}

#[tokio::test]
async fn authoritative_byok_and_mixed_owner_storage_use_current_facts() {
  let _guard = DATABASE_TEST_LOCK.lock().await;
  let Some(runtime) = runtime_from_database_url().await.unwrap() else {
    eprintln!("skipping PostgreSQL test: DATABASE_URL not set");
    return;
  };
  let pool = runtime.pool().await.unwrap();
  let (owner, workspace) = fixture(&runtime).await;
  let (_, team) = fixture(&runtime).await;
  sqlx::query("UPDATE workspace_members SET user_id=$2 WHERE workspace_id=$1 AND role='owner'")
    .bind(&team)
    .bind(&owner)
    .execute(&pool)
    .await
    .unwrap();
  runtime
    .upsert_admin_grant_v1(RuntimeAdminGrantInput {
      target_type: "workspace".into(),
      target_id: team.clone(),
      plan: "team".into(),
      quantity: Some(serde_json::json!(10)),
    })
    .await
    .unwrap();
  for (id, size) in [(&workspace, 200i32), (&team, 130i32)] {
    sqlx::query(
      "INSERT INTO blobs(workspace_id,key,size,mime,status) VALUES($1,'fixture',$2,'text/plain','completed')",
    )
    .bind(id)
    .bind(size)
    .execute(&pool)
    .await
    .unwrap();
  }
  let mut tx = pool.begin().await.unwrap();
  lock_targets(
    &mut tx,
    &[RuntimeEntitlementTarget {
      target_type: "workspace".into(),
      target_id: workspace.clone(),
    }],
  )
  .await
  .unwrap();
  let now = load_decision_time(&mut tx, "test").await.unwrap();
  let subject = resolve_quota_charge(&mut tx, Deployment::Cloud, &workspace, owner.clone(), now)
    .await
    .unwrap();
  let used = super::super::strict_quota::storage_usage(&mut tx, &workspace, &subject, Deployment::Cloud, now)
    .await
    .unwrap();
  assert_eq!(used, 200);
  tx.commit().await.unwrap();
  assert!(
    !runtime
      .get_byok_entitlement_v1(workspace.clone(), Some(owner.clone()))
      .await
      .unwrap()
      .local
  );
  runtime
    .upsert_admin_grant_v1(RuntimeAdminGrantInput {
      target_type: "user".into(),
      target_id: owner.clone(),
      plan: "ai".into(),
      quantity: None,
    })
    .await
    .unwrap();
  assert!(runtime.has_ai_entitlement_v1(owner.clone()).await.unwrap());
  let access = runtime
    .get_byok_entitlement_v1(workspace.clone(), Some(owner.clone()))
    .await
    .unwrap();
  assert!(access.local && access.server);
  assert!(
    !runtime
      .get_byok_entitlement_v1("missing".into(), Some(owner.clone()))
      .await
      .unwrap()
      .local
  );
  let cloud_config = runtime.config().unwrap();
  *runtime.config.write().unwrap() = std::sync::Arc::new(BackendRuntimeConfig {
    database_url: cloud_config.database_url.clone(),
    auth: cloud_config.auth.clone(),
    invite_quota: cloud_config.invite_quota.clone(),
    private_key: std::sync::Arc::clone(&cloud_config.private_key),
    deployment: Deployment::SelfHosted,
    copilot: cloud_config.copilot.clone(),
    search: cloud_config.search.clone(),
    redis: cloud_config.redis.clone(),
    payment: cloud_config.payment.clone(),
  });
  let access = runtime.get_byok_entitlement_v1(workspace.clone(), None).await.unwrap();
  assert!(access.server && access.local);
  let access = runtime
    .get_byok_entitlement_v1(workspace.clone(), Some(owner))
    .await
    .unwrap();
  assert!(access.server && access.local);
  sqlx::query("DELETE FROM workspace_members WHERE workspace_id=$1 AND role='owner'")
    .bind(&workspace)
    .execute(&pool)
    .await
    .unwrap();
  assert!(
    runtime
      .get_byok_entitlement_v1(workspace, None)
      .await
      .unwrap_err()
      .to_string()
      .contains("workspace_owner_not_found")
  );
}
