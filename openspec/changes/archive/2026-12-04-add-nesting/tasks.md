# Tasks

## 1. Sheet optimisation and material cost in the engine

- [x] 1.1 Evaluate PackingSolver: licence (MIT, verified), sidecar and WASM builds, determinism; benchmark it at dev time on the reference jobs (scratch venv)
- [x] 1.2 Profile: `machines[].kerf`, `nesting` settings (mode, minimum offcut size, offcut credit) with defaults; sample profile (kerf 4.4 mm, optimised, 600 × 300 mm, 50 %)
- [x] 1.3 `src/nesting.ts`: input from the parts list, key, guillotine free-rectangle packing with 192 strategies and 4 weightings, gap filling, cut plan by decomposition with stages and order, offcuts, totals
- [x] 1.4 `computeCost` with the plan (whole sheets, offcut credit, estimate fallback), `createQuote` with a resolver and the plan in the snapshot; engine 0.2.0
- [x] 1.5 Tests: validity (inside, kerf, grain, guillotine by independent decomposition, cuts through no piece, offcuts, every piece once) on examples and fast-check inputs; determinism and key; benchmark against the lower bound and PackingSolver with timing; cost and snapshot integration; coherence per material mode
- [x] 1.6 Engine README: cost model and nesting API
- [x] 1.7 Commit: `feat(engine): guillotine sheet optimisation and material cost from the cutting plan`

## 2. Sheets in the app

- [x] 2.1 Nesting Web Worker and hook (cache by key, latest request only); live quote with the resolver; pending state (last priced result dimmed, Create quote waits)
- [x] 2.2 Sheets canvas mode: per-board headings, sheets to scale, identical sheets grouped, offcuts, usage, board choice, Cut order, link with the parts list, pending and stored-without-plan states; session keeps the mode
- [x] 2.3 Board legend from the plan (≈ for estimates)
- [x] 2.4 Profile editor: kerf for panel saws, Board material group in Pricing; labels, units and change texts
- [x] 2.5 Translations en, fr, de, it
- [x] 2.6 Verify in the app: light/dark, en/fr, 960/1280/1600; live edits, stored quote, profile editor
- [x] 2.7 Commit: `feat(desktop): sheets view of the optimised cutting plan`

## 3. Cutting plan PDF

- [x] 3.1 `lib/cutting-plan-pdf.ts`: summary page, one page per distinct sheet with drawing, pieces and cuts; tests (pages, texts, determinism)
- [x] 3.2 Export menu entry for the live project and stored quotes; translations
- [x] 3.3 Verify the PDF rendered (light check of every page) and the menu in the app
- [x] 3.4 Commit: `feat(desktop): cutting plan PDF export`
