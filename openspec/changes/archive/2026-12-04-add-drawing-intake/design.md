# Design

## Where the pipeline lives
`packages/ai/src/intake.ts`, exported from `@timbr/ai`. `@timbr/ai` now depends on `@timbr/engine` (workspace) because validation and repair need the engine's `parseDesign`, `deriveParts` and coded `InputIssue`s. A separate package would only move one file; the dependency points the right way (AI uses the engine, never the reverse). The pipeline stays pure: it receives a `Transport`, never touches the network itself, and is tested with a fake transport.

`ProviderError` loses its TypeScript parameter property (`constructor(message, readonly status)`), which Node's type stripping cannot run. With that, the benchmark CLI runs the package sources with plain `node` (Node 22.18+/24 strip types by default), without a build step or `tsx`.

## Prompt
- **System prompt:** role (reads joinery drawings into a structured description, never prices or parts), the schema in words, conventions, answer format, rules for guessing.
- **User turn:** the image, then a short instruction; on repair, the previous answer and the engine's issues follow.

### Schema description: hand-written, guarded by tests
The JSON Schema export (`designJsonSchema()`) is precise but says nothing about meaning: that `width` is the outside width with the base, that sections run bottom to top, that an omitted width is shared. A model needs the meaning. So the description is hand-written next to the prompt, and two tests keep it honest:
1. the JSON Schema of the design is compared with a committed snapshot (`packages/ai/test/design-schema.json`); any schema change fails the test until the prompt is reviewed and the snapshot updated;
2. every property name in the JSON Schema must appear in the prompt.

### Conventions told to the model
- Units mm; numbers, not strings.
- Cabinet `width`, `height`, `depth`: outside dimensions, base (plinth) included, doors excluded. When the depth is not drawn, guess a usual value and list it as uncertain.
- `columns`: left to right as seen from the front, separated by full-height uprights.
- `sections`: **bottom to top** inside a column, separated by fixed shelves. This is the schema's order. The design editor lists sections top to bottom for display only and documents it ("Sections of column 1, top to bottom"); the stored order is bottom to top, so the prompt says bottom to top explicitly and shows an example.
- `width` of a column and `height` of a section are clear sizes between boards, optional: omit them when the drawing does not give them, so the engine shares the space.
- `kind`: `open`, `door` (`door`: `left`, `right`, `double`; hinge side seen from the front), `drawers` (`drawers` = count).
- `shelves`: adjustable shelves inside the section (0 when none are drawn).
- `carcassBoardId`, `frontBoardId`: omitted (workshop default) unless the drawing names one of the profile's boards, which the prompt lists.
- Cabinet `id`: `c1`, `c2`, … ; `name` from the drawing's title when present.

### Answer format
```json
{ "design": { "schemaVersion": 1, "cabinets": [ … ] },
  "notes": ["…"],
  "uncertain": ["cabinets.0.depth", "cabinets.0.columns.1.sections.0.drawers"] }
```
`notes` are short sentences for the person reviewing (what was unclear, what was assumed). `uncertain` lists the paths of values the model guessed or could not read clearly; values not listed count as read. Paths use the engine's issue notation (`cabinets.0.columns.1.width`) so they map onto editor fields directly; `cabinets[0].width` is normalised.

### Leniency on the answer
- An answer that is the design itself (`{ schemaVersion, cabinets }` at the top) is accepted as the design.
- A missing `schemaVersion` is set to the supported version (the model cannot know it otherwise; the prompt still asks for it).
- Anything else (top-level `price`, `parts`, unknown fields inside the design) is dropped: the design kept is the engine's parsed output, which strips unknown keys. Nothing from the answer other than `design`, `notes` and `uncertain` is used.
- Numbers written as strings are not coerced: the repair loop handles them, so the reported attempts reflect what the model really did.

## Validation and repair loop
A proposal is **accepted** when the engine derives parts from it with the workshop's profile without an input error, and without a `dimensions_overflow` message. Overflow (given widths or heights that do not fit) is a reading inconsistency the model can fix, so it is fed back like a schema issue. Other engine messages (a shelf that may sag, a door too wide) are facts about the furniture, not reading errors: they are shown on the review screen, not repaired.

Attempts:
1. Read: system + image + instruction.
2. Repair (at most `maxRepairs`, default 2): system + image + instruction + "Your previous answer" (the JSON as returned, or the raw text when it was not JSON) + the list of problems, one per line `path · code · message` + "Return the complete corrected JSON object".

Each repair sends the image again: the model is stateless across calls and some issues (a missing drawer count) can only be fixed by looking again.

The repair text lists the problems first, each with a short **fix hint** for the codes models get wrong most (`dimensions_overflow`: "clear sizes, remove them unless stated"; a missing `sections` or `columns` list; numbers as strings; unknown board; not JSON), then the previous answer. Repairs run at temperature **0.3** (the first reading at 0). Both came from the first run against `gemma3:12b`: with the bare issue list at temperature 0 it repeated the rejected answer word for word three times on all three synthetic drawings (0/3 accepted); with hints and 0.3, all three were accepted after one repair.

Outcomes (`IntakeResult`):
- `ok`: design (parsed), notes, uncertain paths (only paths that exist in the design are kept), attempts.
- `invalid`: still rejected after the last attempt; the last issues and attempts are returned and the screen lists them.
- `provider_error`: the request failed (unreachable, HTTP error); no retry, because repeating a failed request rarely helps and costs time on a local model.
- `cancelled`: the caller's `AbortSignal` fired. The transport cannot abort a request already sent; the pipeline stops waiting for it and ignores its answer.

A non-JSON answer counts as a failed attempt with the problem `not_json`, and is repaired like any other.

Each attempt records its raw text, duration and issues (for the benchmark report). `temperature` is 0 and `maxTokens` 4096 (reasoning models spend tokens before answering).

## Drawing files (desktop)
`lib/drawing-file.ts`:
- Accepted: `image/png`, `image/jpeg`, `image/webp`, `application/pdf` (by MIME type, or by extension when the type is empty, which happens with drag-and-drop on some systems).
- Images: decoded with `createImageBitmap`. When the long side exceeds **2000 px**, drawn into a canvas at the reduced size; else the original bytes are sent as is. Re-encoded PNG for PNG sources (line art stays sharp), JPEG 0.9 for JPEG and WebP sources (photos), on a white background.
- PDF: `pdfjs-dist` (Apache-2.0), loaded on demand so it is not in the start-up bundle; the worker is served by Vite as an asset. The chosen page (first by default; a page choice appears when the PDF has several) is rendered at the scale that makes its long side 2000 px, as PNG.
- 2000 px: large enough for dimension figures on an A3 scan to stay legible, small enough for local vision models (most resize to under 1600 px internally anyway) and for request size.
- The pure size rule (`fitWithin`) is unit-tested; decoding and rendering need a browser and are verified in the preview.

## Starting intake
**Read drawing** in the project top bar is a secondary button, always enabled, visible at every width. Below 1240px it uses a short label (Drawing, Plan, Zeichnung, Disegno) with the full purpose in its title: with the full label, Create quote was pushed out of a 960px top bar. It opens the intake screen of that project. If `resolveRoute(settings, "drawing_intake", hasKey)` is not ok, the screen says why in the interface language (the same reason texts as the AI models screen) and offers **Open AI models**, which switches the main section. A disabled button with a tooltip was rejected: a tooltip cannot hold a link and is not discoverable.

## Intake screen
One screen, four states, in the Projects section (`{ kind: "intake", id }`), with the project's frame (back link to the project, title):
1. **Pick:** drop zone covering the work area plus a "Choose a file" button (a hidden `<input type=file>`); for a PDF with several pages, a page choice; the chosen file is previewed. The provider and model in use are named. **Read drawing** is the primary button.
2. **Reading:** the drawing, "Reading the drawing · attempt 1 of 3", then "Correcting the reading · attempt 2 of 3" with the problems being corrected, elapsed seconds, and Cancel.
3. **Failed:** what happened (rejected after 3 attempts with the remaining problems in the interface language, provider error text, or cancelled), with Try again and Choose another file.
4. **Review — "Confirm these values":** see below.

Leaving the screen discards the proposal; nothing is stored before Apply or Create.

## Review screen
Layout follows the project screen: top bar, work area, bottom strip.
- **Top bar:** "‹ Discard" as the back link (back to the project, nothing stored; a separate Discard button duplicated it and did not fit 960px), title "Confirm these values", the count of values still to check ("3 to check"), then New project (secondary) and Apply to project (primary: the one primary button of this screen).
- **Work area**, two sheets from 960px: the **scan** (left, zoom and pan) and the **values** (right: the design editor on the proposal). From 1400px a third sheet shows the **engine's elevation** of the proposal; below 1400px the right sheet has a Values | Elevation switch (same pattern as Design | Parts list). The model's notes sit at the top of the values sheet.
- **Bottom strip:** the engine's result for the proposal: number of parts, checks (the status pill: amber or brick by engine level, as on the project screen), production cost and total including VAT for the first market and the pro channel (the project screen's defaults). When the edited proposal is invalid, one ink line replaces the amounts and Apply/Create are disabled.

### Guess mark
Uncertain values must stand out without borrowing the engine's alarm colours (amber, brick) or the forest accent (selection, go). The **guess mark**: the field's border turns **dashed Faint Ink**, and its label carries a small "guess" tag (11px, muted ink, 1px dashed border, 4px corners). Column toggles and section cards containing a guessed value show the same dashed border. Editing a field, or pressing **Confirm** on its tag, removes its mark. The top bar counts the marks left ("3 values to check"; "All values checked"). Apply is not blocked by remaining marks: the person decides; the count makes the state explicit.

Paths that name a whole column or section (`cabinets.0.columns.1`) mark the toggle or card; field paths mark the field. Marks are index paths: after a structural edit (add, remove, move), marks whose path no longer exists are dropped; a move can leave a mark on the element now at that index, which is accepted for this first version.

The tag's confirm control is a ✓ button (title and accessible name say "Confirm the guessed value: Depth"), so the tag fits beside a label in a 7rem field without wrapping; the label truncates when space is short.

### Actions
- **Apply to this project:** replaces the project's design with the proposal. When the project has quotes, an inline confirmation says that its N quotes keep their own design and prices, and asks to replace. Quotes are never changed (they are snapshots). Then the project opens with the new design.
- **Create new project from it:** a new project named after the file (without extension), with the current project's customer and a note naming the file and the model; then it opens.
- **Discard:** back to the project, nothing stored.

## Benchmark
`bench/` is a workspace package (`@timbr/bench`), not part of the app bundle. Dependencies: `pdfjs-dist` (Apache-2.0) and `@napi-rs/canvas` (MIT) to render PDF pages and downscale images exactly like the app (same 2000 px rule).

- Folder convention: `bench/drawings/<name>.(png|jpg|jpeg|webp|pdf)` and `bench/drawings/<name>.expected.json` (an expected `DesignInput`). Real drawings are added the same way.
- CLI: `pnpm bench:intake --provider ollama --model gemma3:12b [--base-url …] [--only name] [--out bench/results]`, or `BENCH_PROVIDER`, `BENCH_MODEL`, `BENCH_BASE_URL`, `BENCH_API_KEY` env vars. Requests go through `fetch` (Node), keys from the env var only.
- Scoring, per drawing, on the **resolved** geometry (the engine resolves automatic sizes in both designs, so "omitted width" and "the same width written out" score the same):
  - dimensions: cabinet width, height, depth, every column width and section height; correct within **max(5 mm, 1 %)**;
  - structure: cabinet count, column count per cabinet, section count per column; section kind, door type, drawer count, shelf count (exact);
  - fields only score where the structure matches (a missing column scores its fields as wrong);
  - engine outcome: parts list identical (role, board, length, width, quantity per line), and the share of expected part lines found;
  - attempts used and time.
- Report: `bench/results/<provider>-<model>.md` and `.json` with per-drawing and overall field accuracy.

### Synthetic seeds
Three drawings generated by `bench/synthetic/generate.mjs` from known designs: an SVG joinery drawing (front elevation with dimension chains, side view for the depth, title block), rasterised with headless Chrome (PNG) or printed to PDF. They are clean and synthetic; the README says so, and they are no evidence of accuracy on real scans.

## Accessibility
The drop zone is also a button; the file input has a label. Progress is a live region. The scan viewer has buttons for zoom in, out and fit besides wheel and drag. Guess tags are text, not colour only.

## Benchmark results (synthetic seeds, local `gemma3:12b`)
Run on 3 synthetic drawings (`bench/results/ollama-gemma3_12b.md`): 2 of 3 accepted by the engine (the wardrobe was still rejected after 2 repairs, its column widths overflowing), **19 of 73 fields right (26 %)**: dimensions 41 %, structure 16 %, no parts list identical. Outside dimensions were right on every accepted drawing; structure (door vs drawers, drawer counts, column count, shelves behind doors) is where the model fails. An earlier run of the same setup gave 3/3 accepted and 22 % of fields; before the repair hints and the warmer repairs, 0/3 were accepted. This is low and expected for a 12B local model on drawings it was not tuned for; it confirms that the review screen, with its guess marks and live engine result, is the safeguard, and gives a baseline for comparing models on the workshop's real drawings.
