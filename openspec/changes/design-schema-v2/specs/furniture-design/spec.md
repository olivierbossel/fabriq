## MODIFIED Requirements

### Requirement: Cabinet structure
A design SHALL contain one or more cabinets. Each cabinet SHALL have:
- an id, an overall width, height and depth in millimetres (base included, doors excluded);
- optional placement in the room (x, y, rotation 0, 90, 180 or 270, against a wall or free), base (plinth, feet or none, height, setback, skirting cut-out), top (board with overhangs per side, or none), back (inset, overlay or none), fillers left and right, and a double-sided option;
- one or more columns ordered left to right.

Each column SHALL have an id, an optional clear width and a root compartment. A compartment SHALL have an id unique among its siblings, an optional size, and either a split along the height or the width into two or more child compartments, or elements. Elements SHALL be shelves (adjustable or fixed, full or half depth, glass), pull-out shelves, rails (fixed, fold-down, pull-out), drawers (count, runner, inner, inset), backs and cut-outs (round or rectangular, on a bounding panel). Any compartment MAY carry a front: hinged left, hinged right, double, fixed panel, lift-up or drop-down, optionally glass, overlay or inset, standard or wide opening. A front SHALL NOT sit inside a compartment that already has one, and drawers SHALL NOT share a leaf with other elements.

#### Scenario: Valid two-column bookcase
- **WHEN** a design with one cabinet 1600×2000×400 mm, two columns, each a leaf compartment with 4 adjustable shelves, is validated
- **THEN** validation succeeds

#### Scenario: Missing door type
- **WHEN** a front has no kind
- **THEN** validation fails with an error that names the path of its compartment (cabinet, column, compartment ids)

#### Scenario: Door over two slots
- **WHEN** a column's root is split along the height into two leaves with shelves and the root has a `double` front
- **THEN** validation succeeds and the parts list has one pair of doors as tall as both slots

#### Scenario: Nested front
- **WHEN** a compartment with a front has a child with a front
- **THEN** validation fails with `nested_front` naming the child's path

#### Scenario: Elements on a split
- **WHEN** a compartment has both a split and elements
- **THEN** validation fails with `elements_on_split` naming its path

### Requirement: Schema versioning
Every design SHALL carry a schema version number. The current version SHALL be 2. The engine SHALL accept version 1 designs, migrate them to version 2 before any derivation, and SHALL reject designs of any other version with an explicit error. A migrated version 1 design SHALL derive the same parts, hardware, messages and layout as the version 1 engine did, and its parts and messages SHALL keep paths that map back to the version 1 paths.

#### Scenario: Unsupported version
- **WHEN** a design with schema version 99 is submitted
- **THEN** it is rejected with an "unsupported schema version" error

#### Scenario: Version 1 design
- **WHEN** a version 1 design with two columns of sections is submitted
- **THEN** it is migrated to version 2 (columns `col0`, `col1`, sections `sec0`… under `root`) and derives the same parts and hardware as before

#### Scenario: Downgrade when expressible
- **WHEN** a version 2 design that only uses the version 1 grid is downgraded
- **THEN** the version 1 design is returned, and a design using a version 2 feature (glass shelf, cut-out, nested split) gives none

### Requirement: Machine-readable schema
The design schema SHALL be exportable as JSON Schema, so that external producers (UI, AI models) can be constrained to it. The version 2 schema and the version 1 schema SHALL both be exportable.

#### Scenario: JSON Schema export
- **WHEN** the JSON Schema of the design is requested
- **THEN** a valid JSON Schema document describing cabinets, columns, the compartment tree, elements and fronts is returned

#### Scenario: Version 1 JSON Schema
- **WHEN** the version 1 JSON Schema is requested
- **THEN** a valid JSON Schema document describing cabinets, columns and sections is returned

## ADDED Requirements

### Requirement: Materials and handles with inheritance
A design SHALL allow board choices for the slots carcass, shelf, front, back, drawer box and glass on the design defaults, a cabinet, a column, a compartment and an element, and a handle (model, push, pre-drill or none) on the same levels and on a front. The effective value SHALL be the nearest one, from the element up to the design defaults, then the company profile. The engine SHALL report where the effective value comes from (level and id) and whether it is inherited.

#### Scenario: Niche in another colour
- **WHEN** a compartment sets its front board to a profile board and its cabinet sets another
- **THEN** the compartment's door uses the compartment's board and the resolution says it comes from that compartment

#### Scenario: Profile default
- **WHEN** no level sets the shelf board
- **THEN** shelves use the profile's carcass board and the resolution says it comes from the profile and is inherited

### Requirement: Design templates
The engine SHALL provide cabinet templates: wardrobe, bookcase, TV unit, desk, sideboard and free-form. Each template SHALL be a valid version 2 cabinet that derives without blocking messages or warnings with the sample company profile.

#### Scenario: Template manufacturable
- **WHEN** a design is made from any template and derived with the sample profile
- **THEN** it is manufacturable and has no warning
