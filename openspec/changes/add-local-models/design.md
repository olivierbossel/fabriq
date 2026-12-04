# Design

## Context

`add-ai-providers` gave timbr a provider abstraction (`packages/ai`), capability probes, per-task routes and a Rust transport (`ai_http`) that adds keys. Local models worked only through a server the user installed. This change makes timbr run local models itself and puts every model, cloud or local, on one settings page. Everything AI callers do (drawing intake, job and price-list extraction, library embeddings) keeps going through `complete` / `embed` with the OpenAI wire format, which `llama-server` speaks.

## Decisions

### 1. Runtime: llama.cpp `llama-server`, built statically from a pinned tag (spike result)

- **Pinned release:** llama.cpp tag `b12991`, commit `7a7142b20f012d06e9a351e3ab0bc9b6553b9475` (2026-12-04). Its prebuilt macOS arm64 archive is `llama-b12991-bin-macos-arm64.tar.gz`, 17,067,498 bytes, sha256 `ba5362998f646d510b44aaaf41b5011cdc6ae43209b588882bc7cbcdec76bd7a` (checked against the GitHub asset digest).
- **Spike:** that archive's `llama-server` links ten `@rpath` dylibs (`libllama-server-impl`, `libllama-common`, `libmtmd`, `libllama`, five `libggml-*`) with `LC_RPATH @loader_path`. A Tauri sidecar is one file copied next to the executable (`Contents/MacOS/` in the bundle, `target/debug/` in development), so the libraries would need `bundle.macOS.frameworks`, `install_name_tool` rewrites and re-signing, and the same again in development. Rejected.
- **Chosen:** build `llama-server` from the pinned tag with cmake: `BUILD_SHARED_LIBS=OFF`, `GGML_METAL=ON`, `GGML_METAL_EMBED_LIBRARY=ON`, `LLAMA_CURL=OFF`, `LLAMA_OPENSSL=OFF`, `GGML_RPC=OFF`, deployment target macOS 13.3. The result is one 24.7 MB executable that links only system frameworks (Metal, MetalKit, Accelerate, Foundation, libc++). `--list-devices` shows `MTL0: Apple M3 Pro`; an embedding server answered `/health` and `/v1/embeddings` (768-dimension vectors from nomic-embed-text) on the development machine. cmake 4.4.5 and Xcode's clang were available; a clean build takes about three minutes on 12 cores.
- **`apps/desktop/scripts/fetch-llama-server.mjs`:** clones the tag (`--depth 1`), refuses to build when the tag does not point at the pinned commit, builds into `node_modules/.cache/llama.cpp-b12991/` (outside `src-tauri`, so `tauri dev` does not watch it) and copies the binary to `src-tauri/binaries/llama-server-<target triple>` with a `.version` stamp. It returns at once when the stamp matches. Tauri's `beforeDevCommand` and `beforeBuildCommand` run it; `pnpm --filter @timbr/desktop fetch:llama-server` runs it by hand (needed once before `cargo test`, because `tauri-build` checks that every `externalBin` exists). `src-tauri/binaries/` is gitignored.
- **Other targets:** Intel macOS (no Metal), Linux and Windows (CPU backend) use the same script with other cmake options. They are scripted only; not built or tested here.
- **No `tauri-plugin-shell`:** the plan proposed the shell plugin for sidecars. The shell only starts the sidecar from Rust, never from the webview, so `std::process::Command` on the path Tauri copies the sidecar to (next to `current_exe()`) does the same with one dependency and no capability fewer to audit: the webview gets no shell permission at all. Logs go straight to a file instead of through the plugin's event channel.

### 2. Model store and downloads (`src-tauri/src/local_models/`)

- `store.rs`: `ModelSpec` (id, repo, pinned revision, files with name, size, sha256 and role `weights`/`mmproj`, kind `chat`/`embedding`, context size). `validate()` checks every field that becomes a path, a URL or an argument: names are `[A-Za-z0-9._-]` and do not start with a dot, the repo is `owner/name`, the revision is 40 hex characters, sha256 is 64 hex characters, files end in `.gguf`, one weights file, at most one mmproj. Files live in `app_data_dir/models/<id>/`; `installed.json` records each installed spec and its date. A model counts as installed only while all its files are there with their size.
- `download.rs`: the URL is always built by the shell as `https://huggingface.co/<repo>/resolve/<revision>/<file>`. Hugging Face answers with a redirect to its CDN; the redirect policy follows at most 10 redirects and only to `huggingface.co`, `*.huggingface.co` and `*.hf.co` over https. The body is written to `<file>.part`; a retry sends `Range: bytes=<part length>-` and appends on `206`, or starts over on `200`. When the length matches, the sha256 of the whole file is computed (off the async runtime) and compared; a mismatch deletes the part file and fails with `sha_mismatch`. Only then is the file renamed into place. Before starting, the bytes still missing plus a 1 GB margin are compared with the free space of the models folder (`statvfs`); too little fails with `disk_full:<needed>:<free>`. Progress goes to the interface through a Tauri `Channel` at most every 200 ms (bytes, total, bytes per second). One download per model at a time; Cancel sets a flag checked at every chunk and keeps the part file for resume. Errors are coded strings (`cancelled`, `disk_full`, `sha_mismatch`, `http:<status>`, `network`, `busy`) that the interface translates.
- The reqwest `chunk()` API reads the body piece by piece, so the `stream` feature and `futures-util` are not needed. `tokio` (already in the tree through Tauri) is added for async file writes, slot locks and timers.

### 3. Runner and proxy

- `runner.rs`: two slots, chat (text, JSON, vision) and embedding. `lease(model)` returns the port of a healthy server for that model, starting it, or stopping the slot's other model first. Arguments: `--model`, `--mmproj` for vision models, `--host 127.0.0.1 --port <free port> --ctx-size <catalogue> --parallel 1 --n-gpu-layers 999 --alias <id> --no-webui`, plus `--jinja` for chat or `--embeddings --batch-size <ctx> --ubatch-size <ctx>` for embeddings (a whole text must fit one batch). Start waits for `/health` (up to 180 s; a process that exits fails at once with the last lines of the log). A lease counts the request as busy; the idle clock starts when the last request ends. A background task stops servers idle for 10 minutes; `RunEvent::Exit` stops all. The process ids go to `models/servers.pid`; at the next start, recorded processes that are still a `llama-server` are stopped (a crash or a `tauri dev` relaunch does not leave servers behind). Output goes to `app_log_dir/llama-server.log` (reset past 8 MB).
- `ai_http`: a URL on the host `timbr.local` is handled by the shell. `GET /v1/models` lists installed models without starting anything. `POST /v1/...` reads `model` from the JSON body, finds that installed model (404 in the OpenAI error format otherwise), takes a lease and forwards to `http://127.0.0.1:<port>/v1/...`. Other hosts behave as before. The interface and `packages/ai` adapters know nothing about ports or processes.
- Commands: `local_models_installed`, `local_model_download(spec, channel)`, `local_model_cancel(id)`, `local_model_delete(id)` (stops its server first, then deletes the folder and the record), `local_system_info` (total memory via `sysctl hw.memsize` / `/proc/meminfo`, free disk via `statvfs`, Apple Silicon flag, whether the runtime binary is present, running model ids).

### 4. Catalogue (`packages/ai/src/catalogue.ts`)

Each entry was checked against `https://huggingface.co/api/models/<repo>` (commit `sha`, licence, not gated) and `…/tree/main` (file size and `lfs.oid` = sha256), and the nomic file was downloaded and hashed. Revisions are the repositories' commits on 2026-12-04.

| id | Task | Repo @ revision | Files (bytes, sha256) | Licence |
|---|---|---|---|---|
| `gemma-3-4b` | vision (+ extraction) | `ggml-org/gemma-3-4b-it-GGUF` @ `d0976223747697cb51e056d85c532013931fe52e` | `gemma-3-4b-it-Q4_K_M.gguf` 2,489,757,856 `882e8d2d…0a863`; `mmproj-model-f16.gguf` 851,251,104 `8c0fb064…c40cb` | Gemma Terms of Use |
| `gemma-3-12b` | vision (+ extraction) | `ggml-org/gemma-3-12b-it-GGUF` @ `ec0cbabd8dbff316f659876a50202295c3c4a314` | `gemma-3-12b-it-Q4_K_M.gguf` 7,300,574,976 `7bb69bff…a778ff5`; `mmproj-model-f16.gguf` 854,200,224 `30c02d05…de9f5a5` | Gemma Terms of Use |
| `qwen2.5-vl-7b` | vision (+ extraction) | `ggml-org/Qwen2.5-VL-7B-Instruct-GGUF` @ `508edd0afaa66bb9e9f40587acc2184f02daf1f6` | `Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf` 4,683,072,032 `9258bf05…554392`; `mmproj-Qwen2.5-VL-7B-Instruct-Q8_0.gguf` 853,119,712 `2ddb5553…b9e506` | Apache-2.0 |
| `qwen3-4b` | extraction | `Qwen/Qwen3-4B-GGUF` @ `bc640142c66e1fdd12af0bd68f40445458f3869b` | `Qwen3-4B-Q4_K_M.gguf` 2,497,280,256 `7485fe6f…534fdf5` | Apache-2.0 |
| `qwen3-8b` | extraction | `Qwen/Qwen3-8B-GGUF` @ `7c41481f57cb95916b40956ab2f0b139b296d974` | `Qwen3-8B-Q4_K_M.gguf` 5,027,783,488 `d98cdcbd…c5745785` | Apache-2.0 |
| `bge-m3` | embeddings (multilingual) | `ggml-org/bge-m3-Q8_0-GGUF` @ `9eba04c5d75ba5a1595e45de734d36bef4e5cb98` | `bge-m3-q8_0.gguf` 634,553,760 `aa473d51…a047173` | MIT |
| `nomic-embed-text-v1.5` | embeddings | `nomic-ai/nomic-embed-text-v1.5-GGUF` @ `0188c9bf409793f810680a5a431e7b899c46104c` | `nomic-embed-text-v1.5.Q8_0.gguf` 146,146,432 `3e243421…a544c3b7` | Apache-2.0 |

Full hashes are in `catalogue.ts`. The table in the plan is kept; every listed model existed. Qwen2.5-VL uses the Q8_0 projector (853 MB) instead of f16 (1.35 GB). Minimum memory is the download size plus room for the context and the system, rounded up (8, 16, 12, 8, 12, 4, 4 GB). `recommend()` picks, per task, the largest model whose minimum memory fits the computer, preferring the smaller one under 16 GB; vision models also serve extraction, so one Gemma 3 4B covers both chat tasks.

### 5. Automatic setup after a download

`autoRoutes(settings, providerId, model, check, hasKey)` in `packages/ai` (pure, tested) returns the tasks the model passed every needed check for and whose current route is missing or not usable (`resolveRoute`), and the new settings. The page then: ensures the single `builtin` provider exists (id `builtin`, created on demand and not removable), runs `checkModel` with only the capabilities the model's kind can have (chat: text, JSON and vision if it has an mmproj; embedding: embedding), stores the check, applies the routes and shows a toast "Gemma 3 4B now reads drawings and extracts text" with Undo (restores the previous routes). Routes that work are never replaced. Deleting a model removes its checks; its routes then report `not_checked`, which links back to the page.

### 6. Settings page and shared settings

- Settings gets a sub-navigation panel (224 px, like Company profile's section list): General, AI models, About. The old tabs General | About become entries of that list; the `settingsTab` session field gains `models`. The sidebar item AI models and the `models` section are removed; a saved session with `section: "models"` opens Settings › AI models (mapped in `parseSession`), and every "Open AI models" link calls `nav.openSettings("models")`.
- The AI models page uses shadcn `Tabs` (default tabs): On this computer | Cloud services | Use in timbr. Cloud services keeps the existing `ProviderCard` for cloud kinds and lists external local servers (Ollama, LM Studio, llama.cpp, compatible) under Advanced. Use in timbr is the existing `TaskRoutes`; for the built-in provider the model list is the installed catalogue models by display name.
- `useAiSettings` becomes `AiSettingsProvider` + `useAiSettings()` in `App.tsx`, one copy for all screens, so a route set on the page is seen by intake and the library without reload.
- The new shadcn `Progress` component is added the shadcn way (`radix-ui` Progress primitive, already a dependency).
- Concise by request: no intro paragraphs or sentences under fields. Descriptions, memory needs, licence names, group and task explanations, key storage notes and route reasons are in tooltips behind an info icon (`components/InfoTip.tsx`) or on a badge. Cards show the name, a kind badge, the size and one action. Download buttons are outline (one primary per screen: Add service).
- Downloads live in a small store outside React (`lib/local-models.ts`), so a download keeps going and its progress comes back when the user leaves and reopens the page.

### 7. Licences

- llama.cpp / ggml: MIT, built into the sidecar (not into the frontend bundle).
- Models are not bundled; each card links to its licence and the user downloads on request: Gemma Terms of Use (Gemma 3), Apache-2.0 (Qwen3, Qwen2.5-VL, nomic-embed-text), MIT (bge-m3).
- No new frontend dependency; Rust adds `tokio` (MIT) directly and `libc` (MIT/Apache) for all Unix targets.

## Verification (2026-12-05, MacBook Pro M3 Pro, 36 GB)

- `cargo test`: store validation and URL pinning, redirect allow-list, full download, resume offset, server ignoring Range, dropped connection keeping the part file, sha mismatch, cancel, disk check, proxy listing and unknown model, runner arguments, pid file.
- Real download through the shell's code (`install_spec_for_real`, `download_nomic_for_real`, ignored tests) into `~/Library/Application Support/ch.timbr.desktop/models`: nomic-embed-text cancelled at 31,341,876 bytes, resumed from exactly that offset, sha256 verified; Gemma 3 4B (3.34 GB, two files) downloaded at about 25 MB/s and both sha256 verified.
- Through `ai_http` and `http://timbr.local/v1` (ignored tests): `GET /models` listed the installed models without starting a server; embeddings from nomic (2 × 768) started the embedding server; the requests `@timbr/ai` builds for the text, JSON and vision probes answered "ready", `{"sum": 5}` and "Red" from Gemma 3 4B (vision check passes).
- Drawing-intake bench with the bundled `llama-server` and the downloaded Gemma 3 4B (same arguments as the runner, run as `llamacpp` because the bench runs in Node without the shell): 3/3 valid, 21/73 fields (29 %), 42 s in total; the earlier gemma3:12b on Ollama: 2/3 valid, 12/73 (16 %), 154 s.
- Not verified: clicking Download, the automatic checks and routes and the Undo toast inside the native window (headless screenshots use the browser preview with a mocked platform layer); deleting a model from the page; Windows and Linux builds.

## Risks and limits

- Bundle size grows by ~25 MB (the sidecar). The sidecar needs the same code signing as the app for distribution; not done here.
- Only macOS arm64 is built and verified. Intel macOS, Windows and Linux are scripted only.
- A request for another chat model replaces the running one; a request in flight on the old model fails. One chat model is the normal setup.
- Large downloads (up to 8 GB) rely on resume; the size is shown before downloading.
- Gemma's licence has use restrictions; the card links it, and the user downloads by their own choice.
