# knowledge-base Specification

## Purpose
Keeps a local library of the workshop's past jobs, ingested from documents with AI and reviewed by the user, and searches it by structure and meaning to inform drawing intake and quotes, without ever setting a price.

## Requirements

### Requirement: Library of past jobs
The application SHALL keep a local library of past jobs. Each job SHALL have a title, an optional customer and date, its source documents, an optional design, the engine's result at ingestion (part count, production cost and net price with the engine and profile versions used), the actual price charged (net, excluding VAT) and optionally the actual cost, a currency, notes, tags and a status `draft` or `reviewed`. The desktop app SHALL store jobs in SQLite and documents as files in the app data folder; the browser preview SHALL keep the same data in the browser.

#### Scenario: Job stored and listed
- **WHEN** the user creates a job "Sideboard Muller" with an actual price of CHF 3 400 and tags "sideboard", "oak"
- **THEN** it is listed in the library as a draft with its price and tags, and is still there after restarting the app

#### Scenario: Deleting a job
- **WHEN** the user deletes a job and confirms
- **THEN** the job, its document rows and its stored files are removed

### Requirement: Stored documents without duplicates
Documents added to a job SHALL be stored with their name, type, size and SHA-256 hash. A document whose hash is already in the library SHALL NOT be stored again; the user SHALL be told which job already has it. PDF, PNG, JPEG, WebP, CSV, xlsx, glTF, GLB, STEP and OBJ files SHALL be accepted; 3D model files SHALL be stored as attachments without reading their geometry.

#### Scenario: Same file twice
- **WHEN** the user drops a PDF that is already a document of job "Wardrobe Rossi"
- **THEN** no second copy is stored and the screen says the file is already in "Wardrobe Rossi"

#### Scenario: 3D model kept as attachment
- **WHEN** the user adds `cabinet.step` to a job
- **THEN** the file is stored and listed as a 3D model, and no extraction is attempted for it

### Requirement: Ingestion with AI extraction
Adding files SHALL create a draft job at once and store the files. The application SHALL extract text from PDFs (pdf.js), CSV and xlsx files, and SHALL send text to the `extraction` route, or images and scanned pages to the `drawing_intake` route, asking for the job's metadata, prices, dimensions and, when possible, a design. The answer SHALL be validated (schema and engine); problems SHALL be sent back for a corrected answer a limited number of times. Values the model marks as uncertain SHALL be marked as guesses for the reviewer. When the metadata is valid but the design is never accepted by the engine, the metadata SHALL be kept and the design dropped with its problems shown.

#### Scenario: Quote PDF with text
- **WHEN** the user drops a PDF quote with a text layer and the extraction route is usable
- **THEN** the job's title, customer, date and actual price are proposed from the text, and its uncertain values are marked as guesses

#### Scenario: Repaired answer
- **WHEN** the first answer has a design whose column widths do not fit and the second answer fixes them
- **THEN** the extraction succeeds after two attempts with the second design

#### Scenario: Design never valid
- **WHEN** every answer has valid metadata but a design the engine rejects
- **THEN** the job keeps the metadata, has no design, and the review lists the design's problems

#### Scenario: No usable route
- **WHEN** no extraction or vision route is usable
- **THEN** the job is created with its documents and the user can fill it in by hand, with a link to AI models

### Requirement: Review before a job is used
A job SHALL become `reviewed` only by the user's action on the review screen, which SHALL show the documents, the job's fields and the design editor with the guesses marked as in drawing intake. Marking as reviewed SHALL be refused while guesses remain unconfirmed. Marking as reviewed SHALL store the engine's result for the job's design under the published profile. Only reviewed jobs SHALL be used for similar jobs, the price sanity note, intake examples and the calibration set.

#### Scenario: Guesses block review
- **WHEN** a draft job still has two unconfirmed guesses
- **THEN** "Mark as reviewed" is not available and says that two values are still to check

#### Scenario: Engine result at review
- **WHEN** the user marks a job with a valid design as reviewed under profile version 3
- **THEN** the job records the engine version, profile version 3, its part count, production cost and net price

### Requirement: Add to library from a project or quote
The user SHALL be able to add a stored quote, or the current design of a project, to the library. The new draft job SHALL carry the project's name and customer, the design, the engine result of that quote, and the quote's net price as a proposed actual price marked as a guess.

#### Scenario: Stored quote added
- **WHEN** the user chooses "Add to library" on quote 2 of project "Muller kitchen"
- **THEN** a draft job "Muller kitchen" opens in the library with the quote's design, its engine result and its net price as a guess for the actual price

### Requirement: Hybrid search
The library SHALL rank jobs by a documented weighted combination of structural similarity (outside dimensions, cabinet, column and section structure, boards) and vector similarity of an embedding of the job's text, when an embedding route is usable. Without an embedding route, similar jobs SHALL be ranked by structure only and the search box SHALL match words only, and the screen SHALL say so. Rankings SHALL be deterministic for the same data.

#### Scenario: Structure only
- **WHEN** no embedding route is set and a project's design is a 3-column sideboard
- **THEN** similar jobs are ranked by structural similarity and the panel says that vector search is off

#### Scenario: Words and vectors
- **WHEN** the embedding route uses `bge-m3` and the user searches "oak wardrobe"
- **THEN** jobs matching the words or close in meaning are listed, best first, and the screen shows how many jobs are indexed for that model

#### Scenario: Filters
- **WHEN** the user filters by tag "wardrobe" and status reviewed
- **THEN** only reviewed jobs tagged "wardrobe" are listed

### Requirement: Similar past jobs beside a quote
The project inspector SHALL have a Similar tab listing the most similar reviewed jobs with their similarity, actual price, and the difference between this quote's net price and theirs. The tab SHALL NOT change the quote or its price.

#### Scenario: Similar job shown
- **WHEN** a reviewed job "Oak sideboard" scores 0.82 against the open project and was charged CHF 3 400 while the live net price is CHF 3 650
- **THEN** the Similar tab shows "Oak sideboard", 82 %, CHF 3 400 and +CHF 250 (+7 %), and the price shown stays the engine's

### Requirement: Price sanity note
When at least two comparable reviewed jobs (similarity at least 0.6, actual price in the quote's currency) exist and the quote's net price differs from their median price per m² of front area by 25 % or more, the inspector SHALL show a neutral note with the deviation and the number of jobs. The note SHALL NOT use the engine's warning or blocking colours and SHALL NOT block creating a quote.

#### Scenario: Quote far above past jobs
- **WHEN** three comparable jobs give an expected CHF 2 800 for this front area and the net price is CHF 3 700
- **THEN** a neutral note says the quote is 32 % above 3 similar past jobs, and Create quote stays available

### Requirement: Calibration set
The library SHALL provide a query returning the reviewed jobs that have a design and an actual price or actual cost, with their engine result, for calibration.

#### Scenario: Calibration query
- **WHEN** the library has one reviewed job with an actual cost, one reviewed job without price or cost, and one draft job with a price
- **THEN** the calibration set contains only the first job

### Requirement: Price list into the profile draft
The user SHALL be able to import a supplier price list (PDF, CSV, xlsx). The application SHALL extract its lines with the `extraction` route, match them to the profile's boards, edge bands and hardware by supplier reference, code and name (and thickness for boards), convert units (sheet, m², metre, piece, pair, pack), and list each price change with the current and new value. The user SHALL accept changes line by line; accepted changes SHALL be written to the profile draft, created from the published version when there is none. The published profile SHALL NOT change. Lines in another currency than the profile's cost currency SHALL be listed as skipped.

#### Scenario: Board price per m²
- **WHEN** a price list gives "W1000 ST9, 19 mm, CHF 14.10 per m²" and the profile's board W1000-19 has 2800 × 2070 mm sheets at CHF 78.00
- **THEN** the change proposed is sheet price CHF 78.00 → CHF 81.72

#### Scenario: Accepting some lines
- **WHEN** four changes are proposed and the user accepts two
- **THEN** the profile draft holds exactly those two new prices, and the published version is unchanged
