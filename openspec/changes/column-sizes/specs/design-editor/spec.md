## ADDED Requirements

### Requirement: Column height and depth
The column inspector SHALL show the column's outside Height and Depth beside its clear width, within the range the engine gives from the company profile and the cabinet (at least the base, boards and the clear size the profile's machines, slides and back need; at most the cabinet's), with a Full size button when the column has a size of its own. The cabinet's Height and Depth fields SHALL keep the columns' own sizes that stay smaller. In the elevation the carcass SHALL be drawn by runs (a lower column with its own top, the upright beside it rising to the taller top), the selected column (or a selection inside it) SHALL show a grip on its top edge that sets its height by dragging, with a live label, snapping to the other columns' heights and the cabinet's and stopping at the range (Alt drags freely), and nudge buttons beside it; a column of its own height SHALL show its height above its top, which can be typed by double-click, and a column of its own depth SHALL show its depth.

#### Scenario: Dragging a column's top
- **WHEN** the user selects the middle column of a 2000 mm wall unit and drags its top grip down to 1200 mm
- **THEN** the middle column becomes 1200 mm high with its own top, the label shows the height during the drag, the other columns and the cabinet's height are unchanged, and the 3D view shows the step

#### Scenario: Typing a depth
- **WHEN** the user types 400 in the Depth field of a column of a 600 mm deep cabinet
- **THEN** that column ends 400 mm from the front, its depth is shown in the elevation, and its back moves forward in 3D

#### Scenario: Out of range
- **WHEN** the user types a column height above the cabinet's
- **THEN** the field shows the allowed range and nothing changes
