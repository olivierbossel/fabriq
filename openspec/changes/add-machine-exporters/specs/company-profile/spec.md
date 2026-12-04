## MODIFIED Requirements

### Requirement: Profile content
A company profile SHALL describe:
- **Machines:** kind, hourly rate, optional capacity limits (max/min part length and width), time factors (per part, per metre, per operation), for panel saws the optional saw kerf and, for CNC and drilling machines, the optional program format (woodWOP MPR, bSolid CIX or DXF with machining layers).
- **Boards:** kind, thickness, sheet length and width, trim, sheet price, waste factor, whole-sheet charging flag, grain flag, density.
- **Edge bands:** thickness and price per metre.
- **Hardware items:** kind, unit price, mounting time; for slides the slide length and the optional mounting holes (distances from the carcass front) and their height above the drawer box bottom; for handles the optional hole spacing.
- **Construction standards:**
  - which board and edge band to use for carcass, fronts, backs and drawer boxes;
  - back type (inset, overlay, none) and its groove settings;
  - base type (plinth, feet, none) and height;
  - door gap, adjustable shelf clearances, maximum shelf span, maximum recommended door width;
  - hinge count table by door height, drawer deductions and the drawer-bottom groove offset (default 10 mm).
- **Machining:** shelf pins (under each shelf or full system-32 rows, diameter, depth, front and rear distances, row margin), hinge cups and mounting plates (cup diameter, depth and distance from the door edge, distance from the door ends, plate holes, spacing and front distance), cam-and-dowel connectors (distance from the ends, cam, bolt, edge-bore and dowel diameters and depths, dowels per connector and their spacing), screw and handle holes, front fixing inset, groove clearance, and the DXF layer name templates.
- **Pricing settings and markets:** used by quote costing.
- **Sheet optimisation:** the board material mode (area estimate, the default, or optimised sheets), the minimum length and width of a reusable offcut (default 600 × 300 mm) and the share of the value of reusable offcuts credited back (default 0).
- **Workshop contact** (optional): street, building number, postal code, town, country (ISO 3166 two-letter code), phone, e-mail, website, VAT number.
- **Payment** (optional): the IBAN or QR-IBAN of the workshop's account and the reference to use with an ordinary IBAN (creditor reference or none).
- **Documents:** quote validity in days (default 30), conditions text per document language (English, French, German, Italian), and whether quotes carry a QR-bill (default yes).

A profile without contact, payment, document, sheet optimisation or machining settings SHALL stay valid, with the defaults filled in.

#### Scenario: Valid sample profile
- **WHEN** the bundled sample profile is validated
- **THEN** validation succeeds

#### Scenario: Profile from an earlier version
- **WHEN** a profile stored before the contact, payment and document settings existed is validated
- **THEN** validation succeeds, with a validity of 30 days and the QR-bill enabled

#### Scenario: Profile from before sheet optimisation
- **WHEN** a profile stored before the kerf and the sheet optimisation settings existed is validated
- **THEN** validation succeeds, with material in area mode, no kerf, a 600 × 300 mm minimum offcut and no offcut credit

#### Scenario: Profile from before machining
- **WHEN** a profile stored before the machining settings existed is validated
- **THEN** validation succeeds, with the default machining settings, a 10 mm drawer-bottom offset, no program format and no slide mounting holes
