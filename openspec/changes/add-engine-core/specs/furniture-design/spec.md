# Spec Delta

## Purpose

Defines the structured, workshop-independent description of a piece of furniture that users, the UI and AI drawing intake produce and the engine consumes.

## ADDED Requirements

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
