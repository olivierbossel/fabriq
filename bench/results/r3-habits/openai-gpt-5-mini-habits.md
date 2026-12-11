# Drawing intake benchmark: OpenAI · `gpt-5-mini`

Run 2026-12-11T16:55:38.148Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 16.4 s | 1/19 (5 %) | 10 % | 0 % | 2/2 | 0/20 lines |
| croquis-02 | ok | 1 | 32.7 s | 10/25 (40 %) | 42 % | 38 % | 0/3 | 2/20 lines |
| croquis-03 | ok | 2 | 46.3 s | 0/40 (0 %) | 0 % | 0 % | 0/4 | 0/34 lines |
| croquis-04 | ok | 1 | 25.4 s | 0/101 (0 %) | 0 % | 0 % | 0/8 | 2/41 lines |
| croquis-05 | ok | 1 | 50.5 s | 35/108 (32 %) | 24 % | 40 % | 5/10 | 14/84 lines |
| croquis-06 | ok | 1 | 31.8 s | 3/57 (5 %) | 0 % | 11 % | 0/6 | 0/54 lines |
| croquis-08 | ok | 1 | 24.5 s | 0/43 (0 %) | 0 % | 0 % | 5/5 | 0/28 lines |
| croquis-09 | ok | 1 | 24.3 s | 4/38 (11 %) | 0 % | 20 % | 0/4 | 0/32 lines |
| synthetic-sideboard | ok | 1 | 18.3 s | 22/22 (100 %) | 100 % | 100 % | 3/3 | equal |
| synthetic-wall-unit | ok | 1 | 30.1 s | 2/31 (6 %) | 17 % | 0 % | 3/3 | 2/17 lines |
| synthetic-wardrobe | ok | 1 | 21 s | 20/20 (100 %) | 100 % | 100 % | 2/2 | equal |
| **All** | 11/11 ok | 12 | 321 s | 97/504 (19 %) | 16 % | 22 % | 20/50 (40 %) | 2/11 equal |

## croquis-01

Model notes:
- Overall width read from drawing as 1828 mm.
- Overall height read as 900 mm (plinth included).
- No depth shown on drawing; used kitchen base default depth 560 mm.
- Front shows two vertical columns each with three stacked drawer fronts; described as two columns with a single 'drawers' section (3 drawers) each.
- No board decors, internal shelf counts or column clear widths were given, so omitted.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements.0.count`, `cabinets.0.columns.1.root.elements.0.count`

Wrong or missing fields:

- `cabinets.length`: expected 2, got 1
- `cabinets.0.width`: expected 900, got 1828
- `cabinets.0.height`: expected 880, got 900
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
- Tall unit: overall width 638 mm and height 2040 mm read from drawing; handle position indicates hinge on the left.
- Tall unit depth was not shown; used 559 mm as a workshop/tall-unit norm.
- Tall unit internal adjustable shelves were not drawn; guessed 2 adjustable shelves inside the door.
- Desk: overall width 1200 mm and total height 787 mm read from drawing; drawer front height 187 mm read at the top.
- Desk modeled as two side-by-side columns under the top, each with one drawer above an open knee space.
- Desk depth not shown; assumed 600 mm (desk default).
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 559
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.0.door`: expected right, got left
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 2
- `cabinets.1.height`: expected 184, got 787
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
- Removed explicit column widths — drawing shows equal columns but no clear internal widths; let software share space.
- Overall width 1800 mm and height 2400 mm taken from drawing.
- Depth set to 570 mm (workshop tall-unit habit) because drawing does not state depth.
- Left column: two visible drawer fronts at the bottom, a tall door above, and a small top door — modelled as drawers (2) then two door sections.
- Middle column: tall door and a small top door.
- Right column: tall double-leaf door (two handles drawn) and a small top door.
- Hinge sides were not annotated on the drawing and have been chosen to produce a consistent reading; these hinge choices are assumptions.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.split.children.1.front.kind`, `cabinets.0.columns.0.root.split.children.2.front.kind`, `cabinets.0.columns.1.root.split.children.0.front.kind`, `cabinets.0.columns.1.root.split.children.1.front.kind`, `cabinets.0.columns.2.root.split.children.0.front.kind`, `cabinets.0.columns.2.root.split.children.1.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 1
- `cabinets.0.width`: expected 681, got 1800
- `cabinets.0.height`: expected 441, got 2400
- `cabinets.0.depth`: expected 550, got 570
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
- Drawing shows one tall unit 2438×2400 mm with five equal columns.
- Each column has a lower cupboard with two leaves (double doors) and four open compartments above (fixed shelves between them).
- No internal adjustable shelves or section heights/widths are dimensioned on the sketch; I left those unspecified so the software shares space equally.
- Depth was not given on the drawing; I used a typical wardrobe/filing depth.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.0.columns.0.root.split.children.1.elements`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 1
- `cabinets.0.width`: expected 600, got 2438
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 580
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
- Overall height 2379 read from drawing (applies to tall units).
- Overall width on drawing read as 4288; I split the run into units left-to-right to match that overall.
- Tall unit depths set to 570 (typical tall kitchen depth); base depths set to 559 (workshop common); wall depth default 320.
- Base unit heights estimated at 900 (worktop included). Wall units set to default 720 high.
- Open shelf column shows 4 shelf spaces above a small bottom door; I modelled that as one open section with 3 adjustable shelves plus a bottom door.
- Where door hinge sides, number of internal shelves, and exact unit widths/heights were not dimensioned I made reasonable guesses to match the sketch and overall dimension.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.width`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.1.elements`, `cabinets.2.width`, `cabinets.2.depth`, `cabinets.2.columns.0.root.front.kind`, `cabinets.2.columns.0.root.elements`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.front.kind`, `cabinets.4.columns.0.root.elements`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.front.kind`, `cabinets.6.width`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.width`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.width`, `cabinets.8.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.0.height`: expected 2279, got 2379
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
- `cabinets.1.height`: expected 2279, got 2379
- `cabinets.1.depth`: expected 552, got 570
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
- `cabinets.2.depth`: expected 552, got 570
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
- `cabinets.3.height`: expected 882, got 900
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.width`: expected 562, got 1162
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 782
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.width`: expected 600, got 688
- `cabinets.4.height`: expected 882, got 900
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.width`: expected 562, got 650
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 782
- `cabinets.4.columns.0.sections.0.door`: expected right, got left
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 720
- `cabinets.5.depth`: expected 552, got 320
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 602
- `cabinets.5.columns.0.sections.0.door`: expected right, got left
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.6.columns.0.sections.0.door`: expected left, got right
- `cabinets.6.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.7.width`: expected 600, got 1200
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.columns.0.width`: expected 562, got 1162
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.8.width`: expected 600, got 688
- `cabinets.8.height`: expected 635, got 720
- `cabinets.8.columns.0.width`: expected 562, got 650
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.8.columns.0.sections.0.shelves`: expected 1, got 0

## croquis-06

Model notes:
- Overall width 3137 and height 2169 read from drawing; split run into three equal cabinets (left, centre, right) beneath the visible end panels.
- Base has three equal lower fronts interpreted as one drawer front per column.
- Left and right tall columns have a single top door each; centre top is an open TV niche.
- Used default sideboard depth 450 mm for all cabinets (not shown on drawing).
- Hinge sides chosen from handle positions: left tall hinged on left, right tall hinged on right.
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

Model notes:
- Overall width 3664 mm and overall height 1981 mm taken from the drawing.
- Interpreted the front as six full-height door columns of equal width.
- Depth set to 552 mm chosen from workshop's typical tall-unit depths (drawing does not show depth).
- No internal fixed/adjustable shelves or drawer stacks were drawn; sections set as single door openings with 0 adjustable shelves.
- Hinge sides assigned alternating left/right based on common practice (not shown explicitly).
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns`, `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.1.root.elements`, `cabinets.0.columns.2.root.elements`, `cabinets.0.columns.3.root.elements`, `cabinets.0.columns.4.root.elements`, `cabinets.0.columns.5.root.elements`, `cabinets.0.columns.0.root.front.kind`, `cabinets.0.columns.1.root.front.kind`, `cabinets.0.columns.2.root.front.kind`, `cabinets.0.columns.3.root.front.kind`, `cabinets.0.columns.4.root.front.kind`, `cabinets.0.columns.5.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 1
- `cabinets.0.width`: expected 606, got 3664
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 552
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
- Run split into two cabinets at the full-height vertical divider shown between drawer block and right cupboard.
- Left cabinet contains two side-by-side columns, each with 3 stacked drawers (three drawer fronts visible).
- Right cabinet is one column with an open shelf above and a double-door cupboard below.
- Overall width 1975 mm and overall height 920 mm taken from the drawing.
- Cabinet widths were estimated by subtracting two 19 mm end panels from the overall width and assigning 1200 + 737 mm to the two cabinets.
- Depth set to the sideboard default 450 mm (not shown).
- No adjustable shelves shown in the lower double-door section; none specified.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.0.depth`, `cabinets.1.depth`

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
- Overall sizes taken from drawing: width 1800, height 850 (plinth included), depth 450.
- Three columns shown left-to-right with clear widths 600 / 524 / 600.
- Middle column is a stack of four drawers.
- Left and right columns are single-door cupboards; assumed one adjustable shelf in each.
- Hinges set to outer edges (left door hinged left, right door hinged right) based on handle positions.
- Plinth (80 high) is included in the cabinet height on the drawing.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.2.root.elements`

Wrong or missing fields:

- none

## synthetic-wall-unit

Model notes:
- Overall run 2400 × 2000 × 420 split into three full-height units left→right.
- Each unit taken as 800 mm wide (inferred from equal thirds of 2400).
- Plinth 80 and lower clear height 720 read from drawing; top section is remainder.
- Top sections are open shelving with two adjustable shelves (dashed lines).
- Left and right lower sections are double-door cupboards with one adjustable shelf each (dashed line).
- Centre lower section is three stacked drawers (visible).
- No board decors specified, carcass/front board ids omitted.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.0.columns.0.root.split.children.1.elements`, `cabinets.1.columns.0.root.split.children.1.elements`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.1.elements`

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
- Wardrobe is drawn as one cabinet with two columns (left-to-right).
- Overall outside dimensions taken from drawing: width 1000, height 2200, depth 600.
- Drawers stack clear height 600 taken from the dimension labelled 'clear height'.
- No column widths shown — columns left and right are shared equally.
- Assumed left column is a single door section with adjustable shelves.
- Assumed right column has a drawer stack (3 drawers) at the bottom (600 high) and a door section above with adjustable shelves.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.1.root.split.children.1.elements`

Wrong or missing fields:

- none

