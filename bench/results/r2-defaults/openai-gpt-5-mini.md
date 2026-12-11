# Drawing intake benchmark: OpenAI · `gpt-5-mini`

Run 2026-12-11T16:50:04.929Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 9.4 s | 0/19 (0 %) | 0 % | 0 % | 2/2 | 0/20 lines |
| croquis-02 | ok | 2 | 39.6 s | 7/25 (28 %) | 25 % | 31 % | 0/3 | 2/20 lines |
| croquis-03 | ok | 1 | 21.9 s | 0/40 (0 %) | 0 % | 0 % | 0/4 | 0/34 lines |
| croquis-04 | ok | 1 | 27.2 s | 0/101 (0 %) | 0 % | 0 % | 0/8 | 2/41 lines |
| croquis-05 | ok | 1 | 42 s | 36/108 (33 %) | 26 % | 40 % | 4/10 | 14/84 lines |
| croquis-06 | ok | 1 | 28.4 s | 3/57 (5 %) | 0 % | 11 % | 0/6 | 0/54 lines |
| croquis-08 | ok | 1 | 23.8 s | 0/43 (0 %) | 0 % | 0 % | 3/5 | 0/28 lines |
| croquis-09 | ok | 1 | 25.1 s | 4/38 (11 %) | 0 % | 20 % | 0/4 | 0/32 lines |
| synthetic-sideboard | ok | 1 | 17.9 s | 22/22 (100 %) | 100 % | 100 % | 3/3 | equal |
| synthetic-wall-unit | ok | 1 | 22.6 s | 31/31 (100 %) | 100 % | 100 % | 3/3 | equal |
| synthetic-wardrobe | ok | 1 | 24.4 s | 20/20 (100 %) | 100 % | 100 % | 2/2 | equal |
| **All** | 11/11 ok | 12 | 282 s | 123/504 (24 %) | 19 % | 29 % | 17/50 (34 %) | 3/11 equal |

## croquis-01

Model notes:
- Overall width 1838 mm and height 900 mm read from drawing.
- Depth not shown on drawing; assumed workshop default for a low unit/sideboard (450 mm).
- Two columns (left and right) with three stacked drawers each, as sketched.
- Column widths not given on drawing; space will be shared equally between the two columns.
- No board decors specified in the sketch.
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
- Tall unit at left is full-height with a single door (handle shown on right → hinge on left).
- Desk on the right is 1200 mm wide with open leg space below and a row of drawer fronts at the top.
- The two small drawer fronts drawn side-by-side are represented as a single 'drawers' section (schema models stacked drawers, not side-by-side faces).
- Tall unit depth was not shown on the drawing; I assumed a kitchen/tall-unit default depth of 560 mm.
- Desk depth and overall desk height were not explicitly labelled; I used 450 mm (low unit default) and 785 mm respectively.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.1.elements.0.count`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 560
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.0.door`: expected right, got left
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.height`: expected 184, got 785
- `cabinets.1.depth`: expected 560, got 450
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

Model notes:
- One continuous tall carcass 1800×2400 assumed (single run).
- Used wardrobe default depth 580 mm.
- Top row shows three small cupboards above the tall sections; modelled as a door section above each column.
- Left column has two stacked drawers at the bottom (assumed 2), a tall door above, then the top small door.
- Middle column is a single tall door plus top small door. Right column is a tall double-door plus top small door.
- Hinge sides and number of internal shelves were not dimensioned and have been assumed.
- No column widths or section heights were given, so internal widths/heights will be shared by the software.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.split.children.0.elements.0.count`, `cabinets.0.columns.0.root.split.children.1.front.kind`, `cabinets.0.columns.0.root.split.children.1.elements`, `cabinets.0.columns.0.root.split.children.2.front.kind`, `cabinets.0.columns.0.root.split.children.2.elements`, `cabinets.0.columns.1.root.split.children.0.front.kind`, `cabinets.0.columns.1.root.split.children.0.elements`, `cabinets.0.columns.1.root.split.children.1.front.kind`, `cabinets.0.columns.1.root.split.children.1.elements`, `cabinets.0.columns.2.root.split.children.0.elements`, `cabinets.0.columns.2.root.split.children.1.front.kind`, `cabinets.0.columns.2.root.split.children.1.elements`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 1
- `cabinets.0.width`: expected 681, got 1800
- `cabinets.0.height`: expected 441, got 2400
- `cabinets.0.depth`: expected 550, got 580
- `cabinets.0.columns.length`: expected 1, got 3
- `cabinets.0.columns.0.width`: expected 643, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got —
- `cabinets.1.height`: expected 1791, got —
- `cabinets.1.depth`: expected 550, got —
- `cabinets.1.columns.length`: expected 1, got —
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
- Full run treated as one cabinet with five vertical columns (left to right).
- Lower compartment in each column shown as a cupboard; assumed double doors for each column.
- Upper area divided into four open shelf openings per column (fixed shelves between), no adjustable shelves indicated.
- No section heights or column widths given on drawing so heights/widths per section are left to default equal sharing.
- Depth not shown — defaulted to 450 mm (typical for low/office storage).
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns`, `cabinets.0.columns.0.root`, `cabinets.0.columns.0.root.split.children.0.front.kind`, `cabinets.0.columns.1.root`, `cabinets.0.columns.1.root.split.children.0.front.kind`, `cabinets.0.columns.2.root`, `cabinets.0.columns.2.root.split.children.0.front.kind`, `cabinets.0.columns.3.root`, `cabinets.0.columns.3.root.split.children.0.front.kind`, `cabinets.0.columns.4.root`, `cabinets.0.columns.4.root.split.children.0.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 1
- `cabinets.0.width`: expected 600, got 2438
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 450
- `cabinets.0.columns.length`: expected 1, got 5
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
- Overall run height 2379 mm (read from drawing) used for all full-height/tall units on the floor.
- Floor base units assumed standard kitchen base height 870 mm (720 carcass + 150 plinth).
- Wall units assumed standard 720 mm high.
- Widths, some depths, section heights, shelf counts and hinge sides were not dimensioned on the sketch and have been estimated to match the visual layout.
- Shelved tall unit split into a lower door and an upper open shelving opening with four shelves as drawn.
- Several wall doors appear as horizontal/top-open in the sketch; represented here as single-door sections with hinge side guessed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.columns.0.root.split.children.0.size`, `cabinets.1.columns.0.root.split.children.1.elements`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.2.width`, `cabinets.2.depth`, `cabinets.2.columns.0.root.front.kind`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.front.kind`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.6.width`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.width`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.width`, `cabinets.8.height`, `cabinets.8.depth`, `cabinets.8.columns.0.root.front.kind`, `cabinets.9.width`, `cabinets.9.height`, `cabinets.9.depth`, `cabinets.9.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 10
- `cabinets.0.width`: expected 1200, got 900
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
- `cabinets.3.width`: expected 600, got 900
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 560
- `cabinets.3.columns.0.width`: expected 562, got 862
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 560
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.door`: expected right, got double
- `cabinets.5.width`: expected 600, got 700
- `cabinets.5.height`: expected 882, got 870
- `cabinets.5.depth`: expected 552, got 560
- `cabinets.5.columns.0.width`: expected 562, got 662
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.5.columns.0.sections.0.door`: expected right, got left
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.6.width`: expected 600, got 700
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.columns.0.width`: expected 562, got 662
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.6.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.8.height`: expected 635, got 720
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.8.columns.0.sections.0.door`: expected right, got left
- `cabinets.8.columns.0.sections.0.shelves`: expected 1, got 0

## croquis-06

Model notes:
- Overall width 3137 mm and overall height 2189 mm taken from drawing.
- I split the run into three full-height units: left tall, wide center (TV niche) and right tall.
- Bottom run shows three single drawer fronts (one per column).
- Top middle is an open niche for TV; side units are full-height cupboards above the drawer.
- Widths for each unit and the depth are estimated to match the overall width.
- Hinge sides inferred from handle positions in the sketch.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.0.columns.0.root.split.children.0.elements.0.count`, `cabinets.1.columns.0.root.split.children.0.elements.0.count`, `cabinets.2.columns.0.root.split.children.0.elements.0.count`, `cabinets.0.columns.0.root.split.children.1.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 6, got 3
- `cabinets.0.width`: expected 997, got 600
- `cabinets.0.height`: expected 392, got 2189
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.0.width`: expected 959, got 562
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 274, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.1.width`: expected 996, got 1937
- `cabinets.1.height`: expected 392, got 2189
- `cabinets.1.depth`: expected 559, got 450
- `cabinets.1.columns.0.width`: expected 958, got 1899
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 274, got —
- `cabinets.1.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.1.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.2.width`: expected 997, got 600
- `cabinets.2.height`: expected 392, got 2189
- `cabinets.2.depth`: expected 559, got 450
- `cabinets.2.columns.0.width`: expected 959, got 562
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

Model notes:
- Interpreted the whole run as one dressing cabinet with six single-door columns (six leaves visible).
- Used the drawn overall width 3664 mm and height 1981 mm.
- Used the workshop default depth for wardrobes (580 mm).
- No internal fixed horizontal divisions are shown, so each column is one full-height section with no adjustable shelves (shelves: 0).
- Door hinge sides were not clear on the sketch; I set all to 'right' as a guess.
Marked uncertain: `cabinets.0.columns.0.root.front.kind`, `cabinets.0.columns.1.root.front.kind`, `cabinets.0.columns.2.root.front.kind`, `cabinets.0.columns.3.root.front.kind`, `cabinets.0.columns.4.root.front.kind`, `cabinets.0.columns.5.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 1
- `cabinets.0.width`: expected 606, got 3664
- `cabinets.0.height`: expected 1941, got 1981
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
- Run split into three carcasses (two drawer columns at left, one storage column at right) following full-height vertical lines.
- Total width 1975 mm taken from drawing and split as 600 / 600 / 775 mm (no column widths given on drawing).
- Depth not shown — used sideboard default 450 mm.
- Assumed each drawer column contains three stacked drawers as drawn.
- Assumed one adjustable shelf behind the double doors; top compartment is open.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.2.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 924, got 600
- `cabinets.0.height`: expected 884, got 920
- `cabinets.0.depth`: expected 600, got 450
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
- `cabinets.1.width`: expected 924, got 600
- `cabinets.1.height`: expected 688, got 920
- `cabinets.1.depth`: expected 600, got 450
- `cabinets.1.columns.0.width`: expected 886, got 562
- `cabinets.1.columns.0.sections.0.height`: expected 570, got 802
- `cabinets.1.columns.0.sections.0.kind`: expected door, got drawers
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.2.width`: expected 924, got 775
- `cabinets.2.height`: expected 196, got 920
- `cabinets.2.depth`: expected 320, got 450
- `cabinets.2.columns.0.width`: expected 886, got 737
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
- `cabinets.2.columns.0.sections.0.height`: expected 78, got —
- `cabinets.2.columns.0.sections.0.kind`: expected open, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —

## synthetic-sideboard

Model notes:
- Overall outside width and clear column widths are taken from the front view labels (600 / 524 / 600).
- Overall outside height 850 used as shown; the drawing also shows an 80 mm plinth at the base (plinth included in the height).
- Depth 450 taken from the side view.
- Left and right columns are single-door openings; each contains one adjustable shelf (dashed shelf line on drawing).
- Middle column is a stack of 4 equal drawers.
- No board decors specified, default workshop boards will be used.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.2.root.elements`

Wrong or missing fields:

- none

## synthetic-wall-unit

Model notes:
- Overall unit is one carcass 2400×2000×420 as shown (three visual columns).
- Bottom sections have a clear height of 720 mm (dimension on drawing) and contain two door columns and one drawer column (3 drawers).
- Top sections are open shelving (no fronts) with adjustable shelves shown as dashed lines; I recorded 2 adjustable shelves in each top opening.
- Lower door openings show internal shelving inferred from dashed lines; I recorded 1 adjustable shelf in each lower door opening.
- Plinth height 80 mm and other small details were taken from the drawing but are not modelled separately here.
Marked uncertain: `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.0.columns.0.root.split.children.1.elements`, `cabinets.0.columns.1.root.split.children.1.elements`, `cabinets.0.columns.2.root.split.children.0.elements`, `cabinets.0.columns.2.root.split.children.1.elements`

Wrong or missing fields:

- none

## synthetic-wardrobe

Model notes:
- Overall dimensions taken from drawing: width 1000, height 2200, depth 600 (side view).
- Right column has a 3-drawer stack whose clear height is dimensioned 600 — used as the drawers section height.
- I modelled two full-height columns (left and right). I omitted explicit column widths because no numeric column widths are shown.
- I assumed adjustable shelf counts (left = 4, right top = 2) from the dashed shelf lines in the drawing.
- I assigned door hinges as left for the left door and right for the right door based on handle positions.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.0.root.front.kind`, `cabinets.0.columns.1.root.split.children.1.elements`, `cabinets.0.columns.1.root.split.children.1.front.kind`

Wrong or missing fields:

- none

