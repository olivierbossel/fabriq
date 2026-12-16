# company-profile Specification

## Purpose
Captures everything specific to one workshop (machines, materials, hardware, construction standards and pricing settings) so the engine stays company-agnostic.

## Requirements

### Requirement: Generic panels
The app SHALL offer a list of generic panels: a kind, a thickness and a sheet size in a neutral colour, without a price. The Boards section of the profile SHALL add the ones the user ticks; panels the profile has already SHALL be shown as present and never added twice. Once added they SHALL be ordinary boards, marked `generic`. A new workspace SHALL start with them; an existing profile SHALL only change on the user's action. The panel picker SHALL show them first, as their own group, and offer to add them when the profile has none. The AI intake SHALL only name them to the model when the profile uses one as a default or has no other board.

#### Scenario: Added twice
- **WHEN** the user adds the list, then opens it again
- **THEN** every panel is shown as present and none can be added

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

### Requirement: Referential integrity
The engine SHALL reject a profile whose construction standards reference a board, edge band or hardware item that does not exist, or a hardware item of the wrong kind. The error SHALL name the missing reference and carry a code (`unknown_board`, `unknown_edge_band`, `unknown_hardware`, `wrong_hardware_kind`) with the reference as a parameter. Codes SHALL be unique within machines, boards, edge bands and hardware (`duplicate_id`), and market codes unique (`duplicate_market`).

#### Scenario: Unknown board reference
- **WHEN** the construction standards reference carcass board `B-404` that is not in the board list
- **THEN** validation fails with an error naming `B-404`, with code `unknown_board` at `construction.carcassBoardId`

#### Scenario: Duplicate board code
- **WHEN** two boards have the code `W1000-19`
- **THEN** validation fails with code `duplicate_id` at the second board's code

### Requirement: Profile versioning
Every profile SHALL carry an identifier and a version number. Results produced from a profile SHALL carry that identifier and version.

#### Scenario: Version propagated
- **WHEN** a parts list is derived with profile `demo` version 3
- **THEN** the result states profile `demo` version 3

### Requirement: Profile comparison
The engine SHALL compare two profiles field by field, matching machines, boards, edge bands and hardware by code, markets by code, sales channels by name and hinge-table rows by position, and SHALL list each added, removed or changed value with its path and the values before and after. The version number SHALL be ignored.

#### Scenario: Changed price
- **WHEN** version 2 differs from version 1 only by the sheet price of board `W1000-19`, from 78 to 82
- **THEN** the comparison lists one change at `boards › W1000-19 › sheetPrice` from 78 to 82

#### Scenario: Added board
- **WHEN** the newer profile has a board `OAK-19` that the older one does not
- **THEN** the comparison lists `boards › OAK-19` as added

### Requirement: Where a profile item is used
The engine SHALL list the construction settings that use a given board, edge band or hardware item.

#### Scenario: Board used twice
- **WHEN** board `W1000-19` is both the carcass and the front board
- **THEN** its uses are `construction.carcassBoardId` and `construction.frontBoardId`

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

### Requirement: Glass, fittings and limits
The company profile SHALL allow boards of kind glass and an optional board finish (texture, roughness, tint), a runner type on slides, and in the construction an optional glass board, optional fittings (rail, fold-down rail, pull-out rail, lift-up stay, drop-down stay, push latch, glass hinge, wide hinge, panel clip) and limits for glass, flaps, overhangs and cut-outs with defaults. A stored profile without these fields SHALL stay valid. Fittings and the glass board SHALL be checked for referential integrity like other references.

#### Scenario: Older profile
- **WHEN** a profile saved before this change is loaded
- **THEN** it validates, with default limits and no fittings

#### Scenario: Fitting reference
- **WHEN** the push latch fitting names a hardware item that does not exist
- **THEN** validation fails with code `unknown_hardware` at `construction.fittings.pushLatch`
