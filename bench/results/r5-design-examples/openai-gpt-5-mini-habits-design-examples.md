# Drawing intake benchmark: OpenAI · `gpt-5-mini`

Run 2026-12-11T17:10:09.173Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 2 | 35.7 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 4/20 lines |
| croquis-02 | ok | 3 | 64.9 s | 11/25 (44 %) | 42 % | 46 % | 0/3 | 2/20 lines |
| croquis-03 | ok | 2 | 56.8 s | 4/40 (10 %) | 5 % | 15 % | 0/4 | 0/34 lines |
| croquis-04 | ok | 3 | 82.2 s | 5/101 (5 %) | 0 % | 9 % | 0/8 | 0/41 lines |
| croquis-05 | ok | 2 | 93.1 s | 37/108 (34 %) | 20 % | 47 % | 5/10 | 17/84 lines |
| croquis-06 | ok | 1 | 26 s | 3/57 (5 %) | 0 % | 11 % | 0/6 | 0/54 lines |
| croquis-08 | provider_error | 1 | 0.5 s | 0/43 (0 %) | 0 % | 0 % | 0/5 | 0/28 lines |
| croquis-09 | provider_error | 1 | 0.2 s | 0/38 (0 %) | 0 % | 0 % | 0/4 | 0/32 lines |
| synthetic-sideboard | provider_error | 1 | 0.2 s | 0/22 (0 %) | 0 % | 0 % | 0/3 | 0/13 lines |
| synthetic-wall-unit | provider_error | 1 | 0.2 s | 0/31 (0 %) | 0 % | 0 % | 0/3 | 0/17 lines |
| synthetic-wardrobe | provider_error | 1 | 0.2 s | 0/20 (0 %) | 0 % | 0 % | 0/2 | 0/16 lines |
| **All** | 6/11 ok | 18 | 360 s | 73/504 (14 %) | 9 % | 19 % | 7/50 (14 %) | 0/11 equal |

## croquis-01

Examples shown: croquis-02, croquis-09

Model notes:
- Overall width 1838 appears to include visible end panels; assumed 19 mm end panels each, leaving 1800 for cabinets -> two 900 mm units.
- Depth not shown on drawing; used sideboard/low-unit default 450 mm.
- Each column shows three stacked drawer fronts; modelled as 3 drawers per column.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.0.depth`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.height`: expected 880, got 900
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.0.sections.0.height`: expected 762, got 782
- `cabinets.1.height`: expected 880, got 900
- `cabinets.1.depth`: expected 559, got 450
- `cabinets.1.columns.0.sections.0.height`: expected 762, got 782

## croquis-02

Examples shown: croquis-01, croquis-06

Model notes:
- Overall run 1838 mm split into left tall 638 mm and right desk 1200 mm as drawn.
- Desk: two equal side-by-side columns (no internal vertical dimension given). Each column has a single top drawer above an open knee space; explicit section heights removed so the software shares the available height (previous submission had explicit heights that overflowed the interior).
- Tall cabinet: single full-height door with internal adjustable shelves (count guessed).
- Depths set to 600 mm to use the desk default (desk drawn as a work/desktop) and to keep fronts aligned.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.0.root.front.kind`, `cabinets.1.height`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 600
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.0.door`: expected right, got left
- `cabinets.1.height`: expected 184, got 785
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

Examples shown: croquis-02, croquis-01

Model notes:
- Run read as three equal-width floor units (three carcasses) filling 1800 mm.
- Top has a continuous cornice / small upper cupboards above each column.
- Left unit has two drawers at the bottom, a tall open niche above and a small top cupboard.
- Middle and right units are tall wardrobes with a small top cupboard each.
- Depth, individual cabinet widths, hinge sides and the open vs. door for the left middle section were not labelled and are assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.0.columns.0.root.split.children.0.elements.0.count`, `cabinets.0.columns.0.root.split.children.1`, `cabinets.0.columns.0.root.split.children.2.front.kind`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.1.columns.0.root.split.children.1.front.kind`, `cabinets.2.columns.0.root.split.children.0.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`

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

Examples shown: croquis-08, croquis-05

Model notes:
- Run split into five equal single-column units (each 480 mm) plus 19 mm end panels to match overall 2438 mm.
- Each column has a double-door lower section and five open sections above (fixed shelves shown in drawing).
- No adjustable shelves drawn inside openings or behind doors; I set shelves = 0 throughout.
- Depth chosen as 552 mm (common workshop tall-unit depth) since depth is not shown on the drawing.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.3.columns.0.root`, `cabinets.4.columns.0.root`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.3.columns.0.root.split.children.0.elements`, `cabinets.4.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 480
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 552
- `cabinets.0.columns.0.width`: expected 562, got 442
- `cabinets.0.columns.0.sections.length`: expected 1, got 6
- `cabinets.0.columns.0.sections.0.height`: expected 694, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.width`: expected 600, got 480
- `cabinets.1.height`: expected 812, got 2400
- `cabinets.1.depth`: expected 279, got 552
- `cabinets.1.columns.0.width`: expected 562, got 442
- `cabinets.1.columns.0.sections.length`: expected 1, got 6
- `cabinets.1.columns.0.sections.0.height`: expected 694, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 600, got 480
- `cabinets.2.height`: expected 812, got 2400
- `cabinets.2.depth`: expected 279, got 552
- `cabinets.2.columns.0.width`: expected 562, got 442
- `cabinets.2.columns.0.sections.length`: expected 1, got 6
- `cabinets.2.columns.0.sections.0.height`: expected 694, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected double, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.3.width`: expected 600, got 480
- `cabinets.3.height`: expected 812, got 2400
- `cabinets.3.depth`: expected 279, got 552
- `cabinets.3.columns.0.width`: expected 562, got 442
- `cabinets.3.columns.0.sections.length`: expected 1, got 6
- `cabinets.3.columns.0.sections.0.height`: expected 694, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.4.width`: expected 2438, got 480
- `cabinets.4.height`: expected 1588, got 2400
- `cabinets.4.depth`: expected 300, got 552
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

Examples shown: croquis-06, croquis-08

Model notes:
- Overall dimension read 4388 mm and full height on left read 2379 mm (used for tall units).
- Floor units: five carcasses (two tall + shelving column + two base units). Wall units: five cabinets above, aligned as sketched.
- Base units height set to 870 mm (standard kitchen base) and wall units to 720 mm (industry default).
- Many widths, depths, internal shelf counts and door hinges were not specified on the sketch and are estimated to match the drawing proportions.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.width`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.2.width`, `cabinets.2.depth`, `cabinets.2.columns.0.root.elements`, `cabinets.2.columns.0.root.front.kind`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.front.kind`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.front.kind`, `cabinets.6.width`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.width`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.width`, `cabinets.8.height`, `cabinets.8.depth`, `cabinets.9.width`, `cabinets.9.height`, `cabinets.9.depth`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 10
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
- `cabinets.1.width`: expected 600, got 681
- `cabinets.1.height`: expected 2279, got 2379
- `cabinets.1.depth`: expected 552, got 560
- `cabinets.1.columns.0.width`: expected 562, got 643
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
- `cabinets.2.width`: expected 600, got 681
- `cabinets.2.height`: expected 2279, got 2379
- `cabinets.2.depth`: expected 552, got 560
- `cabinets.2.columns.0.width`: expected 562, got 643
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
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 560
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.width`: expected 600, got 681
- `cabinets.5.height`: expected 882, got 720
- `cabinets.5.depth`: expected 552, got 320
- `cabinets.5.columns.0.width`: expected 562, got 643
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 602
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.width`: expected 600, got 681
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.columns.0.width`: expected 562, got 643
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.columns.0.sections.0.door`: expected left, got right
- `cabinets.8.height`: expected 635, got 720
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 602

## croquis-06

Examples shown: croquis-08, croquis-03

Model notes:
- Overall width read as 3137 mm and overall height as 2169 mm on the sketch.
- I split the run into three equal units (left tall, central niche, right tall) and subtracted two 19 mm end panels to get unit widths.
- Bottom run shows three drawer fronts (one per unit) and tall doors above the left and right drawers; central top is an open niche (TV/display).
- Depth was not indicated; I used 450 mm (typical for sideboard/low living units).
- Hinge sides inferred from handle locations in the sketch.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.0.columns.0.root.split.children.0.elements.0.count`, `cabinets.1.columns.0.root.split.children.0.elements.0.count`, `cabinets.2.columns.0.root.split.children.0.elements.0.count`, `cabinets.0.columns.0.root.split.children.1.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.1.columns.0.root.split.children.1.elements`

Wrong or missing fields:

- `cabinets.length`: expected 6, got 3
- `cabinets.0.width`: expected 997, got 1033
- `cabinets.0.height`: expected 392, got 2169
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.0.width`: expected 959, got 995
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 274, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.1.width`: expected 996, got 1033
- `cabinets.1.height`: expected 392, got 2169
- `cabinets.1.depth`: expected 559, got 450
- `cabinets.1.columns.0.width`: expected 958, got 995
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 274, got —
- `cabinets.1.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.1.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.2.width`: expected 997, got 1033
- `cabinets.2.height`: expected 392, got 2169
- `cabinets.2.depth`: expected 559, got 450
- `cabinets.2.columns.0.width`: expected 959, got 995
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
- `cabinets.2.columns.0.sections.0.height`: expected 274, got —
- `cabinets.2.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.2.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.3.width`: expected 442, got —
- `cabinets.3.height`: expected 1797, got —
- `cabinets.3.depth`: expected 559, got —
- `cabinets.3.columns.length`: expected 1, got —
- `cabinets.3.columns.0.width`: expected 404, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected left, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got —
- `cabinets.4.width`: expected 2106, got —
- `cabinets.4.height`: expected 1797, got —
- `cabinets.4.depth`: expected 600, got —
- `cabinets.4.columns.length`: expected 1, got —
- `cabinets.4.columns.0.width`: expected 2068, got —
- `cabinets.4.columns.0.sections.length`: expected 1, got —
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got —
- `cabinets.4.columns.0.sections.0.kind`: expected open, got —
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got —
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

Provider error: HTTP 404: The model `gpt-5-mini` has been deprecated, learn more here: https://platform.openai.com/docs/deprecations

Wrong or missing fields:

- `cabinets.length`: expected 3, got —
- `cabinets.0.width`: expected 606, got —
- `cabinets.0.height`: expected 1941, got —
- `cabinets.0.depth`: expected 570, got —
- `cabinets.0.columns.length`: expected 1, got —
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

Provider error: HTTP 404: The model `gpt-5-mini` has been deprecated, learn more here: https://platform.openai.com/docs/deprecations

Wrong or missing fields:

- `cabinets.length`: expected 3, got —
- `cabinets.0.width`: expected 924, got —
- `cabinets.0.height`: expected 884, got —
- `cabinets.0.depth`: expected 600, got —
- `cabinets.0.columns.length`: expected 2, got —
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

Provider error: HTTP 404: The model `gpt-5-mini` has been deprecated, learn more here: https://platform.openai.com/docs/deprecations

Wrong or missing fields:

- `cabinets.length`: expected 1, got —
- `cabinets.0.width`: expected 1800, got —
- `cabinets.0.height`: expected 850, got —
- `cabinets.0.depth`: expected 450, got —
- `cabinets.0.columns.length`: expected 3, got —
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

Provider error: HTTP 404: The model `gpt-5-mini` has been deprecated, learn more here: https://platform.openai.com/docs/deprecations

Wrong or missing fields:

- `cabinets.length`: expected 1, got —
- `cabinets.0.width`: expected 2400, got —
- `cabinets.0.height`: expected 2000, got —
- `cabinets.0.depth`: expected 420, got —
- `cabinets.0.columns.length`: expected 3, got —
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

Provider error: HTTP 404: The model `gpt-5-mini` has been deprecated, learn more here: https://platform.openai.com/docs/deprecations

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

