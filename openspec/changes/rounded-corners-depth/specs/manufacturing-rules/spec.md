## ADDED Requirements

### Requirement: Checks of corners rounded in the depth
A corner that cannot be built SHALL be refused with a blocking message giving the reason and left square: slope, columns of their own size, no top or an overhanging one, a board taken out, a filler or skirting cut-out beside it, a curve of another view at the same corner of the cabinet, a board bent two ways. Anything that stands in a curve and cannot follow it SHALL be a blocking message naming it, and SHALL not be moved.

#### Scenario: Two curves at one corner
- **WHEN** the front left corner is round seen from above and the front top corner is rounded seen from the side
- **THEN** a blocking message says the two curves meet and that one stays square
