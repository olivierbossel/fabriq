## Context

Pricing is out of the interface for now (re-scope of December 2026, plan step 2.1). The engine's pipeline was `deriveParts` → `layoutParts` → `createQuote` (nesting, cost, price), and the interface called `createQuote` on every edit (`lib/evaluate.ts`). Every export took a `Quote`, and the cut list took board and band names, edging metres and sheet counts from the quote's cost lines. The project screen also had a stored-quote mode (read-only snapshot, Quotes tab) and the library compared engine prices with past jobs.

## Goals / Non-Goals

**Goals:**
- The interface shows what is built (parts, layout, cutting plan, checks) and never a price, market, channel or quote.
- Every fabrication export keeps working from one engine type that carries no money.
- Engine pricing, stored quotes and the screens that only make sense with pricing stay in the code, ready to come back.

**Non-Goals:**
- Changing engine pricing or the database; deleting stored quotes.
- Redesigning the library or the profile editor.

## Decisions

### `Build` lives in the engine
`createBuild(design, profile, { nesting })` returns `{ engineVersion, profileId, profileVersion, cabinets, parts, hardware, messages, manufacturable, layout, nesting? }`. It is pure like `createQuote` and uses the same nesting contract: computed here by default, from a resolver (the app's worker) when given (`null` while not computed, a plan for another input never used), or left out with `nesting: false` (drawing intake and library jobs, which show no sheets). Unlike a quote it is not frozen and has no timestamp: it is a live result, not a record.
- `boardUse(build, profile)` gives per board the pieces, net m², sheets and usage, from the cutting plan when it is there and from the area estimate otherwise (`estimated`). It uses the plan whatever the profile's material mode, because the plan is the fabrication truth; the mode only matters for costing.
- `edgeUse(parts, profile)` gives per band the edge count and metres.
- Both repeat the cost code's formulas without money; tests check that they equal the material and edging cost lines, so the two cannot drift silently.
- Alternative considered: keep `createQuote` and hide its money. Rejected: every edit would still need a market and channel, and exports would keep reading cost lines.

### Exports read `Build` and the profile
- Cut list: names from the profile (the stored-quote case, which needed the "priced with" version and the cost-line labels, is gone); edging and board tables from `edgeUse` and `boardUse`. While the plan is computed, the board table holds the area estimate.
- CAD: `CadBuild = Pick<Build, "cabinets" | "parts"> & { layout? }`; the build's own layout is used when present.
- Machining: `MachiningSource.build`.
- Cutting-plan PDF: `build: { parts, nesting }`; the subtitle is always "Current design"; the date printed is the export date.
- `exportName(project, what, extension)`: no quote number any more.

### Project screen
- The inspector keeps its header and tabs: Parts, Design, Checks, Similar. The Quotes tab and the cost summary are deleted (not hidden): they were the only users of `QuoteList`, `CostSummary`, `CreateQuote`, `SanityNote` and `QuotePdfDialog`, which are removed.
- **Balance without the price footer:** the inspector ends with one quiet line of build figures — pieces, sheets (≈ while the plan is computed), metres of edge banding — and the engine version on the right when there is room. It replaces the old footer's weight and engine line, stays one line tall (about 45 px) so the parts table and the editor keep their height, uses no primary colour, and stays visible while editing so width changes show their effect on sheets and edging. The screen has no primary button now; Edit stays the highlighted tool.
- The canvas, the 3D view (from `build.layout`, no separate `layoutParts` call) and the Sheets view are unchanged; the Sheets view keeps the last plan dimmed while a new one is computed.
- Add to library from the project stores the design without an engine price (`quote: null`); the engine result is recorded when the job is marked reviewed, as before.

### Similar tab kept, without prices
Similar jobs stay useful without prices: they open past jobs with comparable structure and sizes, their documents and drawings, which helps the workshop reuse earlier designs and will help the drawing-to-3D step. The tab shows the title, score, customer, date and size; the job's charged price, the difference with the quote and the "other currency" note are removed on the project screen (`SimilarList prices={false}`). The library's own job screen still shows past prices (see below). The price sanity note is removed.

### What is hidden, behind `PRICING_UI`
`lib/features.ts` exports `PRICING_UI = false`. It hides, without deleting code:
- **Company profile:** the Pricing section (cost currency, fixed costs, sales channels, material costing mode and offcut credit, minimum offcut sizes) and the Markets section; the money fields of machines (hourly rate), boards (sheet price, whole-sheet charging), edge bands (price per metre) and hardware (unit price); the Workshop section's payment and quote-document groups and the contact group's "printed on quotes" hint; the live impact panel (production cost, net and total per market and channel). A saved session pointing at Pricing or Markets opens Workshop. The minimum offcut sizes only shape the cutting plan's offcuts; they are hidden with the Pricing section for now and keep their published values. Machine times, mounting times, waste factor and density stay visible: they are workshop facts, not money.
- **Library:** the Calibration view and the price list import. Calibration compares the engine's cost and price with what jobs actually cost and sold for, and its suggestions change rates, prices and channel coefficients: it only makes sense with pricing. The price list import only writes prices into the profile. Both entries (Library top bar, command palette) are hidden, and their views fall back to the list.
- Kept visible in the library: the list's "Actual price" column and the job's price and cost fields. They are recorded facts of past jobs that the user typed or extracted, not engine prices, and calibration needs them when it comes back. The job screen's engine footer no longer shows production cost, engine net price or the difference: it shows the parts count.
- Problems in hidden profile fields (for example from an imported file) still block publishing; the editor cannot show them while the sections are hidden. Accepted: the sample and existing profiles are valid, and imports are checked when they are made.

### Dormant code
Kept unused, with its tests: the engine's `createQuote`, `computeCost`, `computePrice`, calibration; `lib/evaluate.ts` `evaluateQuote` (the library's engine record and the hidden impact panel); `lib/quote-pdf.ts`, `lib/qrbill.ts`, `lib/priced-with.ts`; the project store's quote functions and the SQLite quote tables; `addQuoteToLibrary`. The interface no longer creates quotes, so no new quote is stored.

### Session and navigation
`ProjectsView` loses `quote`; `InspectorTab` loses `quotes`. A session saved on a stored quote reopens its project; a saved Quotes tab falls back to Parts. The schema keeps its version (1): the old values are mapped or caught field by field.

### Drawing intake
The review footer keeps the parts count and the checks badge and drops cost and total. Applying a proposal no longer asks for confirmation when the project has quotes: stored quotes are snapshots that never change, and the interface no longer shows them.

### Specs
Interface requirements are REMOVED (quote history, read-only stored quote, quote PDF preview, price sanity note, cut list from a stored quote) or MODIFIED (project preview, editor, storage list, exports, library, calibration view, profile editor, impact panel, session, intake). `quote-pricing` and `quote-costing` have no interface requirement and keep theirs unchanged; `quote-document` keeps its generator requirements.

## Risks / Trade-offs

- [Cost and build figures drift apart] → tests compare `boardUse` and `edgeUse` with the cost lines in area and optimised modes.
- [Stored quotes become invisible] → they stay in the database untouched; the store keeps its read functions; deleting a project still deletes its quotes, and the delete dialog no longer counts them.
- [Hidden settings keep old values] → by design: when pricing returns, the published values are where they were.

## Licences

No new dependency.
