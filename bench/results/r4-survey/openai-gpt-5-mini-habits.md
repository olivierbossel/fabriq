# Drawing intake benchmark: OpenAI · `gpt-5-mini`

Run 2026-12-11T17:03:57.406Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 16 s | 0/19 (0 %) | 0 % | 0 % | 2/2 | 0/20 lines |
| croquis-02 | ok | 3 | 58.2 s | 11/25 (44 %) | 42 % | 46 % | 1/3 | 2/20 lines |
| croquis-03 | ok | 1 | 24.7 s | 4/40 (10 %) | 5 % | 15 % | 0/4 | 0/34 lines |
| croquis-04 | ok | 1 | 29.8 s | 6/101 (6 %) | 2 % | 9 % | 0/8 | 0/41 lines |
| croquis-05 | ok | 1 | 41.9 s | 33/108 (31 %) | 16 % | 43 % | 6/10 | 6/84 lines |
| croquis-06 | ok | 1 | 34.4 s | 14/57 (25 %) | 0 % | 52 % | 4/6 | 0/54 lines |
| croquis-08 | ok | 1 | 35.6 s | 5/43 (12 %) | 11 % | 13 % | 5/5 | 2/28 lines |
| croquis-09 | ok | 1 | 35.3 s | 4/38 (11 %) | 0 % | 20 % | 0/4 | 0/32 lines |
| synthetic-sideboard | ok | 2 | 55 s | 2/22 (9 %) | 22 % | 0 % | 3/3 | 2/13 lines |
| synthetic-wall-unit | ok | 2 | 37.6 s | 2/31 (6 %) | 17 % | 0 % | 3/3 | 1/17 lines |
| synthetic-wardrobe | ok | 1 | 25.8 s | 20/20 (100 %) | 100 % | 100 % | 2/2 | equal |
| **All** | 11/11 ok | 15 | 394 s | 101/504 (20 %) | 13 % | 26 % | 26/50 (52 %) | 1/11 equal |

## croquis-01

Model notes:
- Overall width read from handwritten dimension and used as 1838 mm; handwriting was slightly unclear.
- Depth not shown on drawing — used sideboard/low-unit default 450 mm.
- Two equal columns assumed (no column clear widths given) and each column interpreted as a stack of 3 drawers.
- Single carcass spanning the full width was assumed (no vertical unit splits indicated).
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements.0.count`, `cabinets.0.columns.1.root.elements.0.count`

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
- Removed explicit column widths from the desk unit so the software can share the internal width equally (previous reply caused a dimensions overflow).
- Tall cupboard: full-height single door on the tall unit (hinged on the right as drawn). I assumed two adjustable shelves inside.
- Desk unit: two side-by-side columns under the top, each with a shallow drawer at the top (drawer front ~184 mm) and an open knee space below.
- Heights and depths were not labelled precisely on the sketch — I used typical/workshop-typical values where needed.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.1.size`, `cabinets.1.columns.1.root.split.children.1.size`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 559
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 2
- `cabinets.1.height`: expected 184, got 812
- `cabinets.1.depth`: expected 560, got 600
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 66, got —
- `cabinets.1.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.1.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.1.columns.1.sections.length`: expected 1, got 2
- `cabinets.1.columns.1.sections.0.height`: expected 66, got —
- `cabinets.1.columns.1.sections.0.kind`: expected drawers, got —
- `cabinets.1.columns.1.sections.0.drawers`: expected 1, got —

## croquis-03

Model notes:
- Overall run 1800 mm and height 2400 mm read from drawing.
- I split the run into three floor-standing units (left, middle, right), each 600 mm wide (equal split).
- Depth set to wardrobe default (580 mm).
- Left unit has two stacked drawers at the bottom, a tall door above them and a small top cupboard.
- Middle unit is a single tall door with a small top cupboard.
- Right unit is a double-door tall closet with a double-door top cupboard.
- Top fascia and plinth are shown and listed in outside. Hinge sides were guessed from sketched handle positions.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.0.columns.0.root.split.children.1.front.kind`, `cabinets.0.columns.0.root.split.children.2.front.kind`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.1.columns.0.root.split.children.1.front.kind`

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
- Run split into five equal units; overall width 2438 minus two 19 mm end panels gives 2400 mm available → 5 × 480 mm assumed.
- Height read as 2400 mm from the drawing.
- Depth not shown; assumed 300 mm (typical for shelving/bookcases).
- Each unit has a lower double-door cupboard and five open compartments above, separated by fixed shelves (no adjustable shelves indicated).
- Door style inferred from two handles drawn per lower opening — assumed double leaf per column.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.0.columns.0.root.split.children.0.front.kind`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.2.columns.0.root.split.children.0.front.kind`, `cabinets.3.columns.0.root.split.children.0.front.kind`, `cabinets.4.columns.0.root.split.children.0.front.kind`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.3.columns.0.root`, `cabinets.4.columns.0.root`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 480
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 300
- `cabinets.0.columns.0.width`: expected 562, got 442
- `cabinets.0.columns.0.sections.length`: expected 1, got 6
- `cabinets.0.columns.0.sections.0.height`: expected 694, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.width`: expected 600, got 480
- `cabinets.1.height`: expected 812, got 2400
- `cabinets.1.depth`: expected 279, got 300
- `cabinets.1.columns.0.width`: expected 562, got 442
- `cabinets.1.columns.0.sections.length`: expected 1, got 6
- `cabinets.1.columns.0.sections.0.height`: expected 694, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 600, got 480
- `cabinets.2.height`: expected 812, got 2400
- `cabinets.2.depth`: expected 279, got 300
- `cabinets.2.columns.0.width`: expected 562, got 442
- `cabinets.2.columns.0.sections.length`: expected 1, got 6
- `cabinets.2.columns.0.sections.0.height`: expected 694, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected double, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.3.width`: expected 600, got 480
- `cabinets.3.height`: expected 812, got 2400
- `cabinets.3.depth`: expected 279, got 300
- `cabinets.3.columns.0.width`: expected 562, got 442
- `cabinets.3.columns.0.sections.length`: expected 1, got 6
- `cabinets.3.columns.0.sections.0.height`: expected 694, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.4.width`: expected 2438, got 480
- `cabinets.4.height`: expected 1588, got 2400
- `cabinets.4.columns.length`: expected 4, got 1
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
- Overall run width 4388 and full height 2379 taken from drawing.
- Left three tall carcasses are full height; right-hand floor run is base units with wall units above.
- Individual unit widths, internal shelves counts and hinge sides were estimated from the sketch proportions.
- Depths and base/wall heights set to typical kitchen defaults where not dimensioned.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.width`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.2.width`, `cabinets.2.depth`, `cabinets.2.columns.0.root.elements`, `cabinets.2.columns.0.root.front.kind`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.front.kind`, `cabinets.3.columns.1.root.front.kind`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.front.kind`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.elements`, `cabinets.6.width`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.elements`, `cabinets.7.width`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.elements`, `cabinets.8.width`, `cabinets.8.height`, `cabinets.8.depth`, `cabinets.8.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.0.height`: expected 2279, got 2379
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
- `cabinets.1.height`: expected 2279, got 2379
- `cabinets.1.depth`: expected 552, got 560
- `cabinets.1.columns.0.sections.length`: expected 3, got 4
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
- `cabinets.2.height`: expected 2279, got 2379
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
- `cabinets.3.columns.length`: expected 1, got 2
- `cabinets.3.columns.0.width`: expected 562, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 764, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected left, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.4.width`: expected 600, got 788
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 560
- `cabinets.4.columns.0.width`: expected 562, got 750
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.5.width`: expected 600, got 497
- `cabinets.5.height`: expected 882, got 720
- `cabinets.5.depth`: expected 552, got 320
- `cabinets.5.columns.0.width`: expected 562, got 459
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 602
- `cabinets.5.columns.0.sections.0.door`: expected right, got left
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.width`: expected 600, got 497
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.columns.0.width`: expected 562, got 459
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.width`: expected 600, got 497
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.columns.0.width`: expected 562, got 459
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.8.width`: expected 600, got 497
- `cabinets.8.height`: expected 635, got 720
- `cabinets.8.columns.0.width`: expected 562, got 459
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.8.columns.0.sections.0.door`: expected right, got left

## croquis-06

Model notes:
- Overall height 2169 taken from the drawing (tall side cabinets).
- Run split into 5 carcasses: two full-height tall end cabinets and three low base units between them.
- Base units form the continuous lower front with three single fronts (interpreted as one drawer/front per base unit).
- Widths of tall units set to 600 and base units split equally to fill the remaining width; base unit height, depths, number of internal shelves and single drawers were not shown and therefore assumed.
- Hinge sides inferred from handle positions (left tall hinged on left, right tall hinged on right).
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.elements.0.count`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.columns.0.root.elements.0.count`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements.0.count`, `cabinets.4.width`, `cabinets.4.depth`, `cabinets.4.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 6, got 5
- `cabinets.0.width`: expected 997, got 600
- `cabinets.0.height`: expected 392, got 2169
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.0.width`: expected 959, got 562
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 2051
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got door
- `cabinets.0.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.1.width`: expected 996, got 633
- `cabinets.1.height`: expected 392, got 700
- `cabinets.1.depth`: expected 559, got 450
- `cabinets.1.columns.0.width`: expected 958, got 595
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 582
- `cabinets.2.width`: expected 997, got 633
- `cabinets.2.height`: expected 392, got 700
- `cabinets.2.depth`: expected 559, got 450
- `cabinets.2.columns.0.width`: expected 959, got 595
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 582
- `cabinets.3.width`: expected 442, got 633
- `cabinets.3.height`: expected 1797, got 700
- `cabinets.3.depth`: expected 559, got 450
- `cabinets.3.columns.0.width`: expected 404, got 595
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 582
- `cabinets.3.columns.0.sections.0.kind`: expected door, got drawers
- `cabinets.3.columns.0.sections.0.door`: expected left, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 0
- `cabinets.4.width`: expected 2106, got 600
- `cabinets.4.height`: expected 1797, got 2169
- `cabinets.4.depth`: expected 600, got 450
- `cabinets.4.columns.0.width`: expected 2068, got 562
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 2051
- `cabinets.4.columns.0.sections.0.kind`: expected open, got door
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 4
- `cabinets.5.width`: expected 441, got —
- `cabinets.5.height`: expected 1797, got —
- `cabinets.5.depth`: expected 559, got —
- `cabinets.5.columns.length`: expected 1, got —
- `cabinets.5.columns.0.width`: expected 403, got —
- `cabinets.5.columns.0.sections.length`: expected 1, got —
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got —
- `cabinets.5.columns.0.sections.0.kind`: expected door, got —
- `cabinets.5.columns.0.sections.0.door`: expected right, got —
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got —

## croquis-08

Model notes:
- Run read as six single-door tall wardrobe units across the floor.
- Overall width 3664 mm and height 1981 mm taken from drawing; two 19 mm end panels assumed.
- Unit widths divided equally from remaining width; last unit adjusted to absorb rounding.
- No internal shelves or divisions shown — each column read as a single full-height door opening.
- Hinge sides inferred in an alternating pattern to match typical inner-handle layout; this was guessed.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.5.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.0.columns.0.root.front.kind`, `cabinets.1.columns.0.root.front.kind`, `cabinets.2.columns.0.root.front.kind`, `cabinets.3.columns.0.root.front.kind`, `cabinets.4.columns.0.root.front.kind`, `cabinets.5.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 6
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 552
- `cabinets.0.columns.0.sections.0.height`: expected 1823, got 1863
- `cabinets.0.columns.0.sections.0.door`: expected right, got left
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.width`: expected 1193, got 604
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
- `cabinets.2.width`: expected 1193, got 604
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
- Overall width on drawing = 1975 mm, overall height = 920 mm (plinth included).
- I split the run into two carcasses: left = drawers (2 columns), right = open shelf + doors (1 column).
- Left unit assumed as two 600 mm columns (total 1200 mm); right unit gets the remaining width (1937 mm available between end panels → 737 mm).
- Depth not shown: used sideboard default 450 mm.
- Section heights not dimensioned on drawing and are left unspecified (they will be shared by the software).
- No adjustable shelves shown inside the doored compartment; I assumed none.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 2
- `cabinets.0.width`: expected 924, got 1200
- `cabinets.0.height`: expected 884, got 920
- `cabinets.0.depth`: expected 600, got 450
- `cabinets.0.columns.0.width`: expected 433.5, got 571.5
- `cabinets.0.columns.0.sections.0.height`: expected 766, got 802
- `cabinets.0.columns.0.sections.0.drawers`: expected 4, got 3
- `cabinets.0.columns.1.width`: expected 433.5, got 571.5
- `cabinets.0.columns.1.sections.length`: expected 2, got 1
- `cabinets.0.columns.1.sections.0.height`: expected 566, got —
- `cabinets.0.columns.1.sections.0.kind`: expected door, got —
- `cabinets.0.columns.1.sections.0.door`: expected left, got —
- `cabinets.0.columns.1.sections.0.shelves`: expected 2, got —
- `cabinets.0.columns.1.sections.1.height`: expected 181, got —
- `cabinets.0.columns.1.sections.1.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.1.drawers`: expected 1, got —
- `cabinets.1.width`: expected 924, got 737
- `cabinets.1.height`: expected 688, got 920
- `cabinets.1.depth`: expected 600, got 450
- `cabinets.1.columns.0.width`: expected 886, got 699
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
- Run split into three separate carcasses at the two full-height vertical divider lines (clear widths shown 600 / 524 / 600).
- Overall outside width 1800 with two visible end panels 19 mm; cabinet outside widths set to 619 / 524 / 619 to match the run interior (clear width + panel allowances).
- Plinth shown 80 mm high across the run; cabinet height 850 includes the plinth.
- Depth taken from the side view as 450 mm (doors excluded).
- Column 'width' entries were omitted (clear widths were causing a dimensions overflow); the software will share internal space accordingly.
- Left and right large openings shown with one horizontal shelf each (dashed line). Middle column shown as four equal drawers.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 1, got 3
- `cabinets.0.width`: expected 1800, got 619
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
- Run is split into three equal carcasses (three full-height vertical dividing lines); each cabinet width taken as 2400/3 = 800 mm.
- Overall outside height 2000 mm includes the plinth (plinth shown 80 mm high) — cabinet carcass height kept as 2000.
- A 'clear height 720' is shown on the drawing for the lower openings, but section heights have been omitted here (see uncertain) so the workshop software shares the available internal height.
- Section heights were intentionally omitted to avoid dimensions_overflow; the software will allocate clear heights between sections.
- Depth 420 mm taken from the side view dimension.
- Upper sections are drawn without fronts and show two dashed adjustable shelf positions each — recorded as shelves: 2.
- Left and right lower compartments are double-door units with one adjustable shelf each (shelves:1).
- Centre lower element is a stack of 3 drawers (equal fronts).
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.0.elements.0.count`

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
- The run is described as a single cabinet (one carcass) with two internal columns rather than two separate carcasses.
- Plinth height 80 mm taken from the drawing. Overall depth 600 mm taken from the side view dimension.
- Shelf counts (left = 4, right upper = 2) were estimated from the dashed shelf lines in the drawing.
- Door hinge sides inferred from handle positions (left door hinged left, right door hinged right).
- Drawers are three equal stacked drawers; combined drawer stack height read as 600 mm from the drawing.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.1.root.split.children.1.elements`, `cabinets.0.columns.0.root.front.kind`, `cabinets.0.columns.1.root.split.children.1.front.kind`

Wrong or missing fields:

- none

