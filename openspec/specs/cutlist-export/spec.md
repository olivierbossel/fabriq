# cutlist-export Specification

## Purpose
Exports a project's or a stored quote's cut list as CSV and Excel, with edge banding, board and hardware summaries, so the workshop can cut and order without retyping.

## Requirements

### Requirement: Cut list content
The cut list SHALL have one row per parts-list line with: part id, role in the interface language, cabinet (reference and name), board code, board name, thickness, length, width, quantity, grain (along the length or none), the edge band code on each of the four sides (L1, L2 along the length, W1, W2 along the width; empty when not banded), holes, hinge cups, grooves, and notes listing the engine flags of the part in the interface language. Lengths SHALL carry one decimal. Column headers SHALL be in the interface language.

#### Scenario: Banded side
- **WHEN** part P01 has band `ABS-W1000-1` on its front long side only
- **THEN** its row shows `ABS-W1000-1` under L1 and leaves L2, W1 and W2 empty

#### Scenario: Flagged part
- **WHEN** the engine warns that shelf P06 may sag
- **THEN** the notes of P06 hold the translated flag

#### Scenario: French headers
- **WHEN** the interface is in French
- **THEN** the headers and the roles are in French

### Requirement: Cut list from a stored quote
A cut list exported from a stored quote SHALL be built from the quote snapshot only (its parts, hardware, messages and cost lines), never recomputed. Board, edge band and hardware names SHALL come from the profile version the quote was priced with, falling back to the profile in use and then to the codes.

#### Scenario: Profile changed after the quote
- **WHEN** the carcass board's name was changed in a later profile version
- **THEN** the cut list of the older quote shows the name of the version the quote was priced with, and the same quantities and dimensions as the quote

### Requirement: CSV format
The CSV export SHALL be UTF-8 with a byte order mark and CRLF line ends, quote fields per RFC 4180, and use the separator and the decimal mark chosen in Settings (default separator `;` and decimal mark `.`). Numbers SHALL be written without grouping.

#### Scenario: Excel in Switzerland
- **WHEN** the default settings are used
- **THEN** the file starts with the byte order mark, fields are separated by `;` and a length is written `1920.0`

#### Scenario: Decimal comma
- **WHEN** the user chooses `,` as separator and `,` as decimal mark
- **THEN** a length is written `"1920,0"` (quoted)

### Requirement: Excel workbook
The Excel export SHALL be an .xlsx workbook with four sheets named in the interface language: the cut list; edge banding totals per band (code, name, thickness, edges, metres); the hardware list per cabinet (cabinet, code, name, kind, quantity); and the board summary (code, name, thickness, parts, net m², sheets). Numbers SHALL be numeric cells.

#### Scenario: Workbook read back
- **WHEN** the workbook of the sample project is read back
- **THEN** it has the four sheets, the cut list has one row per part line, and the edge banding metres match the quote's edging cost lines

### Requirement: Export actions
The project screen SHALL offer the cut list as CSV and as Excel from an Export menu in the top bar, for the live project and for a stored quote. On the desktop a save dialog SHALL ask where to save; after saving, a notice SHALL offer "Show in folder". In the browser preview the file SHALL be downloaded.

#### Scenario: Save and show
- **WHEN** the user exports the cut list as Excel on the desktop and confirms the save dialog
- **THEN** the file is written where chosen and a notice offers to show it in its folder

#### Scenario: Save cancelled
- **WHEN** the user closes the save dialog
- **THEN** nothing is written and no notice is shown
