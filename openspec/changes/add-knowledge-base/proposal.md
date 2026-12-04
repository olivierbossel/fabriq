# Proposal

## Why

A workshop's best reference for a new quote is the work it has already done: what a similar sideboard cost, what was actually charged, how a drawing of that kind was read. Today that knowledge sits in PDF quotes, scans and spreadsheets outside timbr. The drawing intake reads every drawing cold, the user has no comparison beside a quote, supplier price lists are typed into the profile by hand, and the later calibration change has no set of past jobs with actual prices to compare the engine against.

## What Changes

- **Library of past jobs** (new "Library" section in the sidebar): each job has a title, customer, date, its source documents (stored in the app data folder, de-duplicated by SHA-256), an optional design, the engine's result at ingestion (parts summary, production cost and net price under the profile version used), the **actual price** charged and optionally the **actual cost**, notes, tags and a status (draft or reviewed). Stored in SQLite (migration 3) on the desktop and in localStorage + IndexedDB in the browser preview.
- **Ingestion**: drop or pick files (PDF quotes, scanned drawings, images, CSV/xlsx; glTF/GLB/STEP/OBJ 3D models stored as attachments only). Text is taken from PDFs with pdf.js and from CSV/xlsx; an AI extraction (`extraction` route for text, `drawing_intake` route for images and scanned pages) proposes the job's metadata, prices, dimensions and, when possible, a design, validated and repaired against the engine. A **review screen** (job fields, the design editor with the intake's guess marks, document preview) is required before a job becomes `reviewed`.
- **From a project or stored quote**: "Add to library" creates a draft job with the design, the engine result and the quote's price as a starting point for the actual price.
- **Price lists**: a supplier price list (PDF, CSV, xlsx) is read by the `extraction` route; its lines are matched to the profile's boards, edge bands and hardware (supplier reference, code, name) and shown as a list of price changes the user accepts line by line into the profile **draft**, never the published version.
- **Embeddings**: a new capability and task `embedding` in `@timbr/ai` (OpenAI-compatible `/embeddings` for OpenAI, Mistral, Ollama, LM Studio, llama.cpp; Google `batchEmbedContents`; Anthropic has no embeddings API, said in the interface) with a probe, routed in AI models like the other tasks.
- **Hybrid search**: structural similarity in the engine (outside dimensions, cabinet/column/section structure, boards) combined with vector similarity (sqlite-vec in the desktop app, cosine in TypeScript in the preview) by a documented weighted sum; structure and words alone when no embedding model is routed.
- **Uses**: a "Similar" tab in the project inspector (similar reviewed jobs, their actual price beside this quote's and the difference: informational only); a neutral price sanity note when the quote is far from comparable past jobs; optional few-shot examples (1–2 similar reviewed jobs as design JSON) in the drawing intake prompt, measured with the benchmark with and without; a calibration-set query (reviewed jobs with an actual price or cost) for `add-calibration`.

## Non-goals

- Parsing 3D geometry (glTF, STEP, OBJ): those files are stored and listed, never read; designs come from drawings, quotes or the editor.
- Images as few-shot examples: no probe tells whether a model accepts several images, so examples are text (design JSON and a short description).
- Retrieval setting or changing a price: similar jobs and the sanity note inform the user and the AI; every price still comes from the engine.
- Price list history or automatic publishing: accepted lines go into the profile draft; publishing stays the user's step in the profile editor.
- Sharing the library between machines, OCR outside the vision models, full-text search engines (FTS5), and re-ranking models.
- Calibration itself (change 15): only the query that feeds it.

## Capabilities

### New Capabilities
- `knowledge-base`: library of past jobs, documents, ingestion with AI extraction and review, hybrid search, similar jobs, price sanity note, calibration set, price list import into the profile draft.

### Modified Capabilities
- `ai-providers`: an `embedding` capability with its probe and an `embedding` task route.
- `drawing-intake`: optional few-shot examples from reviewed past jobs.
- `app-shell`: a Library section in the main navigation; a Similar tab in the project inspector.

## Impact

- `packages/ai`: `embeddings.ts` (requests and responses per wire format, probe), `extraction.ts` (job and price-list extraction with validation and repair), few-shot examples in `intake.ts`, tests.
- `packages/engine`: `similarity.ts` (design features and similarity), tests.
- `apps/desktop/src-tauri`: migration 3 (`library_jobs`, `library_files`, `library_embeddings`), stored files under `library/` in the app data folder, `sqlite-vec` (MIT/Apache-2.0, compiled in), `sha2` (MIT/Apache-2.0), library commands, cargo tests.
- `apps/desktop/src`: library store in the platform layer (Tauri and browser), document reading (pdf.js text, CSV, xlsx with `read-excel-file`, MIT, moved from dev to runtime dependencies), ranking, sanity check, price-list matching, Library screens, Similar tab, few-shot setting, translations in en, fr, de, it.
- `bench`: `--examples` option and a synthetic library of past jobs; results with and without examples.
- `docs/ROADMAP.md`: row `add-knowledge-base` marked Done.
