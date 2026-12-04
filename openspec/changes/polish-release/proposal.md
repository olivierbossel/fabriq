# Proposal

## Why

Every roadmap feature is built. Earlier changes left a list of rough edges that make the app feel unfinished in daily use and slow to work on: the project screen is barely usable at the app's own minimum window size (960 × 600) and at 1280 × 720 (the parts list shows zero to two rows, the German table is cut at "Anz."), toasts cover the inspector's Create quote button at 960 px, percentages break before "%" in places, the French DXF names the width edges W1/W2 while the interface says l1/l2, the dark sidebar's tree line is nearly invisible and the native window flashes white before the dark interface paints, property tests time out now and then under parallel load, a Rust fixture hard-codes an old engine version, the start-up bundle is 1.2 MB, Fast Refresh falls back to full reloads, and a `tauri dev` relaunch steals the focus and moves the developer to the app's desktop. This change fixes them at their cause and ends with an end-to-end pass through the main flow.

## What Changes

- **Short windows**: the board legend and the flagged parts scroll with the parts table (guide words and table head stay on top), the cost summary folds to the total below 761 px of window height with a toggle for the cost lines, the inspector header and table rows tighten on short windows, long part roles hyphenate instead of widening the table, the inspector tabs shrink instead of overflowing; toasts appear bottom left over the canvas, above its floating 3D toolbar.
- **Percentages**: one non-breaking space before "%" in every formatter, dictionary string, PDF and export (`PERCENT_SPACE`), checked by a test over all four dictionaries.
- **Edge names**: the panel DXF names the banded sides as the interface does (FR l1/l2, DE B1/B2, IT La1/La2), like the cut list exports and the parts list already do.
- **Dark mode**: the sidebar's project tree line uses the Scale token; the interface mirrors the theme preference to `appearance.json` and the Rust shell gives the window the theme's background before showing it (System follows macOS), and again when the preference or the system appearance changes.
- **Tests**: property tests run with a fixed seed and per-test time limits sized to their work; `pnpm --filter @timbr/engine test:thorough` runs them with random seeds and five times the cases. Rust and TS fixtures no longer carry an engine version.
- **Bundle**: sections other than Projects, drawing intake, the library's screens and the non-active dictionaries load on demand; libraries go to `react`, `ui` and `engine` chunks. The start-up entry chunk goes from 1,231 kB to about 200 kB.
- **Fast Refresh**: modules exporting components export only components (providers, hooks, contexts, helpers and variants moved to their own modules).
- **Dev relaunch**: debug builds show the restored window without activating the app (macOS), so a `tauri dev` relaunch leaves the developer on their desktop.
- `cargo clippy` warnings fixed.

## Non-goals

- New features or visual redesign beyond the fixes listed.
- Splitting three.js (the lazily loaded 3D view chunk stays about 950 kB; the size warning limit is set to 1000 kB for it).
- Translating sample data (the sample project's name and customer are data, not interface text).
- Validating machine programs on a real machine.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `app-shell`: localised numbers (non-breaking space before "%"), colour theme (native window background), window widths (usable at 960 × 600 and 1280 × 720, toasts clear of the inspector), loading on demand.
- `cad-export`: DXF per panel names the edges in the interface language.
- `session-restore`: a development relaunch does not take the focus.

## Impact

- `apps/desktop/src`: `lib/format.ts`, dictionaries, `components/PartsList.tsx`, `screens/ProjectScreen.tsx`, `App.tsx`, `main.tsx`, `i18n/` (locales, provider, hook), `theme/`, providers and hooks moved out of component modules, `vite.config.ts`, `lib/cad/dxf.ts`, `styles.css` (`short` variant); `DESIGN.md` (toast position, tree line, short windows).
- `apps/desktop/src-tauri`: `appearance.rs` (new), `window_session.rs`, `settings.rs`, `lib.rs`, clippy fixes in `ai.rs`, `export.rs`, `library.rs`, `spaces.rs`, `storage.rs`, `secrets.rs`; fixtures.
- `packages/engine`: `vitest.config.ts`, `test/property.ts`, `test/setup.ts`, the property tests, a `test:thorough` script.
- No new dependency.
