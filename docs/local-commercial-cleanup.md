# Local-only cleanup checkpoint

Work in progress on `feature/local-only-cleanup`. This is not a licensing certification or a release-ready branch.

## Removed
- TypeScript payment, license and hosted Copilot server plugins, together with their dedicated tests and registrations.
- Rust payment runtime and license activation, refresh and issuance paths.
- Desktop pricing, billing, checkout, license and upgrade screens/routes; mobile subscription settings and JS paywall bridge.
- Telemetry ingestion/forwarding and frontend telemetry registration; automatic OpenTelemetry exporter startup.

## Preserved
- Local document storage, editing and rendering, HTML previews, and the independent local AI client.
- Personal-server storage, sync, authentication and authorization; no changes to quota or entitlement rules to unlock paid features.
- Third-party integrations outside of the removed hosted AI/payment/telemetry paths.
- Existing database migrations, copyright and license notices.

Legacy hosted AI configuration is forced off, including BYOK; embedding workers cannot start through that path. The runtime rejects startup against active/grace non-builtin entitlement records rather than treating their paid features as free. This does not delete or modify the records.

## Remaining blockers
- The exact license of the `affine_core` Rust dependency must be established and its permission/quota/sync coupling audited. Do not redistribute until resolved. Do not replace permission checks with unconditional access.
- Native Copilot/LLM/BYOK and entitlement infrastructure still exists; inactive code is not the same as physically removed code.
- iOS native paywall Swift sources and historical commercial GraphQL/schema/config artifacts remain. Some compatibility UI and types also remain; there is no claim that those paths are fully deleted.
- A complete MIT/MPL-only dependency and asset inventory has not been established.
- Full outbound network isolation, P2P and Super Productivity integration are deferred.

Phase 5 (build, typecheck, tests, runtime smoke tests and merge) has not been executed. The old commercial tests and generated artifacts may need reconciliation before the branch can build. Do not merge until the remaining licensing and source-removal items are addressed.
