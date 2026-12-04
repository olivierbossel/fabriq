# Tasks

## 1. Spike and sidecar

- [x] 1.1 Pin llama.cpp `b12991`; check the macOS arm64 release (dylibs) and build `llama-server` statically with Metal; record the result in design.md
- [x] 1.2 `scripts/fetch-llama-server.mjs` (tag + commit pin, cached cmake build, target triple), `fetch:llama-server` script, Tauri `beforeDevCommand` / `beforeBuildCommand`, `bundle.externalBin`, `src-tauri/binaries/` ignored
- [x] 1.3 Runner that starts the sidecar on a free loopback port and waits for `/health`; leftover servers from a crash stopped at start; all stopped on exit
- [x] 1.4 Rust tests for arguments and the pid file; ignored test that runs the real sidecar with a GGUF and gets embeddings
- [x] 1.5 Commit: `feat(desktop): bundled llama-server sidecar built from a pinned llama.cpp`

## 2. Model store and downloads

- [x] 2.1 `ModelSpec` validation, URL pinned to huggingface.co, redirect allow-list, `installed.json` store
- [x] 2.2 Download with progress channel, `.part` file, Range resume, sha256 check, free-disk check, cancel, one download per model
- [x] 2.3 Commands `local_models_installed`, `local_model_download`, `local_model_cancel`, `local_model_delete`, `local_system_info`
- [x] 2.4 Tests with a local HTTP server: full download, resume offset, server ignoring Range, sha mismatch, cancel; URL and redirect validation
- [x] 2.5 Commit: `feat(desktop): download, verify and store local models`

## 3. Built-in provider proxy and server lifecycle

- [ ] 3.1 `ai_http` routes `http://timbr.local/v1`: `GET /models` from the store, `POST` starts the body's model and forwards
- [ ] 3.2 Chat and embedding slots, idle shutdown after 10 minutes, stop on delete and on exit
- [ ] 3.3 Tests for the proxy's URL rewrite and unknown model; ignored live test through `ai_http`
- [ ] 3.4 Commit: `feat(desktop): serve installed models at timbr.local through ai_http`

## 4. Catalogue and built-in provider kind

- [ ] 4.1 `builtin` provider kind (On this computer, local, OpenAI wire, no key, `http://timbr.local/v1`)
- [ ] 4.2 `catalogue.ts` with verified repos, revisions, sizes and sha256; `recommend()`; `autoRoutes()`
- [ ] 4.3 Tests: catalogue shape, recommend by memory, auto routes never replace a working route
- [ ] 4.4 Platform layer: local-model wrappers on the desktop, stubs in the browser preview
- [ ] 4.5 Commit: `feat(ai): built-in provider kind, local model catalogue and automatic routes`

## 5. Settings sub-navigation

- [ ] 5.1 Settings section list (General, AI models, About); remove the AI models sidebar section; map `models` in sessions and links to Settings › AI models
- [ ] 5.2 `useAiSettings` as a context provider shared by every screen
- [ ] 5.3 Session tests for the mapping; i18n in en, fr, de, it
- [ ] 5.4 Commit: `feat(desktop): AI models under Settings with a sub-navigation`

## 6. AI models page

- [ ] 6.1 Tabs On this computer | Cloud services | Use in timbr; shadcn `Progress`
- [ ] 6.2 Catalogue cards by task: size, memory, licence, Recommended, Too large, Download with progress, speed, time left and Cancel, Installed with Delete (AlertDialog); disk and memory line; browser-preview notice
- [ ] 6.3 After a download: built-in provider, real checks, automatic routes with an Undo toast
- [ ] 6.4 Cloud services with Advanced external local servers; routes offer installed built-in models
- [ ] 6.5 i18n en, fr, de, it; light and dark; 960, 1280, 1600 px
- [ ] 6.6 Real run: download nomic-embed-text through the app's code (progress, cancel, resume, sha256), embeddings through `timbr.local`; Gemma 3 4B vision check; bench intake; no llama-server left
- [ ] 6.7 Commit: `feat(desktop): AI models page with one-click local models`

## 7. Docs and archive

- [ ] 7.1 README (local models, building the sidecar), DESIGN.md (Settings sub-navigation, AI models page), ROADMAP row
- [ ] 7.2 `pnpm --filter @timbr/desktop build`; check the bundle carries `llama-server`
- [ ] 7.3 Commit: `docs: local models`
