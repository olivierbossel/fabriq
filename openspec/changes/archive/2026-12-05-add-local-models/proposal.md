# Proposal

## Why

Today timbr can use AI only if the user brings their own: a cloud API key, or an Ollama, LM Studio or llama.cpp server they installed and run themselves. Most workshops will not do the second, and many do not want the first ("Your data, your AI", "works offline", "local by default" in PRODUCT.md). The archived `add-ai-providers` change left "downloading or running local models" out of scope. The user now wants:

- one settings page that manages every model, cloud services (ChatGPT/OpenAI, Claude/Anthropic, Gemini, Mistral) and models that run on this computer;
- an in-app catalogue of local models suited to timbr's tasks, where one click on **Download** makes the model work across the app with no further setup.

## What Changes

- **Built-in runtime:** the desktop app bundles llama.cpp's `llama-server` (MIT) as a Tauri sidecar, built from a pinned llama.cpp tag by `apps/desktop/scripts/fetch-llama-server.mjs`. The Rust shell starts it on `127.0.0.1` on a free port when a model is first used (one chat/vision server, one embedding server), waits for `/health`, stops it after 10 idle minutes and when the app quits, and kills servers left over from a crashed session at the next start.
- **Model store and downloads:** GGUF files are downloaded only from `https://huggingface.co/<repo>/resolve/<pinned commit>/<file>` (host and path enforced in Rust), into `app_data_dir/models/<id>/`, with progress over a Tauri channel, resume with a Range request after a cancel or a failure, a sha256 check before the file is used, a free-disk check before starting, and delete.
- **Proxy:** the built-in provider's base URL is the fixed `http://timbr.local/v1`. `ai_http` recognises that host, starts the model named in the request body and forwards to its server; `GET /models` lists installed models without starting anything. `packages/ai` adapters and every AI caller (drawing intake, extraction, library search) stay unchanged.
- **`packages/ai`:** new provider kind `builtin` ("On this computer", local, OpenAI wire, no key, `http://timbr.local/v1`); a verified `CATALOGUE` of vision, text/JSON and embedding models (repo, pinned revision, files with size and sha256, capabilities, tasks, memory, licence); a pure `recommend()` that picks one model per task for the computer's memory; `autoRoutes()` that gives a newly checked model the tasks it passed whose route is missing or not usable.
- **Settings page:** Settings gets a sub-navigation (General, AI models, About). The AI models sidebar item moves there; saved sessions and links that still say `models` open Settings › AI models. The AI models page has three tabs: **On this computer** (catalogue grouped by task with Download, progress, cancel, delete, recommended and too-large badges, free disk and memory), **Cloud services** (provider cards with keys, plus an Advanced list of external local servers), **Use in timbr** (task routes, now offering installed built-in models).
- **Automatic setup:** after a download the app adds the built-in provider if needed, runs the real capability checks through the sidecar and routes the tasks the model passed that had no usable route, with an Undo toast. Routes the user set are never replaced.
- **Shared AI settings:** `useAiSettings` becomes a context provider so a route set by the AI models page is seen at once by other screens.

## Non-goals

- Arbitrary Hugging Face models or custom GGUF files (only the verified catalogue).
- GPU selection, quantisation choice, context-size or sampling settings in the interface.
- Several downloads queued at once in one model; downloading in the browser preview.
- Code signing and notarisation of the sidecar for distribution; Windows and Linux are scripted but not verified.
- Streaming answers, speculative decoding, multi-model servers (llama-server router mode).
- Changing prompts or the drawing-intake pipeline for small models.

## Capabilities

### New Capabilities
- `local-models`: catalogue, download/resume/verify/cancel/delete, the built-in runtime and its lifecycle, the `timbr.local` proxy, memory and disk checks, the host allow-list, automatic checks and routes after a download.

### Modified Capabilities
- `ai-providers`: provider kinds gain `builtin`; providers are managed on Settings › AI models with cloud services and external local servers apart.
- `app-shell`: main navigation loses the AI models item; Settings gets a sub-navigation with General, AI models and About.
- `session-restore`: the Settings page (General, AI models, About) is restored; a saved `models` section opens Settings › AI models.

## Impact

- `apps/desktop/src-tauri`: new `local_models/` module (store, download, runner, proxy), `ai.rs` routing for `timbr.local`, `lib.rs` commands, setup and exit hooks; `Cargo.toml` adds reqwest `stream`, `futures-util`, `tokio` (fs, io-util, process not used), `sysinfo`-free memory and disk queries via `libc`; `tauri.conf.json` `bundle.externalBin`.
- `apps/desktop/scripts/fetch-llama-server.mjs`, `package.json` scripts, `.gitignore` for `src-tauri/binaries/`.
- `packages/ai`: `builtin` kind, `catalogue.ts`, `recommend()`, `autoRoutes()`, tests.
- `apps/desktop/src`: `lib/platform.ts` (local-model wrappers and browser stubs), `lib/ai-settings.tsx` (context), `screens/settings/*`, `sections.ts`, sidebar, command palette, session, i18n in en/fr/de/it, shadcn `Progress`.
- Disk: models are 0.15–8 GB each in the app data folder, downloaded only on request.
