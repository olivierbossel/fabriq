## MODIFIED Requirements

### Requirement: Rooms
The user SHALL choose a room preset (kitchen, living room, bedroom, office, entrance, studio) and SHALL be able to change the wall colour, the floor (oak parquet, tiles, concrete, carpet), the room's width, depth and height (width and depth automatic when empty), the window, the door opening and the props. Rooms SHALL have skirting and a ceiling, except the studio, which is a floor and a backdrop. The furniture SHALL stand against the back wall with an offset from its middle, with its fronts closed, all open or a chosen set open, and the props SHALL stay clear of the furniture.

#### Scenario: Preset
- **WHEN** the user chooses Kitchen
- **THEN** the room gets the kitchen's walls, tiled floor, window and props, and its size goes back to automatic

#### Scenario: Doors open
- **WHEN** the user sets Fronts to Open
- **THEN** the furniture's doors and flaps are shown open and drawers pulled out

## ADDED Requirements

### Requirement: Chosen open fronts
The Furniture section of Present mode SHALL offer Fronts: Closed, Open or Custom. Custom SHALL list the fronts grouped by cabinet and column with readable names (Door, Left door, Drawer 1, Pull-out 1, Flap), each with a switch, plus Open all and Close all; clicking a front in the scene SHALL toggle it while Custom is chosen. The choice SHALL be saved in the scene (`furniture.openFronts`, `null` for all) so that older scenes open unchanged and renders keep it. The open fronts SHALL take collision-free poses as in the 3D view, also against the walls, the ceiling and the room objects; the last front the user opened SHALL win over the others. Path-traced and fast renders SHALL use the same poses. A front limited or kept closed by the resolution SHALL be marked in the list.

#### Scenario: One door and one drawer
- **WHEN** the user chooses Custom and opens the left door of column 1 and the top drawer of column 2
- **THEN** only those two fronts are open in the scene and in the next render, and the choice is there when the project opens again

#### Scenario: Clicking a front
- **WHEN** Custom is chosen and the user clicks a closed drawer in the scene
- **THEN** the drawer opens and its switch in the list turns on

#### Scenario: Older scene
- **WHEN** a scene saved before this change with Doors open on is read
- **THEN** every front is open, as before

#### Scenario: Against a wall
- **WHEN** the furniture stands against a side wall and the door next to it opens
- **THEN** the door stops before the wall or stays closed
