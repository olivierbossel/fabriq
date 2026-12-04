# Spec Delta

## MODIFIED Requirements

### Requirement: Profile content
A company profile SHALL describe:
- **Machines:** kind, hourly rate, optional capacity limits (max/min part length and width) and time factors (per part, per metre, per operation).
- **Boards:** kind, thickness, sheet length and width, trim, sheet price, waste factor, whole-sheet charging flag, grain flag, density.
- **Edge bands:** thickness and price per metre.
- **Hardware items:** kind, unit price, mounting time, and slide length for slides.
- **Construction standards:**
  - which board and edge band to use for carcass, fronts, backs and drawer boxes;
  - back type (inset, overlay, none) and its groove settings;
  - base type (plinth, feet, none) and height;
  - door gap, adjustable shelf clearances, maximum shelf span, maximum recommended door width;
  - hinge count table by door height, drawer deductions.
- **Pricing settings and markets:** used by quote costing.
- **Workshop contact** (optional): street, building number, postal code, town, country (ISO 3166 two-letter code), phone, e-mail, website, VAT number.
- **Payment** (optional): the IBAN or QR-IBAN of the workshop's account and the reference to use with an ordinary IBAN (creditor reference or none).
- **Documents:** quote validity in days (default 30), conditions text per document language (English, French, German, Italian), and whether quotes carry a QR-bill (default yes).

A profile without contact, payment or document settings SHALL stay valid, with the defaults filled in.

#### Scenario: Valid sample profile
- **WHEN** the bundled sample profile is validated
- **THEN** validation succeeds

#### Scenario: Profile from an earlier version
- **WHEN** a profile stored before the contact, payment and document settings existed is validated
- **THEN** validation succeeds, with a validity of 30 days and the QR-bill enabled

## ADDED Requirements

### Requirement: Bank account check
The engine SHALL reject a profile whose IBAN fails the ISO 13616 check (country code, length for the country when known, modulo 97) with code `invalid_iban` at `payment.iban`. Spaces SHALL be ignored and letters may be lower case. The engine SHALL tell a QR-IBAN (Swiss or Liechtenstein IBAN with an institution id from 30000 to 31999) from an ordinary IBAN, compute the modulo 10 recursive check digit of a QR reference and the check digits of an ISO 11649 creditor reference.

#### Scenario: Typing error in the IBAN
- **WHEN** the IBAN `CH93 0076 2011 6238 5295 8` (last digit changed) is entered
- **THEN** validation fails with code `invalid_iban` at `payment.iban`

#### Scenario: QR reference check digit
- **WHEN** the check digit of `21000000000313947143000901` is computed
- **THEN** it is `7`

#### Scenario: Creditor reference
- **WHEN** a creditor reference is made from `539007547034`
- **THEN** it is `RF18539007547034`
