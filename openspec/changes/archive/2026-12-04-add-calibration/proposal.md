# Proposal

## Why

Every number in the company profile is an estimate: machine times, hourly rates, waste, hardware prices, channel coefficients. The sample profile says so ("sample data, uncalibrated"). The library (row 12) now holds reviewed past jobs with their design, the price actually charged and, when known, the actual cost. Roadmap row 15 (`add-calibration`): re-price those jobs with the engine, compare with what really happened, track the gap over time, and propose profile changes that would close it — never applying them by itself.

## What Changes

- **Engine: calibration module** (`calibration.ts`, pure, deterministic, tested): re-price a set of past jobs under a profile (`calibrateJobs`: cost by category and net price per job, the market and channel each job is priced in, the reason when a job cannot be priced); gap metrics (mean and median gap, bias, mean absolute % error, spread, range) and neutral outlier flags (Tukey fences on the % gap); a least-squares fit of one factor per cost category (material, edge banding, machine time, hardware, fixed costs) against actual costs, weighted by relative error with a light ridge towards 1; one scale factor per sales channel on price; turning factors into profile changes (`applyAdjustments`) and a cabinet type per design (open, doors, drawers, mixed) for filtering.
- **Calibration runs stored**: every run keeps the date, the profile (version number, published or draft, and a snapshot of the profile itself), the engine version, the jobs as they were priced and the per-job results. SQLite on the desktop (migration 4, runs are immutable, they can be deleted), localStorage in the browser preview.
- **Calibration view in the Library** (Library › Calibration): choose a profile version (any published version or the current draft) and run; per-job table (computed vs actual, gap in money and %, sortable, outliers flagged neutrally); summary statistics; a scatter of computed vs actual with the y = x line; the trend of the error across runs; filters by tag, date and cabinet type; a Cost | Price switch.
- **Suggestions, never automatic**: factors from the fit shown with their method, the parameters they change (before → after) and their effect, measured by re-running the engine on the same jobs with the selected suggestions applied in memory (before / after). Selected suggestions go into the profile **draft** (created from the latest published version when there is none); publishing stays the user's step in Company profile. Fewer than 5 jobs: a warning that results are not reliable; fewer than 3: no suggestion.
- **Synthetic verification data**: the five synthetic library jobs (`bench/library/`) and ten more (`bench/calibration/`) get actual costs and prices generated from a deliberately different "true workshop" (machine time × 1.25, material × 1.10, pro coefficient 1.7 instead of 1.8, seeded ± 2 % noise); a bench test checks the fit recovers it.
- Texts in en, fr, de, it.

## Non-goals

- Applying anything to the published profile, or changing the draft without the user's choice.
- Per-machine, per-board or per-hardware-item factors (category level only: with tens of jobs the finer factors cannot be told apart); fitting construction standards (parts, gaps) or nesting settings.
- An actual cost breakdown by category on jobs (only the total actual cost exists; see design).
- Currency conversion of actual amounts beyond the profile's explicit market rates.
- Statistical confidence intervals; the reliability guidance is by job count and the before/after re-run.

## Capabilities

### New Capabilities
- `calibration`: re-pricing past jobs, gap metrics, stored runs, the Calibration view, suggestions into the profile draft.

### Modified Capabilities
(none)

## Impact

- `packages/engine`: `src/calibration.ts` (new), exports, tests `calibration.test.ts`; README section. No change to quote results (engine version stays 0.2.0).
- `apps/desktop/src-tauri`: migration 4 `calibration_runs`, `calibration.rs` commands and cargo tests.
- `apps/desktop`: `lib/calibration/` (store, service), platform layer, `screens/library/CalibrationScreen.tsx` with charts, Library top bar entry, command palette entry, translations.
- `bench`: synthetic actuals generator and test, `bench/calibration/` jobs, README.
- No new dependency (charts are SVG).
- `docs/ROADMAP.md`: row 15 marked Done.
