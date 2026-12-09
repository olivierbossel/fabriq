## MODIFIED Requirements

### Requirement: Sheets view
The project canvas SHALL offer a Sheets mode beside 2D and 3D, showing the cutting plan per board: a heading with the board's chip, code, thickness, name, sheet count, average usage and offcut area; each sheet drawn to scale with its pieces in the board's decor colour and their part ids and sizes, its reusable offcuts with their sizes, and its usage and number of pieces; consecutive identical sheets drawn once with their count. A board choice SHALL limit the view to one board when several are in use, and a Cut order switch SHALL draw the cuts with their numbers. Pointing at a piece SHALL highlight its part line in the parts list and all pieces of that line on the sheets, and pointing at a part line SHALL highlight its pieces. While the plan of the current design is being computed, the previous plan SHALL stay visible, dimmed, with a note.

#### Scenario: Piece linked with the parts list
- **WHEN** the user points at a shelf on sheet 2
- **THEN** the shelf's part line is highlighted in the parts list and every shelf of that line is highlighted on the sheets

#### Scenario: Cut order
- **WHEN** the user switches Cut order on
- **THEN** every sheet shows its cuts numbered in cutting order

### Requirement: Cutting plan PDF
The Export menu SHALL offer the cutting plan of the engine's build as a PDF when its plan is computed: a first page with the job (project, current design, date, kerf and trim) and per board its sheets, usage, offcut area and pieces; then one page per sheet (consecutive identical sheets once, with their count) with the sheet drawn to scale, the pieces in their decor colour with ids, sizes and cut numbers, the list of its pieces (part, role, length, width, turned) and its cuts in order (number, stage, direction, position, length); tables too long for the page SHALL continue on the next pages. Texts SHALL be in the interface language. The date printed SHALL be the export date, and the same plan and date SHALL give the same bytes.

#### Scenario: Identical sheets
- **WHEN** the user exports the cutting plan of a project whose plan has 5 sheets of which 3 identical
- **THEN** the PDF has a summary page and 3 sheet pages, the identical sheets once, marked as cut 3 times
