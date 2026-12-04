# Proposal

## Why

Board material is the largest cost line of most cabinets, and today it is an estimate: net part area plus a waste factor, and a sheet count from the area. A workshop quotes from the sheets it will actually cut, keeps the large offcuts for later jobs, and its saw needs a cutting plan anyway. Roadmap row 14 (`add-nesting`): real sheet optimisation, exact material cost.

## What Changes

- **Sheet optimisation in the engine** (`nestParts`, pure TypeScript, deterministic): per board, the pieces of the parts list are placed on its sheets with guillotine cuts (edge to edge, as a panel saw cuts), the saw kerf between pieces, the sheet trim on every edge, no rotation for pieces that follow a grain, and reusable offcuts above a minimum size. It minimises sheets first, then leaves the largest offcut on the last sheet. It returns, per sheet, the placed pieces, the cuts in cutting order with their stage, the offcuts and the usage. A key (hash of the algorithm and the input) ties a result to its input.
- **Profile data**: a kerf on panel saws (sample 4.4 mm); `nesting` settings: material mode `area` (default, the current estimate) or `optimised`, minimum offcut size (sample 600 × 300 mm), offcut credit rate (sample 50 %). The sample profile uses `optimised`.
- **Material cost from the plan** when the mode is `optimised`: whole-sheet boards are charged the plan's sheets; other boards the plan's sheets less the reusable offcuts credited at the credit rate. Until the plan is available the line falls back to the area estimate and says so.
- **Quote snapshot** stores the cutting plan with its key, so a stored quote keeps the plan it was priced with.
- **Price coherence**: the area estimate stays monotone (existing property tests, now pinned to area mode); for optimised material the engine prices the plan that will be cut and documents and tests the guarantees that remain.
- **App**: the plan is computed in a Web Worker, so the window never waits for it; a **Sheets** mode on the canvas (2D | 3D | Sheets) draws every sheet to scale with its pieces in the board's colour, part ids, offcuts, usage and, on demand, the numbered cuts; the board legend shows the plan's sheets and usage; the profile editor edits the kerf and the nesting settings.
- **Cutting plan PDF** in the Export menu: a summary page, then one page per sheet (identical sheets grouped) with the drawing, the pieces and the numbered cuts.
- Texts in en, fr, de, it.

## Non-goals

- PackingSolver (or another external solver) in the product: evaluated and used as a dev-time quality reference only (see design).
- Several sheet sizes per board, stock of existing offcuts used as input, sheet defects, grain matching across doors.
- A maximum number of cutting stages, head cuts, or saw-specific programs (machine exporters are row 16).
- Moving pieces by hand on a sheet.

## Capabilities

### New Capabilities
- `sheet-nesting`: the cutting plan (constraints, objective, determinism, key), the Sheets view and the cutting plan PDF.

### Modified Capabilities
- `quote-costing`: board material cost from the cutting plan in optimised mode.
- `quote-pricing`: the snapshot stores the cutting plan; price coherence per material mode.
- `company-profile`: kerf on panel saws and the nesting settings.
- `profile-management`: the editor edits them.
- `app-shell`: the project canvas gains the Sheets mode.

## Impact

- `packages/engine`: `src/nesting.ts` (new), `cost.ts`, `quote.ts`, `profile.ts`, sample profile, README; tests `nesting.test.ts`, `nesting-jobs.ts`, cost, quote and coherence tests. Engine version 0.2.0 (golden files: version only).
- `apps/desktop`: nesting worker and hook, `ProjectScreen` (live plan, pending state, Sheets mode), `SheetsView`, `BoardLegend`, `ExportMenu`, `lib/cutting-plan-pdf.ts`, profile editor fields, session (canvas view), translations.
- No new dependency (pdf-lib already in the app). PackingSolver (MIT) used outside the repo for the benchmark.
- `docs/ROADMAP.md`: row 14 marked Done.
