use napi::Result;
use super::{BackendRuntime, RuntimeError, load_decision_time};

#[napi_derive::napi]
impl BackendRuntime {
  #[napi]
  pub async fn has_workspace_commercial_entitlement_v1(&self, workspace_id: String) -> Result<bool> {
    let pool = self.pool().await?;
    let mut tx = pool
      .begin()
      .await
      .map_err(|e| RuntimeError::database("begin workspace entitlement read", e))?;
    let now = load_decision_time(&mut tx, "workspace entitlement clock").await?;
    let grant = super::resolve_workspace_entitlement(&mut tx, self.config()?.deployment, &workspace_id, now).await?;
    tx.commit()
      .await
      .map_err(|e| RuntimeError::database("commit workspace entitlement read", e))?;
    Ok(grant.rights.commercial)
  }

}
