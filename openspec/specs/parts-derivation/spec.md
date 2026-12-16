# parts-derivation Specification

## Purpose
Turns a furniture description into the exact parts and hardware a given workshop must produce, applying that workshop's construction standards.

## Requirements

### Requirement: Deterministic parts list
Given the same design and the same profile, the engine SHALL always produce the same parts list and hardware list, in the same order, with the same identifiers.

#### Scenario: Repeat derivation
- **WHEN** the same design and profile are derived twice
- **THEN** both results are deeply equal

### Requirement: Part attributes
Each part SHALL state:
- identifier, cabinet, name and role (side, top, bottom, upright, fixed shelf, adjustable shelf, back, plinth, door, drawer front, drawer side, drawer front/back, drawer bottom);
- board, length, width and thickness in mm, and quantity;
- grain direction (along the length, or none);
- edge band per side (two long sides, two short sides, or none);
- counts of machining operations: holes, hinge cup holes, grooves.

The counts SHALL follow the rules used to place the operations (machining capability): connectors count their cam, bolt and dowel bores on both mating parts, including drawer box sides and ends; shelf-pin holes follow the shelves or the system-32 rows; slide holes come from the slide's mounting data; handle holes from the handle's hole spacing; drawer-front fixing holes exist only with a drawer box; plinth boards have none.

Identical parts within a cabinet SHALL be merged into one line with a quantity.

#### Scenario: Identical shelves merged
- **WHEN** a column contains 4 identical adjustable shelves
- **THEN** the parts list contains one adjustable-shelf line with quantity 4

#### Scenario: Counts equal the placed operations
- **WHEN** a cabinet with doors, drawers and adjustable shelves is derived and machined
- **THEN** every line's hole, hinge-cup and groove counts equal the operations placed on each of its pieces

### Requirement: Carcass construction
The carcass SHALL be built with:
- full-height sides;
- top and bottom between the sides;
- full-height uprights between columns, standing between top and bottom;
- fixed shelves between sections, spanning the column.

The carcass height SHALL equal the overall height minus the base height. The back SHALL follow the profile's back type:
- inset backs sit in grooves and enlarge by the groove depth on every side, and inner parts are shortened in depth to stay in front of the back;
- overlay backs cover the full rear and reduce side depth by the back thickness;
- `none` gives no back.

#### Scenario: Simple carcass with plinth
- **WHEN** a single-column cabinet 600×800×560 mm is derived with 19 mm carcass board, plinth base 80 mm and no back
- **THEN** the parts include 2 sides 720×560×19, a top and a bottom 562×560×19, and front and rear plinth boards

### Requirement: Fronts
Overlay doors and drawer fronts SHALL be sized from the section opening plus, at each edge, the whole of an outer carcass board (side, top, bottom) or half of an inner one (upright, fixed shelf, divider), less half the profile door gap; past an edge with no board (no top) they SHALL stop half a gap short. Fronts of cabinets standing side by side SHALL therefore keep one door gap between them, as inside one cabinet (a 600 mm one-door cabinet with a 3 mm gap: a 597 mm door).
- A double door SHALL be split into two leaves separated by the door gap.
- Stacked drawer fronts SHALL share the section height equally, with the door gap between them.
- Fronts SHALL be banded on all four sides with the front edge band. Carcass parts SHALL be banded on their visible front edge with the carcass edge band.

#### Scenario: Single door size
- **WHEN** a door section has a clear opening of 562 mm wide and 682 mm high in 19 mm carcass board, with a 3 mm door gap
- **THEN** the door is 578 mm wide and 698 mm high

### Requirement: Drawer boxes and hardware
Each drawer SHALL produce:
- a front;
- two box sides, box front and back from the drawer box board;
- a bottom from the drawer bottom board;
- one slide pair: the longest slide from the profile that fits in the inner depth minus the rear clearance.

Box width SHALL be the opening width minus the profile width deduction. Box height SHALL be the front height minus the profile height deduction.

#### Scenario: Slide selection
- **WHEN** the inner depth is 540 mm, the rear clearance 10 mm, and slides of 450, 500 and 550 mm exist
- **THEN** the 500 mm slide is selected

### Requirement: Hardware list
The engine SHALL derive hardware with quantities:
- hinges per door leaf from the profile hinge table by door height;
- 4 shelf pins per adjustable shelf;
- connectors per carcass joint as set in the profile;
- feet (when the base type is feet) or none;
- one handle per front when a handle is configured;
- slides per drawer.

#### Scenario: Hinges by height
- **WHEN** a door leaf is 1700 mm high and the hinge table is ≤900:2, ≤1600:3, ≤2000:4
- **THEN** 4 hinges are listed for that leaf

### Requirement: Parts of the compartment tree
The engine SHALL derive parts and hardware from the compartment tree:
- a divider for each split whose children are side by side or stacked, unless the split has no divider;
- shelves per element (fixed, adjustable with shelf pins, half depth, glass shelves from the glass board), pull-out shelves with slides, rails with their fittings, drawers with fronts, boxes and slides (inner drawers behind a front without their own front);
- one front per fronted compartment covering every slot below it: doors with hinges by height (glass or wide hinges when asked), a fixed panel with clips, a lift-up or drop-down flap with its stay, glass fronts from the glass board;
- per-niche backs, a top with overhangs, a plinth or feet, fillers, and both faces of a double-sided cabinet edged.
Part paths SHALL use the ids of the tree (cabinet/column/compartment/element). A fitting the profile does not set SHALL be left out of the hardware and reported.

#### Scenario: Glass shelf
- **WHEN** a leaf has one glass shelf and the profile has a glass board
- **THEN** the parts list has one `glass_shelf` part from the glass board, without edge banding

#### Scenario: Door spanning two slots
- **WHEN** a height split of two leaves carries one left-hinged front
- **THEN** one door covers both slots and gets the hinge count for its full height

#### Scenario: Migrated design unchanged
- **WHEN** any version 1 design is derived before and after migration (seeded property test)
- **THEN** parts, hardware, messages and layout are equal

### Requirement: Inner drawers clear of the hinges
Drawers behind a hinged door (single leaf or pair) SHALL stand on spacers, as real inner drawers do: on each side of the opening the fronts and the boxes SHALL keep clear by the profile's inner drawer spacer (`construction.drawer.innerSpacer`, 16 mm in the sample profile), widened when the door turned 90° or more would still reach them (an overlay leaf: its thickness less half the carcass board plus half the gap; an inset leaf adds its own thickness), plus 1 mm. Fronts SHALL be the opening's width less two spacers, boxes that width less the box width deduction, centred in the opening. Drawers behind a flap or a panel, and inner drawers with no door, SHALL keep the door gap as before.

#### Scenario: Cabinets side by side
- **WHEN** a two-column cabinet of doors and a cabinet of drawers, each 600 mm wide, stand side by side with a 3 mm gap
- **THEN** every front is 3 mm from the next one, across the upright and across the two cabinets' sides, and the outer fronts end 1.5 mm inside the furniture's ends

#### Scenario: A pair of doors over inner drawers
- **WHEN** a 762 mm opening behind a pair of doors holds two drawers with the sample profile
- **THEN** each drawer front is 730 mm wide, placed 16 mm from each side, and the box ends are 762 − 32 − 42 − 2 × 16 mm long

#### Scenario: A thin spacer
- **WHEN** the profile's spacer is 0 mm and the 19 mm doors overlay half of a 19 mm board with a 3 mm gap
- **THEN** the drawers keep 12 mm from each side (11 mm protrusion plus 1 mm)

#### Scenario: Behind a flap
- **WHEN** drawers sit behind a lift-up flap
- **THEN** their fronts are the opening less the door gap on each side, as before

### Requirement: Carcass of columns of their own size
Neighbouring columns of the same outside height and depth SHALL form a run. A cabinet of one run SHALL be built as before. With several runs:
- each run SHALL have its own top, bottom and back between the boards left and right of it, named `<cabinet>/top<i>`, `/bottom<i>` and `/back<i>` (`i` the index of its first column), as wide as the run's clear span, its top and bottom as deep as the run's sides;
- the upright between two runs (`/upright<i>`) SHALL stand on the base, rise to the taller run's top, be as deep as the deeper run's uprights and be joined to both runs' tops and bottoms like a side;
- a back SHALL pass behind such an upright when its run is deeper (behind all of it) or as deep (to its middle); the back of a strictly shallower run SHALL sit in a groove of that upright (inset back, counted as one groove of the upright) or butt against it (overlay back);
- the sides SHALL be as high and deep as the first and last columns, fillers as high as the column beside them, and the rear plinth board SHALL stand under the back of the shallowest column;
- every compartment of a column SHALL take its column's inner height and depth, so shelves, drawers, slides and fronts follow the column.

#### Scenario: Lower middle column
- **WHEN** a cabinet 1200×2000×600 mm on an 80 mm plinth with 19 mm boards has three columns and the middle one is 1200 mm high
- **THEN** the parts list has three tops (`top0`, `top1`, `top2`), the sides and both uprights are 1920 mm long, the middle column's clear height is 1082 mm and its back is shorter than the others

#### Scenario: Shallower column
- **WHEN** the second of two columns of a 600 mm deep cabinet with an inset back is 400 mm deep
- **THEN** its bottom and the right side are 400 mm deep, the upright between the columns is 587 mm deep with one groove, and the first column's back passes behind the upright

#### Scenario: Neighbours of the same size
- **WHEN** the first two of three columns are both 1500 mm high
- **THEN** they share one top, one bottom and one back, and the upright between them stands between that top and bottom

### Requirement: Angled parts under a sloped top
Under a sloped top, every piece the slope reaches SHALL be cut to it and SHALL carry its angled cuts: where (one end, both ends or one edge), the kind (bevel through the thickness, or face cut making a trapezoid), the angle in degrees to 0.1° and the short side in mm. Its length and width SHALL be the blank's (long point) sizes. The top SHALL lie between the sides with both ends bevelled; sides, uprights and dividers SHALL have a bevelled top end; the cabinet back, back elements, doors and panels SHALL be face-cut. Shelves, rails, bottoms, fillers and the plinth SHALL stay rectangles. The cuts SHALL be part of what makes two parts the same part line. Joints at the sloped top SHALL not be drilled and an info message SHALL say how many.

#### Scenario: Sloped wall unit
- **WHEN** a 2400 mm wide, 2000 mm high unit with 19 mm boards has its top 300 mm lower on the left
- **THEN** the top has both ends bevelled at 7.1°, the left side is shorter than the right one and has a bevelled top end, and the back is face-cut along one edge

#### Scenario: Same parts, different cuts
- **WHEN** two uprights have the same blank size but different angles
- **THEN** they are two part lines

### Requirement: Parts with a turned grain
A turned part SHALL have its length and width swapped with its edges (length 1 and 2 with width 1 and 2) and its angled cuts, SHALL be marked `turned`, SHALL keep its length along the sheet whatever the board, and SHALL NOT merge with a part that is not turned. Glass and the sloped top SHALL keep their direction. A turned plinth front or fascia SHALL be cut in lengths that fit the sheet's width.

#### Scenario: One door turned
- **WHEN** one of four equal doors is turned
- **THEN** the parts list has a line of three doors and a line of one, with length and width swapped

#### Scenario: Drawer front
- **WHEN** a drawer front is turned
- **THEN** the sides, ends and bottom of its box are unchanged
