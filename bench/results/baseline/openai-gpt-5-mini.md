# Drawing intake benchmark: OpenAI · `gpt-5-mini`

Run 2026-12-11T16:39:38.719Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Parts list |
|---|---|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 10.5 s | 0/19 (0 %) | 0 % | 0 % | 0/20 lines |
| croquis-02 | ok | 1 | 26.5 s | 11/25 (44 %) | 42 % | 46 % | 2/20 lines |
| croquis-03 | ok | 2 | 40.4 s | 0/40 (0 %) | 0 % | 0 % | 0/34 lines |
| croquis-04 | ok | 1 | 25.2 s | 0/101 (0 %) | 0 % | 0 % | 2/41 lines |
| croquis-05 | ok | 2 | 45.6 s | 0/108 (0 %) | 0 % | 0 % | 0/84 lines |
| croquis-06 | ok | 1 | 15.7 s | 0/57 (0 %) | 0 % | 0 % | 0/54 lines |
| croquis-08 | ok | 1 | 17 s | 0/43 (0 %) | 0 % | 0 % | 0/28 lines |
| croquis-09 | ok | 1 | 15.4 s | 0/38 (0 %) | 0 % | 0 % | 0/32 lines |
| synthetic-sideboard | ok | 1 | 16.3 s | 22/22 (100 %) | 100 % | 100 % | equal |
| synthetic-wall-unit | ok | 1 | 17.2 s | 31/31 (100 %) | 100 % | 100 % | equal |
| synthetic-wardrobe | ok | 1 | 19.1 s | 20/20 (100 %) | 100 % | 100 % | equal |
| **All** | 11/11 ok | 13 | 249 s | 84/504 (17 %) | 15 % | 18 % | 3/11 equal |

## croquis-01

Model notes:
- Front view island with two full-height columns, left and right, divided by a center upright.
- Each column contains a stack of 3 drawers (one drawers-section per column).
- Column clear widths are not shown on the drawing and are shared equally.
- Depth was not given on the drawing — I assumed 600 mm.
- No board decors or specific materials were indicated on the sketch.
Marked uncertain: `cabinets.0.depth`

Wrong or missing fields:

- `cabinets.length`: expected 2, got 1
- `cabinets.0.width`: expected 900, got 1828
- `cabinets.0.height`: expected 880, got 900
- `cabinets.0.depth`: expected 559, got 600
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
- This is read as two connected cabinets: a tall left unit (638 x 2040) and a lower desk unit (1200 wide) with two side-by-side drawer modules above an open leg space.
- The drawer front height 185 on the desk top is taken from the drawing.
- I split the 1200mm desk into two equal columns to represent the two side-by-side drawer fronts.
- Depths, tall-door hinge side, number of internal shelves in the tall unit and the desk total height were not explicitly labelled and were assumed.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.front.kind`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`, `cabinets.1.height`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 450
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 1
- `cabinets.1.height`: expected 184, got 875
- `cabinets.1.depth`: expected 560, got 450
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
- Overall width 1800 mm and height 2400 mm taken from drawing.
- Depth was not shown on the sketch — assumed 600 mm (typical wardrobe depth).
- Top continuous row of shallow cupboards modelled as the top section (a door) in each column.
- Left column has two stacked drawers at the very bottom (drawers count estimated as 2) with a tall door above and a small top door.
- Middle column is a tall single-door compartment with a small top door above.
- Right column is a tall double-door compartment with a small top door above.
- Hinge sides for all single doors were not clearly indicated and have been assumed.
- Column widths were not dimensioned on the drawing; columns are left unspecified so the software will share the space.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.split.children.0.elements.0.count`, `cabinets.0.columns.0.root.split.children.1.front.kind`, `cabinets.0.columns.0.root.split.children.2.front.kind`, `cabinets.0.columns.1.root.split.children.0.front.kind`, `cabinets.0.columns.1.root.split.children.1.front.kind`, `cabinets.0.columns.2.root.split.children.0.front.kind`, `cabinets.0.columns.2.root.split.children.1.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 1
- `cabinets.0.width`: expected 681, got 1800
- `cabinets.0.height`: expected 441, got 2400
- `cabinets.0.depth`: expected 550, got 600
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
- Overall width 2438 mm and height 2400 mm taken from drawing dimensions.
- No depth dimension shown; assumed 450 mm (common panel depth).
- Five equal columns across, each with a double-door base and four open compartments above (drawn as fixed shelf divisions).
- Adjustable shelves are not shown; I set shelves = 0 for all sections and left section heights unspecified so software will share the vertical space.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.0.columns.0.root.split.children.1.elements`, `cabinets.0.columns.0.root.split.children.2.elements`, `cabinets.0.columns.0.root.split.children.3.elements`, `cabinets.0.columns.0.root.split.children.4.elements`, `cabinets.0.columns.1.root.split.children.0.elements`, `cabinets.0.columns.1.root.split.children.1.elements`, `cabinets.0.columns.1.root.split.children.2.elements`, `cabinets.0.columns.1.root.split.children.3.elements`, `cabinets.0.columns.1.root.split.children.4.elements`, `cabinets.0.columns.2.root.split.children.0.elements`, `cabinets.0.columns.2.root.split.children.1.elements`, `cabinets.0.columns.2.root.split.children.2.elements`, `cabinets.0.columns.2.root.split.children.3.elements`, `cabinets.0.columns.2.root.split.children.4.elements`, `cabinets.0.columns.3.root.split.children.0.elements`, `cabinets.0.columns.3.root.split.children.1.elements`, `cabinets.0.columns.3.root.split.children.2.elements`, `cabinets.0.columns.3.root.split.children.3.elements`, `cabinets.0.columns.3.root.split.children.4.elements`, `cabinets.0.columns.4.root.split.children.0.elements`, `cabinets.0.columns.4.root.split.children.1.elements`, `cabinets.0.columns.4.root.split.children.2.elements`, `cabinets.0.columns.4.root.split.children.3.elements`, `cabinets.0.columns.4.root.split.children.4.elements`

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
- Overall width read from drawing as 4288 mm (handwritten) — uncertain.
- Overall height read as 2379 mm (left dimension).
- Depth not shown on drawing; guessed 600 mm as overall outside depth (deepest/base depth).
- Leftmost column is a full-height double-door pantry.
- Second column shows a lower door with three open shelf compartments above.
- Third column is a full-height single door (tall cupboard).
- Right side shows repeated base doors with wall doors above (three repeated units).
- Hinge sides for single doors were inferred from handle sketches and may be incorrect.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.1.root`, `cabinets.0.columns.2.root.front.kind`, `cabinets.0.columns.3.root.split.children.0.front.kind`, `cabinets.0.columns.3.root.split.children.1.front.kind`, `cabinets.0.columns.4.root.split.children.0.front.kind`, `cabinets.0.columns.4.root.split.children.1.front.kind`, `cabinets.0.columns.5.root.split.children.0.front.kind`, `cabinets.0.columns.5.root.split.children.1.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 1
- `cabinets.0.width`: expected 1200, got 4288
- `cabinets.0.height`: expected 2279, got 2379
- `cabinets.0.depth`: expected 552, got 600
- `cabinets.0.columns.length`: expected 2, got 6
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
- `cabinets.1.width`: expected 600, got —
- `cabinets.1.height`: expected 2279, got —
- `cabinets.1.depth`: expected 552, got —
- `cabinets.1.columns.length`: expected 1, got —
- `cabinets.1.columns.0.width`: expected 562, got —
- `cabinets.1.columns.0.sections.length`: expected 3, got —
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
- `cabinets.2.width`: expected 600, got —
- `cabinets.2.height`: expected 2279, got —
- `cabinets.2.depth`: expected 552, got —
- `cabinets.2.columns.length`: expected 1, got —
- `cabinets.2.columns.0.width`: expected 562, got —
- `cabinets.2.columns.0.sections.length`: expected 2, got —
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected right, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.2.columns.0.sections.1.height`: expected 637, got —
- `cabinets.2.columns.0.sections.1.kind`: expected door, got —
- `cabinets.2.columns.0.sections.1.door`: expected right, got —
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got —
- `cabinets.3.width`: expected 600, got —
- `cabinets.3.height`: expected 882, got —
- `cabinets.3.depth`: expected 552, got —
- `cabinets.3.columns.length`: expected 1, got —
- `cabinets.3.columns.0.width`: expected 562, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 764, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected left, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.4.width`: expected 600, got —
- `cabinets.4.height`: expected 882, got —
- `cabinets.4.depth`: expected 552, got —
- `cabinets.4.columns.length`: expected 1, got —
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
- Overall width 3137 and height 2169 taken from the drawing annotations.
- Assumed three equal columns (no column widths shown) and one large drawer at the bottom of each column.
- Center upper area is an open niche (no door) as drawn.
- Hinge sides inferred from handle positions: left column hinged left, right column hinged right.
- Depth was not shown; I guessed a common 450 mm depth.
Marked uncertain: `cabinets.0.depth`

Wrong or missing fields:

- `cabinets.length`: expected 6, got 1
- `cabinets.0.width`: expected 997, got 3137
- `cabinets.0.height`: expected 392, got 2169
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.length`: expected 1, got 3
- `cabinets.0.columns.0.width`: expected 959, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 274, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 1, got —
- `cabinets.1.width`: expected 996, got —
- `cabinets.1.height`: expected 392, got —
- `cabinets.1.depth`: expected 559, got —
- `cabinets.1.columns.length`: expected 1, got —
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

Model notes:
- Overall width 3664 and height 1981 taken from the drawing.
- No depth or internal layout shown on the drawing; I assumed a typical wardrobe depth and no internal shelves/drawers.
- I divided the front into six equal columns (six full-height doors) because the sketch shows six door verticals.
- Hinge sides and number of adjustable shelves were not indicated; I alternated hinge sides and set shelves to 0.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns`, `cabinets.0.columns.0.root.front.kind`, `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.1.root.front.kind`, `cabinets.0.columns.1.root.elements`, `cabinets.0.columns.2.root.front.kind`, `cabinets.0.columns.2.root.elements`, `cabinets.0.columns.3.root.front.kind`, `cabinets.0.columns.3.root.elements`, `cabinets.0.columns.4.root.front.kind`, `cabinets.0.columns.4.root.elements`, `cabinets.0.columns.5.root.front.kind`, `cabinets.0.columns.5.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 1
- `cabinets.0.width`: expected 606, got 3664
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 600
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
- Left block interpreted as two separate drawer columns, each with 3 stacked drawers.
- Right column shows an open top section above a double-door section with one internal shelf (assumed).
- Overall depth was not shown on the drawing; a typical 450 mm depth was assumed.
- No column widths or heights were given on the drawing, so those are left unspecified.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.2.root.split.children.0.elements`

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
- Left and right columns are single-door openings; each appears to have one adjustable shelf (dashed horizontal line) so I set shelves = 1.
- Hinge sides inferred from handle positions: left column hinged on left, right column hinged on right.
- Clear widths (600 / 524 / 600) shown on drawing and used for columns.
- No board decors named on the drawing, so carcassBoardId and frontBoardId are omitted.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.2.root.elements`

Wrong or missing fields:

- none

## synthetic-wall-unit

Model notes:
- Overall sizes taken from labeled dimensions: width 2400, height 2000, side depth 420, plinth 80 (plinth included in height).
- Three equal columns (no individual widths given) assumed.
- Bottom continuous zone clear height 720 applied to each column's lower section.
- Left and right lower sections are double-door cupboards with one adjustable shelf each (assumed).
- Centre lower section is a stack of three drawers (shallow top + two deeper below as drawn).
- Top full-height sections are open (no fronts shown) with adjustable shelves (assumed count).
Marked uncertain: `cabinets.0.columns.0.root.split.children.1.elements`, `cabinets.0.columns.1.root.split.children.1.elements`, `cabinets.0.columns.2.root.split.children.1.elements`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.0.columns.2.root.split.children.0.elements`

Wrong or missing fields:

- none

## synthetic-wardrobe

Model notes:
- Overall width 1000, height 2200 and depth 600 taken from the drawing dimensions.
- Two full-height columns separated by a central upright; no column widths dimensioned so widths are omitted (will be shared by software).
- Left column is a single door opening with multiple dashed shelf positions (estimated as 4 adjustable shelves).
- Right column has a 3-drawer stack at the bottom (total clear height 600 shown) and a door above with dashed shelf positions (estimated as 2 adjustable shelves).
- Plinth height 80 is visible on the drawing but plinth is not modelled as a separate field here.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.1.root.split.children.1.elements`

Wrong or missing fields:

- none

