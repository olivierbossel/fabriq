# Drawing intake benchmark: OpenAI · `gpt-5.4-mini`

Run 2026-12-11T17:11:16.628Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 2.4 s | 0/19 (0 %) | 0 % | 0 % | 2/2 | 0/20 lines |
| croquis-02 | ok | 1 | 3.6 s | 13/25 (52 %) | 33 % | 69 % | 2/3 | 2/20 lines |
| croquis-03 | ok | 1 | 4.4 s | 10/40 (25 %) | 5 % | 45 % | 2/4 | 0/34 lines |
| croquis-04 | ok | 1 | 3.3 s | 0/101 (0 %) | 0 % | 0 % | 0/8 | 4/41 lines |
| croquis-05 | ok | 1 | 6.9 s | 2/108 (2 %) | 0 % | 3 % | 5/10 | 0/84 lines |
| croquis-06 | ok | 1 | 6 s | 19/57 (33 %) | 0 % | 70 % | 0/6 | 0/54 lines |
| croquis-08 | ok | 1 | 4 s | 0/43 (0 %) | 0 % | 0 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 1 | 3.5 s | 0/38 (0 %) | 0 % | 0 % | 0/4 | 0/32 lines |
| synthetic-sideboard | ok | 1 | 3.6 s | 2/22 (9 %) | 22 % | 0 % | 3/3 | 2/13 lines |
| synthetic-wall-unit | ok | 2 | 9.1 s | 2/31 (6 %) | 17 % | 0 % | 0/3 | 1/17 lines |
| synthetic-wardrobe | ok | 1 | 2.5 s | 10/20 (50 %) | 75 % | 33 % | 0/2 | 10/16 lines |
| **All** | 11/11 ok | 12 | 49 s | 58/504 (12 %) | 6 % | 16 % | 16/50 (32 %) | 0/11 equal |

## croquis-01

Model notes:
- The sketch shows one island cabinet run with two equal drawer stacks.
- I assumed standard sideboard depth and treated the top line as a worktop over the unit.
- The 1838 mm width appears to be the overall outside width including the end panels.
Marked uncertain: `cabinets.0.depth`

Wrong or missing fields:

- `cabinets.length`: expected 2, got 1
- `cabinets.0.width`: expected 900, got 1838
- `cabinets.0.height`: expected 880, got 900
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.length`: expected 1, got 2
- `cabinets.0.columns.0.width`: expected 862, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 762, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 3, got —
- `cabinets.1.width`: expected 900, got —
- `cabinets.1.height`: expected 880, got —
- `cabinets.1.depth`: expected 559, got —
- `cabinets.1.columns.length`: expected 1, got —
- `cabinets.1.columns.0.width`: expected 862, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 762, got —
- `cabinets.1.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.1.columns.0.sections.0.drawers`: expected 3, got —

## croquis-02

Model notes:
- I interpreted the drawing as two separate floor units: a tall cabinet on the left and a low drawer unit on the right under one continuous top.
- The left cabinet shows a lower base drawer/plinth zone and a tall door above; the exact internal split height is not dimensioned, so I left the section heights omitted.
- The right unit is shown with two equal drawer fronts and a worktop above; I used the drawn overall width of 1200 mm and the side height of 480 mm.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.0.columns.0.root.split.children.1`, `cabinets.1.height`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 560
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 1922, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected right, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got —
- `cabinets.1.height`: expected 184, got 480
- `cabinets.1.depth`: expected 560, got 450
- `cabinets.1.columns.0.sections.0.height`: expected 66, got 362
- `cabinets.1.columns.1.sections.0.height`: expected 66, got 362

## croquis-03

Model notes:
- I interpreted the drawing as three floor-standing units within the 1800 mm overall width.
- The top and bottom horizontal members were treated as outside parts rather than cabinet height.
- The left unit appears to have a tall open niche over two drawers; the exact shelf count is not shown, so I set shelves to 0.
- Door swing is not indicated clearly, so the tall cupboards are marked as double doors.
Marked uncertain: `cabinets.0.width`, `cabinets.0.columns.0.root.split.children.0`, `cabinets.0.columns.0.root.split.children.1.elements.0.count`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 3
- `cabinets.0.width`: expected 681, got 600
- `cabinets.0.height`: expected 441, got 2400
- `cabinets.0.depth`: expected 550, got 580
- `cabinets.0.columns.0.width`: expected 643, got 562
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 600
- `cabinets.1.height`: expected 1791, got 2400
- `cabinets.1.depth`: expected 550, got 580
- `cabinets.1.columns.0.width`: expected 962, got 562
- `cabinets.1.columns.0.sections.0.height`: expected 1673, got 2282
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.2.width`: expected 681, got 600
- `cabinets.2.height`: expected 500, got 2400
- `cabinets.2.columns.0.width`: expected 643, got 562
- `cabinets.2.columns.0.sections.0.height`: expected 382, got 2282
- `cabinets.2.columns.0.sections.0.shelves`: expected 1, got 0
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
- The drawing shows one large run with four equal columns, open shelving above and double doors below.
- No clear column widths are given, so the width is shared equally.
- No depth is stated; this is treated as a shelving/bookcase-type unit, so default depth 300 mm was used.
Marked uncertain: `cabinets.0.depth`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 1
- `cabinets.0.width`: expected 600, got 2438
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 300
- `cabinets.0.columns.length`: expected 1, got 4
- `cabinets.0.columns.0.width`: expected 562, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 694, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.width`: expected 600, got —
- `cabinets.1.height`: expected 812, got —
- `cabinets.1.depth`: expected 279, got —
- `cabinets.1.columns.length`: expected 1, got —
- `cabinets.1.columns.0.width`: expected 562, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 694, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 600, got —
- `cabinets.2.height`: expected 812, got —
- `cabinets.2.depth`: expected 279, got —
- `cabinets.2.columns.length`: expected 1, got —
- `cabinets.2.columns.0.width`: expected 562, got —
- `cabinets.2.columns.0.sections.length`: expected 1, got —
- `cabinets.2.columns.0.sections.0.height`: expected 694, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected double, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.3.width`: expected 600, got —
- `cabinets.3.height`: expected 812, got —
- `cabinets.3.depth`: expected 279, got —
- `cabinets.3.columns.length`: expected 1, got —
- `cabinets.3.columns.0.width`: expected 562, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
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
- I interpreted the drawing as a long built-in kitchen run with four floor units and one shallow upper wall unit across the top.
- The handwritten overall width looked like 4308 mm and the overall height like 2399 mm; I used 2390 mm for the cabinet height based on the sketch.
- The lower-right unit is drawn as a two-column base section with a left double-door column and a right single-door column.
- The exact internal clear widths and some door handing are not fully readable, so I used best-fit proportions from the drawing.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.4.height`, `cabinets.4.columns.0.root.front.kind`, `cabinets.4.columns.1.root.front.kind`, `cabinets.4.columns.2.root.front.kind`, `cabinets.4.columns.3.root.front.kind`, `cabinets.4.columns.4.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 5
- `cabinets.0.width`: expected 1200, got 1097
- `cabinets.0.height`: expected 2279, got 2390
- `cabinets.0.depth`: expected 552, got 450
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
- `cabinets.1.width`: expected 600, got 784
- `cabinets.1.height`: expected 2279, got 2390
- `cabinets.1.depth`: expected 552, got 450
- `cabinets.1.columns.0.width`: expected 562, got 746
- `cabinets.1.columns.0.sections.length`: expected 3, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 724, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected left, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.columns.0.sections.1.height`: expected 743, got —
- `cabinets.1.columns.0.sections.1.kind`: expected open, got —
- `cabinets.1.columns.0.sections.1.shelves`: expected 2, got —
- `cabinets.1.columns.0.sections.2.height`: expected 656, got —
- `cabinets.1.columns.0.sections.2.kind`: expected door, got —
- `cabinets.1.columns.0.sections.2.door`: expected left, got —
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got —
- `cabinets.2.width`: expected 600, got 588
- `cabinets.2.height`: expected 2279, got 2390
- `cabinets.2.depth`: expected 552, got 450
- `cabinets.2.columns.0.width`: expected 562, got 550
- `cabinets.2.columns.0.sections.length`: expected 2, got 1
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected right, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.2.columns.0.sections.1.height`: expected 637, got —
- `cabinets.2.columns.0.sections.1.kind`: expected door, got —
- `cabinets.2.columns.0.sections.1.door`: expected right, got —
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got —
- `cabinets.3.width`: expected 600, got 1839
- `cabinets.3.height`: expected 882, got 2390
- `cabinets.3.depth`: expected 552, got 450
- `cabinets.3.columns.length`: expected 1, got 2
- `cabinets.3.columns.0.width`: expected 562, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 764, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected left, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.4.width`: expected 600, got 4308
- `cabinets.4.height`: expected 882, got 240
- `cabinets.4.depth`: expected 552, got 320
- `cabinets.4.columns.length`: expected 1, got 5
- `cabinets.4.columns.0.width`: expected 562, got —
- `cabinets.4.columns.0.sections.length`: expected 1, got —
- `cabinets.4.columns.0.sections.0.height`: expected 764, got —
- `cabinets.4.columns.0.sections.0.kind`: expected door, got —
- `cabinets.4.columns.0.sections.0.door`: expected right, got —
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.5.width`: expected 600, got —
- `cabinets.5.height`: expected 882, got —
- `cabinets.5.depth`: expected 552, got —
- `cabinets.5.columns.length`: expected 1, got —
- `cabinets.5.columns.0.width`: expected 562, got —
- `cabinets.5.columns.0.sections.length`: expected 1, got —
- `cabinets.5.columns.0.sections.0.height`: expected 764, got —
- `cabinets.5.columns.0.sections.0.kind`: expected door, got —
- `cabinets.5.columns.0.sections.0.door`: expected right, got —
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.6.width`: expected 600, got —
- `cabinets.6.height`: expected 635, got —
- `cabinets.6.depth`: expected 320, got —
- `cabinets.6.columns.length`: expected 1, got —
- `cabinets.6.columns.0.width`: expected 562, got —
- `cabinets.6.columns.0.sections.length`: expected 1, got —
- `cabinets.6.columns.0.sections.0.height`: expected 517, got —
- `cabinets.6.columns.0.sections.0.kind`: expected door, got —
- `cabinets.6.columns.0.sections.0.door`: expected left, got —
- `cabinets.6.columns.0.sections.0.shelves`: expected 1, got —
- `cabinets.7.width`: expected 600, got —
- `cabinets.7.height`: expected 635, got —
- `cabinets.7.depth`: expected 320, got —
- `cabinets.7.columns.length`: expected 1, got —
- `cabinets.7.columns.0.width`: expected 562, got —
- `cabinets.7.columns.0.sections.length`: expected 1, got —
- `cabinets.7.columns.0.sections.0.height`: expected 517, got —
- `cabinets.7.columns.0.sections.0.kind`: expected door, got —
- `cabinets.7.columns.0.sections.0.door`: expected left, got —
- `cabinets.7.columns.0.sections.0.shelves`: expected 1, got —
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
- I interpreted the drawing as six separate carcasses: three floor units with drawers and three upper units with double doors.
- The widths were estimated by splitting the overall width into three equal lower units and three equal upper units, since no clear internal width dimensions are shown.
- The upper cabinet height is taken as the remaining height above the lower units up to the overall 2199 mm.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.5.width`, `cabinets.0.columns.0.root.elements.0.count`, `cabinets.1.columns.0.root.elements.0.count`, `cabinets.2.columns.0.root.elements.0.count`, `cabinets.3.columns.0.root.front.kind`, `cabinets.4.columns.0.root.front.kind`, `cabinets.5.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.0.width`: expected 997, got 1050
- `cabinets.0.height`: expected 392, got 1090
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.0.width`: expected 959, got 1012
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 972
- `cabinets.0.columns.0.sections.0.drawers`: expected 1, got 3
- `cabinets.1.width`: expected 996, got 1037
- `cabinets.1.height`: expected 392, got 1090
- `cabinets.1.depth`: expected 559, got 450
- `cabinets.1.columns.0.width`: expected 958, got 999
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 972
- `cabinets.1.columns.0.sections.0.drawers`: expected 1, got 3
- `cabinets.2.width`: expected 997, got 1050
- `cabinets.2.height`: expected 392, got 1090
- `cabinets.2.depth`: expected 559, got 450
- `cabinets.2.columns.0.width`: expected 959, got 1012
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 972
- `cabinets.2.columns.0.sections.0.drawers`: expected 1, got 3
- `cabinets.3.width`: expected 442, got 1050
- `cabinets.3.height`: expected 1797, got 1109
- `cabinets.3.depth`: expected 559, got 320
- `cabinets.3.columns.0.width`: expected 404, got 1012
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 991
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 0
- `cabinets.4.width`: expected 2106, got 1037
- `cabinets.4.height`: expected 1797, got 1109
- `cabinets.4.depth`: expected 600, got 320
- `cabinets.4.columns.0.width`: expected 2068, got 999
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 991
- `cabinets.4.columns.0.sections.0.kind`: expected open, got door
- `cabinets.5.width`: expected 441, got 1050
- `cabinets.5.height`: expected 1797, got 1109
- `cabinets.5.depth`: expected 559, got 320
- `cabinets.5.columns.0.width`: expected 403, got 1012
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got 991
- `cabinets.5.columns.0.sections.0.door`: expected right, got double
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 0

## croquis-08

Model notes:
- The sketch shows one continuous wardrobe run with six front bays/door sets and no internal shelves or drawers indicated.
- I treated the overall 3664 mm and 1984 mm as the cabinet outside width and height, and used the wardrobe default depth of 580 mm.
- The door swing details are not fully explicit; the single-leaf doors are assumed left-hinged where a single handle is drawn, and the paired center doors are treated as double doors.
Marked uncertain: `cabinets.0.columns.0.root.front.kind`, `cabinets.0.columns.1.root.front.kind`, `cabinets.0.columns.2.root.front.kind`, `cabinets.0.columns.3.root.front.kind`, `cabinets.0.columns.4.root.front.kind`, `cabinets.0.columns.5.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 1
- `cabinets.0.width`: expected 606, got 3664
- `cabinets.0.height`: expected 1941, got 1984
- `cabinets.0.depth`: expected 570, got 580
- `cabinets.0.columns.length`: expected 1, got 6
- `cabinets.0.columns.0.width`: expected 568, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 1823, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected right, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got —
- `cabinets.1.width`: expected 1193, got —
- `cabinets.1.height`: expected 1941, got —
- `cabinets.1.depth`: expected 570, got —
- `cabinets.1.columns.length`: expected 2, got —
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
- `cabinets.2.width`: expected 1193, got —
- `cabinets.2.height`: expected 1941, got —
- `cabinets.2.depth`: expected 570, got —
- `cabinets.2.columns.length`: expected 2, got —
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
- The drawing shows one floor-standing sideboard unit with a full-width top board and a bottom plinth.
- I interpreted the left side as two equal drawer columns and the right side as one wider 2-section column: an open upper compartment and double doors below.
- No clear internal widths or heights are given, so they were left to be shared equally by the software.

Wrong or missing fields:

- `cabinets.length`: expected 3, got 1
- `cabinets.0.width`: expected 924, got 1975
- `cabinets.0.height`: expected 884, got 920
- `cabinets.0.depth`: expected 600, got 450
- `cabinets.0.columns.length`: expected 2, got 3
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
- `cabinets.1.width`: expected 924, got —
- `cabinets.1.height`: expected 688, got —
- `cabinets.1.depth`: expected 600, got —
- `cabinets.1.columns.length`: expected 1, got —
- `cabinets.1.columns.0.width`: expected 886, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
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

## synthetic-sideboard

Model notes:
- The drawing shows a three-unit sideboard with 19 mm end panels implied by the overall width and the clear internal widths.
- The middle unit is drawn as a 4-drawer stack; no internal shelves are indicated.
- The side units are hinged doors as shown by the hinge/arc lines.

Wrong or missing fields:

- `cabinets.length`: expected 1, got 3
- `cabinets.0.width`: expected 1800, got 600
- `cabinets.0.columns.length`: expected 3, got 1
- `cabinets.0.columns.0.width`: expected 600, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 732, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected left, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got —
- `cabinets.0.columns.1.width`: expected 524, got —
- `cabinets.0.columns.1.sections.length`: expected 1, got —
- `cabinets.0.columns.1.sections.0.height`: expected 732, got —
- `cabinets.0.columns.1.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.0.drawers`: expected 4, got —
- `cabinets.0.columns.2.width`: expected 600, got —
- `cabinets.0.columns.2.sections.length`: expected 1, got —
- `cabinets.0.columns.2.sections.0.height`: expected 732, got —
- `cabinets.0.columns.2.sections.0.kind`: expected door, got —
- `cabinets.0.columns.2.sections.0.door`: expected right, got —
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got —

## synthetic-wall-unit

Model notes:
- The run is read as three separate floor-standing cabinet units, one per 800 mm bay.
- The two dashed horizontal lines in each upper bay are interpreted as two adjustable shelves in the open upper section.
- The 80 mm bottom dimension is treated as a plinth outside the cabinet heights.
- No section clear heights are given, so they are omitted and the software can share the internal height equally.

Wrong or missing fields:

- `cabinets.length`: expected 1, got 3
- `cabinets.0.width`: expected 2400, got 800
- `cabinets.0.columns.length`: expected 3, got 1
- `cabinets.0.columns.0.width`: expected 774.7, got —
- `cabinets.0.columns.0.sections.length`: expected 2, got —
- `cabinets.0.columns.0.sections.0.height`: expected 720, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got —
- `cabinets.0.columns.0.sections.1.height`: expected 1143, got —
- `cabinets.0.columns.0.sections.1.kind`: expected open, got —
- `cabinets.0.columns.0.sections.1.shelves`: expected 2, got —
- `cabinets.0.columns.1.width`: expected 774.7, got —
- `cabinets.0.columns.1.sections.length`: expected 2, got —
- `cabinets.0.columns.1.sections.0.height`: expected 720, got —
- `cabinets.0.columns.1.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.0.drawers`: expected 3, got —
- `cabinets.0.columns.1.sections.1.height`: expected 1143, got —
- `cabinets.0.columns.1.sections.1.kind`: expected open, got —
- `cabinets.0.columns.1.sections.1.shelves`: expected 2, got —
- `cabinets.0.columns.2.width`: expected 774.6, got —
- `cabinets.0.columns.2.sections.length`: expected 2, got —
- `cabinets.0.columns.2.sections.0.height`: expected 720, got —
- `cabinets.0.columns.2.sections.0.kind`: expected door, got —
- `cabinets.0.columns.2.sections.0.door`: expected double, got —
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got —
- `cabinets.0.columns.2.sections.1.height`: expected 1143, got —
- `cabinets.0.columns.2.sections.1.kind`: expected open, got —
- `cabinets.0.columns.2.sections.1.shelves`: expected 2, got —

## synthetic-wardrobe

Model notes:
- I interpreted the drawing as one wardrobe cabinet with two columns.
- The right column has three drawers at the bottom and an open hanging space above.
- The base/plinth is shown separately below the carcass; the overall height includes it.

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.kind`: expected door, got open
- `cabinets.0.columns.0.sections.0.door`: expected left, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 2
- `cabinets.0.columns.1.sections.0.height`: expected 600, got 1031.5
- `cabinets.0.columns.1.sections.0.kind`: expected drawers, got open
- `cabinets.0.columns.1.sections.0.drawers`: expected 3, got —
- `cabinets.0.columns.1.sections.1.height`: expected 1463, got 1031.5
- `cabinets.0.columns.1.sections.1.kind`: expected door, got drawers
- `cabinets.0.columns.1.sections.1.door`: expected right, got —
- `cabinets.0.columns.1.sections.1.shelves`: expected 2, got 0

