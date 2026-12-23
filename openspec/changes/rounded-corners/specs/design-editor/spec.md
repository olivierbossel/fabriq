## ADDED Requirements

### Requirement: Corner handles and the Corners panel
When a cabinet is selected in the elevation, a handle inside each corner that can be round SHALL set its radius by dragging along the diagonal, with a live radius label, snapping to 0, the board thickness and the other corners' radii; Alt SHALL set the corner on the other side too; Esc SHALL cancel; a drag SHALL be one undo step; the handle SHALL be a focusable button whose arrow keys change the radius. The cabinet panel SHALL have a Corners section with each corner's radius and method; the Top and Worktop panels SHALL set the corners seen from above.

#### Scenario: Rounding a console
- **WHEN** the user drags the top-left handle of a selected console inward
- **THEN** the elevation shows the curve, the label shows the radius, and the parts list shows a corner block
