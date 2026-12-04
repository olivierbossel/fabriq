# Proposal

## Why

The workshop gets a checked parts list and a reproducible price, but nothing leaves the app: the cut list has to be copied by hand into the saw's office software or a spreadsheet, and the customer's quote is retyped into a word processor. Swiss customers expect a quote that carries the workshop's letterhead, the VAT number and a Swiss QR-bill they can pay with their banking app. Roadmap row 11 (`add-cutlist-export`): cut list CSV/Excel, quote PDF with Swiss QR-bill.

## What Changes

- **Cut list export** from a project (live engine result) and from a stored quote (its snapshot only, never recomputed):
  - **CSV**: UTF-8 with BOM, CRLF, RFC 4180 quoting; separator `;` (default, what Excel expects in Switzerland and most of Europe) or `,`; decimal mark `.` (default, Swiss) or `,`; chosen once in Settings › General.
  - **Excel (.xlsx)** with four sheets: Cut list, Edge banding (metres per band), Hardware, Boards (net m², sheets).
  - Columns as a workshop uses them: part, role (translated), cabinet, board code, name and thickness, length, width, quantity, grain, the four edges (L1, L2, W1, W2 with the band code), holes, hinge cups, grooves, notes (engine flags). Headers in the interface language.
- **Quote PDF** generated in the app from a stored quote: letterhead (workshop name, address, phone, e-mail, website, VAT number), customer, project, quote number, date and validity, description of each cabinet (dimensions, columns and sections, boards), a vector elevation drawn from the same geometry as the 2D view, customer price lines (net, VAT, total in market style; no cost lines or coefficients), conditions text. The document language is chosen per document (English, French, German, Italian; default: the interface language). A preview of the pages is shown before saving.
- **Swiss QR-bill** on the PDF for CHF and EUR when the creditor account is a Swiss or Liechtenstein IBAN: receipt and payment part at the bottom of an A4 page (210 × 105 mm, perforation lines with scissors), QR code with the Swiss cross, data structure version 0200 (structured addresses), amount, currency, QR reference (mod 10 recursive) with a QR-IBAN, otherwise an ISO 11649 creditor reference (RF) or no reference, and the quote number as unstructured message. When data is missing or invalid the dialog lists what to fix in the company profile and the PDF is produced without a QR-bill rather than with a wrong one.
- **Company profile**: new optional workshop details (address, phone, e-mail, website, VAT number), payment details (IBAN or QR-IBAN with check-digit validation, reference type) and document settings (quote validity in days, conditions text per language, QR-bill on/off), edited in the Workshop section.
- **Saving files**: on the desktop a native save dialog (opened by the Rust shell; the webview gets no file-system permission) writes the bytes; "Show in folder" follows. The browser preview downloads the file.
- **UI**: an Export menu in the project's top bar (Cut list · CSV, Cut list · Excel, Quote PDF… on a stored quote, "Create quote and PDF…" on a live project) and a PDF action on every row of the Quotes tab.

## Non-goals

- Invoices, payment tracking, deposits or partial amounts: the QR-bill carries the quote total.
- Optimised cutting plans (sheet nesting, change 14) and machine formats (change 16); the cut list is a list, not a plan.
- A global quote numbering sequence across projects, and customer address records (the customer stays a free-text field of the project; the QR-bill's "Payable by" stays blank for the customer to fill in).
- Custom document templates, logos and fonts; e-mailing the PDF.
- eBill, LSV or alternative procedures on the QR-bill.

## Capabilities

### New Capabilities
- `cutlist-export`: cut list as CSV and Excel from a live project or a stored quote.
- `quote-document`: the customer's quote PDF with Swiss QR-bill, its preview and saving.

### Modified Capabilities
- `company-profile`: workshop contact, payment and document settings in the profile; IBAN validation.
- `profile-management`: the Workshop section edits the new fields.

## Impact

- `packages/engine`: profile schema (`contact`, `payment`, `documents`), `iban.ts` (IBAN mod 97, QR-IBAN detection, QR reference mod 10, ISO 11649 creditor reference), sample profile, tests.
- `apps/desktop/src`: `lib/cutlist.ts` (model, CSV, xlsx), `lib/elevation-geometry.ts` shared by the 2D view and the PDF, `lib/qrbill.ts` (payload and checks), `lib/quote-pdf.ts` (pdf-lib), export menu and PDF dialog with pdf.js preview, CSV settings, Workshop section fields, platform `saveAs`, translations in en, fr, de, it; vitest.
- `apps/desktop/src-tauri`: `export_save` command (native save dialog via `tauri-plugin-dialog`, raw binary IPC body), cargo test.
- New dependencies: `pdf-lib` (MIT), `qrcode-generator` (MIT), `write-excel-file` (MIT), `read-excel-file` (MIT, tests only), `tauri-plugin-dialog` (MIT/Apache-2.0, Rust side only).
- `docs/ROADMAP.md`: row 11 marked Done.
