# company-profile Specification

## Purpose
Captures everything specific to one workshop (machines, materials, hardware, construction standards and pricing settings) so the engine stays company-agnostic.

## Requirements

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

#### Scenario: Valid sample profile
- **WHEN** the bundled sample profile is validated
- **THEN** validation succeeds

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
