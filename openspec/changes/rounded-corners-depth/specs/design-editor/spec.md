## ADDED Requirements

### Requirement: Corners in three views
The Corners panel SHALL have a front, a top and a side view, each with a drawing to scale whose dots set the radii by dragging and with the arrow keys, the four radii, "Same radius for all corners" and the method of each rounded corner. A corner that cannot be round SHALL show why.

#### Scenario: Rounding from the side
- **WHEN** the user opens the Side view and drags the Front top dot inward
- **THEN** the elevation and the 3D view show the top rolling down into the front, in one undo step
