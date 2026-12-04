## MODIFIED Requirements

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
