# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T18:07:03.854Z · engine 0.7.0 · profile atelier-demo v1 · 8 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 9.5 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 10.8 s | 22/25 (88 %) | 75 % | 100 % | 3/3 | 5/20 lines |
| croquis-03 | ok | 1 | 27.5 s | 3/40 (8 %) | 10 % | 5 % | 0/4 | 0/34 lines |
| croquis-04 | ok | 1 | 20 s | 12/101 (12 %) | 19 % | 7 % | 0/8 | 8/41 lines |
| croquis-05 | ok | 1 | 33.6 s | 54/108 (50 %) | 40 % | 59 % | 4/10 | 14/84 lines |
| croquis-06 | ok | 1 | 22.4 s | 31/57 (54 %) | 20 % | 93 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 1 | 15.1 s | 6/43 (14 %) | 11 % | 17 % | 0/5 | 0/28 lines |
| croquis-09 | ok | 1 | 17.7 s | 6/38 (16 %) | 11 % | 20 % | 0/4 | 0/32 lines |
| **All** | 8/8 ok | 8 | 157 s | 147/431 (34 %) | 26 % | 41 % | 15/42 (36 %) | 0/8 equal |

## croquis-01

Model notes:
- Kitchen island (Réf. Aebischer): 1838 overall width and 900 overall height are the only written sizes.
- 1838 − 2×19 end panels = 1800, split into two equal 900 drawer units at the full-height middle line.
- Height taken as 900 − 40 worktop = 860, plinth included; a standard 870 base under a 40 worktop would give 910, so check the overall height.
- Depth not given; workshop kitchen base depth 552 used.
- The sketch shows a shallower top drawer and two deeper drawers below, but no sizes are written. Drawer front heights are left to the software (equal by default); check whether graduated fronts are wanted.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.0.height`, `cabinets.1.height`

Wrong or missing fields:

- `cabinets.0.height`: expected 880, got 860
- `cabinets.0.depth`: expected 559, got 552
- `cabinets.0.columns.0.sections.0.height`: expected 762, got 742
- `cabinets.1.height`: expected 880, got 860
- `cabinets.1.depth`: expected 559, got 552
- `cabinets.1.columns.0.sections.0.height`: expected 762, got 742

## croquis-02

Model notes:
- The horizontal line near the bottom of the tall unit is read as a plinth, included in the 2040 height.
- The door handle is on the left, so the door is read as hinged on the right.
- Adjustable shelves behind the tall door are not drawn; 4 assumed.
- The two desk drawers are side by side, so they are read as two columns of one drawer each with a middle upright.
- The desk's fixing height is not written. Only its own carcass height of 184 is described.
- No depths are written. The tall unit takes the workshop's 552 tall-unit depth and the desk the 600 desk default.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.1.depth`: expected 560, got 600

## croquis-03

Model notes:
- Only the overall 1800 × 2400 is written. The unit widths and heights are deduced from workshop habits: 600 module, 2279 tall-unit family, depth 552.
- The band at the bottom is taken as the plinth, included in the unit heights. The band at the top is taken as a separate fascia of about 121 mm.
- Visible end panels assumed at both ends (19 mm). The rest of the width (about 12 mm) is put in a filler strip, not spread over the units.
- The wardrobe has two door leaves at both levels, so it is built as two columns with one door each (workshop habit). Handles near the centre give a left-hinged left door and a right-hinged right door.
- No shelves or rails are drawn inside. Shelves are set to 0; a hanging rail may be wanted in the tall wardrobe space.
- The section heights (drawers, niche, top boxes) are not written, so they are left to equal sharing; check the niche and top-box heights.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.0.columns.0.root.split.children.1.elements`, `cabinets.0.columns.0.root.split.children.2.elements`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.1.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.1.elements`, `cabinets.1.columns.1.root.split.children.1.elements`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 2
- `cabinets.0.width`: expected 681, got 600
- `cabinets.0.height`: expected 441, got 2279
- `cabinets.0.columns.0.width`: expected 643, got 562
- `cabinets.0.columns.0.sections.length`: expected 1, got 3
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 1150
- `cabinets.1.height`: expected 1791, got 2279
- `cabinets.1.columns.length`: expected 1, got 2
- `cabinets.1.columns.0.width`: expected 962, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 1673, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 681, got —
- `cabinets.2.height`: expected 500, got —
- `cabinets.2.depth`: expected 579, got —
- `cabinets.2.columns.length`: expected 1, got —
- `cabinets.2.columns.0.width`: expected 643, got —
- `cabinets.2.columns.0.sections.length`: expected 1, got —
- `cabinets.2.columns.0.sections.0.height`: expected 382, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected double, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 1, got —
- `cabinets.3.width`: expected 1000, got —
- `cabinets.3.height`: expected 500, got —
- `cabinets.3.depth`: expected 579, got —
- `cabinets.3.columns.length`: expected 1, got —
- `cabinets.3.columns.0.width`: expected 962, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 382, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 1, got —

## croquis-04

Model notes:
- Sketch 4, office storage/filing cabinet: 2438 wide and 2400 high written; no depth given, so the workshop's tall-unit depth 552 was used. For open filing shelving a shallower depth (300–400) may be intended; please check.
- The run is split at the four full-height uprights into four 600 units; 2438 − 2×19 end panels = 2400 = 4 × 600.
- Each unit has a double door at the bottom (two handles meeting in the middle) and four open compartments above, separated by fixed shelves.
- No section heights are written; the door section looks taller than the open compartments in the sketch, but heights are left to be shared equally. Please confirm the door height.
- One adjustable shelf behind each door pair was assumed (not visible on the drawing).
- A plinth is drawn at the bottom and is included in the 2400 height.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.3.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 4
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 552
- `cabinets.0.columns.0.sections.length`: expected 1, got 5
- `cabinets.0.columns.0.sections.0.height`: expected 694, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.height`: expected 812, got 2400
- `cabinets.1.depth`: expected 279, got 552
- `cabinets.1.columns.0.sections.length`: expected 1, got 5
- `cabinets.1.columns.0.sections.0.height`: expected 694, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.height`: expected 812, got 2400
- `cabinets.2.depth`: expected 279, got 552
- `cabinets.2.columns.0.sections.length`: expected 1, got 5
- `cabinets.2.columns.0.sections.0.height`: expected 694, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected double, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.3.height`: expected 812, got 2400
- `cabinets.3.depth`: expected 279, got 552
- `cabinets.3.columns.0.sections.length`: expected 1, got 5
- `cabinets.3.columns.0.sections.0.height`: expected 694, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.4.width`: expected 2438, got —
- `cabinets.4.height`: expected 1588, got —
- `cabinets.4.depth`: expected 300, got —
- `cabinets.4.columns.length`: expected 4, got —
- `cabinets.4.columns.0.width`: expected 585.8, got —
- `cabinets.4.columns.0.sections.length`: expected 4, got —
- `cabinets.4.columns.0.sections.0.height`: expected 353.3, got —
- `cabinets.4.columns.0.sections.0.kind`: expected open, got —
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.4.columns.0.sections.1.height`: expected 353.3, got —
- `cabinets.4.columns.0.sections.1.kind`: expected open, got —
- `cabinets.4.columns.0.sections.1.shelves`: expected 0, got —
- `cabinets.4.columns.0.sections.2.height`: expected 353.3, got —
- `cabinets.4.columns.0.sections.2.kind`: expected open, got —
- `cabinets.4.columns.0.sections.2.shelves`: expected 0, got —
- `cabinets.4.columns.0.sections.3.height`: expected 353.1, got —
- `cabinets.4.columns.0.sections.3.kind`: expected open, got —
- `cabinets.4.columns.0.sections.3.shelves`: expected 0, got —
- `cabinets.4.columns.1.width`: expected 585.8, got —
- `cabinets.4.columns.1.sections.length`: expected 4, got —
- `cabinets.4.columns.1.sections.0.height`: expected 353.3, got —
- `cabinets.4.columns.1.sections.0.kind`: expected open, got —
- `cabinets.4.columns.1.sections.0.shelves`: expected 0, got —
- `cabinets.4.columns.1.sections.1.height`: expected 353.3, got —
- `cabinets.4.columns.1.sections.1.kind`: expected open, got —
- `cabinets.4.columns.1.sections.1.shelves`: expected 0, got —
- `cabinets.4.columns.1.sections.2.height`: expected 353.3, got —
- `cabinets.4.columns.1.sections.2.kind`: expected open, got —
- `cabinets.4.columns.1.sections.2.shelves`: expected 0, got —
- `cabinets.4.columns.1.sections.3.height`: expected 353.1, got —
- `cabinets.4.columns.1.sections.3.kind`: expected open, got —
- `cabinets.4.columns.1.sections.3.shelves`: expected 0, got —
- `cabinets.4.columns.2.width`: expected 585.8, got —
- `cabinets.4.columns.2.sections.length`: expected 4, got —
- `cabinets.4.columns.2.sections.0.height`: expected 353.3, got —
- `cabinets.4.columns.2.sections.0.kind`: expected open, got —
- `cabinets.4.columns.2.sections.0.shelves`: expected 0, got —
- `cabinets.4.columns.2.sections.1.height`: expected 353.3, got —
- `cabinets.4.columns.2.sections.1.kind`: expected open, got —
- `cabinets.4.columns.2.sections.1.shelves`: expected 0, got —
- `cabinets.4.columns.2.sections.2.height`: expected 353.3, got —
- `cabinets.4.columns.2.sections.2.kind`: expected open, got —
- `cabinets.4.columns.2.sections.2.shelves`: expected 0, got —
- `cabinets.4.columns.2.sections.3.height`: expected 353.1, got —
- `cabinets.4.columns.2.sections.3.kind`: expected open, got —
- `cabinets.4.columns.2.sections.3.shelves`: expected 0, got —
- `cabinets.4.columns.3.width`: expected 585.6, got —
- `cabinets.4.columns.3.sections.length`: expected 4, got —
- `cabinets.4.columns.3.sections.0.height`: expected 353.3, got —
- `cabinets.4.columns.3.sections.0.kind`: expected open, got —
- `cabinets.4.columns.3.sections.0.shelves`: expected 0, got —
- `cabinets.4.columns.3.sections.1.height`: expected 353.3, got —
- `cabinets.4.columns.3.sections.1.kind`: expected open, got —
- `cabinets.4.columns.3.sections.1.shelves`: expected 0, got —
- `cabinets.4.columns.3.sections.2.height`: expected 353.3, got —
- `cabinets.4.columns.3.sections.2.kind`: expected open, got —
- `cabinets.4.columns.3.sections.2.shelves`: expected 0, got —
- `cabinets.4.columns.3.sections.3.height`: expected 353.1, got —
- `cabinets.4.columns.3.sections.3.kind`: expected open, got —
- `cabinets.4.columns.3.sections.3.shelves`: expected 0, got —

## croquis-05

Model notes:
- Only the overall 4388 wide and 2379 high are written; unit widths are taken as 600 modules (double-door units 1200), leaving about 169 mm for the right end strip and left end panel.
- Unit heights and depths come from the workshop's families (tall 2040×550, base 880×559, wall 812×279); the 2379 overall includes plinth and top fascia whose sizes are not written.
- The niche in the second tall unit is read as one open section with 2 shelves; they may be fixed boards.
- Upper doors of the tall units and the wall unit doors have horizontal handles at the bottom: could be lift-up flaps; hinge side assumed left.
- Base run: the two adjacent handles are read as one 1200 double-door unit, the last door as a single 600 unit hinged on the right.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.1.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.front.kind`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 8
- `cabinets.0.height`: expected 2279, got 2040
- `cabinets.0.columns.length`: expected 2, got 1
- `cabinets.0.columns.0.width`: expected 571.5, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 2161, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected left, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 6, got —
- `cabinets.0.columns.1.width`: expected 571.5, got —
- `cabinets.0.columns.1.sections.length`: expected 1, got —
- `cabinets.0.columns.1.sections.0.height`: expected 2161, got —
- `cabinets.0.columns.1.sections.0.kind`: expected door, got —
- `cabinets.0.columns.1.sections.0.door`: expected right, got —
- `cabinets.0.columns.1.sections.0.shelves`: expected 6, got —
- `cabinets.1.height`: expected 2279, got 2040
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 628
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 628
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 628
- `cabinets.2.height`: expected 2279, got 2040
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 951.5
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 951.5
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.3.width`: expected 600, got 1200
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.width`: expected 562, got 1162
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 812
- `cabinets.5.depth`: expected 552, got 279
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 694
- `cabinets.5.columns.0.sections.0.door`: expected right, got left
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 812
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 694
- `cabinets.7.height`: expected 635, got 812
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 694
- `cabinets.8.width`: expected 600, got —
- `cabinets.8.height`: expected 635, got —
- `cabinets.8.depth`: expected 320, got —
- `cabinets.8.columns.length`: expected 1, got —
- `cabinets.8.columns.0.width`: expected 562, got —
- `cabinets.8.columns.0.sections.length`: expected 1, got —
- `cabinets.8.columns.0.sections.0.height`: expected 517, got —
- `cabinets.8.columns.0.sections.0.kind`: expected door, got —
- `cabinets.8.columns.0.sections.0.door`: expected right, got —
- `cabinets.8.columns.0.sections.0.shelves`: expected 1, got —

## croquis-06

Model notes:
- Only the overall width 3137 and height 2189 are written; all unit sizes are deduced or taken from workshop habits.
- 3137 − 2×19 = 3099 does not split into three round modules, so the base units are taken as 1000 each with about 99 mm of filler.
- Base unit height 500 and depth 579 come from the workshop family 500 × 579 (which includes a 1000 wide unit); the upper units are 2189 − 500 = 1689 high.
- Upper door units taken as 600 standard modules, leaving 1800 for the open niche; the niche could also be a framed opening rather than a separate box.
- The base fronts could be flaps rather than drawers; read as one drawer each (handle at the top).
- Adjustable shelves behind the doors (3) and the depth of the upper units are assumptions.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.elements`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`

Wrong or missing fields:

- `cabinets.0.height`: expected 392, got 500
- `cabinets.0.depth`: expected 559, got 579
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 382
- `cabinets.1.height`: expected 392, got 500
- `cabinets.1.depth`: expected 559, got 579
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 382
- `cabinets.2.height`: expected 392, got 500
- `cabinets.2.depth`: expected 559, got 579
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 382
- `cabinets.3.width`: expected 442, got 600
- `cabinets.3.height`: expected 1797, got 1689
- `cabinets.3.depth`: expected 559, got 579
- `cabinets.3.columns.0.width`: expected 404, got 562
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 3
- `cabinets.4.width`: expected 2106, got 1800
- `cabinets.4.height`: expected 1797, got 1689
- `cabinets.4.depth`: expected 600, got 579
- `cabinets.4.columns.0.width`: expected 2068, got 1762
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.5.width`: expected 441, got 600
- `cabinets.5.height`: expected 1797, got 1689
- `cabinets.5.depth`: expected 559, got 579
- `cabinets.5.columns.0.width`: expected 403, got 562
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 3

## croquis-08

Model notes:
- Six door leaves read as three double-door units, from the handle positions: handles meet in pairs at leaves 1–2, 3–4 and 5–6.
- 3664 minus the 19 mm left end panel does not split into round thirds. The units were taken as 1200 modules, leaving about 45 mm for the narrow strip at the right end.
- The 1981 height is taken as the carcass height including the plinth. The left end panel is drawn taller than the units, possibly reaching the ceiling.
- Depth is not written. The workshop's tall-unit depth of 552 was used.
- The interior (shelves, hanging rails) is not shown. No adjustable shelves were entered.
- Each unit is built as one column with a double door, following the workshop's habit for wide units. A middle upright is possible.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 606, got 1200
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 552
- `cabinets.0.columns.0.width`: expected 568, got 1162
- `cabinets.0.columns.0.sections.0.height`: expected 1823, got 1863
- `cabinets.0.columns.0.sections.0.door`: expected right, got double
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.height`: expected 1941, got 1981
- `cabinets.1.depth`: expected 570, got 552
- `cabinets.1.columns.length`: expected 2, got 1
- `cabinets.1.columns.0.width`: expected 568, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 1823, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected left, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 3, got —
- `cabinets.1.columns.1.width`: expected 568, got —
- `cabinets.1.columns.1.sections.length`: expected 1, got —
- `cabinets.1.columns.1.sections.0.height`: expected 1823, got —
- `cabinets.1.columns.1.sections.0.kind`: expected door, got —
- `cabinets.1.columns.1.sections.0.door`: expected right, got —
- `cabinets.1.columns.1.sections.0.shelves`: expected 4, got —
- `cabinets.2.height`: expected 1941, got 1981
- `cabinets.2.depth`: expected 570, got 552
- `cabinets.2.columns.length`: expected 2, got 1
- `cabinets.2.columns.0.width`: expected 568, got —
- `cabinets.2.columns.0.sections.length`: expected 1, got —
- `cabinets.2.columns.0.sections.0.height`: expected 1823, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected left, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.columns.1.width`: expected 568, got —
- `cabinets.2.columns.1.sections.length`: expected 1, got —
- `cabinets.2.columns.1.sections.0.height`: expected 1823, got —
- `cabinets.2.columns.1.sections.0.kind`: expected door, got —
- `cabinets.2.columns.1.sections.0.door`: expected right, got —
- `cabinets.2.columns.1.sections.0.shelves`: expected 2, got —

## croquis-09

Model notes:
- Only the overall width 1975 (which includes the overhanging top) and the overall height 920 are written.
- Assumed two units of 900 under a top that overhangs about 87 mm at each end. The unit widths are not written, so check them.
- Height 882 was taken from the workshop family (920 − 40 top). The plinth is included in the unit height. The top board itself is not part of the design.
- The top drawers look taller than the lower ones. Equal drawers were assumed.
- The niche above the double door spans the full width, so the door unit is one column with a fixed shelf.
- No adjustable shelves are shown behind the doors.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 2
- `cabinets.0.width`: expected 924, got 900
- `cabinets.0.depth`: expected 600, got 552
- `cabinets.0.columns.0.width`: expected 433.5, got 421.5
- `cabinets.0.columns.0.sections.0.drawers`: expected 4, got 3
- `cabinets.0.columns.1.width`: expected 433.5, got 421.5
- `cabinets.0.columns.1.sections.length`: expected 2, got 1
- `cabinets.0.columns.1.sections.0.height`: expected 566, got —
- `cabinets.0.columns.1.sections.0.kind`: expected door, got —
- `cabinets.0.columns.1.sections.0.door`: expected left, got —
- `cabinets.0.columns.1.sections.0.shelves`: expected 2, got —
- `cabinets.0.columns.1.sections.1.height`: expected 181, got —
- `cabinets.0.columns.1.sections.1.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.1.drawers`: expected 1, got —
- `cabinets.1.width`: expected 924, got 900
- `cabinets.1.height`: expected 688, got 882
- `cabinets.1.depth`: expected 600, got 552
- `cabinets.1.columns.0.width`: expected 886, got 862
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 570, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 924, got —
- `cabinets.2.height`: expected 196, got —
- `cabinets.2.depth`: expected 320, got —
- `cabinets.2.columns.length`: expected 1, got —
- `cabinets.2.columns.0.width`: expected 886, got —
- `cabinets.2.columns.0.sections.length`: expected 1, got —
- `cabinets.2.columns.0.sections.0.height`: expected 78, got —
- `cabinets.2.columns.0.sections.0.kind`: expected open, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —

