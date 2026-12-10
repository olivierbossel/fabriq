## ADDED Requirements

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
