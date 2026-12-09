## MODIFIED Requirements

### Requirement: Export source
The CAD exports SHALL be built from the engine's build of the project's design: its resolved cabinets, parts list and part layout, with the profile in use. Sizes SHALL be the part lines' sizes and positions the layout's, in millimetres. Names SHALL be the part line id followed by its role in the interface language ("P01 Side"); colours SHALL be the decor colour of the part's board in the profile, or the neutral fallback colour when the board has none.

#### Scenario: Colour from the profile
- **WHEN** the carcass board's decor colour is changed in the profile and the user exports the project as STEP
- **THEN** the carcass parts carry the new colour

#### Scenario: Same input, same file
- **WHEN** the same furniture is exported twice with the same timestamp
- **THEN** the STEP, DXF zip and glTF files are byte-identical

### Requirement: CAD export actions
The Export menu of the project screen SHALL offer "3D model · STEP", "Panels · DXF (zip)" and "3D model · glTF" with a note that panels are boxes without holes or grooves. The entries SHALL be disabled with the reason while the design is incomplete. File names SHALL be built from the project name and the kind of file in the interface language. Saving SHALL work as for the cut list: a save dialog and a "Show in folder" notice on the desktop, a download in the browser preview.

#### Scenario: STEP file name
- **WHEN** the user chooses "3D model · STEP" on "Living-room wall unit" in English
- **THEN** the save dialog proposes `living-room-wall-unit-3d-model.step`

#### Scenario: Incomplete design
- **WHEN** the live design is incomplete
- **THEN** the three entries are disabled and the menu says why
