## MODIFIED Requirements

### Requirement: Chosen open fronts
The Furniture section of Present mode SHALL offer Fronts: Closed, Open or Custom. Custom SHALL list the fronts grouped by cabinet and column with readable names (Door, Left door, Drawer 1, Inner drawer 1, Pull-out 1, Flap), each with a switch, plus Open all and Close all; clicking a front in the scene SHALL toggle it, in every mode, the nearest part hit deciding (a click on the carcass toggles nothing), and pressing and dragging a front SHALL set how far it opens, as in the 3D view; either SHALL switch to Custom from what is shown. The choice SHALL be saved in the scene (`furniture.openFronts`: each front with its opening from 0 to 1, `null` for all) so that older scenes open unchanged (a front listed by its path alone is fully open) and renders keep it. A front set partly open SHALL show how far in the list. The open fronts SHALL take collision-free poses as in the 3D view, also against the walls, the ceiling and the room objects; the last front the user opened or dragged SHALL win over the others. Opening a drawer or pull-out behind a door SHALL open that door with it, shown on in the list with a "For drawer" mark; closing that door SHALL put the drawers behind it back in. Every change SHALL move the fronts with the transitions of the 3D view. Path-traced and fast renders SHALL use the same poses, at their end (never a front midway); while a render runs, the fronts SHALL NOT change. A front limited or kept closed by the resolution SHALL be marked in the list, a drawer kept in by its door as "Door in the way".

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
- **THEN** every front is open, as before, inner drawers included; a saved list of paths opens those fronts fully

#### Scenario: Against a wall
- **WHEN** the furniture stands against a side wall and the door next to it opens
- **THEN** the door stops before the wall or stays closed

#### Scenario: A door ajar in the render
- **WHEN** the user drags a door half open in the scene and renders
- **THEN** the list shows the door partly open, the scene file keeps its opening, and the fast and path-traced renders show the door at that opening

#### Scenario: Rendering right after a toggle
- **WHEN** the user clicks Open all and starts a render while the fronts are still moving
- **THEN** the render shows every front at its end pose

#### Scenario: During a render
- **WHEN** a path-traced render runs
- **THEN** the mode, the list, Open all, Close all, the O key and clicks in the scene leave the fronts as they are
