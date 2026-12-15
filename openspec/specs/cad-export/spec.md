# cad-export Specification

## Purpose
Exports a project's or a stored quote's furniture from the engine's part layout as a STEP model of loose solids, one per piece, so CAD programs get the same parts the cut list counts without blocks to explode. STEP is the only 3D format: the workshops asked for it alone (DXF per panel and glTF were removed; the machining DXF stays in machine-export).

## Requirements

### Requirement: Export source
The CAD exports SHALL be built from the engine's build of the project's design: its resolved cabinets, parts list and part layout, with the profile in use. Sizes SHALL be the part lines' sizes and positions the layout's, in millimetres. Names SHALL be the part line id followed by its role in the interface language ("P01 Side"); colours SHALL be the decor colour of the part's board in the profile, or the neutral fallback colour when the board has none.

#### Scenario: Colour from the profile
- **WHEN** the carcass board's decor colour is changed in the profile and the user exports the project as STEP
- **THEN** the carcass parts carry the new colour

#### Scenario: Same input, same file
- **WHEN** the same furniture is exported twice with the same timestamp
- **THEN** the STEP files are byte-identical

### Requirement: STEP model
The STEP export SHALL be an ISO 10303-21 file of schema AP214 (AUTOMOTIVE_DESIGN) in millimetres with one product named after the project whose shape holds one solid per piece, placed in the furniture's coordinates: no assemblies, no sub-assemblies and no shared part definitions, so a CAD program opens loose bodies with nothing to explode. Each piece SHALL be a valid closed box solid of its line's length, width and thickness, named like the cut list (the part id and role, followed by "(i/n)" when the line has several pieces) and styled with its board's colour. Holes, grooves and edge banding SHALL NOT be modelled. The header time stamp SHALL be the only time-dependent content and SHALL be injectable.

#### Scenario: Every piece read by a CAD kernel
- **WHEN** the STEP file of the sample project is read by a CAD kernel
- **THEN** it has one valid solid per piece of the parts list under a single product, each with the bounding box of the piece in the layout and its board colour

#### Scenario: No blocks
- **WHEN** line P07 (adjustable shelf) has quantity 6
- **THEN** the file has six separate solids "P07 Shelf, adjustable (1/6)" … "(6/6)" and no assembly occurrence

### Requirement: CAD export actions
The Export menu of the project screen SHALL offer "3D model · STEP" with a note that there is one solid per piece, without holes or grooves. The entries SHALL be disabled with the reason while the design is incomplete. File names SHALL be built from the project name and the kind of file in the interface language. Saving SHALL work as for the cut list: a save dialog and a "Show in folder" notice on the desktop, a download in the browser preview.

#### Scenario: STEP file name
- **WHEN** the user chooses "3D model · STEP" on "Living-room wall unit" in English
- **THEN** the save dialog proposes `living-room-wall-unit-3d-model.step`

#### Scenario: Incomplete design
- **WHEN** the live design is incomplete
- **THEN** the entry is disabled and the menu says why

### Requirement: Shaped pieces in CAD files
STEP files SHALL describe each shaped piece as a closed solid of its true shape.

#### Scenario: Sloped top in STEP
- **WHEN** the STEP file of a sloped unit is exported
- **THEN** every reference in it exists and the top's faces lean at the slope's angle
