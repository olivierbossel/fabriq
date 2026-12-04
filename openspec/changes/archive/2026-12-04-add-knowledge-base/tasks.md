# Tasks

## 1. AI: embeddings, document extraction, intake examples

- [x] 1.1 `embedding` capability and task; `embed` with requests and responses per wire format (OpenAI-compatible, Google, Anthropic refused); embedding probe; tests per provider
- [x] 1.2 Job extraction (`runJobExtraction`): prompt, lenient schema, engine validation of the design, repair loop, design dropped with its problems when never valid; price-list extraction (`runPriceListExtraction`); tests with a fake transport (valid, repaired, invalid)
- [x] 1.3 Few-shot examples in `runIntake` / `intakeSystemPrompt`; tests
- [x] 1.4 Commit: `feat(ai): embeddings, document extraction and intake examples`

## 2. Engine: structural similarity

- [x] 2.1 `designFeatures` and `designSimilarity` (dimensions, structure, boards, weighted score); tests
- [x] 2.2 Commit: `feat(engine): structural similarity of designs`

## 3. Library storage

- [x] 3.1 Migration 3 (`library_jobs`, `library_files`, `library_embeddings`), content-addressed files with SHA-256 de-duplication, sqlite-vec vector search (Rust cosine without the `vec` feature), calibration set, Tauri commands; cargo tests
- [x] 3.2 `LibraryStore` in the platform layer: Tauri commands; browser store over localStorage and IndexedDB (in-memory blobs in tests); vitest
- [x] 3.3 Commit: `feat(desktop): library storage for past jobs, documents and vectors`

## 4. Library section: ingestion, review and search

- [x] 4.1 Document reading (pdf.js text and scanned-page detection, CSV, xlsx, 3D attachments), job text and hash, engine result of a job, hybrid ranking and search, indexing; vitest (ranking deterministic)
- [x] 4.2 Library list (search, filters, drop area), job screen (documents preview, details with guesses, design editor, Mark as reviewed / Back to draft, delete), extraction flow with progress and failures; sidebar item and palette entry; price list import screen (reading, extraction, matching and unit conversion, line-by-line accept into the profile draft; vitest for matching and the draft diff)
- [x] 4.3 Embedding route and few-shot setting in AI models (Anthropic note); translations en, fr, de, it
- [x] 4.4 Commit: `feat(desktop): library of past jobs with ingestion, review, hybrid search and price lists`

## 5. Uses: similar jobs, sanity note, intake examples, add to library, price lists

- [x] 5.1 Similar tab in the project inspector and the neutral price sanity note; vitest for the sanity check
- [x] 5.2 Add to library from a stored quote and from the project; intake examples picked from the library when the setting is on
- [x] 5.3 Price list import: done with group 4 (the Library section's top bar opens it)
- [x] 5.4 Translations; verify in the browser preview with Ollama (`gemma3:12b`, `bge-m3`) and synthetic jobs: light/dark, en/fr, 960/1280/1600
- [x] 5.5 Commit: `feat(desktop): similar past jobs, price sanity note and intake examples`

## 6. Benchmark with and without examples

- [x] 6.1 `--examples` and `--embed-model` options, synthetic library in `bench/library/`, runs with and without examples, honest reading in `bench/README.md`
- [x] 6.2 Commit: `feat(bench): drawing intake with examples from past jobs`
