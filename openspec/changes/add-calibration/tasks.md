# Tasks

## 1. Engine: calibration

- [x] 1.1 `src/calibration.ts`: `calibrateJobs` (cost by category, net, market and channel per job, reasons), `cabinetType`, `gapPairs`, `gapMetrics`, `outlierFlags`, `fitCategoryFactors` (relative least squares, ridge, minimum share), `fitScale`, `suggestCalibration`, `applyAdjustments`; exports
- [x] 1.2 Tests (vitest + fast-check): metrics on known inputs and invariants, outliers, scale and category fits recover known factors, re-pricing determinism and reasons, adjustments scale their category and never change the input, suggestions recover a known "true workshop" and close the gap
- [x] 1.3 Engine README: calibration section and API rows
- [x] 1.4 Commit: `feat(engine): calibration of the profile against past jobs`

## 2. Synthetic actual costs and prices

- [x] 2.1 `bench/src/calibration.ts`: "true workshop" (machine × 1.25, material × 1.10, pro 1.7), seeded noise, writer; ten more synthetic jobs in `bench/calibration/`; actual amounts written into the five library jobs
- [x] 2.2 `bench/test/calibration.test.ts`: files match the generator; calibration recovers the change and closes the gap; README section
- [x] 2.3 Commit: `feat(bench): synthetic actual costs and prices for calibration`

## 3. Calibration runs storage

- [ ] 3.1 Migration 4 `calibration_runs` (immutable rows, delete allowed), `calibration.rs` commands (list, create, delete); cargo tests
- [ ] 3.2 `CalibrationStore` in the platform layer: Tauri commands; browser store over localStorage; vitest
- [ ] 3.3 Commit: `feat(desktop): storage of calibration runs`

## 4. Calibration view

- [ ] 4.1 Run service: calibration set → engine inputs, run under a published version or the draft, store; filters, measure, metrics, suggestions with the effect re-run, adding to the draft; vitest
- [ ] 4.2 `CalibrationScreen` in the Library: profile select and Run, run select and delete, measure and filters, statistics, scatter with y = x, trend across runs, sortable job table with outliers, reliability notes, suggestions with parameter changes, before/after and Add to profile draft; Library top bar and command palette entries
- [ ] 4.3 Translations en, fr, de, it
- [ ] 4.4 Verify in the browser preview with the synthetic jobs: light/dark, en/fr, 960/1280/1600; run, suggestions into the draft, publish, second run lowers the error
- [ ] 4.5 Commit: `feat(desktop): calibration view with gaps, trend and suggestions for the profile draft`
