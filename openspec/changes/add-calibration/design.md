# Design

## Calibration informs; the user decides
A calibration run re-prices the library's calibration set (reviewed jobs with a design and an actual cost and/or price) with `createQuote` under one profile and keeps the result. Everything it proposes is a suggestion: the user selects suggestions, sees their measured effect, and adds them to the profile **draft**. The published version is never touched; publishing stays in Company profile, where the Changes view shows what calibration changed. "The AI proposes, the engine decides" holds: no model is involved, the fits are plain arithmetic in the engine and every number on screen comes from `createQuote`.

## Where it lives: the Library
The view is Library › Calibration (outline button "Calibration" in the Library's top bar, and a command palette entry). Reasons:
- its subject is past jobs (filters by tag, date and cabinet type are library notions; a table row opens the job);
- the Library already writes into the profile draft (price list import) with the same pattern: read the draft or the latest version, apply chosen changes, save the draft, offer to open Company profile;
- the Company profile screen is an editor with a section list and an impact panel; a run table, charts and a trend would not fit its layout, and runs are not part of a profile version.

## Engine module (`packages/engine/src/calibration.ts`)
Pure functions, no I/O, tested with vitest and fast-check.

**Re-pricing** `calibrateJobs(jobs, profile, { now, defaultChannel })`. Each job: market = its own (from the review) when the profile still has it in the job's currency, else the first market in the job's currency, else (no currency) the first market; none → `no_market`. Channel = its own when it still exists, else `defaultChannel` (the app passes the project screen's default, `pro`). Amounts in the job's currency: cost and categories × the market's explicit `fxFromCost` (no live FX). The cutting plan is computed in the engine (synchronously; ≈ 5–12 ms a job, 15 jobs well under 0.3 s). Reasons: `invalid_design`, `not_manufacturable`, `no_market`; such jobs count in no metric.

**Metrics** (gap = computed − actual; positive = the engine is above reality): n, mean and median gap in money, bias = mean % gap, median % gap, MAPE = mean |% gap|, spread = sample SD of the % gap, min/max. Outliers: Tukey's fences on the % gap (Q1 − 1.5 IQR, Q3 + 1.5 IQR, with a floor of 2 points on 1.5 IQR), only from five jobs (with four, a sample check flagged a −11.4 % job among three at −9 %: quartiles of four values mean little). Robust to the outlier itself, unlike mean ± 2 SD.

**Cost factors**: jobs only have a total actual cost (no breakdown; see below), so the fit is a regression of the total on the computed category costs: find k_c with Σ_c k_c · cost_jc ≈ actual_j, minimising Σ_j ((Σ_c k_c cost_jc − actual_j) / actual_j)² + λ Σ_c (k_c − 1)², i.e. least squares on relative residuals (each job counts by its % error, a CHF 6 000 wardrobe does not outweigh ten bedside tables) with a ridge λ = 0.0005 towards 1. Normal equations, Gaussian elimination with pivoting (≤ 5 unknowns). Categories under 5 % of the computed cost keep 1 (edge banding is ~2.5 %: a 2 % noise on the total would swing it by ±80 %). Factors are clamped to 0.2…5. At least 3 jobs; under 5 the view warns; under 2 jobs per fitted factor it says factors may trade off against each other.

**Channel factors**: per channel with ≥ 3 priced jobs, k = Σ(c/a) / Σ(c/a)² (the one factor minimising squared % error), where c is the engine's net scaled by the selected cost factors (Σ k_c cost_c / cost: the net follows the cost linearly). So "cost factors + coefficient" is consistent: selecting or deselecting a cost factor refits the coefficients at once. Proposed coefficient = current × k, rounded to 0.01.

**Suggestions** are the factors differing from 1 by ≥ 2 %.

**Applying** (`applyAdjustments(profileInput, adjustments)` → new profile, input untouched; values rounded: money 0.01, minutes 0.001, waste 0.1 %, coefficients 0.01):
| Category | Parameters changed | Why |
|---|---|---|
| material | area mode: each board charged by area gets (1 + waste) × k; boards charged by the sheet, a waste that would go negative, and every board in optimised mode: sheet price × k | in optimised mode material comes from the cutting plan, which has no waste factor; sheet price scales it exactly |
| edging | edge band prices per metre × k | the line is metres × price |
| machine | time factors (per part, per metre, per operation) of every machine and hardware mounting times × k; or, by choice, hourly rates × k | both scale machine cost exactly; times are the usual estimate (rates come from accounting), so time is the default and the user can switch to rates |
| hardware | unit prices × k | |
| fixed | per-order and per-cabinet amounts × k | |
| channel | the channel's coefficient × k | |

**Expected effect** is measured, not predicted: the app re-runs `calibrateJobs` on the run's jobs (under the current filters) with the run's profile snapshot plus the selected adjustments, and shows MAPE and bias of cost and price before and after.

**Cabinet type** for filtering: from the fronts (`designFeatures`): only open sections → open; doors only → doors; drawers only → drawers; both → mixed.

## No actual cost breakdown on jobs
The brief allows a least-squares fit "on category-level gaps when actual cost breakdowns exist". Jobs hold one actual cost; workshops rarely know the cost of a job per category, and adding a breakdown would mean a new job field in both stores, extraction and review UI. The regression on the total recovers category factors when there are enough varied jobs (the synthetic check below) and degrades into a warning, not a wrong answer, when there are not. A breakdown can be added later as extra rows of the same regression. Without any actual cost, only the channel factors are proposed (one scale factor per channel on price).

## Stored runs
`CalibrationRun`: id, created at, profile source (`published` | `draft`), profile version (the published number, or the version the draft is based on), profile id and name, engine version, the profile snapshot, the jobs as priced (`CalibrationJob`: id, title, date, tags, design, currency, actual cost and price, market, channel) and the results. A run is self-contained: it can be re-priced (for the effect) and compared later even when jobs or the draft changed since.

SQLite, migration 4:
| Column | |
|---|---|
| `id` | PK |
| `created_at` | |
| `profile_source` | CHECK `published` / `draft` |
| `profile_version` | INTEGER |
| `engine_version` | TEXT |
| `job_count` | INTEGER |
| `run` | JSON: profile id/name/snapshot, jobs, results |

A trigger refuses updates (like quotes); delete is allowed (the user clears old runs). Commands `calibration_run_list` (newest first, whole runs: 15 jobs ≈ 40 KB with the profile), `calibration_run_create`, `calibration_run_delete`. Browser preview: one localStorage document `timbr.calibration`.

## Interface (Library › Calibration)
- **Top bar**: crumbs Library › Calibration; profile select (draft first when there is one and the engine accepts it, then published versions newest first); primary **Run calibration** (disabled with its reason without jobs).
- **Work area** (one scrolling column of panels):
  1. Run bar: run select ("4 Dec 2026, 21:40 · v1 · 15 jobs"), delete run (icon, AlertDialog), Cost | Price segmented, Tag, Date and Type selects; the reliability note (< 5 jobs) neutral with an info icon.
  2. Statistics: six stat tiles (jobs, mean gap, median gap, mean absolute error, bias, spread), each with a one-line meaning.
  3. Charts side by side from a 1000 px panel, stacked below: scatter of computed (y) against actual (x) with the y = x line and a ±10 % band; trend of MAPE and bias across runs (same measure and filters).
  4. Jobs table (sortable headers with `aria-sort`; outliers with a neutral outline badge; excluded jobs listed with their reason).
  5. Suggestions: method line, reliability notes, one row per suggestion (checkbox, what, factor and %, what it changes, machine target Time | Rate), effect table (now / with the selection, measured), the parameter changes (the profile editor's Changes table), **Add to profile draft** (outline: one primary per screen) and, after adding, "Open Company profile".
- **Charts** follow the dataviz method within DESIGN.md: the interface carries no colour of its own, so data marks are ink (Foreground) and the reference line Dimension; forest only for the hovered point (selection). Scatter: 8 px dots with a 2 px card ring, outliers as hollow rings (shape as the second channel), 24 px hit targets with a nearest-point tooltip, hairline solid grid. Trend: two series in one unit (%), MAPE solid with round dots and bias dashed with square markers, legend plus end labels, crosshair tooltip per run, a zero line. Text uses text tokens. Each chart has an `aria-label` summary and the job table / run list are their table views. Light and dark use the same tokens.

## Synthetic verification data
`bench/src/calibration.ts` writes actual amounts into the 5 library jobs and 10 new ones in `bench/calibration/` (kept apart so the intake bench examples stay the same), from a "true workshop" = sample profile with machine time × 1.25, material × 1.10 and a pro coefficient of 1.7, plus seeded noise (± 2 % cost, ± 2 % price then rounded to CHF 10). The engine test (exact amounts, 25 random designs) recovers each factor within 1 %. The bench test (15 jobs with noise): material × 1.10, machine × 1.21, hardware × 1.08 (truth 1.00: drawers bring both hardware and machine time, so the noisy fit trades one for the other), pro 1.70; applied, MAPE falls from 9.9 % to 0.8 % on cost and from 4.6 % to 1.4 % on price. Honest reading: with 15 jobs the large factors are right within a few percent and correlated small ones are not; hence the reliability notes and the measured effect.

## Dependencies
None. Charts are hand-written SVG.
