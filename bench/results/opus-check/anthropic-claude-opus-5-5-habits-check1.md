# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:44:29.364Z · engine 0.7.0 · profile atelier-demo v1 · 11 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 2 | 22 s | 7/19 (37 %) | 40 % | 33 % | 0/2 | 6/20 lines |
| croquis-02 | ok | 2 | 18.9 s | 21/25 (84 %) | 67 % | 100 % | 3/3 | 5/20 lines |
| croquis-03 | ok | 3 | 71.6 s | 17/40 (43 %) | 0 % | 85 % | 4/4 | 0/34 lines |
| croquis-04 | ok | 2 | 34.1 s | 4/101 (4 %) | 0 % | 7 % | 0/8 | 0/41 lines |
| croquis-05 | ok | 2 | 64.4 s | 45/108 (42 %) | 26 % | 55 % | 4/10 | 14/84 lines |
| croquis-06 | ok | 2 | 39.3 s | 25/57 (44 %) | 0 % | 93 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 2 | 31.5 s | 4/43 (9 %) | 0 % | 17 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 2 | 29.4 s | 5/38 (13 %) | 6 % | 20 % | 0/4 | 0/32 lines |
| synthetic-sideboard | ok | 2 | 13.9 s | 20/22 (91 %) | 100 % | 85 % | 3/3 | 12/13 lines |
| synthetic-wall-unit | ok | 2 | 25.7 s | 31/31 (100 %) | 100 % | 100 % | 3/3 | equal |
| synthetic-wardrobe | ok | 2 | 14.2 s | 20/20 (100 %) | 100 % | 100 % | 2/2 | equal |
| **All** | 11/11 ok | 23 | 365 s | 199/504 (39 %) | 24 % | 53 % | 27/50 (54 %) | 2/11 equal |

## croquis-01

Model notes:
- Overall width 1838 minus two 19 mm end panels = 1800, split into two 900 mm units at the full-height middle line.
- Overall height 900 includes a worktop (assumed 40 mm), so the units are 860 high including the plinth.
- The sketch shows a clearly shallower top drawer (about 160 mm) above two deeper drawers; modelled as a single top drawer section above a 2-drawer section, top clear height estimated from the sketch scale.
- Depth not given; used the workshop's usual 552 mm for low kitchen units.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.0.columns.0.root.split.children.1.size`, `cabinets.1.columns.0.root.split.children.1.size`

Wrong or missing fields:

- `cabinets.0.height`: expected 880, got 860
- `cabinets.0.depth`: expected 559, got 552
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 762, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 3, got —
- `cabinets.1.height`: expected 880, got 860
- `cabinets.1.depth`: expected 559, got 552
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 762, got —
- `cabinets.1.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.1.columns.0.sections.0.drawers`: expected 3, got —

## croquis-02

Model notes:
- Dimensions 638 + 1200 = 1838 match the overall width, so no end panels or fillers are deducted.
- The tall unit's handle is on the left edge of the door, so the door is read as hinged on the right.
- The strip at the bottom of the tall unit is read as its plinth, included in the 2040 height.
- The desk is 184 high including its top board. It is fixed beside the tall unit; its height above the floor is not dimensioned.
- Depths are not given: the tall unit uses the workshop's habit of 570 and the desk the desk default of 600.
- The number of adjustable shelves in the tall unit is not drawn: 4 assumed.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 570
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.1.depth`: expected 560, got 600

## croquis-03

Model notes:
- Only the overall 1800 x 2400 is dimensioned; all unit sizes are scaled from the sketch.
- The horizontal line at about 1700 runs across both columns, so the upper doors belong to separate top boxes, not to the wardrobe.
- Widths: 1800 minus two 19 mm end panels = 1762, split 600 / 1162; the right double line looks wider than the left, it may include a filler, in which case the wardrobe and its top box are narrower.
- The top fascia (about 165 mm) is not counted in the top boxes' height; the plinth is included in the floor units' height.
- The coat niche above the bench is left open, not described as a unit.
- Wardrobe assumed hanging space (no adjustable shelves); depths taken from workshop habit 559.
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.elements`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`

Wrong or missing fields:

- `cabinets.0.width`: expected 681, got 600
- `cabinets.0.height`: expected 441, got 635
- `cabinets.0.depth`: expected 550, got 559
- `cabinets.0.columns.0.width`: expected 643, got 562
- `cabinets.0.columns.0.sections.0.height`: expected 323, got 517
- `cabinets.1.width`: expected 1000, got 1162
- `cabinets.1.height`: expected 1791, got 1700
- `cabinets.1.depth`: expected 550, got 559
- `cabinets.1.columns.0.width`: expected 962, got 1124
- `cabinets.1.columns.0.sections.0.height`: expected 1673, got 1582
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.2.width`: expected 681, got 600
- `cabinets.2.height`: expected 500, got 535
- `cabinets.2.depth`: expected 579, got 559
- `cabinets.2.columns.0.width`: expected 643, got 562
- `cabinets.2.columns.0.sections.0.height`: expected 382, got 417
- `cabinets.2.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 1000, got 1162
- `cabinets.3.height`: expected 500, got 535
- `cabinets.3.depth`: expected 579, got 559
- `cabinets.3.columns.0.width`: expected 962, got 1124
- `cabinets.3.columns.0.sections.0.height`: expected 382, got 417
- `cabinets.3.columns.0.sections.0.shelves`: expected 1, got 0

## croquis-04

Model notes:
- The 2438 × 2400 run is split into 4 equal tall units at the full-height uprights (609.5 mm each).
- In the sketch the door section is clearly taller than the open compartments (about 30% of the height). I set its clear height to about 720 mm, scaled from the sketch. The open compartments share the rest equally.
- No depth is given. 400 mm is assumed for binder storage (classeur).
- One adjustable shelf behind each pair of doors is assumed, because binders need it.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.columns.0.root.split.children.0.size`, `cabinets.1.columns.0.root.split.children.0.size`, `cabinets.2.columns.0.root.split.children.0.size`, `cabinets.3.columns.0.root.split.children.0.size`, `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.3.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 4
- `cabinets.0.width`: expected 600, got 609.5
- `cabinets.0.height`: expected 812, got 2400
- `cabinets.0.depth`: expected 279, got 400
- `cabinets.0.columns.0.width`: expected 562, got 571.5
- `cabinets.0.columns.0.sections.length`: expected 1, got 5
- `cabinets.0.columns.0.sections.0.height`: expected 694, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.width`: expected 600, got 609.5
- `cabinets.1.height`: expected 812, got 2400
- `cabinets.1.depth`: expected 279, got 400
- `cabinets.1.columns.0.width`: expected 562, got 571.5
- `cabinets.1.columns.0.sections.length`: expected 1, got 5
- `cabinets.1.columns.0.sections.0.height`: expected 694, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 600, got 609.5
- `cabinets.2.height`: expected 812, got 2400
- `cabinets.2.depth`: expected 279, got 400
- `cabinets.2.columns.0.width`: expected 562, got 571.5
- `cabinets.2.columns.0.sections.length`: expected 1, got 5
- `cabinets.2.columns.0.sections.0.height`: expected 694, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected double, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.3.width`: expected 600, got 609.5
- `cabinets.3.height`: expected 812, got 2400
- `cabinets.3.depth`: expected 279, got 400
- `cabinets.3.columns.0.width`: expected 562, got 571.5
- `cabinets.3.columns.0.sections.length`: expected 1, got 5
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
- Only the overall 4388 x 2379 is written; unit widths and heights are scaled from the sketch.
- The tall units' height is 2379 minus a top fascia of about 130 mm, plinth included.
- In the niche unit the open niche is clearly taller than the two doors; in the right tall unit the top door is much shorter than the bottom one. Clear door heights are scaled from the sketch.
- Top doors and wall unit doors have horizontal handles, so their hinge side is assumed.
- No depths are given: workshop habits used (570 tall, 559 base, 279 wall).
- Interior adjustable shelf counts behind doors are assumed.
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.split.children.0.size`, `cabinets.1.columns.0.root.split.children.2.size`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.width`, `cabinets.2.columns.0.root.split.children.1.size`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.front.kind`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 8
- `cabinets.0.height`: expected 2279, got 2250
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
- `cabinets.1.height`: expected 2279, got 2250
- `cabinets.1.depth`: expected 552, got 570
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 590
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 944
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 560
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.height`: expected 2279, got 2250
- `cabinets.2.depth`: expected 552, got 570
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1553
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 560
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 600, got 1200
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.width`: expected 562, got 1162
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 570
- `cabinets.5.depth`: expected 552, got 279
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 452
- `cabinets.5.columns.0.sections.0.door`: expected right, got left
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 570
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 452
- `cabinets.7.height`: expected 635, got 570
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 452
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
- Only the overall dimensions 3137 wide and 2189 high are written. The sketch is not to scale.
- The double lines at both ends of the run are read as 19 mm end panels, so the units add up to 3137 − 38 = 3099 mm.
- The three low units share 3099 equally (1033 each). Their height of 520 is estimated from the proportions of the sketch. Each is read as one wide drawer, since the handle sits at the top of the front. They could also be lift-up flaps.
- The upper units are 3099 − 520 = 1669 high, carcass only, standing on the low units. The tall door units are assumed 600 wide, which leaves 1899 for the middle niche.
- No depth is given: 450 is assumed for the low units and 350 for the upper part. The number of adjustable shelves behind the doors is assumed.
- The middle niche is drawn with mitred frame corners and read as an open box without shelves.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.0.columns.0.root.elements.0.count`, `cabinets.1.columns.0.root.elements.0.count`, `cabinets.2.columns.0.root.elements.0.count`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.5.width`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 997, got 1033
- `cabinets.0.height`: expected 392, got 520
- `cabinets.0.depth`: expected 559, got 450
- `cabinets.0.columns.0.width`: expected 959, got 995
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 402
- `cabinets.1.width`: expected 996, got 1033
- `cabinets.1.height`: expected 392, got 520
- `cabinets.1.depth`: expected 559, got 450
- `cabinets.1.columns.0.width`: expected 958, got 995
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 402
- `cabinets.2.width`: expected 997, got 1033
- `cabinets.2.height`: expected 392, got 520
- `cabinets.2.depth`: expected 559, got 450
- `cabinets.2.columns.0.width`: expected 959, got 995
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 402
- `cabinets.3.width`: expected 442, got 600
- `cabinets.3.height`: expected 1797, got 1669
- `cabinets.3.depth`: expected 559, got 350
- `cabinets.3.columns.0.width`: expected 404, got 562
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 1551
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 4
- `cabinets.4.width`: expected 2106, got 1899
- `cabinets.4.height`: expected 1797, got 1669
- `cabinets.4.depth`: expected 600, got 350
- `cabinets.4.columns.0.width`: expected 2068, got 1861
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 1551
- `cabinets.5.width`: expected 441, got 600
- `cabinets.5.height`: expected 1797, got 1669
- `cabinets.5.depth`: expected 559, got 350
- `cabinets.5.columns.0.width`: expected 403, got 562
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got 1551
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 4

## croquis-08

Model notes:
- Only the overall 3664 x 1981 is written. Unit widths are scaled from the sketch after subtracting a 19 mm left end panel and a roughly 137 mm right filler strip.
- The two left single doors are read as two separate one-door units, both hinged on the right.
- No depth is given, so the workshop's tall-unit habit of 552 is used.
- The interior (shelves, rails) is not shown, so no shelves are counted.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 4
- `cabinets.0.width`: expected 606, got 666
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 552
- `cabinets.0.columns.0.width`: expected 568, got 628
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
- `cabinets.2.width`: expected 1193, got 1062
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
- Only the overall 1975 (top board) and 920 (with top) are written; the 1975 includes the top's overhang, so the carcass widths (420 + 420 + 900) are estimated from the sketch proportions.
- Height 880 = 920 minus a ~40 mm top board.
- In the sketch the double door is clearly taller than the open niche above it (about 63/37), so the door section height is estimated at 470 mm; the niche takes the rest.
- The top drawers look slightly taller than the lower ones in the sketch; drawn as equal fronts. Please check.
- The two drawer stacks could also be built as one 840 mm unit with two columns.
- Depth not given; workshop habit for low units (559) used. Adjustable shelf behind the doors assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.2.columns.0.root.split.children.0.size`, `cabinets.2.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 924, got 420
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
- `cabinets.1.width`: expected 924, got 420
- `cabinets.1.height`: expected 688, got 880
- `cabinets.1.depth`: expected 600, got 559
- `cabinets.1.columns.0.width`: expected 886, got 382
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
- One carcass: the outline runs unbroken over the full 1800 width, and the two inner uprights are single boards.
- Clear widths 600 + 524 + 600 plus four 19 mm boards add up to 1800.
- The height of 850 includes the 80 mm plinth.
- The door hinge sides come from the dashed opening lines and the handle positions: left door hinged on the left, right door hinged on the right.
- No adjustable shelves are drawn behind the doors, so the shelf count is 0.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.2.root.elements`

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got 0

## synthetic-wall-unit

Model notes:
- I read the run as one carcass. The double side lines run the full height at both ends, and the inner uprights divide it into three columns.
- Each column has a fixed shelf at 720 mm clear height above the bottom. The cupboards have 1 adjustable shelf each (dashed line) and the open sections above have 2 adjustable shelves each.
- The 720 clear height is dimensioned only on the right. I assumed it applies to all three lower sections.
- Depth 420 is taken from the side view.
Marked uncertain: `cabinets.0.columns.1.root.split.children.0.size`

Wrong or missing fields:

- none

## synthetic-wardrobe

Model notes:
- The software drawing matches the original, so the reading is unchanged.
- The dashed opening lines show the left door hinged on the left and the right door hinged on the right; the handles agree.
- The left column has 4 adjustable shelves (dashed) and the right upper compartment has 2.
- The 600 clear height of the drawer section is taken from the dimension chain.
- Column widths are not dimensioned, so they are left to be shared equally.

Wrong or missing fields:

- none

