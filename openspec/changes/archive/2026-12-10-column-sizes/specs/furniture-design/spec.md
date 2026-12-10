## MODIFIED Requirements

### Requirement: Cabinet structure
A design SHALL contain one or more cabinets. Each cabinet SHALL have:
- an id, an overall width, height and depth in millimetres (base included, doors excluded), the height and depth being those of its tallest and deepest column;
- optional placement in the room (x, y, rotation 0, 90, 180 or 270, against a wall or free), base (plinth, feet or none, height, setback, skirting cut-out), top (board with overhangs per side, or none), back (inset, overlay or none), fillers left and right, and a double-sided option;
- one or more columns ordered left to right.

Each column SHALL have an id, an optional clear width, an optional outside height and depth (at most the cabinet's; omitted, the cabinet's) and a root compartment. A compartment SHALL have an id unique among its siblings, an optional size, and either a split along the height or the width into two or more child compartments, or elements. Elements SHALL be shelves (adjustable or fixed, full or half depth, glass), pull-out shelves, rails (fixed, fold-down, pull-out), drawers (count, runner, inner, inset), backs and cut-outs (round or rectangular, on a bounding panel). Any compartment MAY carry a front: hinged left, hinged right, double, fixed panel, lift-up or drop-down, optionally glass, overlay or inset, standard or wide opening. A front SHALL NOT sit inside a compartment that already has one, and drawers SHALL NOT share a leaf with other elements.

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

#### Scenario: Lower column
- **WHEN** a cabinet 1200×2000×600 mm has three columns and the middle one has a height of 1200 mm
- **THEN** validation succeeds and the middle column is resolved 1200 mm high from the floor, the others 2000 mm

## ADDED Requirements

### Requirement: Column sizes without a version change
Column heights and depths SHALL be optional fields of design version 2 and of design version 1, with no schema version change. A design without them SHALL parse unchanged and SHALL derive exactly the parts, hardware, messages, layout and machining programs it derived before column sizes existed, and writing a column's size as the cabinet's SHALL give the same result; property tests SHALL prove both against a frozen copy of the engine before the change. Version 1 column heights and depths SHALL be carried by the migration to version 2 and by the downgrade back, and their paths SHALL map both ways.

#### Scenario: Old design
- **WHEN** a version 2 design saved before column sizes is derived
- **THEN** its parts, hardware, messages, layout and machining programs are those of the previous engine

#### Scenario: Version 1 column height
- **WHEN** a version 1 design whose second column has a height of 600 mm is migrated
- **THEN** column `col1` of the version 2 design has a height of 600 mm, and `cabinets.0.columns.1.height` maps to the same path

### Requirement: Column size edits keep the cabinet as the envelope
Setting a column's height or depth SHALL clamp it to the cabinet's, SHALL keep the other columns' real sizes, and SHALL lower the cabinet to its tallest (deepest) column when none is left at the cabinet's size; a column of the cabinet's size SHALL keep no size of its own. Setting the cabinet's height or depth SHALL keep the columns' own sizes that stay smaller. A column added beside another SHALL take its size, and mirroring SHALL carry the sizes with their columns.

#### Scenario: Lowering the last full-height column
- **WHEN** a 2000 mm cabinet has columns of 1400 mm and 2000 mm and the second is set to 1800 mm
- **THEN** the cabinet is 1800 mm high, the second column has no size of its own and the first stays 1400 mm

#### Scenario: Cabinet lowered under a column's size
- **WHEN** a column of depth 400 mm is in a cabinet whose depth is set to 380 mm
- **THEN** the column takes the cabinet's depth
