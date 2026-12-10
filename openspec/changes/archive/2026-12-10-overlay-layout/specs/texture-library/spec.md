## MODIFIED Requirements

### Requirement: Textures interface
Textures SHALL be a tab of the overlay (⇧⌘T), next to the Library. It SHALL list cards with thumbnail, name, manufacturer, size and source, with search and a source filter, a drop zone and an Import… button. A texture's detail sheet SHALL open inside the overlay and show a live preview on a sample panel in both grain directions, its maps (each replaceable by dropping a file), tile size, grain, rotation, default roughness and tint, source link and licence note, where it is used (profile boards, current project) and Delete; Esc SHALL close the sheet before the overlay. Profile › Boards SHALL have a Finish field: texture (library and built-in, or Import…), roughness and tint, the board colour staying the fallback and the 2D colour. The editor's colour field SHALL offer a Texture override for the selection's slot (element, type or cabinet scope), recent textures among the recent choices, and Reset to the board's.

#### Scenario: Board finish
- **WHEN** the user sets the texture "Halifax Oak" on a profile board and publishes
- **THEN** every design using that board shows the oak in 3D, and its chip shows the thumbnail

#### Scenario: Override one niche
- **WHEN** the user picks another texture for one shelf with scope Element
- **THEN** only that shelf changes, and the texture appears among the recent choices

#### Scenario: Sheet then overlay
- **WHEN** a texture's sheet is open and the user presses Esc twice
- **THEN** the sheet closes, then the overlay
