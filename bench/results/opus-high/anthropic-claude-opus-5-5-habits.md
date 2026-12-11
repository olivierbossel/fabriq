# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T18:24:59.603Z · engine 0.7.0 · profile atelier-demo v1 · 8 drawings · tolerance max(5 mm, 1 %) · 42718 in (0 cached) / 22662 out tokens ≈ $0.67

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 12 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 16.3 s | 24/25 (96 %) | 92 % | 100 % | 3/3 | 9/20 lines |
| croquis-03 | ok | 1 | 43 s | 8/40 (20 %) | 10 % | 30 % | 1/4 | 0/34 lines |
| croquis-04 | ok | 1 | 25.2 s | 25/101 (25 %) | 21 % | 28 % | 4/8 | 8/41 lines |
| croquis-05 | ok | 1 | 44.6 s | 52/108 (48 %) | 40 % | 55 % | 5/10 | 18/84 lines |
| croquis-06 | ok | 1 | 28.6 s | 31/57 (54 %) | 20 % | 93 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 1 | 19.7 s | 6/43 (14 %) | 11 % | 17 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 1 | 21.9 s | 6/38 (16 %) | 11 % | 20 % | 0/4 | 0/32 lines |
| **All** | 8/8 ok | 8 | 211 s | 165/431 (38 %) | 28 % | 48 % | 23/42 (55 %) | 0/8 equal |

## croquis-01

Model notes:
- Kitchen island (Ilot cuisine, ref. Aebischer): 1838 overall = two 900 drawer units between two 19 mm end panels.
- The 900 overall height is read as including a 40 mm worktop; unit height 860 includes the plinth.
- Depth is not written; the workshop's kitchen base unit depth 552 was used. An island is often deeper or has an overhang – please check.
- Drawer fronts are drawn unequal: a shallow top drawer and two deeper drawers below; the software shares them equally unless adjusted.
- No board or decor named; workshop default boards assumed.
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
- Sketch 'Croquis 2, Cuisine inspiration, Réf: Berlschy – Bureau'.
- The tall unit's written 638 is not a round size; read as a 600 unit with a 19 mm end panel on each side (double lines drawn on both sides). If the 638 is the carcass itself, set c1 width to 638 and drop the end panels.
- Door handle drawn on the left edge, so the door is hinged on the right.
- The base board at the bottom of the tall unit is read as a plinth, included in the 2040 height.
- Number of adjustable shelves in the tall unit is not drawn; 4 assumed.
- Depths are not written: tall unit takes the workshop's 552 habit, desk the 600 industry default.
- The desk is described as two columns with one drawer each (two drawer fronts side by side, separated by an upright).
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.1.depth`: expected 560, got 600

## croquis-03

Model notes:
- Only 1800 and 2400 are written. 1800 − 2×19 = 1762 does not share into round modules (3 × 587), so I took 550 modules (550 + 1100) and put the remaining 112 mm in a filler strip at the right end, which is drawn wider than the left end panel. Please check whether the modules should be 600/1200 instead.
- The fascia (100, industry default) and the top box height (392, workshop habit for low deep units) are not written; the floor units' height 1908 is deduced from them.
- The horizontal line under the top boxes runs across the whole run, so the top boxes are separate cabinets standing on the lower units.
- The left floor unit is read as one tall carcass with 2 drawers at the bottom and an open niche above; it could also be a low drawer bench with an open space above. Drawer and niche heights are not written and are shared equally.
- The 1100 wardrobe and top box with two leaves are built as two columns with one door each (workshop habit); the wardrobe interior (hanging rail or shelves) is not shown, so I put no shelves.
- Depths are not given: workshop habits 550 for the tall units and 559 for the top boxes.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.elements`, `cabinets.1.columns.1.root.elements`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`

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
- `cabinets.1.columns.length`: expected 1, got 2
- `cabinets.1.columns.0.width`: expected 962, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 1673, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 681, got 550
- `cabinets.2.height`: expected 500, got 392
- `cabinets.2.depth`: expected 579, got 559
- `cabinets.2.columns.0.width`: expected 643, got 512
- `cabinets.2.columns.0.sections.0.height`: expected 382, got 274
- `cabinets.2.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 1000, got 1100
- `cabinets.3.height`: expected 500, got 392
- `cabinets.3.depth`: expected 579, got 559
- `cabinets.3.columns.length`: expected 1, got 2
- `cabinets.3.columns.0.width`: expected 962, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 382, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 1, got —

## croquis-04

Model notes:
- Only 2438 (overall width) and 2400 (overall height) are written; widths deduced as (2438 − 2×19)/4 = 600 per module.
- The horizontal line across the whole run above the doors splits the run into 4 base units with double doors and 4 open shelving units standing on them.
- Base unit height not written: taken from the workshop family 882 high × 552 deep (600 wide units); upper units are the rest, 2400 − 882 = 1518.
- Upper units depth not shown: shelving default 300 used; they may be meant as deep as the base units (552) for binders – please check.
- The 3 shelves in each upper unit are taken as adjustable; they may be fixed shelves.
- Interior of base units not visible: 1 adjustable shelf assumed behind each double door.
- No board or decor named: workshop default boards.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`, `cabinets.4.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.6.columns.0.root.elements`, `cabinets.7.columns.0.root.elements`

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
- Overall width read as 4388 (digits partly overwritten); overall height 2379.
- Only overall sizes are written: unit widths taken as 600 modules (tall double-door unit and base double-door unit as 2 modules = 1200); the remaining 169 mm is taken as a filler strip at the right wall end.
- The tall units stop under a top fascia band (industry default 100 high) and stand on the plinth drawn along the run, which is included in their height.
- Base and wall unit heights and all depths are not written: workshop families used (base 880 × 559, wall 812 × 279, tall depth 559).
- Wall units and the top doors of the tall units have centred horizontal handles: hinge side (or lift-up flap) is unknown.
- The niche in the second tall unit is read as one open section with 2 shelves; they may be fixed shelves.
- Number of adjustable shelves behind the doors is not drawn and was assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.height`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`, `cabinets.1.height`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.1.columns.0.root.split.children.2.elements`, `cabinets.2.depth`, `cabinets.2.height`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.elements`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.front.kind`, `cabinets.5.columns.0.root.elements`, `cabinets.6.width`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.6.columns.0.root.elements`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`, `cabinets.7.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 8
- `cabinets.0.depth`: expected 552, got 559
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
- `cabinets.1.depth`: expected 552, got 559
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 707.7
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 707.7
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 707.6
- `cabinets.2.depth`: expected 552, got 559
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1071
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 4
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 1071
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 600, got 1200
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.width`: expected 562, got 1162
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 812
- `cabinets.5.depth`: expected 552, got 279
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 694
- `cabinets.5.columns.0.sections.0.door`: expected right, got left
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 812
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 694
- `cabinets.7.height`: expected 635, got 812
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 694
- `cabinets.7.columns.0.sections.0.door`: expected left, got right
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
- Only the overall sizes 3137 × 2189 are written; all unit sizes are deduced.
- 3137 − 2×19 end panels = 3099; three equal low units would be 1033 (not round), so 3 × 1000 modules with 99 mm of fillers; the upper row 600 + 1800 + 600 fits the same 3000.
- Low unit height 500 and depth 579 taken from the workshop's 500 × 579 family (includes a 1000 wide unit); upper units = 2189 − 500 = 1689 high.
- The low fronts have a single handle at the top: read as one large drawer each; could be a flap door.
- Upper units' depth not given: 320 assumed; tall cupboards given 4 adjustable shelves as an assumption.
- Fillers assumed split at both ends next to the end panels.
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.5.width`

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
- `cabinets.3.depth`: expected 559, got 320
- `cabinets.3.columns.0.width`: expected 404, got 562
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 4
- `cabinets.4.width`: expected 2106, got 1800
- `cabinets.4.height`: expected 1797, got 1689
- `cabinets.4.depth`: expected 600, got 320
- `cabinets.4.columns.0.width`: expected 2068, got 1762
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.5.width`: expected 441, got 600
- `cabinets.5.height`: expected 1797, got 1689
- `cabinets.5.depth`: expected 559, got 320
- `cabinets.5.columns.0.width`: expected 403, got 562
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got 1571
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 4

## croquis-08

Model notes:
- Run of 6 doors under a 3664 overall width: 3664 − 19 end panel = 3645 does not split into round units, so I used 600 mm modules (4 units: 600, 600, 1200, 1200) and put the 45 mm rest in the narrow right-hand filler strip.
- The two left doors both have their handle on the left, so they are two single units hinged on the right. Doors 3–4 and 5–6 have their handles meeting, so they are double-door units.
- Following the workshop habit, the 1200 units are one column with a double door, without a middle upright.
- Height 1981 is written and taken as overall height, plinth included.
- Depth is not given. I used the workshop's tall-unit depth of 559 mm (the dressing default would be 580).
- The interior (shelves, hanging rails) is not drawn. I set no adjustable shelves.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 4
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 559
- `cabinets.0.columns.0.width`: expected 568, got 562
- `cabinets.0.columns.0.sections.0.height`: expected 1823, got 1863
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.width`: expected 1193, got 600
- `cabinets.1.height`: expected 1941, got 1981
- `cabinets.1.depth`: expected 570, got 559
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
- `cabinets.2.depth`: expected 570, got 559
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
- Only the overall width 1975 (over the overhanging top board) and the overall height 920 (top board included) are written.
- The top board's thickness and overhang are not written: 40 mm top assumed, so the units are 880 high (the workshop's family is 882 high).
- Unit widths are not written: 900 each assumed from the workshop's 882×552 family with 900-wide units. This leaves about 68 mm of top overhang at each end.
- The run is split into two units at the vertical line between the drawers and the door/niche part.
- Depth is not drawn: the workshop's habit of 552 is used.
- Drawer fronts are taken as equal. One adjustable shelf is assumed behind the double door.
- The bottom strip is read as a plinth included in the unit height.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.elements`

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

