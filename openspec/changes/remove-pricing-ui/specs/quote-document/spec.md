## MODIFIED Requirements

### Requirement: Quote PDF from a stored quote
The quote PDF SHALL be produced from a stored quote so that it matches the immutable snapshot: design, cabinets, market, VAT and amounts come from the snapshot; board names from the profile version it was priced with. A quote without a price SHALL have no PDF, with the reason given. While pricing is out of the interface, no screen offers the quote PDF; the generator stays.

#### Scenario: PDF of a stored quote
- **WHEN** the PDF of quote 2 of a project is generated
- **THEN** the document shows quote 2's total, date and design, whatever the current design and profile prices are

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
- **THEN** the generator lists what is missing and the PDF is made without a QR-bill

#### Scenario: Unsupported currency
- **WHEN** the quote's market currency is neither CHF nor EUR
- **THEN** the PDF has no QR-bill and the generator says why

## REMOVED Requirements

### Requirement: Preview and save
**Reason**: Pricing is out of the interface for now (remove-pricing-ui). The quote PDF dialog (preview, language and QR-bill choice, save) leaves the interface.
**Migration**: The generator (`lib/quote-pdf.ts`) and its tests stay; the dialog is rebuilt when pricing returns.
