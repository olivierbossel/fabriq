# Tasks

## 1. Engine: projects of several meubles

- [x] 1.1 `packages/engine/src/project.ts`: schema version 3, migration v1 → v2 → v3 (`m_1`), meuble helpers (design, replace, add, duplicate, rename, remove, move, names, ids, paths), `parseProjectDesign`, `flattenProject`, `createProjectBuild`, `createProjectQuote`, `quoteLines`; exported from `index.ts`; ENGINE_VERSION 0.5.0
- [x] 1.2 Tests (`test/project.test.ts`): v2 → v3 property tests (same parts, hardware, messages; deterministic, idempotent), v1 through v2, unsupported version, meuble named in issues, ids and paths unique (property), flatten, quote lines add up (property), old quote as one line
- [x] 1.3 Commit: `feat(engine): projects of several meubles`

## 2. Storage, files and the desktop

- [x] 2.1 `project-file`: scene version 2 (`placements` by meuble, migration of scenes and render settings), format minor 2 (design v3, asset `meuble`); tests (format 1.1 files, round trip, property test of the scene migration)
- [x] 2.2 `storage.rs`: migration 8 `project_assets.meuble_id`, `add_asset` with a meuble, `project_asset_set_meuble`; tests (version 7 database, meuble kept); `projects.ts`, `platform.ts` and the browser store migrate rows and keep the asset's meuble
- [x] 2.3 ProjectScreen: selected meuble, project-wide undo that selects the meuble it changes, autosave of the whole project, MeubleSwitcher (segmented, menu, rename and delete dialogs), keys ⌥⌘1–9, ⌥⌘N, ⇧⌥⌘N, ⌥⌘R, ⌥⌘⌫ (`mod+alt+d` reserved), Build "All units" (A), Drawing step on the meuble's drawing, Add to library per meuble, intake applies to the selected meuble
- [x] 2.4 Render: `lib/scene/placement.ts` (footprints, automatic places, snapping, slides, turns, collisions; tests with properties), `roomLayout` for several meubles, Viewport with one stage per meuble (fronts resolved against walls, props and the other meubles), carcass drag, Units tab (M, T, ⇧T, H, Z)
- [x] 2.5 Client sheet per meuble (prices with pricing on), quote PDF one row per meuble; ExportMenu builds the meubles for the sheet
- [x] 2.6 i18n en/fr/de/it (meubles; FR "caisson", DE "Korpus", IT "modulo" for the cabinet level)
- [x] 2.7 Commit: `feat(desktop): several meubles per project`

## 3. Docs and verification

- [x] 3.1 DESIGN.md (switcher, Units tab, keys), ROADMAP row 34
- [x] 3.2 Headless checks and screenshots (EN/FR, light/dark, 1280/960/1600), finish review and fixes
- [x] 3.3 Commit: `docs(desktop): several meubles in DESIGN.md and the roadmap`
