# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T18:09:50.123Z · engine 0.7.0 · profile atelier-demo v1 · 8 drawings · tolerance max(5 mm, 1 %) · 40550 input / 17394 output tokens

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 10.1 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 15.3 s | 22/25 (88 %) | 75 % | 100 % | 3/3 | 5/20 lines |
| croquis-03 | ok | 1 | 27.2 s | 3/40 (8 %) | 10 % | 5 % | 0/4 | 0/34 lines |
| croquis-04 | ok | 1 | 16.1 s | 12/101 (12 %) | 19 % | 7 % | 0/8 | 8/41 lines |
| croquis-05 | ok | 1 | 33 s | 54/108 (50 %) | 40 % | 59 % | 5/10 | 14/84 lines |
| croquis-06 | ok | 1 | 25.5 s | 31/57 (54 %) | 20 % | 93 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 1 | 18.3 s | 6/43 (14 %) | 11 % | 17 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 1 | 20.4 s | 5/38 (13 %) | 6 % | 20 % | 0/4 | 0/32 lines |
| **All** | 8/8 ok | 8 | 166 s | 146/431 (34 %) | 26 % | 41 % | 18/42 (43 %) | 0/8 equal |

## croquis-01

Model notes:
- The 1838 overall width is read as two 19 mm end panels plus two 900 mm drawer units. The middle line runs the full height, so the island is split into two units.
- The 900 overall height is taken to include a 40 mm worktop, which gives 860 mm units with the plinth included.
- No depth is written. I used the workshop's base-unit depth of 552 mm. An island may need a different depth.
- The top drawer of each unit is drawn shallower than the two below. Its front heights are not written, so drawer heights are left to the software.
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
- Sketch 'Croquis 2 – Cuisine inspiration – Réf: Berlschy – Bureau'.
- Tall unit: the handle is on the left edge of the door, so the door is read as hinged on the right. The strip at the bottom is read as a plinth inside the 2040 height.
- The tall unit's 638 width is taken as written. The double line on its left side might be a 19 mm end panel. The unit could then be a 600 module with side panels; please check.
- Desk box: two drawers side by side, read as two columns with one drawer each. The 184 height is taken as the box height.
- The narrow vertical strip at the right end of the desk box is read as its side panel, inside the 1200.
- The desk box's mounting height above the floor is not given.
- Depths are not written. The tall unit takes the workshop's tall-unit depth of 552, and the desk takes the industry default of 600.
- The number of adjustable shelves in the tall unit is not visible. 4 is assumed.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.width`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.1.depth`: expected 560, got 600

## croquis-03

Model notes:
- Only the overall 1800 × 2400 is written. The unit widths are deduced: 1762 does not split into round modules, so 550 / 1100 is used with filler strips. The workshop's common sizes would be 600 / 1200; please check.
- The unit height 2279 is taken from the workshop's tall-unit family. The remaining height (about 121) is assumed to be the top fascia, with the plinth included in the units.
- The right unit is built as two columns with one door each, following the workshop habit. The handles meet in the middle, so it could also be one column with double doors.
- No inner shelves are drawn, so the shelf counts are 0. A hanging rail in the wardrobe is likely but not shown.
- The left unit may be shallower at the niche or drawers; this is not visible in the front view.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns`, `cabinets.0.columns.0.root.split.children.1.elements`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.1.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 2
- `cabinets.0.width`: expected 681, got 550
- `cabinets.0.height`: expected 441, got 2279
- `cabinets.0.columns.0.width`: expected 643, got 512
- `cabinets.0.columns.0.sections.length`: expected 1, got 3
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 1100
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
- Overall 2438 minus two 19 mm end panels gives 2400, shared by four modules drawn alike: 600 each.
- Height 2400 is written and taken as including the plinth drawn at the bottom.
- No depth is written: the workshop's tall-unit depth of 552 is used. For filing storage, check whether a shallower depth is wanted.
- The horizontal boards across the open part are read as fixed shelves: four open compartments above the doors in each unit.
- No shelves are drawn behind the doors. Zero is assumed, but a filing cabinet may need one.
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
- Only the overall sizes 4388 wide and 2379 high are written; all unit sizes are deduced from 600 mm modules and the workshop's unit families.
- The overall height 2379 includes plinth and top fascia; unit heights come from the habit families (tall 2040, base 880, wall 812), not from the drawing.
- Width remainder of 169 mm after the left end panel and 4200 of modules is assumed to be the filler strip at the right end.
- The lower door of the third tall unit may be an appliance (fridge) housing; no shelves assumed.
- Upper doors of the tall units and the wall unit doors have horizontal handles, so their hinge side cannot be read.
- The double-door base unit is assumed one column with a double door (no middle upright visible).
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.1.columns.0.root.split.children.2.elements`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.2.columns.0.root.split.children.1.elements`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.elements`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.front.kind`, `cabinets.5.columns.0.root.elements`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.6.columns.0.root.elements`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`, `cabinets.7.columns.0.root.elements`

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
- `cabinets.7.columns.0.sections.0.door`: expected left, got right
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
- Only the overall width (3137) and height (2189) are written. The end panels are taken as 19 mm, the units as round modules (3×1000 below, 600+1800+600 above) and the 99 mm left over as filler strips.
- The low units' height and depth come from the workshop family 500×579, which includes a 1000 wide unit; the upper units take the rest of the 2189 height (1689).
- Each low unit has one front with a horizontal handle at the top. I read it as one large drawer; it could also be a lift-up or drop-down flap.
- The depth of the upper units (320) and the number of shelves behind their doors (3) are assumed.
- The niche's frame is read as an open carcass with no front.
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.4.width`, `cabinets.0.width`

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
- `cabinets.3.depth`: expected 559, got 320
- `cabinets.3.columns.0.width`: expected 404, got 562
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 3
- `cabinets.4.width`: expected 2106, got 1800
- `cabinets.4.height`: expected 1797, got 1689
- `cabinets.4.depth`: expected 600, got 320
- `cabinets.4.columns.0.width`: expected 2068, got 1762
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.5.width`: expected 441, got 600
- `cabinets.5.height`: expected 1797, got 1689
- `cabinets.5.depth`: expected 559, got 320
- `cabinets.5.columns.0.width`: expected 403, got 562
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 3

## croquis-08

Model notes:
- Overall 3664 × 1981 written; the 1981 is taken as the units' height including the plinth.
- Run split into 2 single-door units of 600 and 2 double-door units of 1200, based on handle positions; the rest of 3645 − 3600 = 45 mm is assumed to be the filler strip drawn at the right end.
- Both single doors have their handle on the left edge, so they are read as hinged on the right.
- Depth not given: workshop habit for tall units (552) used.
- Interior (shelves, hanging rails) not shown; no adjustable shelves entered.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 4
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 552
- `cabinets.0.columns.0.width`: expected 568, got 562
- `cabinets.0.columns.0.sections.0.height`: expected 1823, got 1863
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.width`: expected 1193, got 600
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
- Only the overall length 1975 (top board, which overhangs) and the overall height 920 are written; unit widths are not deducible and were assumed as 450 + 450 + 900 = 1800, leaving 1975 − 1800 − 2×19 = 137 for top overhang (about 68 each side). Please confirm the unit widths.
- Unit height taken as 920 minus a 40 mm top = 880, close to the workshop's 882 × 552 family; depth 552 from that family.
- The top drawer in each stack is drawn taller than the two lower ones; drawer front heights are not written.
- The right unit has a double door below a fixed shelf and an open niche above; no middle upright is drawn, so one column with a double door.
- It could also be built as a single carcass with three columns; it was split into three units following the workshop's habit.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.2.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 924, got 450
- `cabinets.0.depth`: expected 600, got 552
- `cabinets.0.columns.length`: expected 2, got 1
- `cabinets.0.columns.0.width`: expected 433.5, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 766, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 4, got —
- `cabinets.0.columns.1.width`: expected 433.5, got —
- `cabinets.0.columns.1.sections.length`: expected 2, got —
- `cabinets.0.columns.1.sections.0.height`: expected 566, got —
- `cabinets.0.columns.1.sections.0.kind`: expected door, got —
- `cabinets.0.columns.1.sections.0.door`: expected left, got —
- `cabinets.0.columns.1.sections.0.shelves`: expected 2, got —
- `cabinets.0.columns.1.sections.1.height`: expected 181, got —
- `cabinets.0.columns.1.sections.1.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.1.drawers`: expected 1, got —
- `cabinets.1.width`: expected 924, got 450
- `cabinets.1.height`: expected 688, got 880
- `cabinets.1.depth`: expected 600, got 552
- `cabinets.1.columns.0.width`: expected 886, got 412
- `cabinets.1.columns.0.sections.0.height`: expected 570, got 762
- `cabinets.1.columns.0.sections.0.kind`: expected door, got drawers
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.2.width`: expected 924, got 900
- `cabinets.2.height`: expected 196, got 880
- `cabinets.2.depth`: expected 320, got 552
- `cabinets.2.columns.0.width`: expected 886, got 862
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
- `cabinets.2.columns.0.sections.0.height`: expected 78, got —
- `cabinets.2.columns.0.sections.0.kind`: expected open, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —

