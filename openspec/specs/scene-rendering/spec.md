# scene-rendering Specification

## Purpose
Shows the furniture in a room for the customer: Present mode with rooms, HDR daylight and cameras, path-traced and fast renders kept in the project with a gallery, and a client sheet PDF without price.

## Requirements

### Requirement: Present mode
The project screen SHALL offer a Present button in its top bar that opens Present mode in place of the inspector; Present and Edit SHALL be exclusive. Present mode SHALL show a side panel with Room, Light and Camera tabs and a render block, a viewport framed to the output format, and a gallery of the project's renders. Its code and assets SHALL load only when the mode is first opened. Leaving the mode SHALL cancel a running render and release its GPU resources. Without WebGPU the mode SHALL say that it needs WebGPU and offer nothing else.

#### Scenario: Opening Present mode
- **WHEN** the user opens a project and clicks Present
- **THEN** the furniture is shown in a room, with the Room, Light and Camera tabs, the render block and the gallery

#### Scenario: Leaving during a render
- **WHEN** a path-traced render is running and the user closes Present mode
- **THEN** the render stops, nothing is saved and the project screen is shown

### Requirement: Rooms
The user SHALL choose a room preset (kitchen, living room, bedroom, office, entrance, studio) and SHALL be able to change the wall colour, the floor (oak parquet, tiles, concrete, carpet), the room's width, depth and height (width and depth automatic when empty), the window, the door opening and the props. Rooms SHALL have skirting and a ceiling, except the studio, which is a floor and a backdrop. The furniture SHALL stand against the back wall with an offset from its middle, with its doors closed or open, and the props SHALL stay clear of the furniture.

#### Scenario: Preset
- **WHEN** the user chooses Kitchen
- **THEN** the room gets the kitchen's walls, tiled floor, window and props, and its size goes back to automatic

#### Scenario: Doors open
- **WHEN** the user turns on Doors open
- **THEN** the furniture's doors and flaps are shown open and drawers pulled out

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
The Export menu SHALL offer a client sheet as an A4 PDF in the interface language: the workshop's name and contact, the project's name, the customer and the date, up to three renders (the thumbnail render first, then the latest), the front view with the overall width and height (and each cabinet's width when there are several) and the overall size, and the boards with their colour and use, the edge bands and the handles. The client sheet SHALL NOT show any price. Without renders it SHALL show the front view and the materials only.

#### Scenario: Sheet with renders
- **WHEN** a project with three renders exports its client sheet
- **THEN** the PDF shows the three renders on the first page and the front view and materials on the second, with "Overall 2400 × 2000 × 420 mm" for the sample project

#### Scenario: No price
- **WHEN** the client sheet is exported
- **THEN** it contains no amount, currency, VAT or total
