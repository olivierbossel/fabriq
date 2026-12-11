# Drawing intake benchmark: OpenAI · `gpt-5.4-mini`

Run 2026-12-11T17:11:54.377Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 2 | 4.8 s | 0/19 (0 %) | 0 % | 0 % | 2/2 | 0/20 lines |
| croquis-02 | ok | 2 | 6.6 s | 4/25 (16 %) | 17 % | 15 % | 0/3 | 2/20 lines |
| croquis-03 | ok | 3 | 12.7 s | 10/40 (25 %) | 5 % | 45 % | 2/4 | 0/34 lines |
| croquis-04 | ok | 2 | 8.4 s | 4/101 (4 %) | 0 % | 7 % | 0/8 | 0/41 lines |
| croquis-05 | ok | 2 | 14 s | 6/108 (6 %) | 2 % | 9 % | 1/10 | 2/84 lines |
| croquis-06 | ok | 2 | 8.7 s | 0/57 (0 %) | 0 % | 0 % | 3/6 | 0/54 lines |
| croquis-08 | ok | 2 | 9.1 s | 10/43 (23 %) | 11 % | 33 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 2 | 7.9 s | 3/38 (8 %) | 0 % | 15 % | 0/4 | 0/32 lines |
| synthetic-sideboard | ok | 1 | 3.2 s | 20/22 (91 %) | 100 % | 85 % | 3/3 | 12/13 lines |
| synthetic-wall-unit | ok | 2 | 8.4 s | 2/31 (6 %) | 17 % | 0 % | 0/3 | 1/17 lines |
| synthetic-wardrobe | ok | 1 | 3.3 s | 10/20 (50 %) | 75 % | 33 % | 0/2 | 10/16 lines |
| **All** | 11/11 ok | 21 | 87 s | 69/504 (14 %) | 10 % | 17 % | 13/50 (26 %) | 0/11 equal |

## croquis-01

Examples shown: croquis-02, croquis-09

Model notes:
- The sketch shows one island cabinet run with a full-height center divider and three drawer fronts stacked in each of two equal columns.
- I treated the 1838 mm as the cabinet width and the 900 mm note as the overall height.
- No depth is indicated, so I used the low-unit default depth.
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

Examples shown: croquis-01, croquis-06

Model notes:
- The sketch shows two separate units: a tall left cabinet and a lower right desk/return under a shared worktop.
- The right unit height is taken from the 645 side dimension, and the left unit height from the 2040 overall dimension.
- Drawer count on the right unit is read as 2.
- The left cabinet interior is unclear; I interpreted it as a single tall door unit with a bottom plinth area implied by the sketched base line.
Marked uncertain: `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.0.columns.0.root.split.children.1`, `cabinets.0.columns.0.root.split.children.1.elements`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 580
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 1922, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected right, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got —
- `cabinets.1.height`: expected 184, got 645
- `cabinets.1.depth`: expected 560, got 600
- `cabinets.1.columns.length`: expected 2, got 1
- `cabinets.1.columns.0.width`: expected 571.5, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 66, got —
- `cabinets.1.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.1.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.1.columns.1.width`: expected 571.5, got —
- `cabinets.1.columns.1.sections.length`: expected 1, got —
- `cabinets.1.columns.1.sections.0.height`: expected 66, got —
- `cabinets.1.columns.1.sections.0.kind`: expected drawers, got —
- `cabinets.1.columns.1.sections.0.drawers`: expected 1, got —

## croquis-03

Examples shown: croquis-02, croquis-01

Model notes:
- I interpreted the drawing as three full-height floor units under a continuous top and bottom panel.
- The left unit appears to have a tall open upper bay over two drawers; the other two units appear to be full-height double-door cupboards.
- No clear internal widths or shelf counts were readable, so I used the default equal sharing and omitted shelves.
Marked uncertain: `cabinets.0.columns.0.root.split.children.0`, `cabinets.0.columns.0.root.split.children.1.elements.0.count`, `cabinets.1.columns.0.root.front.kind`, `cabinets.2.columns.0.root.front.kind`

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

Examples shown: croquis-08, croquis-05

Model notes:
- The drawing shows one long run split into four equal-looking floor units.
- I interpreted the upper part as 4 open shelf spaces per unit, with the lower part as a single double-door storage section.
- No depth is written, so I used the default shelving/bookcase depth.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 4
- `cabinets.0.width`: expected 600, got 609
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 300
- `cabinets.0.columns.0.width`: expected 562, got 571
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 694, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.width`: expected 600, got 609
- `cabinets.1.height`: expected 812, got 2400
- `cabinets.1.depth`: expected 279, got 300
- `cabinets.1.columns.0.width`: expected 562, got 571
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 694, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 600, got 609
- `cabinets.2.height`: expected 812, got 2400
- `cabinets.2.depth`: expected 279, got 300
- `cabinets.2.columns.0.width`: expected 562, got 571
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
- `cabinets.2.columns.0.sections.0.height`: expected 694, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected double, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.3.width`: expected 600, got 611
- `cabinets.3.height`: expected 812, got 2400
- `cabinets.3.depth`: expected 279, got 300
- `cabinets.3.columns.0.width`: expected 562, got 573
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

Examples shown: croquis-06, croquis-03

Model notes:
- The sketch appears to show one long kitchen run with four floor units and a continuous top line of wall cabinets.
- I interpreted the top line as a separate wall-unit run above the lower cabinets.
- Exact internal widths and several door/drawer boundaries are not dimensioned, so widths are estimated by proportion.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.1.columns.0.root.split.children.1`, `cabinets.2.width`, `cabinets.2.columns.0.root.front.kind`, `cabinets.3.width`, `cabinets.4.columns`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 5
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
- `cabinets.1.width`: expected 600, got 1400
- `cabinets.1.height`: expected 2279, got 2379
- `cabinets.1.depth`: expected 552, got 560
- `cabinets.1.columns.0.width`: expected 562, got 1362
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
- `cabinets.2.width`: expected 600, got 700
- `cabinets.2.height`: expected 2279, got 2379
- `cabinets.2.depth`: expected 552, got 560
- `cabinets.2.columns.0.width`: expected 562, got 662
- `cabinets.2.columns.0.sections.length`: expected 2, got 1
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected right, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.2.columns.0.sections.1.height`: expected 637, got —
- `cabinets.2.columns.0.sections.1.kind`: expected door, got —
- `cabinets.2.columns.0.sections.1.door`: expected right, got —
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got —
- `cabinets.3.width`: expected 600, got 1088
- `cabinets.3.height`: expected 882, got 2379
- `cabinets.3.depth`: expected 552, got 560
- `cabinets.3.columns.0.width`: expected 562, got 1050
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 2261
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.4.width`: expected 600, got 4388
- `cabinets.4.height`: expected 882, got 300
- `cabinets.4.depth`: expected 552, got 320
- `cabinets.4.columns.length`: expected 1, got 6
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

Examples shown: croquis-03, croquis-05

Model notes:
- Overall width 3137 mm and height 2169 mm were read from the sketch.
- The drawing suggests a lower run with three base cupboards and an upper unit spanning the same width; exact internal widths and shelf counts are not given, so they were omitted.
- Depth is not stated; treated as a sideboard/low unit depth of 450 mm.
Marked uncertain: `cabinets.0.height`, `cabinets.0.columns.1.root.front.kind`, `cabinets.1.height`

Wrong or missing fields:

- `cabinets.length`: expected 6, got 2
- `cabinets.0.width`: expected 997, got 3137
- `cabinets.0.height`: expected 392, got 881
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.length`: expected 1, got 3
- `cabinets.0.columns.0.width`: expected 959, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 274, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.1.width`: expected 996, got 3137
- `cabinets.1.height`: expected 392, got 2169
- `cabinets.1.depth`: expected 559, got 450
- `cabinets.1.columns.length`: expected 1, got 3
- `cabinets.1.columns.0.width`: expected 958, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 274, got —
- `cabinets.1.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.1.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.2.width`: expected 997, got —
- `cabinets.2.height`: expected 392, got —
- `cabinets.2.depth`: expected 559, got —
- `cabinets.2.columns.length`: expected 1, got —
- `cabinets.2.columns.0.width`: expected 959, got —
- `cabinets.2.columns.0.sections.length`: expected 1, got —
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

Examples shown: croquis-03, croquis-05

Model notes:
- The drawing shows one long dressing run split by full-height vertical divisions into four cabinet units.
- Overall height appears to be 1981 mm including the bottom base/plinth.
- The exact internal column widths are not dimensioned, so the widths were shared equally from the overall width after subtracting the two end panels.
- The front handles suggest hinged doors only; no drawers or shelves are indicated.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.columns.0.root.front.kind`, `cabinets.1.columns.0.root.front.kind`, `cabinets.2.columns.0.root.front.kind`, `cabinets.2.columns.1.root.front.kind`, `cabinets.3.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 4
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 580
- `cabinets.0.columns.0.sections.0.height`: expected 1823, got 1863
- `cabinets.0.columns.0.sections.0.door`: expected right, got left
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.width`: expected 1193, got 610
- `cabinets.1.height`: expected 1941, got 1981
- `cabinets.1.depth`: expected 570, got 580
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
- `cabinets.2.width`: expected 1193, got 1222
- `cabinets.2.height`: expected 1941, got 1981
- `cabinets.2.depth`: expected 570, got 580
- `cabinets.2.columns.0.width`: expected 568, got 582.5
- `cabinets.2.columns.0.sections.0.height`: expected 1823, got 1863
- `cabinets.2.columns.0.sections.0.door`: expected left, got double
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.2.columns.1.width`: expected 568, got 582.5
- `cabinets.2.columns.1.sections.0.height`: expected 1823, got 1863
- `cabinets.2.columns.1.sections.0.door`: expected right, got double
- `cabinets.2.columns.1.sections.0.shelves`: expected 2, got 0

## croquis-09

Examples shown: croquis-01, croquis-02

Model notes:
- The sketch shows one continuous low run with a worktop and plinth, not separate wall units.
- The left portion is read as two equal drawer columns; the right portion is read as a top open compartment over two doors.
- The exact internal split of the right-hand unit is somewhat unclear, so the shelf/open division was inferred from the drawing.
Marked uncertain: `cabinets.0.columns.0.root.elements.0.count`, `cabinets.0.columns.1.root.elements.0.count`, `cabinets.1.columns.0.root.split.children.0`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.1.front.kind`, `cabinets.1.columns.1.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 2
- `cabinets.0.width`: expected 924, got 900
- `cabinets.0.height`: expected 884, got 920
- `cabinets.0.depth`: expected 600, got 450
- `cabinets.0.columns.0.width`: expected 433.5, got 421.5
- `cabinets.0.columns.0.sections.0.height`: expected 766, got 802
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
- `cabinets.1.height`: expected 688, got 920
- `cabinets.1.depth`: expected 600, got 450
- `cabinets.1.columns.length`: expected 1, got 2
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
- The drawing shows one sideboard carcass with three columns: two hinged door compartments at the sides and four stacked drawers in the center.
- The 80 mm plinth/base is included in the overall height.
- The clear column widths are taken from the dimension chain; the outer width is the overall 1800 mm.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.2.root.elements`

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got 0

## synthetic-wall-unit

Model notes:
- The drawing is read as three separate 800 mm wide cabinets in one run.
- The dashed horizontal lines in the upper part indicate adjustable shelves, not fixed section heights.
- The 720 mm note applies to the lower base zone, but it is not entered as a section height so the software can distribute the internal heights correctly.
- The side view shows an overall depth of 420 mm.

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
- The drawing shows one wardrobe carcass with a central divider and no separate additional cabinet.
- I treated the left side as one open column with three adjustable shelves and the right side as a door section above three drawers.
- The 80 mm base is noted as plinth; overall height includes it.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.1.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.kind`: expected door, got open
- `cabinets.0.columns.0.sections.0.door`: expected left, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 3
- `cabinets.0.columns.1.sections.0.height`: expected 600, got 1031.5
- `cabinets.0.columns.1.sections.0.kind`: expected drawers, got door
- `cabinets.0.columns.1.sections.0.drawers`: expected 3, got —
- `cabinets.0.columns.1.sections.1.height`: expected 1463, got 1031.5
- `cabinets.0.columns.1.sections.1.kind`: expected door, got drawers
- `cabinets.0.columns.1.sections.1.door`: expected right, got —
- `cabinets.0.columns.1.sections.1.shelves`: expected 2, got 0

