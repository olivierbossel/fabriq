# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T22:39:06.245Z · engine 0.7.0 · profile atelier-demo v1 · 8 drawings · tolerance max(5 mm, 1 %) · 50870 in (0 cached) / 26923 out tokens ≈ $0.79

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 13 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 20.1 s | 22/25 (88 %) | 75 % | 100 % | 3/3 | 4/20 lines |
| croquis-03 | ok | 1 | 46.8 s | 10/46 (22 %) | 15 % | 30 % | 1/4 | 0/34 lines |
| croquis-04 | ok | 1 | 32 s | 25/101 (25 %) | 21 % | 28 % | 8/8 | 8/41 lines |
| croquis-05 | ok | 1 | 47.2 s | 74/124 (60 %) | 48 % | 71 % | 7/10 | 16/86 lines |
| croquis-06 | ok | 1 | 44.2 s | 31/64 (48 %) | 16 % | 93 % | 6/6 | 0/52 lines |
| croquis-08 | ok | 1 | 23 s | 6/44 (14 %) | 10 % | 17 % | 2/5 | 0/29 lines |
| croquis-09 | ok | 1 | 21.7 s | 6/38 (16 %) | 11 % | 20 % | 0/4 | 0/32 lines |
| **All** | 8/8 ok | 8 | 248 s | 187/461 (41 %) | 29 % | 52 % | 29/42 (69 %) | 0/8 equal |

## croquis-01

Model notes:
- Kitchen island 'Ilot cuisine', ref. Aebischer: 1838 overall width and 900 overall height are written.
- Double lines at both ends are read as 19 mm end panels; 1838 − 38 = 1800 split into two equal 900 units.
- The 900 height is taken as including a 40 mm worktop, so the units are 860 high including the plinth.
- Depth is not written; the workshop's base-unit depth of 552 is used. An island is often deeper, so please check.
- The top drawer is drawn shallower than the two lower ones (about 1:2:2). The schema only records the drawer count, so the front heights need to be set when checking.
- Each 900 unit is read as one column with a single stack of drawers.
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
- The tall unit's 638 is read as a 600 module plus a 19 mm end panel on each side (double lines on both sides).
- The desk box is taken as a wall-hung unit 1200 × 184 with two drawers side by side. The narrow strip at its right end is read as its own side, inside the 1200.
- The desk height above the floor is not written. A usual desk-top height of 750 is assumed, so the box bottom is at 566.
- The depths are not written. The tall unit uses the workshop's 552 habit and the desk uses the 600 desk default.
- No shelves are visible behind the tall door; 4 adjustable shelves are assumed.
- The line near the bottom of the tall unit is read as the plinth, included in the 2040.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`, `cabinets.1.placement.z`

Wrong or missing fields:

- `cabinets.1.depth`: expected 560, got 600
- `cabinets.1.columns.0.sections.0.height`: expected 66, got 146
- `cabinets.1.columns.1.sections.0.height`: expected 66, got 146

## croquis-03

Model notes:
- Only 1800 wide and 2400 high are written; all other sizes are deduced or taken from the workshop's habits.
- Widths: 1800 − 2×19 end panels = 1762; the units are drawn one module and two modules wide, so 550 + 1100 = 1650 and the rest (112) is the plain strip at the right end, taken as a filler. If the right strip is only an end panel without a filler, the units would be wider.
- The top band is read as a fascia (100 default). The split between the lower units and the top boxes is not written: the top boxes take the workshop's 392 height, so the lower units are 2400 − 100 − 392 = 1908 including the plinth.
- The left unit has a bench with 2 drawers (drawn slightly proud of the run) below an open coat niche; a coat rail is not described by the schema.
- Following the workshop's habit, the 1100-wide doors are built as two columns with one door each (middle upright), although the drawing does not show a middle upright clearly.
- Depth 550 from the workshop's wardrobe habit, used for the top boxes as well so that they align with the units below.
- Handles on the top boxes are drawn vertically near their bottom edge.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.1.fillers.right`, `cabinets.3.fillers.right`, `cabinets.2.fascia.height`, `cabinets.3.fascia.height`, `cabinets.2.placement.z`, `cabinets.3.placement.z`, `cabinets.3.placement.x`, `cabinets.1.columns`, `cabinets.3.columns`, `cabinets.1.columns.0.root.elements`, `cabinets.1.columns.1.root.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 681, got 550
- `cabinets.0.height`: expected 441, got 1908
- `cabinets.0.columns.0.width`: expected 643, got 512
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 1100
- `cabinets.1.height`: expected 1791, got 1908
- `cabinets.1.fillers.right`: expected 100, got 112
- `cabinets.1.columns.length`: expected 1, got 2
- `cabinets.1.columns.0.width`: expected 962, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 1673, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 681, got 550
- `cabinets.2.height`: expected 500, got 392
- `cabinets.2.depth`: expected 579, got 550
- `cabinets.2.placement.z`: expected 1810, got 1908
- `cabinets.2.columns.0.width`: expected 643, got 512
- `cabinets.2.columns.0.sections.0.height`: expected 462, got 354
- `cabinets.2.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 1000, got 1100
- `cabinets.3.height`: expected 500, got 392
- `cabinets.3.depth`: expected 579, got 550
- `cabinets.3.placement.z`: expected 1810, got 1908
- `cabinets.3.fillers.right`: expected 100, got 112
- `cabinets.3.columns.length`: expected 1, got 2
- `cabinets.3.columns.0.width`: expected 962, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 462, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 1, got —

## croquis-04

Model notes:
- Only the overall sizes 2438 wide and 2400 high are written; 2438 − 2×19 end panels = 2400 = four 600 modules.
- The horizontal line at the top of the doors crosses the whole run with doors below and open shelves above, so the run is read as four door base units with four open shelving units standing on them.
- The height of the lower door units is not written: the workshop habit 882 (base family, width 600) is used; the upper units take the rest, 2400 − 882 = 1518.
- No depth is written: lower units take the habit 552, upper open shelving the default 300. Check whether the upper part should be as deep as the lower part (binders).
- The three boards drawn across the open part are read as fixed shelves (4 open compartments per unit). They could also be adjustable shelves.
- No shelf is drawn behind the doors: one adjustable shelf is assumed for binder storage.
- The bottom band in the sketch is read as a plinth, included in the base units' height.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.4.placement.z`, `cabinets.5.placement.z`, `cabinets.6.placement.z`, `cabinets.7.placement.z`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 8
- `cabinets.0.height`: expected 812, got 882
- `cabinets.0.depth`: expected 279, got 552
- `cabinets.0.columns.0.sections.0.height`: expected 694, got 764
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.height`: expected 812, got 882
- `cabinets.1.depth`: expected 279, got 552
- `cabinets.1.columns.0.sections.0.height`: expected 694, got 764
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.2.height`: expected 812, got 882
- `cabinets.2.depth`: expected 279, got 552
- `cabinets.2.columns.0.sections.0.height`: expected 694, got 764
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.3.height`: expected 812, got 882
- `cabinets.3.depth`: expected 279, got 552
- `cabinets.3.columns.0.sections.0.height`: expected 694, got 764
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.width`: expected 2438, got 600
- `cabinets.4.height`: expected 1588, got 1518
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
- Overall 4388 × 2379 written; all unit widths deduced as 600 modules (tall double-door unit 1200); the remaining 169 mm is put as filler at the right end of the base and wall runs – check whether part of it is a right end panel.
- Fascia taken at 100 default, so tall units 2279 high.
- Wall unit height 812 and depth 279, base unit height 880 and depth 559, tall depth 550 taken from workshop habits, not written.
- The upper doors of the two narrow tall units line up with the wall units' underside; plinth assumed 150 for the 1298 lower section of c3.
- Hinge sides of the upper doors and wall units are guessed; the drawn handles do not show them. Adjustable shelf counts are assumed.
- The niche in c2 shows three open compartments, read as one open section with 2 shelves; its height and the lower door's height are not given and left to be shared.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.1.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.columns.0.root.split.children.0.size`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.0.fascia.height`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.5.fillers.right`, `cabinets.8.fillers.right`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.8.height`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.8.depth`, `cabinets.6.placement.z`, `cabinets.7.placement.z`, `cabinets.8.placement.z`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.columns.0.root.front.kind`, `cabinets.3.columns.0.root.elements`, `cabinets.4.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.6.columns.0.root.elements`, `cabinets.7.columns.0.root.elements`, `cabinets.8.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.0.fascia`: expected 110, got 100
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
- `cabinets.1.fascia`: expected 110, got 100
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 707.7
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 707.7
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 707.6
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.fascia`: expected 110, got 100
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1298
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 844
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got 0
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.depth`: expected 552, got 559
- `cabinets.5.fillers.right`: expected 100, got 169
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 812
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.placement.z`: expected 1644, got 1467
- `cabinets.6.fascia`: expected 110, got 100
- `cabinets.6.columns.0.sections.0.height`: expected 597, got 774
- `cabinets.7.height`: expected 635, got 812
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.placement.z`: expected 1644, got 1467
- `cabinets.7.fascia`: expected 110, got 100
- `cabinets.7.columns.0.sections.0.height`: expected 597, got 774
- `cabinets.8.height`: expected 635, got 812
- `cabinets.8.depth`: expected 320, got 279
- `cabinets.8.placement.z`: expected 1644, got 1467
- `cabinets.8.fascia`: expected 110, got 100
- `cabinets.8.fillers.right`: expected 100, got 169
- `cabinets.8.columns.0.sections.0.height`: expected 597, got 774

## croquis-06

Model notes:
- The line above the three low fronts crosses the whole run with different fronts above and below, so the furniture is read as a row of three low units with three units standing on them (cupboard, open niche, cupboard).
- Low units: 3137 − 2×19 = 3099 does not split into three round widths, so they are taken as 1000 modules with 99 mm left over as 49.5 mm fillers at each end; the same fillers are assumed on the upper row. Check whether the side panels are thicker than 19 instead.
- Height of the low row is not written; the workshop's 500 × 579 low-unit family (widths 681, 1000) was used, giving 1689 for the upper units.
- Each low front is read as one wide drawer with a horizontal handle near the top; it could also be a flap door.
- Upper side cupboards taken as 600 modules; the open niche gets the rest, 1800. The mitred frame drawn around the niche is read as a trim or reveal of the open unit and is not modelled.
- Depths are not given; the workshop habit 579 is used for all units so that the fronts are flush.
- Adjustable shelf count in the tall cupboards is not shown; 3 assumed.
- The upper units' x is counted from the left end of the units, filler included.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.0.fillers.left`, `cabinets.2.fillers.right`, `cabinets.3.fillers.left`, `cabinets.5.fillers.right`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.5.width`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.3.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.3.placement.x`, `cabinets.4.placement.x`, `cabinets.5.placement.x`

Wrong or missing fields:

- `cabinets.0.height`: expected 392, got 500
- `cabinets.0.depth`: expected 559, got 579
- `cabinets.0.fillers.left`: expected 75, got 49.5
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 382
- `cabinets.1.height`: expected 392, got 500
- `cabinets.1.depth`: expected 559, got 579
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 382
- `cabinets.2.height`: expected 392, got 500
- `cabinets.2.depth`: expected 559, got 579
- `cabinets.2.fillers.right`: expected 72, got 49.5
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 382
- `cabinets.3.width`: expected 442, got 600
- `cabinets.3.height`: expected 1797, got 1689
- `cabinets.3.depth`: expected 559, got 579
- `cabinets.3.placement.z`: expected 392, got 500
- `cabinets.3.fillers.left`: expected 75, got 49.5
- `cabinets.3.columns.0.width`: expected 404, got 562
- `cabinets.3.columns.0.sections.0.height`: expected 1759, got 1651
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 3
- `cabinets.4.width`: expected 2106, got 1800
- `cabinets.4.height`: expected 1797, got 1689
- `cabinets.4.depth`: expected 600, got 579
- `cabinets.4.placement.z`: expected 392, got 500
- `cabinets.4.columns.0.width`: expected 2068, got 1762
- `cabinets.4.columns.0.sections.0.height`: expected 1759, got 1651
- `cabinets.5.width`: expected 441, got 600
- `cabinets.5.height`: expected 1797, got 1689
- `cabinets.5.depth`: expected 559, got 579
- `cabinets.5.placement.z`: expected 392, got 500
- `cabinets.5.fillers.right`: expected 72, got 49.5
- `cabinets.5.columns.0.width`: expected 403, got 562
- `cabinets.5.columns.0.sections.0.height`: expected 1759, got 1651
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 3

## croquis-08

Model notes:
- Only the overall width 3664 and height 1981 are written. 3664 − 19 left end panel = 3645 does not share into round sizes over six doors, so the units are standard 600 modules (600, 600, 1200, 1200) and the remaining 45 mm is the narrow strip drawn at the right end, taken as a filler.
- The right-end strip could instead be a 19 end panel plus a 26 filler; please check.
- The plinth strip along the bottom is taken as part of the units' height (1981 includes it).
- The first two doors both have their handle at the left edge, so both are hinged on the right; they are read as two separate 600 units.
- The 1200 double-door units are read as one column with a double door (workshop habit).
- Depth not written: workshop habit for tall units 552 used (industry default for wardrobes would be 580).
- Interior (shelves, hanging rails) is not shown; 0 adjustable shelves assumed.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.3.fillers.right`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`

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
- `cabinets.2.fillers.right`: expected 65, got 0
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
- The only written width, 1975, is taken as the top board's width. The top overhangs the carcasses at both ends, so the units' widths are not written: two 900 units are assumed, which leaves 87.5 of overhang each side.
- The double line between the drawers and the door part is read as two unit sides meeting, so the piece is two separate units.
- 920 is read as the overall height to the top of the top board. With a 40 top, the units are 880 high, plinth included; this matches the workshop's 882 family.
- No depth is written, so the depth 552 comes from the workshop's habit for units of this height.
- The drawer fronts look slightly unequal in the sketch (the top one taller), but they are kept equal.
- The number of adjustable shelves behind the double door is not visible; 1 is assumed.
- The niche height is not written, so it shares the column height equally with the door section.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 2
- `cabinets.0.width`: expected 924, got 900
- `cabinets.0.depth`: expected 600, got 552
- `cabinets.0.columns.0.width`: expected 433.5, got 421.5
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
- `cabinets.1.width`: expected 924, got 900
- `cabinets.1.height`: expected 688, got 880
- `cabinets.1.depth`: expected 600, got 552
- `cabinets.1.columns.0.width`: expected 886, got 862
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

