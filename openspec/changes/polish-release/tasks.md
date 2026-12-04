# Tasks

## 1. Reliable tests

- [x] 1.1 `test/property.ts` (`THOROUGH`, `SEED`, `runs(n)`, `PROPERTY_TIMEOUT`), `test/setup.ts` (global fast-check seed), `vitest.config.ts` (15 s default); every property test uses `runs()` and `PROPERTY_TIMEOUT`; `test:thorough` script
- [x] 1.2 Fixtures without an engine version: TS calibration store test uses `ENGINE_VERSION`
- [x] 1.3 `pnpm test` three times in a row, `test:thorough` once
- [x] 1.4 Commit: `test(engine): seeded property tests with sized time limits and a thorough run`

## 2. Desktop shell (Rust)

- [x] 2.1 `appearance.rs`: background of the saved theme (`appearance.json`, System follows macOS) before the window is shown, on `settings_write` of the preference and on `ThemeChanged`; cargo tests
- [x] 2.2 Debug builds: `activate_ignoring_other_apps(false)` and no `set_focus` (macOS); log line; checked on the dev log
- [x] 2.3 `FIXTURE_ENGINE_VERSION` for Rust fixtures; `cargo clippy --all-targets` clean (let chains, `as_chunks`, type aliases, casts)
- [x] 2.4 Commit: `feat(desktop): window background follows the theme; dev relaunch keeps the desktop`

## 3. Edge names in the DXF

- [x] 3.1 `DxfLabels.sides` from `t.parts.side`; test over en, fr, de, it
- [x] 3.2 Commit: `fix(desktop): DXF edge names in the interface language`

## 4. Module structure and start-up bundle

- [x] 4.1 Providers, contexts, hooks, helpers and variants out of component modules (Fast Refresh); barrels keep the imports; HMR checked on the dev log
- [x] 4.2 Dictionaries loaded on demand (`loadMessages`), interface language before the first render, quote PDF loads its language
- [x] 4.3 Lazy sections (Library and its screens, Company profile, AI models, Settings, drawing intake) with one Suspense fallback
- [x] 4.4 Vendor chunks (`react`, `ui`, `engine`); measured before/after; warning limit for the 3D view chunk
- [x] 4.5 Theme preference mirrored to `appearance.json` for the shell
- [x] 4.6 Commit: `perf(desktop): load sections and languages on demand, Fast Refresh boundaries`

## 5. Percentages

- [x] 5.1 `PERCENT_SPACE` in every formatter; board legend, profile board table, calibration band, dictionaries; test over the four dictionaries
- [x] 5.2 Commit: `fix(desktop): non-breaking space before % everywhere`

## 6. Short windows and dark mode

- [x] 6.1 `short` variant; legend and flagged parts scroll with the table, sticky guide words and head; cost summary folds below 761 px with a toggle (en, fr, de, it)
- [x] 6.2 Role cells hyphenate; tabs shrink; no overflow at 960 in four languages
- [x] 6.3 Toasts bottom left over the canvas; sidebar tree line on the Scale token
- [x] 6.4 Screens at 960 × 600 and 1280 × 720 (project, Design, Checks, Library, Company profile, AI models, Settings) in en, fr, de, it, light and dark; DESIGN.md
- [x] 6.5 Commit: `fix(desktop): project screen usable at 960 × 600 and 1280 × 720`

## 7. End-to-end pass

- [x] 7.1 French, light and dark, 1280: sample project, add a column, 3D, sheets, create quote, PDF preview, cut list XLSX, STEP, MPR, quote to library, calibration run, profile price change and publish, AI models; console errors, untranslated text (every English dictionary string that differs in French, searched in the rendered text and labels), layout
- [x] 7.2 Fix what the pass finds: toasts over the canvas only on the project and stored-quote screens (bottom centre elsewhere: bottom left covered the Company profile's impact panel)
- [x] 7.3 `pnpm --filter @timbr/desktop build`
- [x] 7.4 Commit: `fix(desktop): toasts over the canvas only on the project screen`
