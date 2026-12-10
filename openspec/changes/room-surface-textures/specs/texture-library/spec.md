## MODIFIED Requirements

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
