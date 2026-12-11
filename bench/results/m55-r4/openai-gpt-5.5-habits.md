# Drawing intake benchmark: OpenAI · `gpt-5.5`

Run 2026-12-11T17:21:15.438Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 19 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 36.9 s | 16/25 (64 %) | 33 % | 92 % | 3/3 | 2/20 lines |
| croquis-03 | ok | 1 | 67.1 s | 4/40 (10 %) | 5 % | 15 % | 0/4 | 0/34 lines |
| croquis-04 | ok | 1 | 52.7 s | 12/101 (12 %) | 19 % | 7 % | 0/8 | 8/41 lines |
| croquis-05 | ok | 1 | 92.6 s | 36/108 (33 %) | 30 % | 36 % | 4/10 | 20/84 lines |
| croquis-06 | ok | 1 | 104.9 s | 25/57 (44 %) | 0 % | 93 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 1 | 46.1 s | 6/43 (14 %) | 11 % | 17 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 1 | 44.9 s | 4/38 (11 %) | 0 % | 20 % | 0/4 | 0/32 lines |
| synthetic-sideboard | ok | 1 | 49.9 s | 20/22 (91 %) | 100 % | 85 % | 3/3 | 12/13 lines |
| synthetic-wall-unit | ok | 1 | 34.7 s | 2/31 (6 %) | 17 % | 0 % | 3/3 | 2/17 lines |
| synthetic-wardrobe | provider_error | 1 | 0.4 s | 0/20 (0 %) | 0 % | 0 % | 0/2 | 0/16 lines |
| **All** | 10/11 ok | 11 | 549 s | 138/504 (27 %) | 19 % | 34 % | 23/50 (46 %) | 0/11 equal |

## croquis-01

Model notes:
- Overall width read as 1838 mm; interpreted as two 900 mm drawer units plus 19 mm visible end panels at both ends.
- Height read as 900 mm to the top of the worktop; cabinet carcass height taken as 860 mm after excluding a 40 mm worktop.
- Depth is not shown on the sketch; workshop kitchen base habit/default used.
- Each half is drawn as a stack of three drawers.
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.height`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.height`: expected 880, got 860
- `cabinets.0.depth`: expected 559, got 552
- `cabinets.0.columns.0.sections.0.height`: expected 762, got 742
- `cabinets.1.height`: expected 880, got 860
- `cabinets.1.depth`: expected 559, got 552
- `cabinets.1.columns.0.sections.0.height`: expected 762, got 742

## croquis-02

Model notes:
- The drawing shows an overall run width of 1838 mm, made up of 638 mm tall unit plus 1200 mm desk/drawer area.
- The right-hand unit is interpreted as a suspended or fixed drawer box of height 394 mm, with open space below for the desk.
- Depth is not shown; 600 mm was assumed for a desk arrangement.
- The tall door hinge is inferred from the handle position.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.0.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 600
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.0.height`: expected 1922, got 1942
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.height`: expected 184, got 394
- `cabinets.1.depth`: expected 560, got 600
- `cabinets.1.columns.0.sections.0.height`: expected 66, got 276
- `cabinets.1.columns.1.sections.0.height`: expected 66, got 276

## croquis-03

Model notes:
- Overall width 1800 mm and height 2400 mm are read from the sketch.
- The run was interpreted as three equal floor-standing carcasses of about 600 mm each.
- Depth is not shown; assumed wardrobe/entry storage depth.
- The handleless middle area in the left unit was interpreted as an open niche.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.0.columns.0.root.split.children.1`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 3
- `cabinets.0.width`: expected 681, got 600
- `cabinets.0.height`: expected 441, got 2400
- `cabinets.0.depth`: expected 550, got 580
- `cabinets.0.columns.0.width`: expected 643, got 562
- `cabinets.0.columns.0.sections.length`: expected 1, got 3
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 600
- `cabinets.1.height`: expected 1791, got 2400
- `cabinets.1.depth`: expected 550, got 580
- `cabinets.1.columns.0.width`: expected 962, got 562
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 1673, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 681, got 600
- `cabinets.2.height`: expected 500, got 2400
- `cabinets.2.columns.0.width`: expected 643, got 562
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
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
- The overall width 2438 mm is read as four equal 600 mm units plus two 19 mm visible end panels.
- The drawing shows four tall bays with full-height vertical dividers, so they are described as four separate carcasses.
- Depth is not shown; assumed 300 mm for office shelving/bookcase storage.
- Lower door section height is not dimensioned and was estimated from the sketch.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.columns.0.root.split.children.0.size`, `cabinets.1.columns.0.root.split.children.0.size`, `cabinets.2.columns.0.root.split.children.0.size`, `cabinets.3.columns.0.root.split.children.0.size`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 4
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 300
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 694, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.height`: expected 812, got 2400
- `cabinets.1.depth`: expected 279, got 300
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 694, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.height`: expected 812, got 2400
- `cabinets.2.depth`: expected 279, got 300
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
- `cabinets.2.columns.0.sections.0.height`: expected 694, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected double, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.3.height`: expected 812, got 2400
- `cabinets.3.depth`: expected 279, got 300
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
- Overall run width is read as 4388 mm and overall height as 2339 mm.
- Internal unit widths are not dimensioned; they are interpreted as standard 1200 and 600 mm kitchen modules, leaving a filler at the far right.
- No side view or depth note is shown, so kitchen default depths were used.
- The base unit and wall unit heights are not dimensioned, so standard kitchen defaults were used.
- Door swings for single doors with only horizontal handles are assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.1.columns.0.root.split.children.4.front.kind`, `cabinets.2.width`, `cabinets.2.depth`, `cabinets.2.columns.0.root.front.kind`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.front.kind`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.front.kind`, `cabinets.6.width`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.width`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 8
- `cabinets.0.height`: expected 2279, got 2339
- `cabinets.0.depth`: expected 552, got 560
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
- `cabinets.1.height`: expected 2279, got 2339
- `cabinets.1.depth`: expected 552, got 560
- `cabinets.1.columns.0.sections.length`: expected 3, got 5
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
- `cabinets.2.height`: expected 2279, got 2339
- `cabinets.2.depth`: expected 552, got 560
- `cabinets.2.columns.0.sections.length`: expected 2, got 1
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected right, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.2.columns.0.sections.1.height`: expected 637, got —
- `cabinets.2.columns.0.sections.1.kind`: expected door, got —
- `cabinets.2.columns.0.sections.1.door`: expected right, got —
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got —
- `cabinets.3.width`: expected 600, got 1200
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 560
- `cabinets.3.columns.0.width`: expected 562, got 1162
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 560
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.5.height`: expected 882, got 720
- `cabinets.5.depth`: expected 552, got 320
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 602
- `cabinets.5.columns.0.sections.0.door`: expected right, got left
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.6.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.columns.0.sections.0.shelves`: expected 1, got 0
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
- Overall dimensions read as 3137 mm wide by 2169 mm high.
- The drawing shows end panels at both free ends; cabinet widths are taken as the overall width less two 19 mm end panels.
- Bay widths are not dimensioned; side bays are assumed to be 600 mm each and the central bay takes the remaining width.
- The horizontal joint above the bottom fronts is read as stacked base units with upper units standing on them.
- No internal shelves are drawn, so shelves are set to 0.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 997, got 600
- `cabinets.0.height`: expected 392, got 581
- `cabinets.0.depth`: expected 559, got 552
- `cabinets.0.columns.0.width`: expected 959, got 562
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 463
- `cabinets.1.width`: expected 996, got 1899
- `cabinets.1.height`: expected 392, got 581
- `cabinets.1.depth`: expected 559, got 552
- `cabinets.1.columns.0.width`: expected 958, got 1861
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 463
- `cabinets.2.width`: expected 997, got 600
- `cabinets.2.height`: expected 392, got 581
- `cabinets.2.depth`: expected 559, got 552
- `cabinets.2.columns.0.width`: expected 959, got 562
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 463
- `cabinets.3.width`: expected 442, got 600
- `cabinets.3.height`: expected 1797, got 1588
- `cabinets.3.depth`: expected 559, got 552
- `cabinets.3.columns.0.width`: expected 404, got 562
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 1470
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 0
- `cabinets.4.width`: expected 2106, got 1899
- `cabinets.4.height`: expected 1797, got 1588
- `cabinets.4.depth`: expected 600, got 552
- `cabinets.4.columns.0.width`: expected 2068, got 1861
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 1470
- `cabinets.5.width`: expected 441, got 600
- `cabinets.5.height`: expected 1797, got 1588
- `cabinets.5.depth`: expected 559, got 552
- `cabinets.5.columns.0.width`: expected 403, got 562
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got 1470
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 0

## croquis-08

Model notes:
- Height 1991 mm and overall width 3664 mm are read from the sketch.
- No depth is written on the drawing; used the workshop habit for tall dressing/wardrobe units.
- The front shows six door leaves; interpreted as two single-door units followed by two double-door units.
- Individual unit widths are not dimensioned; assumed standard 600, 600, 1200 and 1200 mm, leaving the remainder of the overall width for end/filler allowance.
- No internal layout is drawn behind the doors, so shelves are set to 0.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.front.kind`, `cabinets.0.columns.0.root.elements`, `cabinets.1.width`, `cabinets.1.depth`, `cabinets.1.columns.0.root.front.kind`, `cabinets.1.columns.0.root.elements`, `cabinets.2.width`, `cabinets.2.depth`, `cabinets.2.columns.0.root.elements`, `cabinets.3.width`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 4
- `cabinets.0.height`: expected 1941, got 1991
- `cabinets.0.depth`: expected 570, got 552
- `cabinets.0.columns.0.width`: expected 568, got 562
- `cabinets.0.columns.0.sections.0.height`: expected 1823, got 1873
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.width`: expected 1193, got 600
- `cabinets.1.height`: expected 1941, got 1991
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
- `cabinets.2.height`: expected 1941, got 1991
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
- The drawing gives 1975 mm overall width and 970 mm overall height.
- A top board is drawn above the units; cabinet heights were taken as the 970 mm overall height minus an assumed 40 mm top board.
- No depth is shown; 450 mm was used as the default for a low storage/sideboard unit.
- The split between the left drawer unit and right storage unit is not dimensioned and was estimated from the sketch.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 2
- `cabinets.0.width`: expected 924, got 900
- `cabinets.0.height`: expected 884, got 930
- `cabinets.0.depth`: expected 600, got 450
- `cabinets.0.columns.0.width`: expected 433.5, got 421.5
- `cabinets.0.columns.0.sections.0.height`: expected 766, got 812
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
- `cabinets.1.width`: expected 924, got 1075
- `cabinets.1.height`: expected 688, got 930
- `cabinets.1.depth`: expected 600, got 450
- `cabinets.1.columns.0.width`: expected 886, got 1037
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

## synthetic-sideboard

Model notes:
- Overall height read as 850 mm including the 80 mm plinth/base shown at the bottom.
- Column widths 600, 524 and 600 are the clear widths between boards as labelled.
- Dashed lines on the side doors are read as door swing/hinge indication, not shelves.

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got 0

## synthetic-wall-unit

Model notes:
- Overall 2400 mm run read as three equal 800 mm floor units at the full-height vertical divisions.
- Overall height is 2000 mm including the shown 80 mm plinth/base.
- Lower section height is labelled as 720 mm clear height.
- Upper compartments are interpreted as open sections with two adjustable shelves because no doors or handles are shown.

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

Provider error: HTTP 429: You have no credits remaining. Add credits to continue using the API at https://platform.openai.com/settings/organization/billing/.

Wrong or missing fields:

- `cabinets.length`: expected 1, got —
- `cabinets.0.width`: expected 1000, got —
- `cabinets.0.height`: expected 2200, got —
- `cabinets.0.depth`: expected 600, got —
- `cabinets.0.columns.length`: expected 2, got —
- `cabinets.0.columns.0.width`: expected 471.5, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 2082, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected left, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got —
- `cabinets.0.columns.1.width`: expected 471.5, got —
- `cabinets.0.columns.1.sections.length`: expected 2, got —
- `cabinets.0.columns.1.sections.0.height`: expected 600, got —
- `cabinets.0.columns.1.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.0.drawers`: expected 3, got —
- `cabinets.0.columns.1.sections.1.height`: expected 1463, got —
- `cabinets.0.columns.1.sections.1.kind`: expected door, got —
- `cabinets.0.columns.1.sections.1.door`: expected right, got —
- `cabinets.0.columns.1.sections.1.shelves`: expected 2, got —

