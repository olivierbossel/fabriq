# machine-export Specification

## Purpose
Writes the machining programs of a quote as woodWOP MPR, bSolid CIX or DXF with machining layers, zipped with a README, and shows each part's machining in the app, stating that no machine has validated the files yet.

## Requirements

### Requirement: Machine program files
The app SHALL write the machining programs of a quote (the live result or a stored quote, with the profile it was derived with) in three formats:
- Homag woodWOP MPR 4.0: header, variables L, B, D, workpiece, a comment, vertical bores, horizontal bores with their drilling direction, grooves;
- Biesse bSolid CIX: ID, MAINDATA with the panel size, comments, BV and BH bores, ROUT paths for grooves;
- DXF R12 with the outline, face bores as circles and edge bores and grooves as lines, on layers named by the profile's layer templates.

MPR and CIX SHALL be ASCII with CRLF line ends and SHALL put the other face's operations in a second file for the piece turned over about its length. Every file SHALL say that it is not validated on a machine.

#### Scenario: Round trip
- **WHEN** the MPR and CIX files of a design are read back
- **THEN** the panel size and every operation (side, position, diameter or width, depth) equal the engine's program

#### Scenario: Layer names
- **WHEN** the bore layer template is `DRILL_V_D{d}_T{t}` and a bore is 5 mm wide and 12.5 mm deep
- **THEN** the bore is drawn on layer `DRILL_V_D5_T12P5`

### Requirement: Machining zip
An export SHALL be one zip with one file per program, named from the part id, the hand suffix and the board id (`P01a_W1000-19.mpr`, `_2` for the other face), parts without operations omitted, and a README in the interface language with the frame, the warning that no machine has validated the files, and the file list. The same quote and date SHALL give the same bytes.

#### Scenario: README
- **WHEN** a machining zip is exported
- **THEN** it contains README.txt saying the programs have not been validated on a machine and listing every file

### Requirement: Machining export actions
The project screen's Export menu SHALL offer Machining · woodWOP MPR, bSolid CIX and DXF layers (zip) for the live project and for stored quotes, name beside each format the profile's machines that use it, and show the note to validate on the machine before production. The actions SHALL be disabled while the design is incomplete.

#### Scenario: Stored quote
- **WHEN** the user exports the bSolid CIX programs of stored quote 1
- **THEN** a file named after the project, the quote number and the format is saved

### Requirement: Machining preview
Clicking a line of the parts list (or pressing Enter on it) SHALL open its machining: one drawing per program, the outline seen from the inner face with Y up, inner-face bores filled, other-face bores dashed, edge bores from their edge, grooves, the counts, a legend and the note to validate on the machine before production, in the interface language.

#### Scenario: Door
- **WHEN** the user opens the machining of a line of left- and right-hinged doors
- **THEN** two programs are drawn, each with its hinge cups along its hinge edge
