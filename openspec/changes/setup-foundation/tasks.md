# Tasks

## 1. Workspace and tooling

- [x] 1.1 Rename the desktop package to `@craft/desktop`, set productName "Craft", window title "Craft" and size 1280×800 in `tauri.conf.json`, and add `typecheck` script; verify with `pnpm install` at the root succeeding
- [x] 1.2 Add `zod` and `vitest` to `@craft/engine`, export `ENGINE_VERSION`, add a test asserting it equals the package.json version; verify `pnpm --filter @craft/engine test` passes
- [x] 1.3 Add `@craft/engine` as a workspace dependency of the desktop app; verify `pnpm typecheck` passes at the root
- [x] 1.4 Commit: `chore: set up pnpm workspace, engine package and test tooling`

## 2. Application shell

- [x] 2.0 Establish the design context with the impeccable skill (`/impeccable init`: audience = workshop staff, dense professional tool, Swiss/FR/DE context) and keep the resulting design brief in the repo; verify the brief file exists and is referenced by the theme tokens
- [x] 2.1 Add Tailwind v4 (`tailwindcss`, `@tailwindcss/vite`), create `src/styles.css` with theme tokens, remove template CSS and assets; verify a Tailwind class renders styled in `pnpm dev:web`
- [x] 2.2 Build the shell: sidebar with Projects, Company profile, AI models, Settings; Projects active by default; empty states; Settings shows `engine <version>`; verify manually in `pnpm dev:web`, that `pnpm build` succeeds, and that `npx impeccable detect src/` reports no findings on the shell
- [x] 2.3 Verify the Tauri window starts with `pnpm dev` (title "Craft") with networking unaffected by any remote resource (no external fonts/CDN in index.html)
- [x] 2.4 Write root `README.md` (prerequisites, install, dev, test, build, repo layout, OpenSpec workflow); verify the commands run as documented
- [x] 2.5 Commit: `feat(desktop): application shell with navigation and Tailwind`
