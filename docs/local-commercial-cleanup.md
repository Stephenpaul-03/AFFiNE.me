# Local-only cleanup checkpoint

Work in progress on `feature/local-only-cleanup`. This is not a licensing certification or a release-ready branch.

## Removed
- TypeScript payment, license and hosted Copilot server plugins, together with their dedicated tests and registrations.
- Rust payment runtime and license activation, refresh and issuance paths.
- Desktop pricing, billing, checkout, license and upgrade screens/routes; mobile subscription settings and JS paywall bridge.
- Telemetry ingestion/forwarding and frontend telemetry registration; automatic OpenTelemetry exporter startup.
- Rust Copilot, LLM execution and routing, BYOK, embedding and hosted AI artifact services; related server APIs, worker jobs, provider dependencies and token encoder.
- iOS native paywall, StoreKit configuration, hosted Intelligents AI UI and Xcode package links. Native onboarding no longer forces purchase or sign-in. Personal-server native sign-in remains available.
- Hosted BYOK and semantic embedding configuration screens. Ordinary search and independent local AI remain.

## Preserved
- Local document storage, editing and rendering, HTML previews, and the independent local AI client.
- Personal-server storage, sync, authentication and authorization; no changes to quota or entitlement rules to unlock paid features.
- Third-party integrations outside of the removed hosted AI/payment/telemetry paths.
- Existing database migrations, copyright and license notices.

The hosted native AI stack, provider configuration, embedding workers and binding methods have been removed. Legacy Copilot config keys remain classified as secret for redaction, but there is no runtime consuming them. Existing AI tables and historical migration SQL are preserved; no new embedding migrations run, and legacy AI object storage is no longer provisioned or automatically scanned. Existing AI data must be migrated or removed explicitly by its owner. The runtime rejects startup against active/grace non-builtin entitlement records rather than treating their paid features as free. This does not delete or modify the records.

## Remaining blockers
- The exact license of the `affine_core` Rust dependency must be established and its permission/quota/sync coupling audited. Do not redistribute until resolved. Do not replace permission checks with unconditional access.
- Historical commercial GraphQL/schema/config artifacts, entitlement checks and recorded database migrations remain. Existing paid data is not silently deleted or unlocked.
- A complete MIT/MPL-only dependency and asset inventory has not been established.
- Full outbound network isolation, P2P and Super Productivity integration are deferred.

Phase 5 (build, typecheck, tests, runtime smoke tests and merge) has not been executed. Removed feature-specific tests were removed or adapted, but the remaining suites have not been run. Cargo.lock direct dependency entries were adjusted; regenerate the lockfile with Cargo to prune orphaned transitive entries before a locked build. Do not merge until the remaining licensing and source-removal items are addressed.
