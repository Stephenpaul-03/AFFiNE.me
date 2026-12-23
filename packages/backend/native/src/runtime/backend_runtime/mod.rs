use super::StorageOperation;
mod auth_session;
mod blob_access;
mod config_command;
mod constants;
mod control_plane;
mod doc_compactor;
mod doc_storage;
mod doc_writer;
mod domain_command;
mod entitlement;
mod gate;
mod housekeeping;
mod invalidation;
mod lifecycle;
mod permission;
mod quota_read_cache;
mod role;
mod rolling_quota;
mod runtime_state;
mod search;
mod strict_quota;
#[cfg(test)]
mod tests;
use std::{
  sync::{Arc, RwLock},
  time::Duration,
};

use napi::{Result, Status, bindgen_prelude::Buffer, threadsafe_function::ThreadsafeFunction};
#[cfg(test)]
pub(crate) use search::SEARCH_TEST_LOCK;
use search::SearchRuntime;
use sha2::{Digest, Sha256};
use sqlx::{PgPool, Row};
use tokio::sync::Mutex;
use zeroize::Zeroizing;

use self::{
  blob_access::SourceIdentity,
  entitlement::{
    ChargeSubject, load_decision_time, resolve_quota_charge, resolve_user_entitlement, resolve_workspace_entitlement,
  },
  invalidation::InvalidationHintV1,
  role::ServerRole,
  search::{RuntimeAggregateRequest, RuntimeSearchRequest},
  strict_quota::load_command_quota_in,
  types::{BackendRuntimeHealth, SearchOperationOutput},
};
use super::object_storage::ObjectStorageService;
pub(crate) use super::types;
pub(super) use super::{
  BackendRuntimeConfig, InviteQuotaConfig, RedisRuntimeConfig, RuntimeError, RuntimeResult,
  migrations::migrate_all_tables,
  napi_error, to_napi_error, webpki_tls_config,
};
use crate::{
  runtime::config::{AppConfigChange, ServerConfig, ServerConfigHandle, save_app_config_changes},
};

pub(super) fn token_hash(token: &str) -> String {
  hex::encode(Sha256::digest(token.as_bytes()))
}

fn search_operation_output(result: RuntimeResult<serde_json::Value>) -> SearchOperationOutput {
  match result {
    Ok(value) => SearchOperationOutput {
      ok: true,
      value: Some(value),
      error_code: None,
    },
    Err(error) => SearchOperationOutput {
      ok: false,
      value: None,
      error_code: Some(
        match error {
          RuntimeError::SearchWorkspaceDenied => "workspace_denied",
          RuntimeError::SearchPermissionUnavailable => "permission_syncing",
          RuntimeError::SearchIndexNotReady => "index_not_ready",
          RuntimeError::SearchPermissionSyncing => "permission_syncing",
          RuntimeError::SearchIndexFailed(_) => "index_failed",
          RuntimeError::SearchProviderUnavailable => "provider_unavailable",
          RuntimeError::SearchUnsupportedQuery => "unsupported_query",
          RuntimeError::InvalidInput(_) | RuntimeError::Json { .. } => "invalid_request",
          _ => "internal",
        }
        .to_string(),
      ),
    },
  }
}

#[derive(Clone)]
#[napi_derive::napi]
pub struct BackendRuntime {
  server_config: Arc<ServerConfig>,
  bootstrap_private_key: Option<Arc<Zeroizing<String>>>,
  role: ServerRole,
  script_mode: bool,
  config: Arc<RwLock<Arc<BackendRuntimeConfig>>>,
  config_reload: Arc<Mutex<()>>,
  pool: Arc<Mutex<Option<PgPool>>>,
  object_storage: Arc<RwLock<Arc<ObjectStorageService>>>,
  search: Arc<Mutex<Option<Arc<SearchRuntime>>>>,
  permission_telemetry: permission::PermissionTelemetry,
  blob_access: Arc<Mutex<Option<Arc<blob_access::BlobAccessService>>>>,
  invalidation: Arc<Mutex<Option<Arc<invalidation::InvalidationRuntime>>>>,
  invalidation_events: invalidation::InvalidationEvents,
  quota_read_cache: Arc<Mutex<Option<Arc<quota_read_cache::QuotaReadCache>>>>,

}

#[napi_derive::napi]
impl BackendRuntime {
  #[napi(constructor)]
  pub fn new(
    server_config: &ServerConfigHandle,
    private_key: Option<String>,
    permission_telemetry: Option<ThreadsafeFunction<String, (), String, Status, true, true, 1024>>,
    invalidation_events: Option<ThreadsafeFunction<String, (), String, Status, true, true, 1024>>,
  ) -> Result<Self> {
    let (role, script_mode) = ServerRole::from_environment().map_err(napi_error)?;
    let config =
      BackendRuntimeConfig::from_server_config(private_key.clone(), &server_config.inner).map_err(to_napi_error)?;
    let object_storage = server_config.inner.object_storage().clone();
    Ok(Self {
      server_config: Arc::clone(&server_config.inner),
      bootstrap_private_key: private_key.map(|key| Arc::new(Zeroizing::new(key))),
      role,
      script_mode,
      config: Arc::new(RwLock::new(Arc::new(config))),
      config_reload: Arc::new(Mutex::new(())),
      pool: Arc::new(Mutex::new(None)),
      object_storage: Arc::new(RwLock::new(Arc::new(object_storage))),
      search: Arc::new(Mutex::new(None)),
      permission_telemetry: permission::PermissionTelemetry::from_threadsafe_function(permission_telemetry),
      blob_access: Arc::new(Mutex::new(None)),
      invalidation: Arc::new(Mutex::new(None)),
      invalidation_events: invalidation::InvalidationEvents::from_threadsafe_function(invalidation_events),
      quota_read_cache: Arc::new(Mutex::new(None)),

    })
  }

  pub(crate) async fn pool(&self) -> RuntimeResult<PgPool> {
    self
      .pool
      .lock()
      .await
      .as_ref()
      .cloned()
      .ok_or_else(|| RuntimeError::invalid_state("BackendRuntime must be started before using postgres operations"))
  }

  fn require_background(&self) -> Result<()> {
    if self.role.owns_background() {
      Ok(())
    } else {
      Err(napi_error(format!(
        "backend runtime role {} does not own background work",
        self.role.as_str()
      )))
    }
  }

  async fn search_runtime(&self) -> Result<Arc<SearchRuntime>> {
    self
      .search
      .lock()
      .await
      .as_ref()
      .cloned()
      .ok_or_else(|| napi_error("search_provider_not_ready"))
  }

  pub(crate) fn config(&self) -> RuntimeResult<Arc<BackendRuntimeConfig>> {
    self
      .config
      .read()
      .map(|config| Arc::clone(&config))
      .map_err(|_| RuntimeError::invalid_state("BackendRuntime config lock poisoned"))
  }

  pub(crate) fn object_storage(&self) -> RuntimeResult<Arc<ObjectStorageService>> {
    self
      .object_storage
      .read()
      .map(|service| Arc::clone(&service))
      .map_err(|_| RuntimeError::invalid_state("object storage service lock poisoned"))
  }

  fn update_config(&self, config: BackendRuntimeConfig) -> RuntimeResult<()> {
    *self
      .config
      .write()
      .map_err(|_| RuntimeError::invalid_state("BackendRuntime config lock poisoned"))? = Arc::new(config);
    Ok(())
  }


}

use super::{entitlement_input_error, parse_quantity, parse_target_type};
