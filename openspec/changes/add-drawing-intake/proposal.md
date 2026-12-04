# Proposal

## Why

A workshop's work starts from a customer's drawing: a scan, a photo or a PDF. Today every value of the design has to be typed into the design editor by hand. The AI providers, the task routing and the design editor are in place; what is missing is the step that reads a drawing into a design and lets a person confirm it. The principle stays: **the AI proposes, the engine decides**. The model only produces a design description (`DesignInput`); the engine validates it and computes every part and price.

The pilot workshop will supply 10 to 20 real drawings with the parts lists they produced. We need a harness ready to measure how well a model reads them, so that model choices are made on numbers, not impressions.

## What Changes

- **Intake pipeline** in `@timbr/ai` (`intake.ts`), pure and tested with a fake transport:
  - a system and user prompt that describe the design schema precisely (units mm, outside dimensions, columns left to right, sections bottom to top, automatic sizes), the workshop's boards, and the answer format `{ design, notes, uncertain }`, where `uncertain` lists the field paths the model guessed rather than read;
  - validation of the proposal by the engine (schema, design checks, boards of the profile, given sizes that overflow the cabinet);
  - a **repair loop**: the engine's issues (path, code, message) go back to the model, at most 2 repairs (3 attempts), then a clear failure;
  - progress per attempt and cancellation;
  - anything else the model returns (a price, a parts list, unknown fields) is dropped.
- **Drawing files** in the desktop app: PNG, JPEG, WebP and PDF (a chosen page rendered with `pdfjs-dist`, Apache-2.0); large scans downscaled to 2000 px on the long side before sending. Picked with a file input or dropped on the screen.
- **Read drawing** in the project top bar becomes live (secondary button; Create quote stays the only primary). It opens the intake screen, which explains why when no usable `drawing_intake` model is set (translated route reason) and links to AI models.
- **Review screen "Confirm these values"**: the drawing (zoom and pan) beside the proposed values in the design editor, guessed values marked until confirmed or edited, the model's notes, the engine's live result for the proposal (elevation, parts count, checks, price), and the actions Apply to this project (replaces the design, with a confirmation when the project has quotes; quotes never change), Create new project from it, Discard.
- **Benchmark harness**: `bench/drawings/<name>.(png|jpg|jpeg|webp|pdf)` with `<name>.expected.json`; `pnpm bench:intake --provider … --model …` scores per field (dimensions within a tolerance, structure, kinds, doors, drawers, shelves) and the engine outcome (same parts list), and writes a Markdown and JSON report. Seeded with 3 synthetic drawings, clearly labelled, and one honest run against local `gemma3:12b`.

## Non-goals

- Several drawings or pages read together, or one drawing holding several unrelated pieces of furniture beyond what the schema describes.
- Reading materials, hardware brands, edge banding or prices from the drawing: the workshop's profile decides those.
- Few-shot examples from past jobs (change `add-knowledge-base`).
- Fine-tuning or model training; cloud upload of drawings beyond the request to the chosen provider.
- Real reference drawings: the workshop supplies them later; only the harness and synthetic seeds ship now.
- Streaming partial answers, or OCR outside the model.

## Capabilities

### New Capabilities
- `drawing-intake`: reading a drawing into a design proposal with engine validation and repair, the review screen, applying the result to a project, and the benchmark harness.

### Modified Capabilities
- `design-editor`: the editor can mark fields as guessed (used by the review screen).

## Impact

- `packages/ai`: depends on `@timbr/engine` (workspace); new `intake.ts` and tests; `ProviderError` without a TypeScript parameter property so plain Node can run the package source (benchmark CLI).
- `apps/desktop`: `pdfjs-dist` dependency; `lib/drawing-file.ts` (load, PDF page, downscale), `lib/intake-run.ts` wiring, `IntakeScreen` (pick, progress, failure, review), `ScanViewer`, editor marks, Read drawing button, navigation to AI models, translations in en, fr, de, it; DESIGN.md (guess mark, scan viewer, intake screen).
- `bench/`: new workspace package `@timbr/bench` (`pdfjs-dist`, `@napi-rs/canvas`, MIT), synthetic drawings and their generator, results; root script `bench:intake`.
- `docs/ROADMAP.md`: `add-drawing-intake` marked Done at archive.
