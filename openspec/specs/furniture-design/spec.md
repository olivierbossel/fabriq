# furniture-design Specification

## Purpose
Defines the structured, workshop-independent description of a piece of furniture that users, the UI and AI drawing intake produce and the engine consumes.

## Requirements

### Requirement: Cabinet structure
A design SHALL contain one or more cabinets. Each cabinet SHALL have:
- an overall width, height and depth in millimetres (base included, doors excluded);
- one or more columns ordered left to right.

Each column SHALL have one or more sections ordered bottom to top. A section SHALL be of kind `open`, `door` or `drawers`, with:
- an optional number of adjustable shelves;
- a door type for kind `door`: `left`, `right` or `double`;
- a drawer count for kind `drawers`.

#### Scenario: Valid two-column bookcase
- **WHEN** a design with one cabinet 1600×2000×400 mm, two columns, each with one open section and 4 shelves, is validated
- **THEN** validation succeeds

#### Scenario: Missing door type
- **WHEN** a section of kind `door` has no door type
- **THEN** validation fails with an error that names the section path (cabinet, column, section index)

### Requirement: Schema versioning
Every design SHALL carry a schema version number. The engine SHALL reject designs whose schema version it does not support, with an explicit error.

#### Scenario: Unsupported version
- **WHEN** a design with schema version 99 is submitted
- **THEN** it is rejected with an "unsupported schema version" error

### Requirement: Sharing of omitted dimensions
Column widths and section heights MAY be omitted.
- Omitted column widths SHALL share equally the inner width that remains after the given widths and the boards between columns are subtracted.
- Omitted section heights SHALL share equally the remaining inner height in the same way.
- Results SHALL be rounded to 0.1 mm, and any rounding remainder SHALL go to the last omitted element, so that totals match exactly.

#### Scenario: Equal sharing
- **WHEN** a cabinet 1000 mm wide built from 19 mm boards has 3 columns with no width given
- **THEN** each column clear width is (1000 − 4×19) / 3 = 308 mm

#### Scenario: Given widths exceed the available width
- **WHEN** the given column widths plus boards exceed the cabinet's inner width
- **THEN** the engine reports a blocking `dimensions_overflow` message for that cabinet

### Requirement: Machine-readable schema
The design schema SHALL be exportable as JSON Schema, so that external producers (UI, AI models) can be constrained to it.

#### Scenario: JSON Schema export
- **WHEN** the JSON Schema of the design is requested
- **THEN** a valid JSON Schema document describing cabinets, columns and sections is returned

### Requirement: No silent adjustment of given dimensions
When every column width (or every section height) is given and their total is smaller than the available space, the engine SHALL add the difference to the last element and SHALL report an `info` message `dimensions_adjusted` with the element path and the original and new values.

#### Scenario: Given widths leave space
- **WHEN** both columns of a cabinet have given widths whose total is 10 mm less than the available inner width
- **THEN** the last column is widened by 10 mm and a `dimensions_adjusted` info message names it with `{from, to}`

### Requirement: Coded validation issues
Each validation issue of a design SHALL carry the path of the faulty value, an English message, a code and parameters, so that interfaces can translate it. Codes SHALL include the schema's own (`invalid_type` with `expected`, `too_small` with `minimum` and `inclusive`) and the design checks `door_required`, `drawers_required`, `duplicate_id`, `unknown_board` and `unsupported_version`.

#### Scenario: Drawer count missing
- **WHEN** a section of kind `drawers` has no drawer count
- **THEN** validation fails with an issue at `cabinets.0.columns.0.sections.0.drawers` with code `drawers_required`

#### Scenario: Negative column width
- **WHEN** a column width is −10
- **THEN** the issue has code `too_small` with minimum 0, not inclusive

#### Scenario: Unknown board
- **WHEN** the second cabinet's front board is not in the company profile
- **THEN** the engine reports an issue at `cabinets.1.frontBoardId` with code `unknown_board` and the board id
