# manufacturing-rules Specification

## Purpose
Tells the user, with coded and levelled messages, whether a design can be manufactured by the selected workshop and what to change when it cannot.

## Requirements

### Requirement: Levelled, coded messages
Each derivation SHALL return a list of messages. Each message SHALL have:
- a stable code;
- a level: `info`, `warning` or `blocking`;
- named parameters;
- the affected cabinet, and where relevant the affected part.

Message text SHALL NOT be part of the engine output; codes and parameters are translated by the UI.

#### Scenario: Message shape
- **WHEN** a shelf exceeds the maximum span
- **THEN** a message with code `shelf_span_exceeded`, level `warning` and parameters `{span, max}` is returned for that part

### Requirement: Manufacturability gate
A design SHALL be manufacturable only when no `blocking` message exists. The result SHALL expose a boolean `manufacturable`.

#### Scenario: Blocking message present
- **WHEN** any part exceeds the sheet size of its board
- **THEN** `manufacturable` is false

### Requirement: Material and machine limits
The engine SHALL report as blocking:
- `part_exceeds_sheet`: a part that does not fit on its board's sheet after trim. Rotation is allowed only for boards without grain.
- `part_exceeds_machine`: a part longer or wider than the maximum of any machine that has such a limit.
- `part_too_small`: a part shorter or narrower than the minimum of any such machine.
- `invalid_dimension`: any part with a non-positive dimension.

#### Scenario: Part longer than the sheet
- **WHEN** a side is 2900 mm long and the board sheet is 2800 mm long with 10 mm trim
- **THEN** a blocking `part_exceeds_sheet` message is returned for that part

#### Scenario: Negative computed size never passes silently
- **WHEN** resizing makes a computed part width negative
- **THEN** a blocking `invalid_dimension` message is returned and the part is still listed for diagnosis

### Requirement: Construction checks
The engine SHALL report:
- `shelf_span_exceeded` (warning): a shelf whose span exceeds the profile maximum.
- `door_too_wide` (warning): a door leaf wider than the profile's recommended maximum.
- `door_too_tall` (blocking): a door leaf taller than the largest height in the hinge table.
- `drawer_front_too_small` (blocking): a drawer front below the profile minimum height.
- `no_slide_fits` (blocking): no slide fits the available depth.
- `dimensions_overflow` (blocking): given widths or heights exceed the available space.
- `no_back_stability` (info): a cabinet without a back panel.

#### Scenario: Door wider than recommended
- **WHEN** a single door leaf is 700 mm wide and the profile maximum is 600 mm
- **THEN** a `door_too_wide` warning is returned with parameters `{width: 700, max: 600}`

#### Scenario: Drawer too shallow for slides
- **WHEN** the shortest available slide is 270 mm and the inner depth minus rear clearance is 250 mm
- **THEN** a blocking `no_slide_fits` message is returned

### Requirement: Rules of the version 2 elements
The engine SHALL check, with coded messages:
- glass parts larger or smaller than the profile limits (`glass_too_large`, `glass_too_small`, blocking) and glass without a glass board (`no_glass_board`, blocking);
- flaps smaller than the minimum (`flap_too_small`, blocking) or larger than the maximum (`flap_too_large`, warning), and a lift-up door rising above the cabinet (`lift_up_above_cabinet`, info);
- cut-outs closer to an edge than the profile distance (`cutout_too_close`, warning; blocking when the cut-out leaves the panel) and cut-outs on a panel that does not exist (`cutout_no_panel`, warning);
- top overhangs above the profile maximum (`overhang_exceeded`, warning);
- compartments without a back (`no_back_stability`, info);
- fittings the profile does not set (`fitting_not_set`, info).

#### Scenario: Glass door too tall
- **WHEN** a glass door is 1200 mm tall and the profile allows 1000 mm
- **THEN** a blocking `glass_too_large` message names the door

#### Scenario: Cut-out near the edge
- **WHEN** a cable cut-out on a back is 10 mm from its edge and the profile asks for 30 mm
- **THEN** a `cutout_too_close` warning names the cut-out

### Requirement: Checks of column sizes
The engine SHALL report:
- `column_exceeds_cabinet` (blocking) for a column higher or deeper than its cabinet, naming the column, the axis, its size and the cabinet's, and build it at the cabinet's size;
- `column_sizes_with_overhang` (blocking) when a cabinet with an overhanging top has columns of their own size, and build them at the cabinet's size;
- `column_depth_step_too_small` (blocking) when, with an inset back, two neighbouring columns differ in depth by less than the back's thickness plus half the groove clearance, naming the upright between them.

#### Scenario: Column taller than its cabinet
- **WHEN** a column of a 2000 mm cabinet has a height of 2100 mm
- **THEN** a blocking `column_exceeds_cabinet` names that column with the axis height, 2100 and 2000

#### Scenario: Depth step too small
- **WHEN** two columns of a cabinet with a 3 mm inset back differ by 3 mm in depth
- **THEN** a blocking `column_depth_step_too_small` names the upright between them with a minimum of 3.5 mm, and a 4 mm step gives none

### Requirement: Checks of the sloped top
The engine SHALL refuse with blocking messages: a slope whose low side is at or above the cabinet's height or below the smallest the carcass allows (`sloped_top_height`, with the range); a slope steeper than 45° (`sloped_top_too_steep`, rule `slopeAngle`); and a slope with column sizes, an overhang, a flap under it, or drawers not behind a door in a compartment reaching it (`sloped_top_unsupported`, naming which). When the height, column sizes or an overhang are refused, the slope SHALL be dropped so the rest still derives. Joints left undrilled at the slope SHALL give the info message `sloped_top_joints`.

#### Scenario: Too steep
- **WHEN** a 500 mm wide, 2000 mm high unit has its low side at 1400 mm
- **THEN** a blocking message says the slope is 50.2°, over 45°

#### Scenario: With column sizes
- **WHEN** a unit with a column of its own height gets a sloped top
- **THEN** a blocking message says a slope and column sizes cannot be combined, and the unit derives level

### Requirement: Checks of turned pieces
Checks on a door's height and width, a flap, a drawer front's height and a shelf's span SHALL use the piece as it stands, whatever its grain. The sheet check SHALL NOT rotate a piece whose grain is set.

#### Scenario: Turned side taller than the sheet's width
- **WHEN** a 2320 mm side is turned on a 2800 × 2070 board without grain
- **THEN** it is reported as too large for the sheet
