# Fabriq

Desktop app for panel-furniture workshops: from a furniture description (later read from a scanned drawing by an AI model) to a checked parts list, a production cost and a market price. Company-agnostic: everything specific to a workshop lives in its company profile. Runs on Windows, macOS and Linux (Tauri 2 + React + Tailwind).

**Principle:** the AI proposes, the engine decides. Every part, cost and price comes from the deterministic engine in `packages/engine`.

## Prerequisites

- Node.js 22+ and pnpm 12 (`corepack enable`)
- Rust (stable) and the [Tauri 2 system prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS (only for the desktop window; the web preview needs Node only)
- git and cmake, to build the bundled llama.cpp `llama-server` once (see Local models below)

## Commands

Run from the repository root.

| Command | What it does |
|---|---|
| `pnpm install` | Install all workspace packages |
| `pnpm dev` | Start the desktop app (Tauri window, Vite on port 1520) |
| `pnpm dev:web` | Start only the UI in a browser at http://localhost:1520 |
| `pnpm dev:site` | Start the website at http://localhost:4321 (see [apps/website/README.md](apps/website/README.md)) |
| `pnpm build:site` | Build the website into `apps/website/dist` |
| `pnpm test` | Run all tests (engine: unit, golden files, property tests; AI providers and drawing intake; desktop; benchmark scoring). Rust storage: `cargo test` in `apps/desktop/src-tauri` |
| `pnpm typecheck` | Type-check every package |
| `pnpm bench:intake --provider ollama --model gemma3:12b` | Drawing intake benchmark on `bench/drawings` (see [bench/README.md](bench/README.md)) |
| `pnpm build` | Production build of the UI (`apps/desktop/dist`) |
| `pnpm --filter @timbr/desktop tauri build` | Build installers for the current OS |
| `pnpm build:mac` | Build the macOS app signed and notarized (docs/RELEASING.md) |
| `pnpm --filter @timbr/desktop fetch:llama-server` | Build the `llama-server` sidecar (run by `pnpm dev` and `tauri build`; needed once before `cargo test`) |

Port 1520 (HMR 1521) is fixed for Tauri. It avoids 1420, the port other Tauri projects use by default. If 1520 is taken, stop the other server, or run the UI on another port and point Tauri at it:
`pnpm --filter @timbr/desktop exec vite --port 1530` then
`pnpm --filter @timbr/desktop tauri dev --config '{"build":{"devUrl":"http://localhost:1530","beforeDevCommand":""}}'`.

On macOS, `pnpm dev` signs the app it built with the first "Apple Development" certificate of your keychain (`apps/desktop/scripts/run-signed.sh`), so that **Always Allow** in the keychain's question lasts over rebuilds. Without a certificate the question comes back after each build; `TIMBR_DEV_SIGN_IDENTITY` names another one, or `-` for none.

## Local models

Settings › AI models › On this computer lists a catalogue of local models (vision, text, embeddings; `packages/ai/src/catalogue.ts`). Download fetches the GGUF files from a pinned Hugging Face commit, checks their sha256 and stores them in the app data folder (`models/`); Fabriq then checks the model and uses it for the tasks that had no working model. The models run in a bundled llama.cpp `llama-server` (MIT), built from a pinned tag by `apps/desktop/scripts/fetch-llama-server.mjs` into `apps/desktop/src-tauri/binaries/` (static, Metal on Apple Silicon). The built-in provider's address is `http://timbr.local/v1`: the Rust shell starts the model on first use and stops it after 10 idle minutes and when the app quits. Only macOS arm64 is verified; Windows and Linux builds are scripted.

## Releases and updates

Installed copies update themselves from the public repository [timbr-releases](https://github.com/olivierbossel/timbr-releases). See [docs/RELEASING.md](docs/RELEASING.md) to publish a version.

## Moving to another Mac

`pnpm migrate:export` packs the repository, the update signing key, the app's data and keys, and Claude Code's memory into one encrypted zip; the `setup.sh` inside it restores them on the other Mac and installs the missing tools. `pnpm migrate:check` lists what a Mac has and lacks. See [scripts/migrate/README.md](scripts/migrate/README.md).

## Repository layout

```
apps/desktop/        Tauri 2 app: React 19 UI (src/), Rust shell (src-tauri/)
  PRODUCT.md         Product and design context
  DESIGN.md          Design system (tokens, components) of the UI
apps/website/        Public website (Astro, React, Tailwind, shadcn/ui), in English, French, German and Italian
packages/engine/     Furniture engine: design schema, company profile, parts, rules, cost, price, quote
packages/ai/         AI providers: Anthropic, OpenAI-compatible (OpenAI, Mistral, Mammouth AI, Ollama, LM Studio, llama.cpp, built-in), Google; local model catalogue, probes, routing, drawing intake
bench/               Drawing intake benchmark: reference drawings, expected designs, reports
openspec/            Specifications and planned changes (OpenSpec)
docs/ROADMAP.md      Planned changes, in order
audit/               Research on existing quote tools (internal)
```

The engine is consumed as TypeScript source by the app: a change in `packages/engine/src` shows up in the running app immediately. See [packages/engine/README.md](packages/engine/README.md) for its API and cost model.

## How work is planned: OpenSpec

Each feature is an OpenSpec change in `openspec/changes/<name>/`: `proposal.md` (why, what, non-goals), `specs/` (requirements with scenarios), `design.md` (decisions), `tasks.md` (task groups, each ending with a commit).

```
openspec list                         # active changes
openspec show <change>                # read a change
openspec validate --all --strict      # check every change and spec
openspec archive <change>             # after implementation: merge its specs into openspec/specs/
```

With Claude Code: `/opsx:propose` to plan a change, `/opsx:apply <change>` to implement it, `/opsx:archive <change>` when done.

## Sample data

The app ships with a sample Swiss workshop profile and a sample project. Every number in the profile is a placeholder. Calibrate it against a real workshop's past jobs before quoting customers.
