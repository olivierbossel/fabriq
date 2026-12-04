# quote-document Specification

## Purpose
Produces the customer quote as a PDF from a stored quote, with the workshop's letterhead, conditions and, for Swiss markets, a Swiss QR-bill.

## Requirements

### Requirement: Quote PDF from a stored quote
The quote PDF SHALL be produced from a stored quote so that it matches the immutable snapshot: design, cabinets, market, VAT and amounts come from the snapshot; board names from the profile version it was priced with. On a live project, "Create quote and PDF" SHALL store a quote first and open its PDF. A quote without a price SHALL have no PDF, with the reason given.

#### Scenario: PDF of a stored quote
- **WHEN** the user opens Quote PDF on quote 2 of a project
- **THEN** the document shows quote 2's total, date and design, whatever the current design and profile prices are

#### Scenario: From a live project
- **WHEN** the user chooses "Create quote and PDF" on a priced live project
- **THEN** a new quote is stored and the PDF dialog opens for it

### Requirement: Quote document content
The PDF (A4 portrait) SHALL show: a letterhead with the workshop's name, address, phone, e-mail, website and VAT number when they are set; the customer and project; the quote number, date and validity date (quote date plus the profile's validity days); a description of every cabinet (name, width × height × depth, columns and their sections, carcass and front boards); a vector elevation of every cabinet drawn from the same geometry as the 2D view; price lines for the customer (net, VAT with its rate, total including VAT) in the market's currency style; and the conditions text of the document language. It SHALL NOT show production cost lines, coefficients or sales channels.

#### Scenario: No internal figures
- **WHEN** the PDF of a quote priced with channel `b2c` × 2.1 is generated
- **THEN** its text contains the net, VAT and total, and neither the production cost nor the coefficient

### Requirement: Document language
The document language SHALL be chosen per document among English, French, German and Italian, by default the interface language. Every text of the PDF, the QR-bill included, SHALL be in that language; dates and numbers follow it, money follows the market style.

#### Scenario: German document from a French interface
- **WHEN** the interface is in French and the user chooses German for the document
- **THEN** the PDF reads "Offerte", "Zahlteil" and "Empfangsschein"

### Requirement: Swiss QR-bill
The PDF SHALL carry a Swiss QR-bill when the profile enables it, the creditor has a valid Swiss or Liechtenstein IBAN, name and a complete address, and the market currency is CHF or EUR. The QR-bill SHALL follow the Swiss Payment Standards: receipt (62 mm) and payment part (148 mm), 105 mm high, at the bottom of an A4 page (a new page when the last page has no room), dashed separation lines with a scissors symbol, a 46 × 46 mm QR code (error correction M, UTF-8) with a 7 × 7 mm Swiss cross, Helvetica headings and values at the specified sizes. The QR code SHALL hold the data structure version 0200 with structured (S) addresses, the amount with two decimals, the currency, the reference and the quote number as unstructured message, closed by `EPD`. The debtor ("Payable by") SHALL be left blank with corner marks.

#### Scenario: QR-IBAN
- **WHEN** the creditor account is a QR-IBAN (institution id 30000 to 31999)
- **THEN** the reference type is `QRR` with a 27-digit reference whose last digit is the modulo 10 recursive check digit

#### Scenario: Ordinary IBAN
- **WHEN** the creditor account is an ordinary IBAN and the profile asks for a creditor reference
- **THEN** the reference type is `SCOR` with an ISO 11649 reference `RF..`; with "no reference" the type is `NON` and the reference empty

#### Scenario: Missing data
- **WHEN** the profile has no IBAN or no postal code
- **THEN** the PDF dialog lists what is missing, offers to open the company profile, and the PDF is generated without a QR-bill

#### Scenario: Unsupported currency
- **WHEN** the quote's market currency is neither CHF nor EUR
- **THEN** the PDF has no QR-bill and the dialog says why

### Requirement: Preview and save
The PDF dialog SHALL render the pages of the document before saving, update them when the language or the QR-bill choice changes, and save the file with a save dialog on the desktop (then offer "Show in folder") or as a download in the browser preview.

#### Scenario: Preview follows the language
- **WHEN** the user switches the document language to Italian
- **THEN** the preview shows "Offerta" and "Sezione pagamento"
