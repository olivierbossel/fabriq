# cad-export Specification

## Purpose
Exports a project's or a stored quote's furniture from the engine's part layout as a STEP assembly, one DXF drawing per panel and a glTF model, so CAD, CAM and viewers get the same parts the cut list counts.

## Requirements

### Requirement: Export source
The CAD exports SHALL be built from the engine's build of the project's design: its resolved cabinets, parts list and part layout, with the profile in use. Sizes SHALL be the part lines' sizes and positions the layout's, in millimetres. Names SHALL be the part line id followed by its role in the interface language ("P01 Side"); colours SHALL be the decor colour of the part's board in the profile, or the neutral fallback colour when the board has none.

#### Scenario: Colour from the profile
- **WHEN** the carcass board's decor colour is changed in the profile and the user exports the project as STEP
- **THEN** the carcass parts carry the new colour

#### Scenario: Same input, same file
- **WHEN** the same furniture is exported twice with the same timestamp
- **THEN** the STEP, DXF zip and glTF files are byte-identical

### Requirement: STEP model
The STEP export SHALL be an ISO 10303-21 file of schema AP214 (AUTOMOTIVE_DESIGN) in millimetres with a root assembly named after the project, one sub-assembly per cabinet, and one part per parts-list line placed once per piece, so the number of occurrences of a part equals its quantity. Each part SHALL be a valid closed box solid of the line's length, width and thickness (X along the length), named with the part id and role, described with its board and size, and styled with its board's colour. Holes, grooves and edge banding SHALL NOT be modelled. The header time stamp SHALL be the only time-dependent content and SHALL be injectable.

#### Scenario: Every piece read by a CAD kernel
- **WHEN** the STEP file of the sample project is read by a CAD kernel
- **THEN** it has one valid solid per piece of the parts list, each with the bounding box of the piece in the layout, and every part carries its name and its board colour

#### Scenario: Quantities as occurrences
- **WHEN** line P07 (adjustable shelf) has quantity 6
- **THEN** the file has one product "P07 Shelf, adjustable" used by six assembly occurrences in its cabinet

### Requirement: DXF per panel
The DXF export SHALL be a zip with one DXF R12 (AC1009) ASCII drawing per parts-list line, named with the line id and role. Each drawing SHALL show the panel at true size in millimetres with X along the length: a closed outline from (0, 0) to (length, width) on layer OUTLINE; a mark along every edge-banded side with the band code on layer EDGES, preceded by the side's name as the interface writes it in the parts list and the cut list (English L1 at y = 0, L2 at y = width, W1 at x = 0, W2 at x = length; French l1/l2, German B1/B2 and Italian La1/La2 for the width sides); a grain arrow along X on layer GRAIN when the board has a grain and the part follows it; and on layer TEXT the part id and role, board code and name, length, width, thickness, quantity, cabinet, and the counts of holes, hinge cups and grooves. Hole and groove geometry SHALL NOT be drawn. Text SHALL be in Windows-1252 as declared in the header, with other characters escaped.

#### Scenario: Banded door with grain
- **WHEN** a door of an oak board with grain is banded on all four sides
- **THEN** its drawing has the outline at the door's size, four edge marks with the band code, a grain arrow along its length, and the texts with its id, role, board and thickness

#### Scenario: Parsed back
- **WHEN** every drawing of the sample project is read back by a DXF reader
- **THEN** each one is version AC1009, has the four layers and one closed outline whose corners are the part's length and width

#### Scenario: Edge names in French
- **WHEN** the interface is in French and a part is banded on a width side
- **THEN** its DXF names that side l1 or l2, as the parts list does

### Requirement: glTF model
The glTF export SHALL be a glTF 2.0 binary (.glb) that passes the Khronos glTF validator without errors or warnings, in metres with Y up, with a root node named after the project, a node per cabinet, and a node per piece named after its part line (with its position among the line's pieces when the quantity is above one) and carrying the part id, role, cabinet, board and sizes as extras. Each piece SHALL be placed where the 3D preview draws it, with a material per board in its decor colour.

#### Scenario: Validated and placed
- **WHEN** the glTF of a two-cabinet design is validated and its node boxes compared with the 3D preview
- **THEN** the validator reports no error or warning and every piece's box equals the preview's box within a micrometre

### Requirement: CAD export actions
The Export menu of the project screen SHALL offer "3D model · STEP", "Panels · DXF (zip)" and "3D model · glTF" with a note that panels are boxes without holes or grooves. The entries SHALL be disabled with the reason while the design is incomplete. File names SHALL be built from the project name and the kind of file in the interface language. Saving SHALL work as for the cut list: a save dialog and a "Show in folder" notice on the desktop, a download in the browser preview.

#### Scenario: STEP file name
- **WHEN** the user chooses "3D model · STEP" on "Living-room wall unit" in English
- **THEN** the save dialog proposes `living-room-wall-unit-3d-model.step`

#### Scenario: Incomplete design
- **WHEN** the live design is incomplete
- **THEN** the three entries are disabled and the menu says why

### Requirement: Shaped pieces in CAD files
STEP files SHALL describe each shaped piece as a closed solid of its true shape, glTF files SHALL contain its true mesh and still pass the Khronos validator, and a face-cut part's DXF SHALL draw its true outline at size; a bevelled part's DXF SHALL draw its blank and name its cuts in text.

#### Scenario: Sloped back in DXF
- **WHEN** the DXF of a sloped unit's back is exported
- **THEN** its outline is a trapezoid with the back's length, width and short side
