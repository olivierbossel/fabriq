## MODIFIED Requirements

### Requirement: Fronts and exploded view
The 3D view SHALL offer toggles to open the fronts (doors turn on their hinges, flaps on their edge, drawers, inner drawers and pull-outs slide out, animated), to hide doors and drawer fronts, to show an exploded view, and to show the overall dimensions. When the system asks for reduced motion, opening and the exploded view SHALL appear without animation. In the editor, the Interior tab SHALL open the fronts and the Fronts tab SHALL close them. Open fronts SHALL open as far as their hardware allows (hinge angle from the design: 110° standard, 165° wide; drawers, inner drawers and pull-outs to their runner length) and SHALL NOT intersect each other, the furniture's other parts, closed fronts, handles or the floor, at any step of the opening. A colliding door or flap SHALL open less (down to 60°) before a drawer is pulled out less (down to 40 % of its runner); a front that still collides SHALL stay closed, the lower priority one first (doors before drawers, then a fixed order). A drawer or pull-out behind a door SHALL only come out when that door is open far enough to clear it; a door with a drawer out behind it SHALL NOT open less for another front, and a drawer that meets its own door SHALL come out less or stay in.

#### Scenario: Hiding the fronts
- **WHEN** the user turns the fronts off
- **THEN** doors and drawer fronts disappear and the shelves and drawer boxes behind them are visible

#### Scenario: Opening the doors
- **WHEN** the user turns Open fronts on
- **THEN** the doors swing open on their hinge side and the drawers slide out

#### Scenario: Inner drawers
- **WHEN** the user turns Open fronts on for a column with a pair of doors over inner drawers
- **THEN** the doors open fully and the inner drawers slide out without touching the doors

#### Scenario: A door next to open drawers
- **WHEN** a door hinged on the side of a column of drawers opens together with the drawers, with no drawer behind it
- **THEN** the door stops short of the pulled-out drawers and its handle does not pass through them

#### Scenario: No collision
- **WHEN** any set of fronts of any design is opened
- **THEN** no two moving fronts, and no moving front and a still part, overlap by more than the tolerance
