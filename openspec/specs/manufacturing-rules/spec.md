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
