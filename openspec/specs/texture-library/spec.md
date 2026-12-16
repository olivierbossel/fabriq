# texture-library Specification

## Purpose
A library of the user's own decor textures (manufacturer decors, CC0 sets): imported from zips, images or glTF with their maps found from file names, kept at real size in mm, applied to profile boards and as design overrides, and used by the editor's 3D view, Present, renders, glTF exports and project files.

## Requirements

### Requirement: Texture records
A library texture SHALL be a record with an id `tex_` followed by the first 12 hexadecimal digits of its albedo map's SHA-256, a name, its maps by SHA-256 and file extension (albedo required; normal, roughness, ambient occlusion, height and metalness optional), the normal map's convention (OpenGL or DirectX), whether the roughness slot holds a gloss map, the real size of one image in mm, the grain direction in the image (horizontal, vertical or none), a default roughness and tint, its source (a file or mtextur, with URL, manufacturer, product reference and licence note) and the import date. The engine SHALL validate records and refuse a record without an albedo map, with a size that is not positive or with an id of another form.

#### Scenario: Same images, same id
- **WHEN** the same albedo image is imported on two machines
- **THEN** both get the same texture id

#### Scenario: Invalid record
- **WHEN** a record has no albedo map
- **THEN** it is refused

### Requirement: Texture storage
The desktop app SHALL keep texture records in its SQLite database (migration 7) and each map's bytes once per SHA-256 under the app data folder; the browser preview SHALL keep records in local storage and maps in IndexedDB. Deleting a texture that a board of the published profile or the draft uses SHALL be refused with the board names unless confirmed; map files no other texture uses SHALL be removed with it. Archives SHALL be read with limits (at most 2,000 entries, 1 GB uncompressed, 256 MB per entry, 512 MB per archive), never outside the archive (no absolute paths or `..`), listing only image, glTF and metadata entries.

#### Scenario: Delete a texture in use
- **WHEN** the user deletes a texture that the board "Oak 19" uses
- **THEN** the app names "Oak 19" and deletes only after confirmation

#### Scenario: Path traversal
- **WHEN** a zip holds an entry `../evil.png`
- **THEN** the entry is not listed and cannot be read

### Requirement: Texture import
The user SHALL be able to import a texture from a zip archive, from several image files (JPEG, PNG, WebP; TIFF is refused with a message where the system cannot decode it) or from a glb/gltf file (the first PBR material's maps). Maps SHALL be detected from file-name tokens: albedo (diff, diffuse, albedo, basecolor, base_color, col, color, colour), normal (nor, normal, nrm, with gl or dx giving the convention), roughness (rough, roughness) or gloss (gloss, glossiness, inverted), ambient occlusion (ao, occlusion, ambientocclusion), height (disp, displacement, height, bump), metalness (metal, metallic, metalness); with no token, a single image is the albedo. The tile size SHALL be read from names such as `_2800x2070mm` or `_60x60cm`, or from a metadata file in the archive; otherwise the import dialog SHALL ask for it with presets (1000 × 1000, 2800 × 2070 board, 600 × 600 tile). The import dialog SHALL show the detected maps, name, tile size, grain, source and licence note before adding. A 256 px thumbnail SHALL be made from the albedo.

#### Scenario: Poly Haven zip
- **WHEN** the user drops `oak_veneer_01_2k.zip` with `oak_veneer_01_diff_2k.jpg`, `oak_veneer_01_nor_gl_2k.png` and `oak_veneer_01_rough_2k.jpg`
- **THEN** the dialog shows albedo, normal (OpenGL) and roughness, and asks for the tile size

#### Scenario: Size in the name
- **WHEN** an image is named `H1180_ST37_2800x2070mm.jpg`
- **THEN** the tile size is 2800 × 2070 mm and the image is the albedo

### Requirement: Textures everywhere
A finish naming a library texture SHALL show it at real size: in Present renders (fast and path-traced, which wait for the maps), in the editor 3D view (albedo and normal at a lighter quality), on decor chips (thumbnail) and in glb exports (base colour, normal and metallic-roughness textures with texture coordinates). Texture coordinates SHALL be in mm: one image covers the tile size, along the part's grain axis for a horizontal grain and turned a quarter for a vertical one, a quarter more with the finish's rotation and resized by its scale. DirectX normal maps SHALL be flipped and gloss maps inverted. Finishes set in the design SHALL reach Present and the exports, over the board's own finish. The client sheet SHALL name the decor of each board shown with a library texture, with its manufacturer and reference. A texture missing from the library SHALL fall back to the board colour. The room's floor and walls in Present SHALL use library textures the same way, and a texture's "Used by" SHALL name the projects whose design or room uses it.

#### Scenario: Real scale
- **WHEN** a 2800 × 2070 mm texture is on a 700 mm wide door
- **THEN** the door shows a quarter of the image's width along its grain

#### Scenario: Niche in another decor
- **WHEN** a niche's shelves get another texture in the editor
- **THEN** the editor 3D view, Present renders and the glb export show those shelves in that texture and the rest in the board's

#### Scenario: Used by a room
- **WHEN** a texture is only used as the floor of project "Villa Rossi"
- **THEN** its sheet lists "Villa Rossi" under Used by

### Requirement: Grain kept with a chosen texture
Choosing a library texture for a part, a slot or a board SHALL store with it whether the texture has a grain. A project file SHALL carry the textures used by single pieces.

#### Scenario: Plain texture
- **WHEN** a texture whose grain is None is chosen for a shelf of a board without grain
- **THEN** the shelf may still be turned on the sheet

### Requirement: Textures interface
Textures SHALL be a tab of the overlay (⇧⌘T). It SHALL list the places textures come from (All, My textures, then each connected folder with its subfolders) beside cards with thumbnail, name, manufacturer and size, with one search over the place shown, a source filter for the library, a drop zone and an Import… button. The texture pickers SHALL show the same places, with the built-in textures, and the same search. A texture's detail sheet SHALL open inside the overlay and show a live preview on a sample panel in both grain directions, its maps (each replaceable by dropping a file), tile size, grain, rotation, default roughness and tint, source link and licence note, where it is used (profile boards, current project) and Delete; Esc SHALL close the sheet before the overlay. Profile › Boards SHALL have a Finish field: texture (library and built-in, or Import…), roughness and tint, the board colour staying the fallback and the 2D colour. The editor's colour field SHALL offer a Texture override for the selection's slot (element, type or cabinet scope), recent textures among the recent choices, and Reset to the board's.

#### Scenario: Board finish
- **WHEN** the user sets the texture "Halifax Oak" on a profile board and publishes
- **THEN** every design using that board shows the oak in 3D, and its chip shows the thumbnail

#### Scenario: Override one niche
- **WHEN** the user picks another texture for one shelf with scope Element
- **THEN** only that shelf changes, and the texture appears among the recent choices

#### Scenario: Sheet then overlay
- **WHEN** a texture's sheet is open and the user presses Esc twice
- **THEN** the sheet closes, then the overlay

### Requirement: SMB shares
The settings SHALL have a page SMB shares that lists the shares of this computer (SMB 2 or 3), each with its server, its share, its user name or guest, its state and what uses it. The user SHALL be able to add several shares of a server with one login, including one the server does not list, to change the server and login of a share, and to remove it. Every place that connects a folder, the texture folders and the workspace's folder, SHALL offer these shares without asking for the login again, and SHALL keep there a share added from it. A folder SHALL follow the server and login of its share. Passwords SHALL be kept in the system's credential store, SHALL NOT return to the interface, and SHALL only be sent to the server they were given for. SMB folders connected before this list existed SHALL appear in it with their login.

#### Scenario: One share, two uses
- **WHEN** the share "atelier" is set up and the user chooses it for a texture folder, then for the workspace's folder
- **THEN** no login is asked, and the page says both use it

#### Scenario: Changed password
- **WHEN** the server refuses the login of a share and the user enters the new password in the settings
- **THEN** the folders on it are read again without being connected again

#### Scenario: Remove a share in use
- **WHEN** the user removes a share
- **THEN** the application first says what uses it; those folders are then disconnected and nothing is deleted on the server

#### Scenario: A colleague's own login
- **WHEN** the workspace names a folder on a share this computer already has with another user name
- **THEN** the folder opens with the login of this computer

### Requirement: Texture folders
The desktop app SHALL let the user connect folders of textures: a folder of the computer, chosen in the system's dialog, or a folder of an SMB share set up on the computer (see SMB shares). The app SHALL only read these folders. Each folder SHALL have a name and a default real size. The app SHALL list the files of a folder in the background after launch, on request, and when textures are shown and the last listing is over 10 minutes old, without reading their content, and SHALL group them into textures from their names: maps that share a name in a directory, a lone image, a zip archive or a glb. Thumbnails SHALL be made only for the textures on screen. The last listing and the thumbnails SHALL stay visible while the folder is offline, with its state shown.

#### Scenario: Connect a share
- **WHEN** the user enters a server, a user name and a password, then chooses the share "atelier" and its folder "Textures"
- **THEN** the folder appears under Folders and its textures are listed

#### Scenario: Wrong password
- **WHEN** the server refuses the login
- **THEN** the dialog says the user name or password is wrong and keeps what was typed

#### Scenario: Flat folder
- **WHEN** a directory holds `oak_diff.jpg`, `oak_nor.jpg` and `walnut_diff.jpg`
- **THEN** two textures are shown, Oak with two maps and Walnut

#### Scenario: Search without accents
- **WHEN** the user searches "chene bois"
- **THEN** "Chêne Halifax" in the directory "Bois" is found

#### Scenario: Offline
- **WHEN** the server stops answering
- **THEN** the textures already listed still show, the folder says it is offline, and picking one says why it was not added

### Requirement: Picking from a folder
Choosing a texture of a connected folder SHALL copy its files into the library before it is applied, so that projects never depend on the folder. Its real size SHALL be the one the user typed, else the one found in its files or their names, else the folder's default, and SHALL be shown before it is applied. When the same albedo image is already in the library, that texture SHALL be used with its own settings. The record SHALL keep the folder and the path it came from.

#### Scenario: Folder unplugged later
- **WHEN** a texture picked from a share is on a board and the share goes away
- **THEN** 3D views, renders and exports still show it

#### Scenario: Picked twice
- **WHEN** the user picks a texture already copied from that folder
- **THEN** the library's texture is applied and nothing is read from the folder
