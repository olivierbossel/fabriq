# Design

## The library is data about past work, not a pricing source
Every job in the library is a record of something the workshop did: documents, an optional design, what the engine said about that design when it was added, and what was really charged (and, when known, what it really cost). Nothing in the library feeds the engine. Similar jobs, the price sanity note and few-shot examples only inform the user and the model; quotes are still `createQuote(design, profile)`.

## Storage (migration 3)

| Table | Columns |
|---|---|
| `library_jobs` | `id` PK, `title`, `customer`, `job_date` (YYYY-MM-DD or empty), `status` (`draft` \| `reviewed`, CHECK), `design` (JSON or NULL), `engine` (JSON or NULL), `actual_price`, `actual_cost` (REAL or NULL), `currency`, `notes`, `tags` (JSON array), `extraction` (JSON or NULL), `source_project_id`, `source_quote_id`, `created_at`, `updated_at` |
| `library_files` | `id` PK, `job_id` → jobs ON DELETE CASCADE, `name`, `media_type`, `size`, `sha256` UNIQUE, `kind` (`quote` \| `drawing` \| `price_list` \| `model` \| `other`), `text` (extracted text or NULL), `created_at` |
| `library_embeddings` | (`job_id` → jobs ON DELETE CASCADE, `model`) PK, `dims`, `vector` (BLOB, little-endian f32), `text_hash` |

Files are written to `<app data>/library/<sha256>` (content-addressed; the name and type live in the row). The SHA-256 is computed in Rust (`sha2`) from the bytes sent as the raw IPC body (same pattern as `export_save`). `sha256` is UNIQUE across the library: adding a file that is already stored returns `{ duplicate: { jobId, jobTitle } }` instead of a second copy, and the interface says which job has it. Deleting a job deletes its rows (cascade) and then its files from disk.

Commands: `library_list`, `library_get`, `library_create`, `library_update`, `library_delete`, `library_file_add` (raw body, headers `x-job-id`, `x-file-name`, `x-media-type`, `x-kind`), `library_file_read` (returns raw bytes), `library_file_text`, `library_file_remove`, `library_embedding_set`, `library_embedding_hashes`, `library_vector_search`, `library_calibration_set`.

The browser preview implements the same `LibraryStore`: jobs and file rows in one localStorage document (`timbr.library`), file bytes in IndexedDB (`timbr-library`, one object store keyed by hash) behind a small `BlobStore` interface (an in-memory one in the tests). SHA-256 via `crypto.subtle`.

## Vectors: sqlite-vec, compiled in
`sqlite-vec` (MIT/Apache-2.0) is the `sqlite-vec` crate, which compiles the extension's single C file with `cc` and links it statically; it is registered with `sqlite3_auto_extension` before the connection opens. There is no loadable library to ship, so Windows and Linux builds need only the C compiler Tauri already requires (MSVC, gcc/clang). Built and tested here on macOS (Apple silicon); Windows and Linux are not built in this change. Vectors are stored as BLOBs in an ordinary table and ranked with `vec_distance_cosine(vector, ?)` in SQL: brute force over a workshop's few thousand jobs is a few milliseconds and needs no `vec0` virtual table to keep in sync. If the C build ever fails on a platform, the cargo feature `vec` (default on) can be turned off: the same query then runs with a cosine computed in Rust (`--no-default-features`, also covered by `cargo test`). The browser preview computes the cosine in TypeScript.

One vector per job and model: switching the embedding model leaves old vectors in place and indexes jobs again for the new model. `text_hash` (FNV-1a of the embedded text) tells when a job changed and needs a new vector.

## Embeddings in `@timbr/ai`
Capability `embedding`, task `embedding: ["embedding"]`.

| Wire | Request | Response |
|---|---|---|
| OpenAI-compatible (OpenAI, Mistral, Ollama, LM Studio, llama.cpp, custom) | `POST {base}/embeddings` `{ model, input: string[] }` | `data[].embedding`, ordered by `index` |
| Google | `POST {base}/models/{model}:batchEmbedContents` `{ requests: [{ model: "models/{model}", content: { parts: [{ text }] } }] }` | `embeddings[].values` |
| Anthropic | none: `embed` throws `ProviderError` with code `no_embeddings` and no request is sent | |

The probe embeds two short texts and passes when both vectors have the same length (> 0) and finite numbers. Checking a model now runs the four probes (text, JSON, vision, embedding); an embedding-only model such as `bge-m3` fails the first three and passes the fourth, a chat model usually the opposite. The AI models screen shows "Anthropic has no embeddings API" under the embedding route when an Anthropic provider is chosen. The embedding route is optional: without it the library works with structure and words.

## Structural similarity (engine)
`designFeatures(design, profile?)` → cabinet count, total width (sum), height and depth (max), column, door-leaf (double = 2), drawer, open-section and shelf counts, and the set of carcass and front boards (profile defaults filled in when a profile is given). `designSimilarity(a, b)` → `{ score, dimensions, structure, boards }` in 0..1:

- dimensions: mean over width, height, depth of `max(0, 1 − 2·|a−b| / max(a, b))` (50 % apart scores 0);
- structure: mean of `1 − |a−b| / max(a, b)` over cabinets, columns, door leaves, drawers, open sections, shelves (both 0 → 1);
- boards: Jaccard index of the board sets;
- score = 0.45·dimensions + 0.40·structure + 0.15·boards.

Pure, deterministic, tested.

## Hybrid ranking (app)
For a job and a query: `s` = structural score (both have a design), `v` = vector similarity `1 − cosine distance` (both have a vector for the routed model), `w` = word score (share of query words found in title, customer, notes, tags, file names; library search only).

- Similar to a project: `0.6·s + 0.4·v` when both exist, else whichever exists; a job with neither is not a candidate. Reviewed jobs only. Shown when the score ≥ 0.5, best five.
- Library search box: empty query → all jobs by date; otherwise `0.5·w + 0.5·v` (or `w` alone without vectors), keeping jobs with `w > 0` or `v ≥ 0.55`.

Vector search first indexes the jobs that have no vector (or an outdated one) for the routed model, once per change of the library, so the Similar tab and intake examples work even before the Library list was opened.

Measured with `bge-m3` on the five synthetic jobs: a query that names the furniture ("wardrobe", "low cabinet for the television", "shelves for books") scores 0.62–0.64 with the right job and 0.43–0.52 with the others, so 0.55 separates them; a paraphrase ("cupboard to hang clothes") scored 0.49 with the wardrobe and 0.52 with the lowboard, i.e. the model missed it and the search showed nothing. Job texts are templated (title, customer, tags, design summary, notes), which pushes similarities between jobs up (0.9 between any two synthetic jobs): meaning separates jobs much less than structure does, which is why structure weighs 0.6 in the hybrid score.

Weights and thresholds are constants in `lib/library/rank.ts`, documented there; the tests pin the ordering of a small fixed set. Without an embedding model, similar jobs are found by structure only and the search box by words only; the screens say so.

## Price sanity note
Comparable jobs = similar jobs (score ≥ 0.6, structure required) with an actual price in the quote's currency; at least two. Prices are compared per m² of front area (sum of width × height of the cabinets): expected = median(actual price / front area) × this front area, deviation = net / expected − 1. When |deviation| ≥ 25 % the inspector shows one neutral line under the price ("31 % above 3 similar past jobs, by front area") that opens the Similar tab. Neutral ink, an info icon: it is not an engine message, so no amber or brick, and it never blocks a quote.

## Ingestion
1. Files are dropped or picked on the Library list (or on a job). A draft job is created at once (title = first file's name) and the files are stored, so nothing is lost if reading fails.
2. Each file is read in the interface: PDF text with pdf.js (`getTextContent`; a page with fewer than 40 characters counts as scanned), CSV as text (UTF-8, Latin-1 when UTF-8 fails), xlsx with `read-excel-file` (rows as `;`-separated lines), images as images, scanned PDF pages rendered as images (first page, like drawing intake). glTF/GLB/STEP/STP/OBJ are stored with kind `model` and not read. The text is stored with the file (at most 200 000 characters).
3. Extraction: text only → the `extraction` route; an image (drawing, scan) → the `drawing_intake` route (vision), with the text alongside. One prompt asks for one JSON object: document kind, title, customer, date, currency, net and gross price, cost, outside dimensions, a design when the document describes the furniture well enough, notes and uncertain field paths. Validation: a lenient zod schema (numbers given as strings with `'` or `,` separators are accepted), the design through `validateProposal` (engine). Problems go back to the model like in drawing intake (two repairs by default). When the metadata is valid but the design never is, the result keeps the metadata, drops the design and lists the design's problems for the reviewer.
4. Review: the job screen shows the documents (image/PDF preview, text excerpt, or a 3D attachment card), the job's fields with uncertain ones marked as guesses (dashed, "guess" tag, confirm), and the design editor with the same guess marks as drawing intake. "Mark as reviewed" (primary) is refused while guesses remain unconfirmed; it stores the engine result for the design under the published profile and indexes the job. A reviewed job can be edited and goes back to draft only by an explicit "Back to draft".

Actual price is the net price excluding VAT in the job's currency; the extraction prefers the net amount and fills it from gross ÷ (1 + VAT of the matching market) only when only a gross amount is found, marking it uncertain.

## Add to library
From a stored quote (Quotes tab, a row's icon action): a draft job with title = project name, customer, date = quote date, the design, the engine result of that quote, actual price prefilled with the quote's net and marked as a guess (the price actually charged is the user's to confirm), and `source_project_id` / `source_quote_id`. From the live project (top bar icon "Add to library"): the same without date and without actual price (nothing is guessed; the notes ask for the price). A toast offers "Open in library".

## Few-shot examples in drawing intake
Setting `intakeExamples` (default off) in the AI settings, shown on the drawing intake route card. When on, before reading a drawing the app picks up to two reviewed jobs with a design: vector search (similarity ≥ 0.55) with the query "project name, customer, notes, file name" when an embedding route is usable, else word overlap; no match → no examples. The review's model notes say which jobs were shown ("Examples shown to the model: …") or that none matched. `runIntake({ examples })` adds them to the system prompt as "Examples of furniture this workshop has built (read and checked by a person)", each with a one-line description and its design JSON, before the answer format. Images of past drawings are not sent (see non-goals). The benchmark gained `--examples <dir>` (synthetic past jobs in `bench/library/`, different from the bench drawings) and `--embed-model`; results with and without are in `bench/README.md`.

## Price lists into the profile draft
Price lists are not jobs: "Import price list" on the Library opens a screen that reads the file (PDF text, CSV, xlsx), keeps the header and the lines that mention a code, supplier reference or name word of the profile's boards, edge bands or hardware (all lines when the list is short), and asks the `extraction` route for `{ supplier, currency, items: [{ ref, name, category, thickness, price, unit, packSize }] }`. Matching is deterministic (`lib/library/price-list.ts`): supplier reference or code (normalised: case, spaces, punctuation), with thickness when both have one (W1000 ST9 exists at 16 and 19 mm), then exact normalised name. Units: board `sheet` or `m2` (× sheet area), edge band `m`, hardware `piece`, `pair` (= one item when the profile's item is a pair, else half) and `pack` (÷ pack size). Another currency than the profile's cost currency is not converted: those lines are listed as skipped. Each change is a row "Board W1000-19 · sheet price CHF 78.00 → CHF 81.50 (+4.5 %)" with a checkbox; "Add to profile draft" writes the checked ones into the draft (creating it from the published version when there is none) and offers to open the profile editor, where the Changes view shows them. The published version is never touched.

## Interface
- Sidebar: Library (icon `Library`) between Projects and Company profile.
- Library list: top bar with "Import price list" (outline) and "Add past job" (primary). A panel with the search box, Status, Tag and Date selects, the search mode line ("Words and meaning (bge-m3:latest) · 5 of 5 indexed" or "Words only: no embedding model is set for the task Embeddings"), and a table: title (with tags), customer, date, size (W × H × D), actual price, status. The whole work area accepts dropped files. Empty state explains what the library is for.
- Job screen: top bar with status pill (Draft · 2 to check / Reviewed), Delete (icon, AlertDialog), "Read documents" / "Read again" (outline, drafts only) and "Mark as reviewed" / "Back to draft". On the left a row of buttons, one per document plus "Design" (the elevation of the job's design), above the preview (PDF pages and images in the zoomable scan viewer with a page select, spreadsheets and CSV as the stored text, 3D files as an attachment card). A side panel with tabs Details | Design | Similar; footer "Engine today": production cost and net with the published profile, the actual price and the difference in %, and the date and profile version stored at review. Fields are saved as they are typed (0.5 s). A document's kind is set when it is added (PDF quote, image drawing, 3D model, other); there is no control to change it, since nothing depends on it yet.
- Project inspector: new tab "Similar" with the similar reviewed jobs (title, customer, date, size, score with its structure/meaning parts, actual price, difference with this quote's net in %). While the inspector is narrower than 500 px (960–1280 px windows) the tab shows the library icon instead of its label (label in the tooltip and for screen readers) and the tabs' padding is tighter, so five tabs fit in German and Italian. Informational text: "Past jobs inform; the engine sets the price."

## Dependencies
- `sqlite-vec` 0.1.9 (MIT OR Apache-2.0), Rust, compiled C.
- `sha2` 0.10 (MIT OR Apache-2.0), Rust.
- `read-excel-file` (MIT) moved from devDependencies to dependencies; loaded on demand.
- pdf.js (Apache-2.0) already in the app.

## Results and verification
- Bench, `gemma3:12b` on Ollama, three synthetic drawings, one run each way: without examples 2/3 accepted, 12/73 fields (16 %); with examples picked by `bge-m3` 3/3 accepted, 24/73 (33 %). Sideboard 8 → 16 of 22, wardrobe rejected → accepted (4/20), wall unit unchanged (no example matched). Single runs with large run-to-run variance; details and caveats in `bench/README.md`. The setting stays off by default.
- Browser preview against the local Ollama: `gemma3:12b` passed the text, JSON and vision probes, `bge-m3:latest` the embedding probe. Five synthetic past jobs (`bench/library/`) were indexed (5 of 5) and found by meaning ("low cabinet for the television" → the lowboard); a synthetic PDF quote was read by `gemma3:12b` in one attempt into title, customer, date, net price and a design the engine accepted; drawing intake showed two sideboards as examples; the sanity note appeared for a sideboard quote on the b2c channel (36 % above two similar jobs).
- sqlite-vec was built and tested on macOS only; Windows and Linux builds are not verified (the `vec` feature can be turned off there: Rust cosine over the BLOBs).

