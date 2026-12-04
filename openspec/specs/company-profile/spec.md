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
The engine SHALL reject a profile whose construction standards reference a board, edge band or hardware item that does not exist. The error SHALL name the missing reference.

#### Scenario: Unknown board reference
- **WHEN** the construction standards reference carcass board `B-404` that is not in the board list
- **THEN** validation fails with an error naming `B-404`

### Requirement: Profile versioning
Every profile SHALL carry an identifier and a version number. Results produced from a profile SHALL carry that identifier and version.

#### Scenario: Version propagated
- **WHEN** a parts list is derived with profile `demo` version 3
- **THEN** the result states profile `demo` version 3
