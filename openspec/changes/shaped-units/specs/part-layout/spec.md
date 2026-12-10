## ADDED Requirements

### Requirement: Outlines of shaped pieces
A piece cut to a sloped top SHALL be placed with its true outline across one axis (the piece is the outline extruded along it) and its box SHALL be the outline's bounds; the top SHALL carry its tilt in degrees. Turning a cabinet SHALL turn the outlines and the tilt with it. Every outline SHALL stay inside its box and under the slope.

#### Scenario: Sloped side
- **WHEN** a unit's top is low on the left
- **THEN** the left side's outline is a quadrilateral whose top edge follows the slope, inside the side's box
