# @timbr/engine

Deterministic furniture engine: turns a furniture **design** into the parts list, hardware list and manufacturing messages of one **workshop** (its company profile). Pure TypeScript, synchronous, `zod` as its only runtime dependency. The same code runs in the desktop UI, a future server and AI tool loops.

The AI proposes designs; this engine decides what gets built and priced.

## Pipeline

```
design (JSON) ──parseDesign──▶ normalize ──▶ derive ──▶ merge ──▶ rules ──▶ DeriveResult
profile ──parseProfile──────────┘
```

1. **normalize**: validates the design and the profile (a version 1 design is validated as such, then migrated), checks every reference, and resolves omitted column widths and compartment sizes (shared equally, 0.1 mm rounding, remainder on the last omitted element), materials and handles along their inheritance chain, and every front's outline.
2. **derive**: applies the profile's construction standards: carcass (sides, top between or on the sides, bottom, uprights, dividers, fixed shelves, fillers), backs (cabinet `inset`, `overlay`, `none`, or per compartment), base (`plinth`, `feet`, `none`, skirting notch), adjustable, half-depth, glass and pull-out shelves, rails, overlay and inset doors, flaps and fixed panels, drawers with slide selection, cut-outs, and hardware.
3. **merge**: identical parts in a cabinet become one line with a quantity and the list of design paths they come from. Lines are numbered `P01`, `P02`... in a stable order.
4. **rules**: coded, levelled messages (`info`, `warning`, `blocking`). `manufacturable` is false when any message is blocking. Messages carry codes and parameters only; the UI translates them.

Invalid input (schema or reference errors) throws `EngineInputError` with `issues: {path, message, code, params}[]`: `path` is the schema path of the faulty value (`cabinets.0.columns.1.width`), `code` is the zod issue code or a design check (`door_required`, `drawers_required`, `duplicate_id`, `unknown_board`, `unsupported_version`), so interfaces translate it; `message` is English, for logs and AI repair prompts. A valid but non-manufacturable design returns messages instead.

## Quick start

```ts
import { deriveParts, sampleSwissWorkshop } from "@timbr/engine";

const result = deriveParts(
  {
    schemaVersion: 2,
    cabinets: [
      {
        id: "c1",
        name: "Hall cabinet",
        width: 1200, height: 900, depth: 450,
        columns: [
          { id: "left", root: { id: "n", front: { kind: "hinged_left" }, elements: [{ id: "s", type: "shelf" }] } },
          { id: "right", width: 500, root: { id: "n", elements: [{ id: "d", type: "drawers", count: 3 }] } },
        ],
      },
    ],
  },
  sampleSwissWorkshop,
);

for (const p of result.parts) {
  console.log(p.id, p.role, `${p.quantity} × ${p.length} × ${p.width} × ${p.thickness}`, p.boardId);
}
console.log(result.hardware.map((h) => `${h.quantity} × ${h.hardwareId}`).join(", "));
console.log(result.manufacturable ? "manufacturable" : result.messages.filter((m) => m.level === "blocking"));
```

## Design version 2

A design is `{ schemaVersion: 2, defaults?, cabinets }`. Each cabinet has outside sizes, an optional `placement` (x, y, rotation), a `depthPosition` (front flush by default, `back` flush with the deepest cabinet's back, or `{ setBack }` mm from the front line, kept when a depth changes: `cabinetY`, `setDepthPosition`, `alignDepths`), `base`, `top` (with overhang), `back`, `fillers`, `doubleSided`, `materials` and `handle`, and columns left to right. A column has a stable `id`, an optional clear `width` and a `root` compartment. A compartment (`id`, optional `size`) either splits along the `height` or the `width` into two or more compartments (the boards between them are dividers), or holds elements: `shelf` (adjustable or fixed, at a height, full or half depth, glass), `pullout_shelf`, `rail` (fixed, fold-down, pull-out), `drawers` (count, runner, inner), `back` (rear, middle, front) and `cutout` (in the back, a side, the top or the bottom). A `front` on a compartment covers it and every compartment inside it: `hinged_left`, `hinged_right`, `double`, `panel`, `lift_up`, `drop_down`, overlay or inset, glass, wide opening.

Materials (`carcass`, `shelf`, `front`, `back`, `drawerBox`, `glass`, each a board with an optional finish) and handles (`model`, `push`, `predrill`, `none`, with an optional `offset` from their preset position) are looked up from the element to its compartments, column, cabinet, the design's defaults and the profile; `resolveMaterial(design, ref, profile)` says which level gave the value. `placeHandle` places a handle on its front, for the drawing and for the holes drilled under it. Design paths use the ids: `c1/col0/sec1/shelf0`.

`parseDesign` accepts version 1 and returns version 2 (`migrateDesign`, ids `col<j>`, `sec<k>`, `shelf<k>`, so every v1 path stays the same; `migrateDesignPath` maps v1 field paths); it rejects newer versions. `downgradeDesign` gives the version 1 shape of a design that version 1 can describe. Pure edit operations for editors (`addElementAt`, `split`, `merge`, `remove`, `nudge`, `setSpan`, `setColumnWidth`, `addColumnAt`, `setMaterial`, `setHandle`, `setHandleOffset`…) and templates (`templateDesign("wardrobe")`, bookcase, TV unit, desk, sideboard, free-form) are in `src/edit.ts` and `src/templates.ts`.

## Cost and price

`createQuote(design, profile, { market, channel, now })` runs the whole chain and returns a frozen `Quote` snapshot: input design, resolved cabinets, parts, hardware, messages, cost lines, weight, price, market, channel, profile id and version, engine version, and `createdAt` (from `now`, so the function stays pure). Re-quoting the same design with the same profile version, market and channel gives identical amounts.

```ts
import { createQuote, sampleSwissWorkshop } from "@timbr/engine";

const quote = createQuote(
  {
    schemaVersion: 1,
    cabinets: [{ id: "c1", width: 800, height: 2000, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 4 }] }] }],
  },
  sampleSwissWorkshop,
  { market: "CH", channel: "b2c", now: new Date() },
);

for (const l of quote.costLines) {
  console.log(l.category.padEnd(9), l.label.padEnd(40), `${l.quantity} ${l.unit} × ${l.unitCost}`, "=", l.total.toFixed(2));
}
console.log("cost", quote.totalCost.toFixed(2), quote.costCurrency, "·", quote.weightKg, "kg");
if (quote.price) {
  const { net, vat, gross, currency } = quote.price;
  console.log(`net ${net.toFixed(2)} + VAT ${vat.toFixed(2)} = ${gross.toFixed(2)} ${currency}`);
} else {
  console.log("needs review:", quote.messages.filter((m) => m.level === "blocking").map((m) => m.code));
}
```

### Cost model

Every cost line has a category, label, quantity, unit, unit cost, total and `refs` (the part line ids or hardware ids it comes from). The total cost is the sum of the line totals. Money is computed in integer cents, rounded half up per line.

| Category | Formula |
|---|---|
| `material` | Per board, by the profile's `nesting.mode`. **`area`** (default): net area × (1 + waste factor) × sheet price ÷ sheet area; boards with `chargeFullSheets`: estimated sheets × sheet price, sheets = area with waste ÷ usable sheet area (after trim), rounded up. **`optimised`**: from the cutting plan (below): boards with `chargeFullSheets` pay the plan's sheets × sheet price; other boards (sheets × sheet area − reusable offcut area × `nesting.offcutCredit`) × price per m². Without a plan (see `createQuote`'s resolver) the line is the area estimate with `details.estimated = 1`. `details` give `netM2`, `sheets`, `usage` and, from a plan, `offcutM2` and `nested = 1`. |
| `edging` | Per band: banded metres × price per metre. The metres follow the rounded corners of a piece (`bandLength`, depth-corners.ts), and stop where it is cut away behind a curve. `details.edges` counts banded edges. |
| `machine` | Minutes ÷ 60 × hourly rate. Panel saw: per piece + per metre of length + width (a proxy for shared cuts). Edge bander: per banded piece + per banded edge (`perOperationMin`) + per metre. CNC/drill: per machined piece + per operation (holes, hinge cups, grooves). Assembly: per piece + the hardware's mounting time. |
| `hardware` | Unit price × quantity, all cabinets together. |
| `fixed` | Per order once, per cabinet once per cabinet. |

Weight: Σ area × thickness × board density, rounded to 0.1 kg.

### Sheet optimisation (nesting)

`nestParts(nestingInput(parts, profile))` plans every board's pieces on its sheets for a panel saw: guillotine cuts only (edge to edge), the kerf of the profile's first panel saw (`machines[].kerf`) between pieces, the board's `sheetTrim` on every edge, no 90° turn for boards or parts with grain, reusable offcuts from `nesting.minOffcutLength` × `nesting.minOffcutWidth`. It minimises sheets, then leaves the largest leftover on the last sheet. Per sheet: placements (x along the sheet length, y along its width, in mm from the raw sheet's corner), cuts in cutting order with their stage, offcuts, part and offcut areas, usage; per board also pieces that fit no sheet and the area lower bound.

The method is a deterministic greedy search (192 guillotine free-rectangle strategies × 4 weightings, sheet by sheet, then gap filling); the same input gives the same plan, and `nestingKey(input)` (stored as `result.key` with the method id `NESTING_ALGORITHM`) ties a plan to its input. On the reference jobs of `test/nesting-jobs.ts` it matches PackingSolver's sheet count on real furniture and stays within one sheet on generated 60–300-piece cut lists, in under 0.4 s.

`createQuote` computes the plan itself unless `opts.nesting` (a resolver `(input, key) => result | null`) supplies it, as the app does from a Web Worker; `null` means "not computed yet" (the quote then has `nesting: null`). A supplied plan with another key is ignored. The quote snapshot stores the plan.

**Coherence.** In area mode the price is monotone in the cabinet's size. In optimised mode the quote prices the plan that will be cut, which is not monotone (a slightly larger part can leave a creditable offcut): the other cost lines stay monotone, material never costs less than the net area at the m² price, and `test/coherence.test.ts` checks on a seeded sample that sheet counts never drop and the net price drops by at most coefficient × credit × one sheet price per board.

### Price

1. Net (cost currency) = total cost × channel coefficient (`pricing.channels`).
2. Net (market currency) = that × the market's explicit `fxFromCost` rate, rounded to 0.01. Rates are profile values and are never fetched live.
3. Gross = net × (1 + VAT rate), rounded half up to the market step (CHF 0.05, EUR 0.01).
4. VAT = gross − net, so that the three amounts always add up.

A design with any blocking message gets no price (`price: null`) and `requiresReview: true`. Parts, messages and cost lines are still returned.

Property tests (`test/layout.test.ts`, fast-check) also check that the part layout places every piece of any manufacturable cabinet, with the line's sizes, without overlapping carcass panels and within the cabinet's envelope (fronts in front of it).

Property tests (`test/coherence.test.ts`, fast-check) check over random cabinets that quoting is deterministic, that a larger width, height or depth never lowers the net price, and that adding a shelf, door, drawer or column never lowers it either.

> **Calibration.** `sampleSwissWorkshop` is uncalibrated: every number is a placeholder. Prices are only as good as the profile. Calibrate the machine time factors, waste factors and coefficients against a workshop's real past jobs before quoting customers.

### Calibration against past jobs

`src/calibration.ts` re-prices past jobs and measures the gap with what they really cost and sold for. It never changes a profile by itself.

- `calibrateJobs(jobs, profile, { now, defaultChannel })`: per job, the production cost by category (material, edging, machine, hardware, fixed) and in total, and the net price, in the job's currency (cost × the market's explicit rate). The market is the job's own when the profile still has it in the job's currency, else the first market in that currency; the channel the job's own when it still exists, else `defaultChannel`. A job that cannot be priced says why (`invalid_design`, `not_manufacturable`, `no_market`).
- `gapMetrics(pairs)`: gap = computed − actual (positive: the engine is above reality). Mean and median gap in money, bias (mean % gap), median % gap, mean absolute % error, spread (sample standard deviation of the % gap), range. `outlierFlags(pairs)`: % gaps outside Tukey's fences (Q1 − 1.5 IQR, Q3 + 1.5 IQR, at least 2 points from the quartiles), only from five jobs.
- `fitCategoryFactors(rows)`: one factor per cost category so that Σ factor × computed category cost ≈ actual cost, least squares on the relative residuals (each job weighs by its % error), with a light ridge (0.0005) towards 1. Categories under 5 % of the computed cost keep 1 (their effect on the total is lost in the noise). At least three jobs.
- `fitScale(pairs)`: one factor on price, k = Σ(c/a) ÷ Σ(c/a)², minimising the squared % error.
- `suggestCalibration(results)`: cost factors that differ from 1 by at least 2 %, then one coefficient per channel (three jobs or more) fitted on the net the engine would give with the cost factors applied.
- `applyAdjustments(profile, adjustments)`: a new profile. Material: waste factors in area mode ((1 + waste) × k; sheet prices for boards charged by the sheet or when the waste would go negative), sheet prices in optimised mode. Edging: prices per metre. Machine: every machine's time factors and the hardware mounting times (`time`), or hourly rates (`rate`). Hardware: unit prices. Fixed: per-order and per-cabinet costs. Channel: its coefficient. Values are rounded (0.01 money, 0.001 min, 0.1 % waste).

`test/calibration.test.ts` generates jobs from a "true workshop" (machines × 1.25, material × 1.10, hardware × 0.92, pro coefficient 1.7, exact amounts) and checks the suggestions recover it within 1 % and close the gap.

## API

| Export | Purpose |
|---|---|
| `deriveParts(design, profile)` | Full pipeline. Returns `{ engineVersion, profileId, profileVersion, cabinets, parts, hardware, messages, manufacturable }`. |
| `parseDesign(input)`, `parseProfile(input)` | Validation only. Throw `EngineInputError`. |
| `designJsonSchema()` | JSON Schema of the design, to constrain AI models and other producers. |
| `DesignSchema`, `CompanyProfileSchema` | zod schemas. |
| `createQuote(design, profile, opts)` | Parts, cost, price and snapshot in one call. Throws on an unknown market or channel. |
| `computeCost(derived, profile, nesting?)`, `computePrice(cost, coefficient, market)` | The costing and pricing steps on their own. |
| `nestParts(input)`, `nestingInput(parts, profile)`, `nestingKey(input)`, `profileKerf(profile)` | Sheet optimisation: the cutting plan of every board, its input and key. |
| `calibrateJobs`, `gapMetrics`, `outlierFlags`, `fitCategoryFactors`, `fitScale`, `suggestCalibration`, `applyAdjustments`, `cabinetType` | Calibration against past jobs (see above). |
| `sampleSwissWorkshop` | Sample profile. Every value is a placeholder to calibrate with a real workshop. |
| `layoutParts({ cabinets, parts }, profile)` | Part layout: every piece of the parts list as an axis-aligned box in mm (x width from the left outer face, y depth from the carcass front, fronts at negative y, z height from the floor), with its line id, role, board, source path and the axes of its length, width and thickness. Cabinets stand side by side in design order. Takes a `DeriveResult` or a quote. |
| `hingeCount(profile, height)`, `selectSlide(profile, depth)` | Construction helpers used by the derivation. |
| `isValidIban`, `isQrIban`, `formatIban`, `qrReference`, `mod10Recursive`, `creditorReference` (and their `isValid…` checks) | Payment details for Swiss QR-bills: IBAN modulo 97 (ISO 13616), QR-IBAN detection (institution id 30000–31999), QR reference with its modulo 10 recursive check digit, ISO 11649 creditor reference (`RF..`). The profile's optional `payment.iban` is checked with `isValidIban` (issue code `invalid_iban`). |

The profile also holds the workshop's optional `contact` (address, phone, e-mail, website, VAT number), `payment` (IBAN, reference with an ordinary IBAN) and `documents` (quote validity in days, conditions text per language, QR-bill flag). The engine only validates them; quote documents use them.

Units: lengths in mm, money in the profile's cost currency, times in minutes.

## Part conventions

- `length` is the main axis of the part: the grain direction when the board has one (height for sides, uprights and doors; width for tops, shelves and drawer fronts).
- A piece cut to clear a curve in the depth has `cornerCuts` (depth-corners.ts), by corner of its own frame: an arc of `radius` about the point `u` in along its length and `v` in across its width, or a square notch u × v (`radius` 0). `rounded` is a corner simply rounded. `cutRect` draws both.
- `edges.length1` is the visible front edge of carcass parts, `length2` the back edge, `width1` / `width2` the ends (the left / right ends of a board lying left to right). Which edges are banded, and with which band, is `edging.ts`:
  - each kind of piece follows its rule: `construction.edging[role]` in the profile, edge by edge, each `"none"`, `"carcass"`, `"front"` (the two bands of `construction`) or `{ band }`; what it leaves out follows `BUILT_IN_EDGING` (carcass boards and shelves on their front edge, fronts, fillers, fascia and worktop on all four, backs, glass and drawer bottoms on none);
  - then the automatic cases: the back edge of a double-sided cabinet's boards, the overhanging sides of a top on the sides, nothing on glass or the rear plinth board;
  - then a piece's own choice, `Cabinet.edges` (sources as in `turned`) or a trim's `edges`, set with `setPieceEdges(design, pieces, rule | null)`. It is kept like `turned` and `finishes`: by a copy, a merge, a mirror (the ends of lying boards change sides), and dropped with the piece. Edges are named before any grain turn, so a turned piece keeps the same physical edges. Version 1 has no piece edges.
- The pieces of the unit have the board of their cabinet (fascia and fillers: the front board; the plinth front board: the carcass board), or one of their own: a fascia's, a filler's or a worktop's `material`, the plinth front's `base.material` on the cabinet it is named after (kept as the board moves, is cut or joined; the rear plinth board stays on the carcass board). `setUnitPieceBoard(design, id, boardId | undefined)` sets it and keeps the piece's finish; `unitPieceBoard` reads it. Version 1 has none for a fascia, a filler or a plinth.
- `thickness` is the piece's board's. Each kind of piece (`THICKNESS_KINDS`: side, top, bottom, upright, divider, shelf, back) can have its own, `Cabinet.thicknesses` over the profile's `construction.thicknesses` (`board-thickness.ts`). A thickness other than its board's takes the same panel at that thickness (`boardAt`: same supplier reference, else same generic type), or keeps its board with a blocking `no_board_at_thickness`; `thicknessesOf` lists the thicknesses on offer, `missingPanel` the generic panel to add. A divider or a shelf of a board of its own keeps its thickness. The geometry follows each kind: inner width from the sides and uprights, inner height from the bottom and top, overlay fronts from the board they cover (`carcassPiece` reads a resolved cabinet's). Version 1 has no thicknesses.
- `operations` counts holes, hinge cups and grooves per piece, for machine time.

## Rounded corners

A cabinet's twelve outer edges can be round, in three views: `corners` (from the front: the top or bottom into a side, corners.ts), `planCorners` (from above: a side into the front or back) and `sideCorners` (from the side: the top or bottom into the front or back), the last two in depth-corners.ts. Each has a radius and a method: `block` (solid, square inside up to about twice the board's thickness), `kerf` (the board itself, grooved and bent) or `bent` (a bought shell).

- A wall (a side, the top or the bottom) stops `radius` from the front or back, and its curved piece ends flush with that plane, `radius` from the wall's outer face. What lies across is cut round inside the curve. In the side view the sides themselves are cut round.
- Fronts start where the curve ends. A door or flap that hinges there gets a `hinge_post` behind it, at least 100 mm deep, which takes the hinge plates.
- Feet and plinth boards stay under the flat part of the bottom (`footInsets`), shelf pins on the flat part of the sides (`shelfPinHoles`), handles off a leaf's rounded corners (`placeHandle`), the back between the curves.
- What cannot follow is a blocking `corner_clash`: an upright, a divider, a drawer, a pull-out, a rail or a fixed shelf in the curve, a half-depth shelf its side cannot hold, a door narrower than the curve.
- `corner_unsupported` says why a corner stays square: `slope`, `column_sizes`, `no_top`, `overhang`, `removed`, `filler`, `skirting`, `thickness`, `closed`, `meets` (two views' curves at the same point of the cabinet) or `two_ways` (a kerf-bent board curved in two views).
