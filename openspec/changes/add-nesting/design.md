# Design

## Context

`computeCost` (packages/engine/src/cost.ts) costs board material from the net part area plus the board's waste factor, and estimates a sheet count from that area; `chargeFullSheets` boards are charged that estimated count. Boards already carry their sheet size, trim per edge, grain flag and whole-sheet flag; part lines carry their grain (`"length"` when the board has one). The engine is pure TypeScript and runs synchronously in the UI (`createQuote` in a `useMemo` on every edit), in the browser preview and in vitest. Stored quotes are frozen snapshots in SQLite.

## Decisions

### 1. Solver: our own guillotine heuristic in TypeScript, PackingSolver as the yardstick

**PackingSolver** (github.com/fontanf/packingsolver) is the reference for this problem: its `rectangleguillotine` solver handles kerf ("cut thickness"), trims, oriented items and stages. Its licence was verified: MIT (GitHub licence API and the repository's `LICENSE`, December 2026). Bundling it was weighed and rejected for the product:

| | PackingSolver sidecar (C++) | PackingSolver WASM | Own TypeScript heuristic |
|---|---|---|---|
| Runs in the browser preview and in vitest | no (desktop only, needs a fallback anyway) | needs Emscripten with pthreads, `SharedArrayBuffer`, so COOP/COEP headers on the page | yes |
| Same input → same plan | anytime tree search under a time limit, multi-threaded: the plan depends on the machine's speed | same | yes, by construction |
| Build | CMake + FetchContent (Boost, HiGHS, CLP prebuilt archives under EPL-2.0, fontanf's solver libraries) per OS/arch in CI, a Tauri sidecar per target triple, code signing | Emscripten toolchain in CI, a multi-MB module | none |
| Quality on our jobs | reference | reference | same sheet count on every real furniture job, +1 sheet on one of four generated 60–300-piece jobs (below) |

Reproducible quotes rule out a time-limited search, and the engine must stay usable without the desktop shell, so the engine gets its own deterministic heuristic. PackingSolver (its Python package 0.x from PyPI, in a scratch venv outside the repo) is used at dev time to measure how far the heuristic is from the state of the art; its results are pinned in the benchmark test. If a workshop later needs the last few percent on very large jobs, a PackingSolver sidecar can be added behind the same `NestingResolver` interface as an optional improvement on top of the TypeScript plan.

### 2. The algorithm (`packages/engine/src/nesting.ts`)

- **Model.** Per board: the sheet (length along x, the board's grain direction), its usable rectangle after the trim on every edge, and the pieces (each part line expanded by its quantity). A piece may turn 90° only when neither the board nor the part has a grain. Kerf = the `kerf` of the profile's first panel saw that states one (0 without). Sizes are converted to integer tenths of a millimetre, so there is no floating-point drift and comparisons are exact.
- **Guillotine free-rectangle packing.** A sheet starts as one free rectangle. A piece goes at the corner of a free rectangle, which is then split by one straight cut through the whole rectangle into two smaller free rectangles, each starting one kerf after the piece. Free rectangles are never merged, so every layout is a guillotine tree by construction, with the kerf between neighbours.
- **Strategies.** 6 piece orders (area, longest side, shortest side, perimeter, length, width) × 4 fit rules (best area, best short side, best long side, bottom-left) × 8 split rules (shorter/longer leftover axis, minimise/maximise the smaller leftover, shorter/longer axis, always along, always across) = 192 greedy fills.
- **Sheet by sheet.** For each new sheet every strategy fills it from the pieces left; the most valuable fill wins (value = Σ weight of the pieces placed). When some strategy places every remaining piece (the last sheet), the fill leaving the largest free rectangle wins instead (a better offcut). The whole process runs with four weightings (area, area^1.5, area × longest side, area²: the larger weights favour placing the awkward large pieces early) and the best result is kept: fewer sheets, then the larger free rectangle on the last sheet.
- **Gap filling.** The pieces of the last sheet are then moved, largest first, into the free rectangles of the earlier sheets where they fit; the rest is repacked on one sheet. This can save the last sheet and otherwise enlarges its offcut.
- **Determinism.** No randomness; every sort ends on the piece's canonical index (parts-list order, then copy); ties between strategies go to the earlier one. The tests check that the same input gives a deep-equal result.
- **Cut plan.** Computed from the final placements alone (so it does not depend on how they were found): in a piece of the sheet, all cuts along one direction that cross no part (parts grouped into strips separated by at least a kerf), then each strip in turn in the other direction; when both directions can cut, both are tried (within a budget of 512 branchings, then the first direction that cuts, along the sheet length first) and the plan whose reusable offcuts score best wins: the sum of the squared offcut areas (a few large offcuts beat many small ones), then the largest leftover piece. This keeps the leftover of the last sheet in one piece instead of slicing it with the strip cuts. Cuts come out in cutting order: the cut freeing a strip, then that strip's own cuts, then the next strip. Each cut has its axis, the position where the kerf starts, its extent and its stage. A layout that cannot be decomposed would throw: this never happens for the packer's layouts and is the guillotine check of the tests.
- **Offcuts.** Leftover pieces of the cut plan whose long side ≥ `minOffcutLength` and short side ≥ `minOffcutWidth`. Everything else not covered by parts is waste.
- **Output** per board: sheets (placements with part id, copy, position, extents and `rotated`; cuts; offcuts; part and offcut area in m²; usage = part area ÷ sheet area; stages), pieces that fit no sheet (`unplaced`, only possible when the engine already blocks the design with `part_exceeds_sheet`), part and offcut totals, and the area lower bound ⌈part area ÷ usable area⌉.
- **Key.** `nestingKey(input)` is a 53-bit hash (cyrb53) of the algorithm id `timbr-guillotine/1` and the canonical JSON of the input (kerf, offcut minimums, per board the sheet, trim and parts with sizes, quantities and rotation). It is stored with the result; a result is only ever used for an input with the same key. Changing the algorithm means changing its id.

**Quality and speed** (Apple M-series, Node 24; PackingSolver 10 s per job, 3-stage non-exact guillotine, hard trims, same kerf):

| Job | Board | Pieces | Sheets | Lower bound | PackingSolver | Time |
|---|---|---|---|---|---|---|
| kitchen, 10 cabinets | W1000-19 | 90 | 4 | 4 | 4 | 36 ms (all boards) |
| | W1000-16 | 36 | 1 | 1 | 1 | |
| | HDF-3 | 19 | 2 | 2 | 2 | |
| two wardrobes | W1000-19 | 38 | 6 | 6 | 6 | 11 ms |
| generated | B | 60 | 8 | 7 | 8 | 18 ms |
| generated, half with grain | B | 120 | 11 | 11 | 11 | 58 ms |
| generated | B | 300 | 27 | 26 | 26 | 350 ms |
| generated, all with grain | B | 300 | 28 | 24 | 28 | 260 ms |

The benchmark test (`nesting.test.ts`) recomputes these, checks every plan, asserts at most one sheet above PackingSolver on every board and under 3 s per job, and prints the table. The heuristic's plans use more cutting stages than PackingSolver's 3-stage plans (typically 4–8): every plan is guillotine and the cuts are listed in order, but a saw limited to three stages may need the plan adjusted. A stage limit is a later refinement (non-goal).

### 3. Profile data
- `machines[].kerf` (mm, optional): the panel saw's blade width. Sample: 4.4 mm.
- `nesting` (all with defaults, so older profiles stay valid): `mode` `"area"` (default: today's estimate) or `"optimised"`; `minOffcutLength` 600 and `minOffcutWidth` 300 mm; `offcutCredit` 0 (0–1). The sample profile uses `optimised` with a 50 % credit.
- The profile editor shows the kerf in the form of panel saws and a "Board material" group in Pricing: the mode as a segmented control, the credit in percent, the two minimum sizes in mm.

### 4. Material cost from the plan
With mode `optimised` and a plan whose key matches the parts, per board:
- `chargeFullSheets`: sheets × sheet price (no credit: the customer pays the whole sheets);
- otherwise: (sheets × sheet area − reusable offcut area × credit rate) × price per m² — the sheets consumed, less what goes back to stock.
Pieces left out of the plan (blocked designs only, never priced) count one sheet each. `details` carry `netM2`, `sheets`, `usage`, `offcutM2`, `offcutCredit` and `nested: 1`. Without a plan (not computed yet) the line is the area estimate with `estimated: 1`. Area mode is unchanged, with `usage` added to the details.

### 5. Where the plan is computed: synchronously in the engine, in a Worker in the app
`createQuote(design, profile, { …, nesting?: NestingResolver })`. Without a resolver, the engine computes the plan itself (tests, Node, any consumer). A resolver gets the input and its key and returns a result or `null` ("not yet"); the quote's `nesting` is then `null` and optimised material uses the estimate. A returned result whose key differs is ignored.

The app keeps a small cache of results by key and a dedicated Web Worker (`lib/nesting.worker.ts`, Vite module worker) that runs `nestParts`. The project screen evaluates with a resolver that answers from the cache and records what it missed; an effect sends the latest missing input to the worker (one at a time; when a result arrives, the newest wanted input is sent next, older ones are dropped), and the result triggers a re-evaluation. Edits stay instant; the plan follows within tens of milliseconds for a cabinet, a few hundred for a 300-piece job.

While the plan of the current design is pending and the profile is in optimised mode, the cost summary keeps showing the last priced result with a plan, dimmed, with "Optimising sheets…" (as the screen already keeps the last valid result while a design is invalid), so the total does not jump twice. Create quote waits: it is disabled with that reason until the plan is in, then stores a snapshot computed with it.

### 6. Snapshot
`Quote.nesting` holds the whole plan (a 30-piece cabinet is a few kilobytes of JSON) with its key and algorithm id, so a stored quote shows and exports the plan it was priced with without recomputing. Quotes stored before this change have no `nesting` field; their Sheets view says so. Engine version 0.2.0.

### 7. Price coherence
A greedy plan is not monotone in the part sizes. Measured on 600 random cabinet pairs (one dimension grown by 1–300 mm): sheet counts never dropped, but the net price dropped in 9 % of the pairs, by at most 18.90 CHF, always through the offcut credit (a slightly larger part can leave a leftover above the minimum size that a smaller one did not). Taking the maximum with a monotone bound does not make a non-monotone function monotone, and the only exact fix (the best plan over all larger jobs) is not computable. **Decision: price the plan that will be cut, and keep explicit guarantees:**
- area mode is monotone as before: the existing coherence properties run unchanged with the profile in area mode;
- in optimised mode, every cost line other than material is monotone; material is never below the parts' own area at the board's m² price, and never fewer sheets than the area lower bound (both by construction);
- on a seeded sample (reproducible), sheet counts never drop when a cabinet grows, and the net price never drops by more than channel coefficient × offcut credit × one sheet price per board.
A workshop that wants a strictly monotone price list keeps mode `area` or sets the credit to 0.

### 8. Sheets view
A third canvas mode, **Sheets** (2D | 3D | Sheets, remembered with the other canvas choices). Floating top left: the mode control and, when several boards are in use, a board select (all boards or one, with decor chips). Floating top right: a "Cut order" toggle (aria-pressed) that draws the cuts and numbers them. The canvas scrolls (the only scrolling region of the canvas); per board a heading with chip, code, thickness, name, sheet count, average usage and offcut area; then the sheets in a responsive grid, each drawn to scale in SVG: the sheet in Card with the trim margin outlined in Scale, pieces in the board's decor colour (data, never a token) with a Chip Border stroke, the part id and size centred when the piece is large enough, a turned piece marked with ↻ before its id; reusable offcuts dashed in Dimension with their size; caption "Sheet 2 · 91 % · 7 pieces", consecutive identical sheets drawn once with "× 3". Pointing at a piece lights its part line in the parts list and every piece of that line on the sheets (Highlight stroke, Primary Soft wash: the One Forest Rule), and the reverse. While the plan is pending the previous one stays, dimmed, with "Optimising sheets…".

The board legend (Parts tab) shows the plan's sheet count and usage; an estimate is prefixed with ≈.

### 9. Export: a cutting-plan PDF
Of the two options (sheets in the Excel cut list, or a PDF), the PDF: the saw operator works from a drawing, not coordinates. `lib/cutting-plan-pdf.ts` (pdf-lib, loaded on demand, standard fonts as in the quote PDF), A4 landscape: page 1, the job (project, quote number or "current design", date, kerf, trim) and a table per board (sheets, usage, offcuts, pieces); then one page per distinct sheet (identical consecutive sheets once, "× 3"): the sheet drawn to scale with pieces in their decor colour, ids, sizes and cut numbers; beside it the pieces (part, role, length × width, turned) and the cuts in order (number, stage, direction, position from the sheet edge in mm). Text in the interface language. Entry "Cutting plan · PDF" in the Export menu for the live project (disabled with the reason while the plan is pending) and for stored quotes with a plan.

## Risks / Trade-offs
- One sheet above the state of the art on some large generated jobs (+1 of 26 sheets); measured and pinned by the benchmark.
- More cutting stages than a 3-stage optimiser; acceptable for sliding-table and most beam saws, listed as a refinement.
- The snapshot grows by the plan (kilobytes); acceptable for SQLite.
- Older stored quotes have no plan; they keep their amounts and are not recomputed.
