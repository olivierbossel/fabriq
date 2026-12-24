# furniture-design Specification

## Purpose
Defines the structured, workshop-independent description of a piece of furniture that users, the UI and AI drawing intake produce and the engine consumes.

## Requirements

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
The design schema SHALL be exportable as JSON Schema, so that external producers (UI, AI models) can be constrained to it. The version 2 schema and the version 1 schema SHALL both be exportable.

#### Scenario: JSON Schema export
- **WHEN** the JSON Schema of the design is requested
- **THEN** a valid JSON Schema document describing cabinets, columns, the compartment tree, elements and fronts is returned

#### Scenario: Version 1 JSON Schema
- **WHEN** the version 1 JSON Schema is requested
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

### Requirement: Materials and handles with inheritance
A design SHALL allow board choices for the slots carcass, shelf, front, back, drawer box and glass on the design defaults, a cabinet, a column, a compartment and an element, and a handle (model, push, pre-drill or none) on the same levels and on a front. The effective value SHALL be the nearest one, from the element up to the design defaults, then the company profile. The engine SHALL report where the effective value comes from (level and id) and whether it is inherited.

#### Scenario: Niche in another colour
- **WHEN** a compartment sets its front board to a profile board and its cabinet sets another
- **THEN** the compartment's door uses the compartment's board and the resolution says it comes from that compartment

#### Scenario: Profile default
- **WHEN** no level sets the shelf board
- **THEN** shelves use the profile's carcass board and the resolution says it comes from the profile and is inherited

### Requirement: Design templates
The engine SHALL provide cabinet templates: wardrobe, bookcase, TV unit, desk, sideboard and free-form. Each template SHALL be a valid version 2 cabinet that derives without blocking messages or warnings with the sample company profile. A template asked for without glass SHALL have no glass front and no glass shelf, so that it derives without a blocking message with a profile that has no glass board.

#### Scenario: Template manufacturable
- **WHEN** a design is made from any template and derived with the sample profile
- **THEN** it is manufacturable and has no warning

#### Scenario: Template without glass
- **WHEN** a cabinet is added from any template without glass and derived with a profile that has no glass board
- **THEN** it has no `no_glass_board` message

### Requirement: Mirror and exact sizes
The engine SHALL offer edit operations to mirror a cabinet left to right (columns, width splits, hinge sides, fillers, overhangs, side and back cut-outs) and to give a compartment an exact height or width by moving the board next to it, leaving the input unchanged and the other sizes as they are.

#### Scenario: Mirrored sideboard
- **WHEN** a cabinet with a left-hinged door in its first column is mirrored
- **THEN** its last column has a right-hinged door and the cabinet width is unchanged

#### Scenario: Niche height typed
- **WHEN** the lower of two niches 900 mm high each is given 700 mm
- **THEN** the lower niche is 700 mm high and the upper one takes the difference

### Requirement: Finish textures
A finish SHALL name a texture by a built-in id (`oak`, `walnut`) or a library id (`tex_` and 12 hexadecimal digits), and MAY set a rotation of 0 or 90 degrees and a scale between 0.1 and 10. A finish set at a level of the design SHALL apply to the parts whose board that level chose, over the board's own finish; when the design names another texture, the board's rotation and scale SHALL NOT carry over.

#### Scenario: Rotation
- **WHEN** a finish sets rotation 45
- **THEN** the design is refused

#### Scenario: Board finish under a design finish
- **WHEN** a board has roughness 0.5 and a texture, and a shelf sets another texture on the same board
- **THEN** the shelf shows the other texture with roughness 0.5

### Requirement: Textures of single pieces
A design SHALL record the pieces that have a texture of their own: a cabinet in `finishes` (source without the cabinet's id, role and finish), a fascia or a filler in its own `finish`. A piece's own texture SHALL win over every level of the design and over the board's finish. Setting the board or the texture of a slot at a level SHALL clear those of the single pieces it covers. Copies, mirrored cabinets and AI reworks SHALL keep them, and those of pieces that are gone SHALL be dropped. A finish MAY record whether its texture has a grain (`grain`), since the engine does not read the texture library. Without a texture of their own, fascias, fillers and plinth fronts SHALL follow their cabinet's. Designs without these fields SHALL read and derive as before.

#### Scenario: Left side alone
- **WHEN** the left side of a cabinet gets a texture of its own
- **THEN** only that side changes, and mirroring the cabinet moves the texture to the right side

#### Scenario: Whole carcass afterwards
- **WHEN** the carcass texture of that cabinet is then set
- **THEN** the left side shows it like the other carcass pieces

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

### Requirement: Sloped top
A cabinet's top SHALL be able to slope from side to side: `top.slope = { low: "left" | "right", height }`, where `height` is the outside height at the low side and the cabinet's height is the high side. The field SHALL be optional in design version 2 with no schema version change, and version 1 designs SHALL carry it as `slope` on the cabinet, migrated to the top's slope and downgraded back, with their issue paths mapped both ways. A design without a slope SHALL derive exactly the parts, hardware, messages, layout and machining programs of the engine before sloped tops; property tests SHALL prove it against a frozen copy of that engine.

#### Scenario: Older design
- **WHEN** a version 2 design saved before sloped tops is derived
- **THEN** its parts, hardware, messages, layout and machining programs are those of the previous engine

#### Scenario: Version 1 slope
- **WHEN** a version 1 design whose cabinet has `slope: { low: "left", height: 1400 }` is migrated
- **THEN** the version 2 cabinet's top is a board with that slope, and `cabinets.0.slope.height` maps to `cabinets.0.top.slope.height`

### Requirement: Sloped top edits
Setting a slope SHALL clamp its low side to the range the profile allows: at least the base, the carcass boards and the smallest compartment the machines take, and no steeper than 45° over the cabinet's width; at most 1 mm under the cabinet's height. Removing the slope SHALL make the top level. Changing the top's kind or overhangs SHALL keep the slope; setting the cabinet's height at or under the low side SHALL make the top level; mirroring SHALL move the low side to the other side.

#### Scenario: Clamped low side
- **WHEN** the low side of a 1200 mm wide, 2000 mm high cabinet is set to 300 mm
- **THEN** it becomes 800 mm (45° over 1200 mm)

#### Scenario: Mirror
- **WHEN** a cabinet whose top is low on the left is mirrored
- **THEN** its top is low on the right at the same height

### Requirement: Turned pieces
A part's length SHALL be its grain direction. A design SHALL record the pieces whose grain is turned from their role's usual direction: a cabinet in `turned` (source without the cabinet's id, and role), a fascia or a filler in its own `turned` flag, a plinth front on its first cabinet. Designs without them SHALL read and derive as before. Turning a piece twice SHALL give back the same design.

#### Scenario: Mirrored cabinet
- **WHEN** a cabinet whose left side is turned is mirrored
- **THEN** its right side is turned

#### Scenario: Rework by a model
- **WHEN** a design with turned pieces is reworked with AI
- **THEN** the request does not mention them and the pieces still there keep their grain

### Requirement: Place of a unit piece in depth
A fascia, a filler and a plinth front SHALL each stand in the plane of the fronts (`fronts`), level with the carcass front, or at a distance in mm behind it, measured to the piece's front face. A piece in the plane of the fronts SHALL stay there when the front board changes; that plane SHALL be the carcass front where every front is inset. A piece without a choice SHALL stay where it was: a fascia level with the carcass, a filler before it, a plinth at its setback. A plinth front's place SHALL be the same for every cabinet over it. A fascia or a plinth front standing before the carcass of a cabinet with overlay fronts SHALL be cut lower by the workshop's gap between doors, on the side of the doors; the cabinet and its fronts do not move.

#### Scenario: Plinth with the fronts
- **WHEN** the 100 mm plinth front of cabinets with 19 mm overlay doors is put with the fronts, with a 3 mm gap between doors
- **THEN** its front face stands 19 mm before the carcass and the board is cut 97 mm high

#### Scenario: Older file
- **WHEN** a design without these choices is read
- **THEN** its pieces, their places and the cut list are the same as before

### Requirement: Pieces of the unit
A board that runs across cabinets SHALL be one piece of the unit, named `@unit/<id>`, never a cabinet's. Fascias, fillers and worktops SHALL be entries of `trims`; a worktop SHALL list the cabinets it covers, with an optional thickness, overhangs and board. Designs whose cabinets still carry a worktop SHALL read with it lifted into `trims`, with its grain and finish. One plinth front SHALL stand under the floor cabinets side by side on the same plinth, but where a cabinet's `base` says that a new board starts (`split`) or that there is none (`front: false`). Each piece SHALL follow its cabinets when they change size, and get shorter or go with a cabinet that is removed.

#### Scenario: Older worktop
- **WHEN** a design whose first cabinet has a worktop over 2 cabinets is read
- **THEN** `trims` has one worktop over both cabinets, and the cabinet has none

#### Scenario: Plinth made shorter
- **WHEN** the plinth front of three cabinets starts at the second one, and the third gets 100 mm wider
- **THEN** the board is 100 mm longer and there is still none under the first

### Requirement: Boards taken out
A cabinet SHALL record in `removed` the boards of its carcass taken out (sides, bottom, rear plinth board, the top and back of columns of their own size). They SHALL have no part, joint or connector; the openings SHALL keep their sizes. A cabinet without a side, its bottom or a top taken out SHALL give the warning `carcass_board_missing`, never a blocking message. Mirroring SHALL swap the sides.

#### Scenario: Left side taken out
- **WHEN** `removed` of a cabinet is `["sideL"]`
- **THEN** the parts list has its right side only, its openings are as before and `carcass_board_missing` is a warning
