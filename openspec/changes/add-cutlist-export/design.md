# Design

## Context

The engine already produces everything a workshop document needs: merged part lines with edges and operations, hardware per cabinet, coded messages, cost lines (edging metres, net board area and sheets per board) and a priced, frozen quote snapshot. Stored quotes keep that snapshot as JSON and the profile version they were priced with. What is missing is a way to get it out of the app: files for the workshop (cut list) and a document for the customer (quote PDF with a Swiss QR-bill). The app runs in a Tauri webview (WKWebView, WebView2, WebKitGTK) and as a browser preview; documents must be generated on the machine, offline.

## Decisions

### 1. Where the data comes from
- **Live project**: the engine's current result (the same quote object the inspector shows) and the published profile for names.
- **Stored quote**: the snapshot only (parts, hardware, messages, cost lines, cabinets, market, price). Names of boards, edge bands and hardware come from the profile version the quote was priced with (`pricedWith`, already used for colours), then the profile in use, then the code itself. Nothing is recomputed, so a cut list or PDF of quote 2 always matches quote 2.
- **Edge banding totals and board summary** are read from the snapshot's cost lines (`edging` quantity in metres and `details.edges`; `material` `details.netM2` and `details.sheets`), not recomputed from parts.
- **Letterhead, payment details and conditions** come from the profile *in use* (the published version): they describe the workshop today (a new address or account must not be replaced by an old one), and quotes made before these fields existed can still get a complete letterhead. Prices, VAT, design, boards and dates come from the snapshot.

### 2. Cut list model, then writers
`lib/cutlist.ts` builds a language-resolved table model (`{ sheets: [{ name, columns: [{ key, head, kind, width }], rows }] }`) from a quote and a names lookup; the CSV writer uses the first sheet, the xlsx writer all four. The model is pure and tested; the writers are thin.

Columns: Part, Role, Cabinet, Board, Board name, Thickness, Length, Width, Qty, Grain, L1, L2, W1, W2, Holes, Hinge cups, Grooves, Notes. Lengths carry one decimal (the engine rounds to 0.1 mm). Grain is "along length" or empty. Notes are the translated flags of the part's warning and blocking messages, joined with "; ".

### 3. CSV dialect
UTF-8 with BOM (Excel otherwise reads UTF-8 as Windows-1252 and breaks é, ü), CRLF, RFC 4180 quoting (fields with the separator, a quote, CR or LF are quoted; quotes doubled). Separator and decimal mark are a fixed user choice, not guessed from the interface language: the interface language says nothing about the Excel locale of the machine (a French-speaking user in Lausanne has de-CH-like number settings: decimal point, list separator `;`). Defaults: `;` and `.` (Swiss Excel). Choices in Settings › General, stored in `localStorage` (`timbr.export.csv`). Numbers are written without grouping. With `,` as both separator and decimal mark, numbers get quoted by the RFC rule.

### 4. Libraries (all permissive, checked on the installed versions)
| Package | Version | Licence | Use |
|---|---|---|---|
| `write-excel-file` | 4.1.1 | MIT (dep `fflate` MIT) | xlsx writing, browser and Node (`/universal` export) |
| `read-excel-file` | 9.x | MIT | tests only: read the xlsx back |
| `pdf-lib` | 1.17.1 | MIT (deps `pako` MIT, `tslib` 0BSD, `@pdf-lib/standard-fonts` MIT, `@pdf-lib/upng` MIT) | PDF generation with vector drawing |
| `qrcode-generator` | 2.0.4 | MIT, no deps | QR code matrix (drawn as vector squares) |
| `tauri-plugin-dialog` (crate) | 2.x | MIT OR Apache-2.0 | native save dialog, called from Rust only |
| `pdfjs-dist` | already in the app | Apache-2.0 | preview of the PDF pages, and text extraction in tests |
| `jsqr` | 1.4.0 | Apache-2.0 | verification script only (decode the QR code from a rendered page); not a dependency of the app |

`exceljs` was not chosen: large, Node-oriented, unmaintained since 2023. SheetJS CE on npm is outdated (0.18.5) and newer builds are only on its own CDN. `swissqrbill` (MIT) needs PDFKit for PDF output; we already draw with pdf-lib and want the payload under our own tests, so the QR-bill is drawn directly. The PDF modules are loaded on demand (`import()`), so they stay out of the start-up chunk.

### 5. Saving files
A new Rust command `export_save` receives the file as a raw binary IPC body (`tauri::ipc::Request`, no base64 or JSON number arrays) with the suggested name and the filter in headers, opens the native save dialog **from Rust** (`tauri_plugin_dialog::DialogExt`, `blocking_save_file` on the async command's thread) and writes the bytes where the user chose. It returns the path, or null when cancelled. The webview gets no `dialog:` or `fs:` permission: it can only ask for a save the user must confirm. The capability file is unchanged. The profile export keeps `export_text` into Downloads (unchanged behaviour). In the browser preview `saveAs` downloads a Blob.

### 6. Elevation geometry shared with the 2D view
`lib/elevation-geometry.ts` computes, in mm with z up, the carcass pieces, fixed shelves, adjustable shelves (dashed), fronts (doors with swing lines and handles, drawer fronts with handles) and dimension anchors of a resolved cabinet. `Elevation.tsx` renders it to SVG (screen scale, hover, selection) and `quote-pdf.ts` renders it with pdf-lib (vector lines and rectangles, fronts filled with the board's decor colour). The drawing on the quote is therefore the same as on screen.

### 7. Quote PDF layout
A4 portrait, 20 mm side margins, Helvetica (a PDF standard font: no font embedding, allowed by the QR-bill style guide). Standard fonts use WinAnsi encoding: text is passed through a sanitiser that maps narrow no-break space (U+202F, used by `Intl` in fr-CH) to U+00A0, typographic signs that WinAnsi lacks to ASCII, and drops what still cannot be encoded.

Order: letterhead (name bold, address; contact lines and VAT number right-aligned), customer block, facts (quote no., date, valid until) beside the customer, title "Quote <no.>" and project, then the description per cabinet on the left half with the front elevations on the right half (scaled to the box, dimensions in mm), price table (item line with the net amount, VAT x %, total incl. VAT in bold), conditions, footer with page numbers. The QR-bill takes the bottom 105 mm of the last page; when the content leaves no room, it goes on a new page. The sample project fits on one page with its bill. Document numbers are `<first 6 characters of the project id>-<quote number>`, for example `9ADA78-1`; labels with a colon use the document language's separator (French: no-break space before the colon).

**Quote number on documents**: `<first 6 characters of the project id, upper case>-<quote number>` (for example `3F9A2C-2`), stable and unique enough without a global sequence (out of scope). **Date**: the quote's `createdAt`; **valid until**: date + `documents.quoteValidityDays`.

**Customer price lines**: one line "Furniture as described (n cabinets)" with the net amount, then VAT with its rate and the total incl. VAT (a separate net total line would repeat the single item line). Amounts in the market's style (`lib/format.ts` `money`). No production cost, channel or coefficient.

### 8. Swiss QR-bill
- **When**: profile `documents.qrBill` is on, `payment.iban` is valid and Swiss or Liechtenstein, the creditor name, street or building, postal code, town and country are set, the market currency is CHF or EUR, and the quote has a price. Otherwise the dialog lists the reasons (translated) and the PDF has no QR-bill. A QR-IBAN with the profile's "no reference" choice still uses a QR reference (mandatory with a QR-IBAN).
- **Data** (Swiss Implementation Guidelines QR-bill, version 0200, coding 1, LF separators, no trailing empty lines after `EPD`): `SPC / 0200 / 1 / IBAN / S, name, street, building no., postal code, town, country / 7 empty ultimate-creditor fields / amount (2 decimals, `.`) / currency / 7 empty debtor fields / reference type / reference / message / EPD`. Structured (S) addresses only: combined (K) addresses are no longer accepted from November 2025. Text fields are trimmed to their maximum lengths and to the permitted Latin character set.
- **Reference**: with a QR-IBAN a QR reference (QRR) built from the stored quote id (first 20 hex digits read as a number, reduced to 26 digits) plus the check digit; with an ordinary IBAN an ISO 11649 creditor reference (SCOR) from the document number without dashes, or no reference (NON) when the profile says so. Message: "Quote 3F9A2C-2" in the document language.
- **Layout** (SIX style guide): receipt 62 mm and payment part 148 mm, 105 mm high; titles 11 pt bold; receipt headings 6 pt bold and values 8 pt; payment part headings 8 pt bold and values 10 pt; QR code 46 × 46 mm at 5 mm from the receipt line and 17 mm from the top, with the Swiss cross 7 × 7 mm in its centre; amount fields; blank "Payable by (name/address)" field with corner marks (65 × 25 mm, receipt 52 × 20 mm); acceptance point; dashed separation lines with scissors symbols. The QR code is drawn as vector squares, error correction M, UTF-8 bytes in byte mode.
- **Language**: the QR-bill texts follow the document language (en, fr, de, it are the four languages the guidelines define).

### 9. Interface
- Top bar of the project screen: an Export icon button (Download) with a dropdown menu: "Cut list · CSV", "Cut list · Excel", a separator, then "Quote PDF…" (stored quote) or "Create quote and PDF…" (live project; disabled with the reason when there is no price). DESIGN.md puts screen actions in the top bar as icon buttons with a tooltip; the dropdown keeps one button.
- Quotes tab: every row gets a PDF icon button beside the row's open button.
- PDF dialog (shadcn Dialog, wide): preview of the pages on the left (pdf.js renders each page to a canvas, works in every webview and in headless Chrome, unlike a PDF in an iframe), options on the right: document language (Select), QR-bill (Checkbox, disabled with the reasons when not available, plus "Open company profile"), and the primary Save PDF button. The preview re-renders when an option changes.
- Notices: after saving on the desktop a Sonner toast "Saved <name>" with "Show in folder" (reusing `platform.revealFile`).

## Risks / Trade-offs
- Standard fonts cover Western European text only; a customer name in another script loses those characters (dropped, not crashing). Embedding Public Sans with fontkit would add ~300 kB; deferred.
- The QR reference derived from the quote id is not a sequential customer or invoice number; workshops reconcile payments by the message (quote number) or by the reference shown on the quote. A real invoicing module may replace it.
- `blocking_save_file` blocks a worker thread of the async command while the dialog is open; this is the documented use from Rust.
