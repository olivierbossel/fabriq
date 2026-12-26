# scene-rendering Specification

## Purpose
Shows the furniture in a room for the customer: Present mode with rooms, HDR daylight and cameras, path-traced and fast renders kept in the project with a gallery, and a client sheet PDF without price.

## Requirements

### Requirement: Present mode
Present mode SHALL be the Render step of the project screen (⌘3), exclusive with the other steps. It SHALL show a resizable, collapsible side panel with Room, Light and Camera tabs and a render block, a viewport framed to the output format, and a gallery of the project's renders. Its code and assets SHALL load only when the step is first opened. Leaving the step SHALL cancel a running render and release its GPU resources. Without WebGPU the step SHALL say that it needs WebGPU and offer nothing else.

#### Scenario: Opening Present mode
- **WHEN** the user opens a project and presses ⌘3
- **THEN** the furniture is shown in a room, with the Room, Light and Camera tabs, the render block and the gallery

#### Scenario: Leaving during a render
- **WHEN** a path-traced render is running and the user switches to another step
- **THEN** the render stops, nothing is saved and the other step is shown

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

### Requirement: Light and environments
The scene SHALL be lit by an HDR environment chosen among morning, midday, overcast and evening, with rotation, intensity and the background visible, blurred or hidden. The environment SHALL light the room and its reflections and SHALL be seen through the window. The sun of the environment SHALL cast soft shadows through the window. On the desktop the user SHALL be able to download a 4k version of each environment, checked by size and SHA-256 from a fixed host, which the final render then uses; the browser preview SHALL say that this needs the desktop app.

#### Scenario: Evening light
- **WHEN** the user chooses Evening
- **THEN** the preview and the renders take the evening's warm, low light

#### Scenario: Damaged download
- **WHEN** a downloaded 4k environment does not match its SHA-256
- **THEN** the file is not kept and the user is told the download failed

### Requirement: Camera
The user SHALL choose a view (front, ¾ left, ¾ right, close-up, free), a focal length (24, 28, 35, 50, 85 mm), an output format (16:9, 4:3, 1:1, A4) and depth of field with an f-stop. Moving the camera in the viewport SHALL keep the position as the free view. Preset views SHALL frame the whole furniture and stay inside the room. The viewport SHALL show exactly the frame that will be rendered.

#### Scenario: Free view kept
- **WHEN** the user orbits the camera, closes Present mode and opens it again
- **THEN** the free view is chosen and shows the same position

### Requirement: Rendering
The default render SHALL be path traced and progressive, with a samples counter, a target per quality (Draft 32, Standard 128, High 256, Best 512 samples), a size (1920, 2560 or 3840 px wide), optional denoising, Stop (finish with the samples reached) and Cancel (discard). A fast rasterised render SHALL be offered as well. The interface SHALL stay responsive while rendering. Every finished render SHALL be saved into the project as a PNG with its settings, size, samples, denoising and duration.

#### Scenario: Standard render
- **WHEN** the user renders the living room at 1920 px in Standard quality
- **THEN** the progress shows samples out of 128 and the time left, and when it ends a denoised 1920 × 1080 image is added to the gallery

#### Scenario: Stop early
- **WHEN** the user presses Stop at 40 samples
- **THEN** the image with 40 samples is denoised and saved

### Requirement: Render gallery
The gallery SHALL show the project's renders, newest last. Opening a render SHALL show it large with its size, samples, duration and date, and SHALL offer export as PNG or JPEG, using it as the project thumbnail (or no longer), using its settings for the scene, and deleting it after confirmation. Deleting a render SHALL remove its image from the project.

#### Scenario: Render as thumbnail
- **WHEN** the user sets a render as the project thumbnail
- **THEN** the Projects list shows that render for the project, and the project file's thumbnail is the render

#### Scenario: Reopening the project
- **WHEN** the user renders, closes the app and opens the project again
- **THEN** Present mode shows the same room, light and camera and the render in the gallery

### Requirement: Client sheet
The Export menu SHALL offer a client sheet as an A4 PDF in the interface language: the workshop's name and contact, the project's name, the customer and the date, up to three renders (the thumbnail render first, then the latest), the front view with the overall width and height (and each cabinet's width when there are several) and the overall size, under it a section through the first floor cabinet, named in its caption, beside the furniture from above, both with their dimensions, and the boards with their colour and use, the edge bands and the handles. The client sheet SHALL NOT show any price. Without renders it SHALL show the drawings and the materials only, on one page as far as the materials leave room.

#### Scenario: Sheet with renders
- **WHEN** a project with three renders exports its client sheet
- **THEN** the PDF shows the three renders on the first page and the front view, the section, the view from above and the materials on the second, with "Overall 2400 × 2000 × 420 mm" for the sample project

#### Scenario: No price
- **WHEN** the client sheet is exported
- **THEN** it contains no amount, currency, VAT or total

### Requirement: Shelf styling
Present mode SHALL be able to dress open shelves with decor: books of several heights and spine colours, standing or stacked; ceramics and vases; a small plant (at most one per piece of furniture, two from eight open bays); lidded boxes. The decor SHALL be generated from a seed derived from the compartment's design path, so the same design always gives the same decor. Every object SHALL stay inside the niche with clearances to the sides, the shelf above and the front. Niches covered by a front, niches with drawers, a rail or a pull-out shelf, glass shelves and very small niches SHALL stay empty. A switch in the Room tab SHALL turn styling on or off; it SHALL be on by default and saved with the scene. Styling SHALL NOT change the design, the parts, the exports or the client sheet's front elevation.

#### Scenario: Same design, same decor
- **WHEN** the decor is generated twice for the same niches
- **THEN** both results are identical

#### Scenario: Decor fits the niche
- **WHEN** decor is generated for any niche size
- **THEN** every object lies inside the niche, at least the side clearance from its sides and below the shelf above with the top clearance

#### Scenario: Styling off
- **WHEN** the user turns styling off
- **THEN** the shelves show empty in the viewport and in renders, and the design is unchanged

### Requirement: Room details by type
The room presets SHALL carry modest details built in code:
- kitchen: a worktop with a backsplash, a sink and a hob, and a few utensils;
- living room: a rug, a sofa with seat, back and arm proportions of a real sofa, and a side table;
- bedroom: a bed with a fitted sheet, a duvet folded back, a throw and pillows.

#### Scenario: Kitchen details
- **WHEN** the kitchen preset is shown with props
- **THEN** the counter has a backsplash, a sink, a hob and utensils on the worktop

### Requirement: Plausible plants
Plants SHALL have many leaves of varied size, shape and orientation, on stems that branch from a pot filled with soil. A floor plant standing beside the furniture SHALL NOT reach into it.

#### Scenario: Plant from a seed
- **WHEN** a plant is built twice with the same seed
- **THEN** it has the same leaves

### Requirement: Plausible hardboard
Raw hardboard SHALL be rendered with a linear albedo between 0.35 and 0.45, keeping the hue of the board's colour. The board's colour in the profile SHALL stay unchanged.

#### Scenario: A dark hardboard colour
- **WHEN** a raw hardboard has the colour #8a6a4c
- **THEN** its render material has a linear luminance between 0.35 and 0.45 and a brown hue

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

### Requirement: A front that cannot open
In Present, a front the user asks open (a click in the scene, a drag, a switch of the Custom list) that cannot open at all, even with every other front out of its way, SHALL NOT move and SHALL NOT be added to the list: the cursor SHALL show no-go over it, a toast SHALL name the front with its column and say why ("The door in front of it can't open far enough." or "Something is in its way, even with the other fronts shut: the carcass, a wall or a room object."), and its row in Custom SHALL show "Can't open" with the reason in an InfoTip until the fronts change, in the four interface languages.

#### Scenario: An inner drawer whose doors meet the sofa
- **WHEN** the doors in front of an inner drawer cannot open past a room object and the user clicks the drawer
- **THEN** nothing moves, the toast says the door in front of it can't open far enough, and the drawer's row shows "Can't open"

#### Scenario: Switched on in the list
- **WHEN** the user switches on a front that cannot open
- **THEN** the switch stays off, the row shows "Can't open" and the toast explains why

### Requirement: Shaped pieces in renders and documents
Renders SHALL draw shaped pieces as their true solids with the boards' textures, and the client sheet, the quote's drawing and project thumbnails SHALL draw them as their outlines.

#### Scenario: Render of a sloped unit
- **WHEN** a sloped unit is rendered in a room
- **THEN** the render shows the sloped top and trapezoid doors with their textures
