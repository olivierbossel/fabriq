## MODIFIED Requirements

### Requirement: Chosen open fronts
The Furniture section of Present mode SHALL offer Fronts: Closed, Open or Custom. Custom SHALL list the fronts grouped by cabinet and column with readable names (Door, Left door, Drawer 1, Inner drawer 1, Pull-out 1, Flap), each with a switch, plus Open all and Close all; clicking a front in the scene SHALL toggle it while Custom is chosen, the nearest part hit deciding (a click on the carcass toggles nothing). The choice SHALL be saved in the scene (`furniture.openFronts`, `null` for all) so that older scenes open unchanged and renders keep it. The open fronts SHALL take collision-free poses as in the 3D view, also against the walls, the ceiling and the room objects; the last front the user opened SHALL win over the others. Opening a drawer or pull-out behind a door SHALL open that door with it, shown on in the list with a "For drawer" mark; closing that door SHALL put the drawers behind it back in. Path-traced and fast renders SHALL use the same poses. A front limited or kept closed by the resolution SHALL be marked in the list, a drawer kept in by its door as "Door in the way".

#### Scenario: One door and one drawer
- **WHEN** the user chooses Custom and opens the left door of column 1 and the top drawer of column 2
- **THEN** only those two fronts are open in the scene and in the next render, and the choice is there when the project opens again

#### Scenario: One inner drawer
- **WHEN** Custom is chosen and the user opens Inner drawer 1 of a column with a pair of doors
- **THEN** both doors open, marked "For drawer", and only that drawer slides out, in the scene and in the render

#### Scenario: Closing its door
- **WHEN** an inner drawer is open and the user switches off a door in front of it
- **THEN** the door closes and the drawer goes back in

#### Scenario: Clicking a front
- **WHEN** Custom is chosen and the user clicks a closed drawer or inner drawer in the scene
- **THEN** the drawer opens and its switch in the list turns on

#### Scenario: Older scene
- **WHEN** a scene saved before this change with Doors open on is read
- **THEN** every front is open, as before, inner drawers included

#### Scenario: Against a wall
- **WHEN** the furniture stands against a side wall and the door next to it opens
- **THEN** the door stops before the wall or stays closed
