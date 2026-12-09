## ADDED Requirements

### Requirement: Column width limits from the profile
The engine SHALL give the smallest clear width of a column from the company profile. It SHALL take the largest of these rules:
- two carcass boards;
- the smallest part length of the machines plus the shelf clearances;
- for hinged doors, each leaf carrying its hinge cups;
- for drawers, a box no narrower inside than the smallest drawer front is high, after the runner deduction.

The editor SHALL use this minimum in the column and upright width fields and when dragging an upright.

#### Scenario: Minimum from the sample profile
- **WHEN** the minimum is asked for an empty column with the sample workshop profile
- **THEN** it is the larger of two carcass thicknesses and the smallest machine part length plus twice the shelf width clearance

#### Scenario: Drawers need more width
- **WHEN** a column holds drawers
- **THEN** its minimum is at least the runner deduction plus two drawer box boards plus the smallest drawer front height

#### Scenario: Dragging an upright
- **WHEN** an upright is dragged towards a column with a double door
- **THEN** the drag stops at that column's minimum width

### Requirement: Drawers replace shelves in their band
When drawers are added at a height to a niche that holds shelves, rails or pull-out shelves, the drawers SHALL take a compartment of their own below that height. The shelves inside that band SHALL be removed. The shelves above it SHALL keep their height from the floor of the niche. When drawers are added to the whole niche, they SHALL replace its shelves, rails, pull-outs and drawers, and keep its backs and cut-outs. Each case SHALL be one undo step.

#### Scenario: Drawers below shelves
- **WHEN** two drawers are added at 600 mm in a niche with shelves at 400 mm and 1200 mm
- **THEN** the shelf at 400 mm is removed, the shelf at 1200 mm keeps its height, and the drawers have their own compartment below the cut

#### Scenario: Drawers in the whole niche
- **WHEN** drawers are added without a height to a niche with two shelves and a back
- **THEN** the niche holds the drawers and the back, and no shelves

### Requirement: Camera kept after a manual move
The editor's 3D view SHALL refit its camera on its own only if the camera has not been moved by hand (orbit, pan, wheel or zoom buttons) since the last fit. Automatic refits happen when the fronts open or close, the exploded view changes, the view is resized or the overall size changes. The Fit button, a view preset and a change of cabinet SHALL always refit.

#### Scenario: Opening the doors after an orbit
- **WHEN** the user orbits the camera and then opens the doors
- **THEN** the camera stays where the user left it

#### Scenario: Fit after an orbit
- **WHEN** the user orbits the camera and then presses Fit
- **THEN** the camera frames the cabinet again, and later door toggles refit it

### Requirement: Selection restored on undo
Undo and redo SHALL restore the selection that was active when the design was last at that step, if it still exists. Otherwise the selection settles on its nearest remaining ancestor.

#### Scenario: Undo after deleting a shelf
- **WHEN** a shelf is selected and deleted (the selection moves to its niche), and the user presses undo
- **THEN** the shelf is back and selected again

#### Scenario: Redo
- **WHEN** the user then presses redo
- **THEN** the shelf is gone again and its niche is selected

### Requirement: Short elevation hint
The line under the elevation SHALL be a short label with an info tip that holds the full explanation. It SHALL fit without truncation at a 1280 px window in English, French, German and Italian.

#### Scenario: French at 1280 px
- **WHEN** the editor is open in French in a 1280 px window
- **THEN** the hint is shown in full and its info tip explains clicks and Escape
