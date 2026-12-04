# Tasks

## 1. Engine: workshop contact, payment and document settings

- [x] 1.1 Profile schema: optional `contact`, `payment` (IBAN validated, reference kind) and `documents` (validity days, conditions per language, QR-bill flag) with defaults; sample profile filled with fictional data
- [x] 1.2 `iban.ts`: IBAN normalisation and ISO 13616 mod 97 check with country lengths, QR-IBAN detection, QR reference mod 10 recursive, ISO 11649 creditor reference; exported
- [x] 1.3 Tests (known-good IBANs, QR references, RF references, old profiles still valid, diff ignores filled defaults)
- [x] 1.4 Commit: `feat(engine): workshop contact, bank account and document settings in the profile`

## 2. Cut list export

- [x] 2.1 `lib/cutlist.ts`: cut list model from a quote snapshot and names lookup (parts, edge banding, hardware, boards), CSV writer (BOM, CRLF, separator and decimal mark), xlsx writer (write-excel-file); vitest incl. reading the xlsx back
- [x] 2.2 Rust `export_save`: native save dialog (tauri-plugin-dialog from Rust), raw binary body, writes the file; cargo test for the writer; platform `saveAs` (desktop and browser download)
- [x] 2.3 Export menu in the project top bar (live and stored quote), CSV format settings in Settings › General, "Show in folder" notice; translations en, fr, de, it
- [x] 2.4 Commit: `feat(desktop): cut list export as CSV and Excel`

## 3. Workshop details in the profile editor

- [x] 3.1 Workshop section: contact, payment and documents fields with labels, problems (`invalid_iban`) and change paths; translations
- [x] 3.2 Commit: `feat(desktop): workshop contact, bank account and document settings in the profile editor`

## 4. Quote PDF with Swiss QR-bill

- [x] 4.1 `lib/elevation-geometry.ts` shared by the 2D Elevation and the PDF
- [x] 4.2 `lib/qrbill.ts`: availability checks with reasons, payload v0200, references from the quote; tests against the SIX example
- [x] 4.3 `lib/quote-pdf.ts` (pdf-lib, qrcode-generator): letterhead, customer, description, elevations, price lines, conditions, QR-bill layout; document texts in en, fr, de, it; tests with pdf.js text extraction
- [x] 4.4 PDF dialog with language, QR-bill choice, problems and a pdf.js page preview; "Quote PDF…" on stored quotes and Quotes tab rows, "Create quote and PDF…" on live projects
- [x] 4.5 Verify: render the PDF to PNG, look at it, decode the QR code; screenshots light/dark, en/fr, 960/1280/1600
- [x] 4.6 Commit: `feat(desktop): quote PDF with Swiss QR-bill`
