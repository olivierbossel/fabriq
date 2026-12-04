# Spec Delta

## MODIFIED Requirements

### Requirement: Profile content
A company profile SHALL describe:
- **Machines:** kind, hourly rate, optional capacity limits (max/min part length and width), time factors (per part, per metre, per operation) and, for panel saws, the optional saw kerf.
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
- **Sheet optimisation:** the board material mode (area estimate, the default, or optimised sheets), the minimum length and width of a reusable offcut (default 600 × 300 mm) and the share of the value of reusable offcuts credited back (default 0).
- **Workshop contact** (optional): street, building number, postal code, town, country (ISO 3166 two-letter code), phone, e-mail, website, VAT number.
- **Payment** (optional): the IBAN or QR-IBAN of the workshop's account and the reference to use with an ordinary IBAN (creditor reference or none).
- **Documents:** quote validity in days (default 30), conditions text per document language (English, French, German, Italian), and whether quotes carry a QR-bill (default yes).

A profile without contact, payment, document or sheet optimisation settings SHALL stay valid, with the defaults filled in.

#### Scenario: Valid sample profile
- **WHEN** the bundled sample profile is validated
- **THEN** validation succeeds

#### Scenario: Profile from an earlier version
- **WHEN** a profile stored before the contact, payment and document settings existed is validated
- **THEN** validation succeeds, with a validity of 30 days and the QR-bill enabled

#### Scenario: Profile from before sheet optimisation
- **WHEN** a profile stored before the kerf and the sheet optimisation settings existed is validated
- **THEN** validation succeeds, with material in area mode, no kerf, a 600 × 300 mm minimum offcut and no offcut credit
