# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T18:14:35.237Z · engine 0.7.0 · profile atelier-demo v1 · 8 drawings · tolerance max(5 mm, 1 %) · 48889 in (5200 cached) / 22779 out tokens ≈ $0.67

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 9 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 13.7 s | 24/25 (96 %) | 92 % | 100 % | 3/3 | 9/20 lines |
| croquis-03 | ok | 1 | 36.4 s | 3/40 (8 %) | 10 % | 5 % | 0/4 | 0/34 lines |
| croquis-04 | ok | 1 | 21.7 s | 25/101 (25 %) | 21 % | 28 % | 4/8 | 8/41 lines |
| croquis-05 | ok | 2 | 66.3 s | 46/108 (43 %) | 40 % | 45 % | 7/10 | 18/84 lines |
| croquis-06 | ok | 1 | 29.6 s | 31/57 (54 %) | 20 % | 93 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 1 | 19.8 s | 6/43 (14 %) | 11 % | 17 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 1 | 15.7 s | 6/38 (16 %) | 11 % | 20 % | 0/4 | 0/32 lines |
| **All** | 8/8 ok | 9 | 212 s | 154/431 (36 %) | 28 % | 43 % | 24/42 (57 %) | 0/8 equal |

## croquis-01

Model notes:
- Kitchen island (Réf. Aebischer): 1838 overall with an end panel at each end leaves 1800, split at the full-height middle line into two 900 units.
- The 900 overall height is taken to include a 40 mm worktop, so the units are 860 high including the recessed plinth.
- Depth is not written: the workshop habit of 552 for base units was used. An island is often deeper, so please check.
- Drawer fronts are drawn unequal: the top drawer is shallower and the two lower drawers are deeper. Their heights are not written.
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
- The tall unit's 638 is read as a 600 unit plus a 19 end panel on each side, from the double lines at both of its sides.
- The tall unit's handle is on the left, so the door is taken as hinged on the right.
- The line at the bottom of the tall unit is read as the plinth, inside the 2040 height.
- The number of adjustable shelves behind the tall door is not drawn; 4 are assumed.
- The desk is drawn hanging without legs. Its height above the floor is not given and is not needed for the unit itself.
- The desk's 184 height is taken as including its top board. The desk is built as two columns with one drawer each (the vertical line between the drawers).
- The double line at the desk's right end may be an end panel inside the 1200. The 1200 was kept as the unit width.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`, `cabinets.1.height`

Wrong or missing fields:

- `cabinets.1.depth`: expected 560, got 600

## croquis-03

Model notes:
- Only the overall 1800 × 2400 is written. Unit widths come from 1762 = 3 modules: 550 + 1100, with about 112 mm of filler at the right end, where a narrow strip is drawn.
- Plinth (100), top fascia (100), bench height (450 from the floor) and top box height (400) are not written. They are assumed and should be checked with the client.
- The left part is described as one tall unit: drawers, open niche, then doors. It could also be built as a drawer bench plus a separate wall unit.
- Depth 550 is taken from the workshop's wardrobe family. The wardrobe is built as two columns with one door each, following the workshop habit for units 900 mm and wider.
- Interior fittings (shelves or a hanging rail) in the wardrobe are not shown. One shelf per column is assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.columns.0.root.split.children.0.size`, `cabinets.0.columns.0.root.split.children.2.size`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.elements`, `cabinets.1.columns.1.root.elements`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 3
- `cabinets.0.width`: expected 681, got 550
- `cabinets.0.height`: expected 441, got 2300
- `cabinets.0.columns.0.width`: expected 643, got 512
- `cabinets.0.columns.0.sections.length`: expected 1, got 3
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 1100
- `cabinets.1.height`: expected 1791, got 1900
- `cabinets.1.columns.length`: expected 1, got 2
- `cabinets.1.columns.0.width`: expected 962, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 1673, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 681, got 1100
- `cabinets.2.height`: expected 500, got 400
- `cabinets.2.depth`: expected 579, got 550
- `cabinets.2.columns.length`: expected 1, got 2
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
- Overall 2438 − 2×19 end panels = 2400, four equal modules of 600.
- The line above the doors crosses all columns: read as low door units with open shelving units standing on them.
- Split height between low and upper units is not written; used the workshop's 882 high family for the low units, upper units take the rest (1518).
- Depths are not given: low units 552 (workshop family), upper shelving 300 (industry default). For binder storage the upper units may need to be deeper.
- The 3 shelves in each upper unit are taken as adjustable; they may be fixed. One adjustable shelf assumed behind each double door.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`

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
- Only the overall 4388 × 2379 is written; unit widths are round modules (1200 tall unit, 600 others), the 169 mm rest is taken as a filler at the right end.
- Heights of the tall units, top boxes and wall units come from the workshop's habit families (2040, 812); base units use the 870 default.
- Top fascia and plinth height are not written; the fascia absorbs the difference to 2379.
- Top boxes and wall units have horizontal handles at the bottom edge: hinge side guessed, they may be lift-up flaps.
- Adjustable shelf counts behind doors are assumed.
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.columns.0.root.elements`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.height`, `cabinets.8.depth`, `cabinets.8.columns.0.root.front.kind`, `cabinets.9.height`, `cabinets.9.depth`, `cabinets.9.columns.0.root.front.kind`, `cabinets.10.height`, `cabinets.10.depth`, `cabinets.10.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 11
- `cabinets.0.height`: expected 2279, got 2040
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
- `cabinets.1.height`: expected 2279, got 1228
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
- `cabinets.2.height`: expected 2279, got 1228
- `cabinets.2.columns.0.sections.length`: expected 2, got 1
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected right, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.2.columns.0.sections.1.height`: expected 637, got —
- `cabinets.2.columns.0.sections.1.kind`: expected door, got —
- `cabinets.2.columns.0.sections.1.door`: expected right, got —
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got —
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 560
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 560
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 870
- `cabinets.5.depth`: expected 552, got 560
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 812
- `cabinets.6.depth`: expected 320, got 550
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 694
- `cabinets.6.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.7.height`: expected 635, got 812
- `cabinets.7.depth`: expected 320, got 550
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 694
- `cabinets.7.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.8.height`: expected 635, got 812
- `cabinets.8.depth`: expected 320, got 279
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 694
- `cabinets.8.columns.0.sections.0.door`: expected right, got left

## croquis-06

Model notes:
- Only the overall 3137 × 2189 is written; the three low units are drawn alike, 3099/3 = 1033 is not round, so 1000 modules with ~99 mm of fillers were assumed (to check: maybe 1033 units without fillers).
- Low unit height 500 and depth 579 taken from the workshop's 500 × 579 family; the upper units get the rest of the 2189 height (1689).
- Upper row read as 600 + 1800 + 600 from the drawn 1:3:1 proportion of modules.
- Each low unit has one front with a handle at the top: read as one large drawer; it may be a flap or a lift-up door.
- The central niche has a mitred frame drawn around it (decorative frame/surround), described as an open box without shelves.
- Number of adjustable shelves behind the tall doors not shown, 4 assumed; depth of the upper units not given, kept equal to the low units.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.0.columns.0.root.elements.0.count`, `cabinets.1.columns.0.root.elements.0.count`, `cabinets.2.columns.0.root.elements.0.count`, `cabinets.3.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.4.width`

Wrong or missing fields:

- `cabinets.0.height`: expected 392, got 500
- `cabinets.0.depth`: expected 559, got 579
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 382
- `cabinets.1.height`: expected 392, got 500
- `cabinets.1.depth`: expected 559, got 579
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 382
- `cabinets.2.height`: expected 392, got 500
- `cabinets.2.depth`: expected 559, got 579
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 382
- `cabinets.3.width`: expected 442, got 600
- `cabinets.3.height`: expected 1797, got 1689
- `cabinets.3.depth`: expected 559, got 579
- `cabinets.3.columns.0.width`: expected 404, got 562
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 4
- `cabinets.4.width`: expected 2106, got 1800
- `cabinets.4.height`: expected 1797, got 1689
- `cabinets.4.depth`: expected 600, got 579
- `cabinets.4.columns.0.width`: expected 2068, got 1762
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.5.width`: expected 441, got 600
- `cabinets.5.height`: expected 1797, got 1689
- `cabinets.5.depth`: expected 559, got 579
- `cabinets.5.columns.0.width`: expected 403, got 562
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 4

## croquis-08

Model notes:
- Only the overall width 3664 and height 1981 are written; the six doors are taken as 600 modules, with 19 mm end panel left and the rest (45 mm) as a filler strip right.
- The first two doors both have their handle on the left edge (hinged right), so they are read as two separate 600 units; the other two pairs have handles meeting in the middle and are read as 1200 units with double doors. They could also be six 600 single-door units or three 1200 units.
- The 1981 height is taken as overall including the plinth drawn at the bottom.
- Depth not written: workshop's tall unit family depth 552 used (industry default for wardrobes would be 580).
- Interior (shelves, hanging rails) not shown; no adjustable shelves assumed.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`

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
- Only the top length 1975 and the overall height 920 are written. The carcass width is not given, and the top overhangs both ends by an unknown amount.
- Assumed two 900 units (total 1800, about 87 overhang per side). Check against the actual carcass width.
- 920 is taken as height including the top board, assumed 40 thick. Carcass height is 880.
- Depth is not written. Used the workshop family 882 × 552.
- The two drawer stacks may also be two separate 450 units. They are built here as one 900 unit with a middle upright.
- Assumed one adjustable shelf behind the double door.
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

