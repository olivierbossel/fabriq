## ADDED Requirements

### Requirement: Rounded corners in the depth
A cabinet SHALL accept a rounded corner on each edge where a side, the top or the bottom meets the front or the back, with an outside radius in mm and a method. Edits SHALL keep the radii within their range, swap left and right when mirroring, square the corners of a board taken out and keep them within a lower or shallower cabinet. Version 1 designs SHALL carry them as `verticalCorners` and `sideCorners`.

#### Scenario: Squared again
- **WHEN** a rounded corner is set back to 0
- **THEN** the design and its parts are exactly those before it was rounded
