## MODIFIED Requirements

### Requirement: Rooms
The user SHALL choose a room preset (kitchen, living room, bedroom, office, entrance, studio) and SHALL be able to change the walls (painted in a colour, or a texture), the floor (oak parquet, tiles, concrete, carpet, or a texture), the room's width, depth and height (width and depth automatic when empty), the window, the door opening and the props. Floor and wall textures SHALL come from the built-in veneers or the texture library, each with a quarter turn and a scale, and SHALL be shown at their real size (one image per tile size in mm), on the floor across the room and on each wall along its length; the ceiling, skirting and window SHALL keep their own materials. A texture missing from the library SHALL fall back to the built-in floor or the wall colour. The choices SHALL be saved in the scene; scenes saved before textures existed SHALL open with the built-in floor and painted walls. Choosing a preset SHALL bring its built-in floor and wall colour and remove room textures. Rooms SHALL have skirting and a ceiling, except the studio, which is a floor and a backdrop. The furniture SHALL stand against the back wall with an offset from its middle, with its fronts closed, all open or a chosen set open, and the props SHALL stay clear of the furniture. In the Render step G SHALL open the floor's texture picker and ⇧G the walls'.

#### Scenario: Preset
- **WHEN** the user chooses Kitchen
- **THEN** the room gets the kitchen's walls, tiled floor, window and props, its size goes back to automatic and room textures are removed

#### Scenario: Doors open
- **WHEN** the user sets Fronts to Open
- **THEN** the furniture's doors and flaps are shown open and drawers pulled out

#### Scenario: Library parquet at real size
- **WHEN** the user picks a 1200 × 900 mm library parquet for the floor of a 4800 mm wide room
- **THEN** the floor shows the image four times across the room, and a render shows the same

#### Scenario: Panelled walls
- **WHEN** the user picks the built-in walnut veneer for the walls with a quarter turn
- **THEN** the walls show walnut with its grain turned, and the ceiling, skirting and window are unchanged

#### Scenario: Older scene
- **WHEN** a project saved before room textures is opened in Render
- **THEN** its room shows the same floor and wall colour as before

#### Scenario: Missing texture
- **WHEN** the floor's library texture was deleted from the library
- **THEN** the floor shows the built-in floor of the scene and the Floor button says the texture is missing
