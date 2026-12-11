# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:33:50.498Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 9 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 10.5 s | 21/25 (84 %) | 67 % | 100 % | 3/3 | 5/20 lines |
| croquis-03 | ok | 1 | 23.2 s | 2/40 (5 %) | 0 % | 10 % | 0/4 | 0/34 lines |
| croquis-04 | ok | 1 | 19.5 s | 4/101 (4 %) | 0 % | 7 % | 0/8 | 0/41 lines |
| croquis-05 | ok | 1 | 35.7 s | 56/108 (52 %) | 34 % | 67 % | 6/10 | 16/84 lines |
| croquis-06 | ok | 1 | 24.2 s | 25/57 (44 %) | 0 % | 93 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 2 | 34.4 s | 4/43 (9 %) | 0 % | 17 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 1 | 13.2 s | 5/38 (13 %) | 6 % | 20 % | 0/4 | 0/32 lines |
| synthetic-sideboard | ok | 1 | 6.5 s | 20/22 (91 %) | 100 % | 85 % | 3/3 | 12/13 lines |
| synthetic-wall-unit | ok | 1 | 12.3 s | 31/31 (100 %) | 100 % | 100 % | 3/3 | equal |
| synthetic-wardrobe | ok | 1 | 7.2 s | 20/20 (100 %) | 100 % | 100 % | 2/2 | equal |
| **All** | 11/11 ok | 12 | 196 s | 201/504 (40 %) | 26 % | 52 % | 27/50 (54 %) | 2/11 equal |

## croquis-01

Model notes:
- The island is split at the full-height vertical line in the middle into two units of 900 mm: 1838 minus two 19 mm end panels = 1800.
- Height 860 = 900 overall minus an assumed 40 mm worktop; the plinth is included in the units' height.
- No depth is drawn; 552 mm is used, the workshop's usual depth for low kitchen units.
- The drawers are drawn unequal: a shallow top drawer and two deeper ones. The schema only gives equal fronts, so please check the drawer front heights.
- No board or decor is named, so the workshop default boards are used.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.0.width`, `cabinets.1.width`

Wrong or missing fields:

- `cabinets.0.height`: expected 880, got 860
- `cabinets.0.depth`: expected 559, got 552
- `cabinets.0.columns.0.sections.0.height`: expected 762, got 742
- `cabinets.1.height`: expected 880, got 860
- `cabinets.1.depth`: expected 559, got 552
- `cabinets.1.columns.0.sections.0.height`: expected 762, got 742

## croquis-02

Model notes:
- Tall unit: the handle is on the left edge of the door, so I read the door as hinged on the right.
- The number of adjustable shelves behind the tall door is not drawn. I assumed 4.
- No depths are given. I used the workshop's usual tall-unit depth of 559 and the standard desk depth of 600.
- I modelled the desk as one carcass with two columns of one drawer each. The 184 height includes the desktop board.
- The desk's height above the floor is not dimensioned. It appears to sit at normal desk height.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 559
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.1.depth`: expected 560, got 600

## croquis-03

Model notes:
- Only the overall 1800 × 2400 is dimensioned; all other sizes are scaled from the sketch.
- The band at the top (about 200 mm) is read as a fascia/bulkhead, so the units are 2200 high including the plinth.
- The right side shows a strip of about 100 mm beside the wardrobe, read as a filler plus a 19 mm end panel; the left side has a 19 mm end panel.
- The left part is read as one tall unit (drawers, open coat niche, top doors). The right part is read as one tall unit with a fixed shelf under the top doors. Both could also be built as separate top boxes.
- No depth is given; 570 is taken from the workshop's tall units.
- The interior of the wardrobe (hanging rail or shelves) is not drawn; no adjustable shelves are assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.0.columns.0.root.split.children.1.elements`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 2
- `cabinets.0.width`: expected 681, got 600
- `cabinets.0.height`: expected 441, got 2200
- `cabinets.0.depth`: expected 550, got 570
- `cabinets.0.columns.0.width`: expected 643, got 562
- `cabinets.0.columns.0.sections.length`: expected 1, got 3
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 1062
- `cabinets.1.height`: expected 1791, got 2200
- `cabinets.1.depth`: expected 550, got 570
- `cabinets.1.columns.0.width`: expected 962, got 1024
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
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
- Sketch 4, office storage (binders): 2438 wide, 2400 high, split into 4 equal units at the full-height uprights.
- No end panels are drawn, so each unit is 2438/4 = 609.5. 2438 = 2400 + 2×19 also suggests 4 units of 600 with 19 mm end panels at both ends. Please check.
- No depth is given. 400 mm is assumed for binder storage.
- The plinth (about 100 mm) is included in the 2400 height.
- The open part above the doors has 4 compartments, read as 3 adjustable shelves. They could be fixed shelves.
- The door compartment height (about 700 clear) is estimated from the sketch proportions. One adjustable shelf behind the doors is assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.columns.0.root.split.children.0.size`, `cabinets.1.columns.0.root.split.children.0.size`, `cabinets.2.columns.0.root.split.children.0.size`, `cabinets.3.columns.0.root.split.children.0.size`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.3.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 4
- `cabinets.0.width`: expected 600, got 609.5
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 400
- `cabinets.0.columns.0.width`: expected 562, got 571.5
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 694, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.width`: expected 600, got 609.5
- `cabinets.1.height`: expected 812, got 2400
- `cabinets.1.depth`: expected 279, got 400
- `cabinets.1.columns.0.width`: expected 562, got 571.5
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 694, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 600, got 609.5
- `cabinets.2.height`: expected 812, got 2400
- `cabinets.2.depth`: expected 279, got 400
- `cabinets.2.columns.0.width`: expected 562, got 571.5
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
- `cabinets.2.columns.0.sections.0.height`: expected 694, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected double, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.3.width`: expected 600, got 609.5
- `cabinets.3.height`: expected 812, got 2400
- `cabinets.3.depth`: expected 279, got 400
- `cabinets.3.columns.0.width`: expected 562, got 571.5
- `cabinets.3.columns.0.sections.length`: expected 1, got 2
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
- Only the overall width (4388, read as such) and height (2379) are dimensioned; all unit widths and heights are scaled from the sketch and rounded to common sizes (1193 and 600).
- Tall unit height taken as 2379 minus a top fascia band of about 150 mm; plinth included.
- The top doors of the tall units and the wall unit doors have horizontal handles centred at the bottom edge, likely lift-up flaps; described as hinged doors.
- Wall unit height (about 580) is scaled; wall unit depth 279 taken from workshop habits, base depth 559 and tall depth 570 likewise.
- Base doors 2 and 3 have the handle on their left side (hinged right), base door 1 on its right side (hinged left).
- In the niche unit the bottom door is about 580, the open niche about 850 and the top door about 560 clear; heights left to equal sharing since not dimensioned.
- Number of adjustable shelves behind doors is not shown; assumed.
- The right end has a narrow strip (about 100 mm visible) treated as filler plus end panel.
Marked uncertain: `cabinets.0.height`, `cabinets.0.width`, `cabinets.0.depth`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.8.height`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.8.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.columns.0.root.front.kind`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.0.columns.0.root.elements`, `cabinets.2.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.0.height`: expected 2279, got 2230
- `cabinets.0.depth`: expected 552, got 570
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
- `cabinets.1.height`: expected 2279, got 2230
- `cabinets.1.depth`: expected 552, got 570
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 691.3
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 691.3
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 691.4
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.height`: expected 2279, got 2230
- `cabinets.2.depth`: expected 552, got 570
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1046.5
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 4
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 1046.5
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got 0
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 870
- `cabinets.5.depth`: expected 552, got 559
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 580
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 462
- `cabinets.7.height`: expected 635, got 580
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 462
- `cabinets.8.height`: expected 635, got 580
- `cabinets.8.depth`: expected 320, got 279
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 462
- `cabinets.8.columns.0.sections.0.door`: expected right, got left

## croquis-06

Model notes:
- Overall 3137 x 2189 read from the dimensions. 2 x 19 mm end panels and a 19 mm top cover board are subtracted, which leaves 3099 mm of width for the units.
- The three low fronts measure roughly 990 / 1135 / 970 on the sketch. I assumed equal widths of 1033 each.
- Each low front has a horizontal handle at the top. I read them as single large drawers; they could also be lift-up flaps or drop-down doors.
- Low unit height of about 530 is scaled from the sketch. Upper units are 2189 - 530 - 19 = 1640 high.
- Upper widths are scaled from the sketch: side cupboards about 620 each, centre niche about 1859.
- The centre niche is drawn with a mitred frame. It may be a shallower box or a decorative frame; I assumed full depth with no shelves.
- No depth is given. 450 is assumed for all units. Shelf counts in the tall cupboards are assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.5.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.3.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.4.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 997, got 1033
- `cabinets.0.height`: expected 392, got 530
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.0.width`: expected 959, got 995
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 412
- `cabinets.1.width`: expected 996, got 1033
- `cabinets.1.height`: expected 392, got 530
- `cabinets.1.depth`: expected 559, got 450
- `cabinets.1.columns.0.width`: expected 958, got 995
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 412
- `cabinets.2.width`: expected 997, got 1033
- `cabinets.2.height`: expected 392, got 530
- `cabinets.2.depth`: expected 559, got 450
- `cabinets.2.columns.0.width`: expected 959, got 995
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 412
- `cabinets.3.width`: expected 442, got 620
- `cabinets.3.height`: expected 1797, got 1640
- `cabinets.3.depth`: expected 559, got 450
- `cabinets.3.columns.0.width`: expected 404, got 582
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 1522
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 4
- `cabinets.4.width`: expected 2106, got 1859
- `cabinets.4.height`: expected 1797, got 1640
- `cabinets.4.depth`: expected 600, got 450
- `cabinets.4.columns.0.width`: expected 2068, got 1821
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 1522
- `cabinets.5.width`: expected 441, got 620
- `cabinets.5.height`: expected 1797, got 1640
- `cabinets.5.depth`: expected 559, got 450
- `cabinets.5.columns.0.width`: expected 403, got 582
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got 1522
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 4

## croquis-08

Model notes:
- Only the overall sizes 3664 x 1981 are given. The unit widths were measured from the sketch proportions. They add up to 3664 minus a 19 mm left end panel and a ~125 mm right filler.
- The two left doors each have a handle on their left edge, so they are read as two single-door units hinged on the right.
- The two right pairs of doors have handles meeting in the middle, so they are read as double-door units.
- The strip at the right end (~125 mm) is read as a filler; please check whether it is an end panel or a narrow open unit.
- No depth is given; the workshop's usual tall-unit depth of 552 mm was used.
- The interior (shelves or hanging rails) is not shown, so 0 adjustable shelves were assumed.
- The 1981 height is taken as including the plinth.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 4
- `cabinets.0.width`: expected 606, got 660
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 552
- `cabinets.0.columns.0.width`: expected 568, got 622
- `cabinets.0.columns.0.sections.0.height`: expected 1823, got 1863
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.width`: expected 1193, got 635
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
- `cabinets.2.width`: expected 1193, got 1060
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
- 1975 is the worktop length; the worktop overhangs the carcasses on both sides. Carcass widths are scaled from the sketch (~400 + 400 + 900 + 2×19 end panels ≈ 1738).
- 920 is the overall height including the worktop; a 40 mm worktop was subtracted, giving 880 for the units including the plinth.
- No depth is given; the workshop's usual low-unit depth of 559 mm was used.
- The top drawer in each drawer stack looks slightly taller than the others in the sketch; equal fronts were assumed.
- The two drawer stacks could also be built as one 800 mm unit with two columns.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 924, got 400
- `cabinets.0.depth`: expected 600, got 559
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
- `cabinets.1.width`: expected 924, got 400
- `cabinets.1.height`: expected 688, got 880
- `cabinets.1.depth`: expected 600, got 559
- `cabinets.1.columns.0.width`: expected 886, got 362
- `cabinets.1.columns.0.sections.0.height`: expected 570, got 762
- `cabinets.1.columns.0.sections.0.kind`: expected door, got drawers
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.2.width`: expected 924, got 900
- `cabinets.2.height`: expected 196, got 880
- `cabinets.2.depth`: expected 320, got 559
- `cabinets.2.columns.0.width`: expected 886, got 862
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
- `cabinets.2.columns.0.sections.0.height`: expected 78, got —
- `cabinets.2.columns.0.sections.0.kind`: expected open, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —

## synthetic-sideboard

Model notes:
- The clear widths 600 + 524 + 600 plus four 19 mm boards add up to 1800, so this is one carcass with two inner uprights.
- The 850 height includes the 80 mm plinth.
- Left door is hinged on the left and right door on the right, from the hinge-side tips of the dashed opening lines and the handle positions.
- No adjustable shelves are drawn behind the doors, so shelves is set to 0.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.2.root.elements`

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got 0

## synthetic-wall-unit

Model notes:
- Described as one cabinet: the two inner uprights are single boards (shared) running the full height, so no separate carcasses are shown.
- The 720 clear height is dimensioned on the right column; the fixed shelf is at the same level in all columns, so 720 was applied to the lower section of each column.
- Column widths not dimensioned; shared equally (about 800 mm each outside).
- Dashed lines in the door sections and in the open upper sections read as adjustable shelves (1 behind each double door, 2 in each open section).
- Depth 420 taken from the side view; plinth 80 included in the 2000 height.
Marked uncertain: `cabinets.0.columns.0.root.split.children.0.size`, `cabinets.0.columns.1.root.split.children.0.size`

Wrong or missing fields:

- none

## synthetic-wardrobe

Model notes:
- The 2200 height includes the 80 plinth; the 600 depth comes from the side view.
- Door hinge sides are read from the diagonal opening lines, whose point is on the hinge side, and confirmed by the handle positions: the left door is hinged on the left and the right upper door on the right.
- Adjustable shelves are read from the dashed lines: 4 behind the left door and 2 behind the right upper door.
- The 600 dimension is labelled as the clear height of the drawer section.
- Column widths are not given, so the space is shared equally.

Wrong or missing fields:

- none

