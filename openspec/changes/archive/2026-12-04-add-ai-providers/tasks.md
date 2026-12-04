# Tasks

## 1. Provider abstraction

- [x] 1.1 Define provider kinds, settings schema (zod), transport interface and request/response types in `packages/ai`
- [x] 1.2 Implement Anthropic, OpenAI-compatible and Google adapters (list models, complete with text, image, JSON); verify request shape and response parsing with a fake transport
- [x] 1.3 Implement capability probes and `resolveRoute` with coded reasons; verify each spec scenario with tests
- [x] 1.4 Commit: `feat(ai): provider adapters, capability probes and task routing`

## 2. Keychain and transport in the desktop shell

- [x] 2.1 Add Rust commands `secret_set`, `secret_delete`, `secret_status` (keyring) and `settings_read`/`settings_write` (app config dir)
- [x] 2.2 Add `ai_http` that injects the provider key by auth scheme and performs the request (reqwest, rustls); verify with `cargo test` on header injection
- [x] 2.3 Add the desktop platform layer (Tauri or browser preview) for settings, secrets and transport
- [x] 2.4 Commit: `feat(desktop): OS keychain secrets and provider transport in the Rust shell`

## 3. AI models screen

- [x] 3.1 Build the AI models section: provider list, add/edit/remove, key entry, connection test with model list
- [x] 3.2 Add model checks with results and task routing with reasons; translate all text in en, fr, de, it
- [x] 3.3 Verify in the running app against a local OpenAI-compatible server and with an invalid cloud key
- [x] 3.4 Commit: `feat(desktop): AI models section with checks and task routing`
