# AFFiNE.me provider development baseline

The feature branch starts at `d1ef1d822bec5a3112a0fb2ad086593ffdb027d5`. Its common upstream point for this audit is `8cef09e1`. The fork adds About branding, a cloud visibility flag and an optional redesigned sidebar. The visibility flag gates some sign-in and cloud UI but leaves server discovery, account revalidation and synchronization intact.

- Storage and sync use the upstream server registry, per-server authentication scopes and workspace flavour providers. Workspace IDs and storage flavour names must be preserved, including the historical `affine-cloud` cache key. Local-only access to a remote workspace can only include previously downloaded content.
- AI uses the BlockSuite action and chat UI, a request service, and an upstream Copilot client. The Copilot client depends on remote sessions and workspace capabilities. The request service is the boundary to evaluate for direct local model requests. Electron already has protected BYOK storage.
- Telemetry and crash reporting initialize separately. They require their own audit alongside sync workers, account refresh, updater traffic and public assets.
- The upstream CI includes lint, type checking, web tests, and separate native build and test jobs. The repository pins Node 22.23.4 and Yarn 4.18.0. Its root client reports upstream version 0.27.5.

## Initial verification

- The fork diff passed `git diff --check`. All 35 TypeScript files in the fork diff parsed without syntax diagnostics. This check does not resolve dependencies or validate types.
- The clean checkout passed the resolution stage of `yarn install --immutable`. The dependency fetch and link stages were still in progress when these baseline results were recorded.
- Baseline build, type check, lint, and runtime results are pending a successful dependency install. No pull-request workflow runs were returned for the baseline commit.

## Storage & Sync

Storage & Sync is in desktop and mobile Settings. Choose the active provider and apply the change. AFFiNE.me reloads to recreate its sync workers. Personal Server tests the upstream server configuration over HTTP or HTTPS before switching. It requires a compatible AFFiNE server (currently 0.27.0 or newer). An existing server address keeps its registry ID. Sign in after switching to synchronize workspaces.

Existing saved sessions determine the initial provider on upgrade. The old cloud visibility preference takes precedence during migration. The same-origin self-hosted web distribution retains its server default. A fresh standalone client defaults to Local Only.

The provider switch keeps workspace storage IDs and cached account metadata. A suspended workspace can use its downloaded data. Documents or attachments that are only on the server need a connection to that server. Switch back to resume sync. A provider switch does not move or upload any existing workspace.

The 11 provider unit tests passed. Standalone assertions covered provider selection and legacy migration. A loopback HTTP test confirmed that the disabled HTTP and EventSource transports reject before connecting and that the enabled HTTP path reaches its configured endpoint. The changed TypeScript files passed formatting, syntax and targeted lint checks. The targeted lint omitted type-aware rules and SonarJS. App-level verification is pending, including opening an existing remote workspace in Local Only, switching back with unsynced edits, and authenticating and syncing against live personal and official servers.

## AI & Intelligence

The provider choice is separate from storage. Fresh standalone clients start with AI disabled. An explicit legacy AI opt-in carries over. AFFiNE AI uses the existing Copilot client and requires a connected workspace server that provides Copilot. Existing upstream account, plan and workspace permissions still apply.

Ollama, LM Studio and custom OpenAI-compatible endpoints use their `/v1` API directly. Enter a model ID manually or select one returned by Test connection. Ollama and LM Studio presets point to loopback. On another device, enter an address reachable from that device. When the app and model server use different origins, the server must accept the app's origin for browser requests. A remote API key requires HTTPS. Optional keys and local chat history live in memory for the current app session. Saving another provider or model cancels in-flight local requests.

The direct integration supports text chat, text selection actions, summarization, rewriting, translation, text generation and code explanations. Image actions, structured slide and mind-map generation, delegated editor access, workspace search, attachments and external tools use the upstream Copilot path. The direct model receives prompts and explicitly supplied text. HTTP failures and invalid model responses stay with the selected provider.

Verification covered the full monorepo type check, production web build, selected upstream chat and request suites, and 16 provider tests covering URL rules, credential handling, streamed and JSON responses, history and failure isolation. Live Ollama and LM Studio installations, licensed upstream Copilot, and native platform builds have yet to be verified.
