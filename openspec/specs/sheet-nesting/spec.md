# sheet-nesting Specification

## Purpose
The cutting plan of a job: how the engine places each board's pieces on its sheets with guillotine cuts (kerf, trim, grain, reusable offcuts) deterministically, and how the app shows it as the Sheets view and exports it as a cutting plan PDF.

## Requirements

### Requirement: Cutting plan
The engine SHALL compute a cutting plan per board used by the parts list, and per texture where the design gives a board another one than its own: every piece (each part line counted by its quantity) placed on sheets of the board so that:
- pieces lie inside the sheet less its trim on every edge;
- any two pieces on a sheet are apart by at least the saw kerf, the kerf being that of the profile's first panel saw that states one (0 without one);
- every sheet can be cut into its pieces by guillotine cuts (each cut straight across the whole piece being cut);
- a piece turns 90° only when neither its board, its texture nor the part has a grain; otherwise its length runs along the sheet length;
- every piece that fits the usable sheet area in an allowed orientation is placed exactly once; any other piece is reported as not placed.

The plan SHALL use as few sheets as the method finds within the recut limit; the priority then decides between the plans found (see Recut limit and priority). For each sheet it SHALL give the placed pieces (part id, piece number, position, size along the sheet length and width, turned or not), the cuts in cutting order with their stage, the reusable offcuts (leftovers whose long side is at least the profile's minimum offcut length and short side at least its minimum offcut width), the part and offcut areas and the usage (part area ÷ sheet area); per board also the area lower bound (part area ÷ usable sheet area, rounded up), the number of cuts, the most recuts a sheet needs and the sheets needed without a recut limit.

#### Scenario: Kerf decides the sheet count
- **WHEN** four 1388 × 1023 mm pieces are planned on a 2800 × 2070 mm sheet with a 10 mm trim and a 4 mm kerf
- **THEN** they fit on one sheet, and pieces of 1389 × 1023 mm need two sheets

#### Scenario: Grain is never turned
- **WHEN** two 2000 × 1300 mm pieces of a board with grain are planned on a 2800 × 2070 mm sheet
- **THEN** they are placed on two sheets without turning, while the same pieces without grain fit one sheet turned

#### Scenario: One board in two textures
- **WHEN** the sides of a cabinet get another texture than its shelves, on the same board
- **THEN** sides and shelves are on separate sheets

#### Scenario: Piece larger than the sheet
- **WHEN** a piece is longer than the usable sheet length in every allowed orientation
- **THEN** it is reported as not placed and the other pieces are planned

### Requirement: Recut limit and priority
The recuts of a sheet SHALL be its cutting stages beyond the second (strips, then crosscuts). No sheet SHALL need more recuts than the limit: 0, 1, 2, 3, or none. A looser limit SHALL never need more sheets. Between plans with the fewest sheets, "less waste" SHALL keep the largest leftover on the last sheet, and "simpler sawing" the fewest recuts, then the fewest cuts, then the fewest saw settings; simpler sawing SHALL never use more sheets than less waste.

Both SHALL come from the project when it states them, else from the profile's panel saw (the one whose kerf is used), else be one recut and less waste. The Sheets view SHALL let the user choose them for the project, or follow the workshop again, and the Profile SHALL let the user set the workshop's. The Sheets view and the cutting plan PDF SHALL give each board's cuts and recuts and say how many sheets the limit costs; the PDF SHALL also name the limit and the priority.

#### Scenario: A limit that costs a sheet
- **WHEN** the reference kitchen is planned with no recut allowed
- **THEN** its main board needs 5 sheets, and the plan says 4 are enough without the limit

#### Scenario: Back to the workshop's setting
- **WHEN** a project with its own limit is set to the workshop default
- **THEN** it stores no limit, and its plan follows the profile from then on

### Requirement: Reproducible cutting plan
The same input SHALL give the same plan. The input SHALL be exactly what the plan depends on (kerf, minimum offcut size, recut limit, priority, and per board the sheet size, trim and pieces with their sizes, quantities and rotation), and every plan SHALL carry the method's identifier and a key computed from the method and the input. A plan SHALL only be used for an input with the same key.

#### Scenario: Same parts, same plan
- **WHEN** the same parts list is planned twice with the same profile
- **THEN** both plans are identical, key included

#### Scenario: Stale plan
- **WHEN** a plan computed before a part's length changed is offered for the new parts list
- **THEN** it is not used

### Requirement: Plan quality and speed
On reference jobs (a 10-cabinet kitchen, two wardrobes, generated cut lists of 60 to 300 pieces with and without grain) the plan SHALL use at most one sheet more per board than PackingSolver's result recorded for that job, and SHALL be computed in under 3 seconds per job. In the app the plan SHALL be computed outside the interface thread.

#### Scenario: Kitchen
- **WHEN** the reference kitchen is planned
- **THEN** every board uses as many sheets as PackingSolver and as its area lower bound

### Requirement: Sheets view
The project canvas SHALL offer a Sheets mode beside 2D and 3D, showing the cutting plan per board and texture: a heading with the chip, the board's code, thickness and name, the texture when it is not the board's own, sheet count, average usage and offcut area; each sheet drawn to scale with its pieces in the board's colour and their part ids and sizes, its reusable offcuts with their sizes, and its usage and number of pieces; consecutive identical sheets drawn once with their count. A board choice SHALL limit the view to one board when several are in use, and a Cut order switch SHALL draw the cuts with their numbers. Pointing at a piece SHALL highlight its part line in the parts list and all pieces of that line on the sheets, and pointing at a part line SHALL highlight its pieces. While the plan of the current design is being computed, the previous plan SHALL stay visible, dimmed, with a note.

#### Scenario: Piece linked with the parts list
- **WHEN** the user points at a shelf on sheet 2
- **THEN** the shelf's part line is highlighted in the parts list and every shelf of that line is highlighted on the sheets

#### Scenario: Cut order
- **WHEN** the user switches Cut order on
- **THEN** every sheet shows its cuts numbered in cutting order

### Requirement: Cutting plan PDF
The Export menu SHALL offer the cutting plan of the engine's build as a PDF when its plan is computed: a first page with the job (project, current design, date, kerf and trim) and per board and texture (both named) its sheets, usage, offcut area and pieces; then one page per sheet (consecutive identical sheets once, with their count) with the sheet drawn to scale, the pieces in their board's colour with ids, sizes and cut numbers, the list of its pieces (part, role, length, width, turned) and its cuts in order (number, stage, direction, position, length); tables too long for the page SHALL continue on the next pages. Texts SHALL be in the interface language. The date printed SHALL be the export date, and the same plan and date SHALL give the same bytes.

#### Scenario: Identical sheets
- **WHEN** the user exports the cutting plan of a project whose plan has 5 sheets of which 3 identical
- **THEN** the PDF has a summary page and 3 sheet pages, the identical sheets once, marked as cut 3 times
