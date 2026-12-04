# Proposal

## Why

The repository holds only the raw Tauri template. Before any feature work we need a working monorepo:
- a desktop shell that runs on Windows, macOS and Linux, with the agreed stack (Tauri 2, React, TypeScript, Tailwind);
- shared packages that the app and later a web version can consume;
- test tooling, so every later change can land with tests.

## What Changes

- Turn the repository into a pnpm workspace with `apps/desktop`, `packages/engine` and `packages/ai`, plus shared TypeScript settings.
- Rename the template app to `@craft/desktop` with product name "Craft". Set window size and title, and add Tailwind CSS v4.
- Replace the template UI with an application shell:
  - left navigation with Projects, Company profile, AI models and Settings;
  - a content area;
  - an empty-state screen per section.
- Wire `@craft/engine` into the desktop app as a workspace dependency, with a visible engine version string to prove the integration.
- Add vitest to the engine package and root scripts: `pnpm dev`, `pnpm test`, `pnpm typecheck`, `pnpm build`.
- Document setup and commands in a root `README.md`.

## Non-goals

- No business features (engine logic, quotes, AI, storage). Those are separate changes.
- No installers or code signing, and no auto-update.
- No web deployment of the UI.
- No internationalisation framework yet. The UI language is English until a dedicated change.

## Capabilities

### New Capabilities
- `app-shell`: the desktop application window, its main navigation sections and its behaviour when started on any supported OS without network access.

### Modified Capabilities
_None._

## Impact

- New dependencies:
  - desktop: tailwindcss, @tailwindcss/vite;
  - engine: zod, vitest.
- Changes the generated files in `apps/desktop` and `apps/desktop/src-tauri/tauri.conf.json`: product name, window size, title.
- No existing behaviour depends on these files.
