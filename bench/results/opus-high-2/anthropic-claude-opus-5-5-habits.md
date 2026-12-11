# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T18:29:40.347Z · engine 0.7.0 · profile atelier-demo v1 · 8 drawings · tolerance max(5 mm, 1 %) · 42718 in (42446 cached) / 23404 out tokens ≈ $0.49

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 9.5 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 18.8 s | 24/25 (96 %) | 92 % | 100 % | 3/3 | 9/20 lines |
| croquis-03 | ok | 1 | 41.6 s | 8/40 (20 %) | 10 % | 30 % | 1/4 | 0/34 lines |
| croquis-04 | ok | 1 | 24.2 s | 25/101 (25 %) | 21 % | 28 % | 4/8 | 8/41 lines |
| croquis-05 | ok | 1 | 49.2 s | 51/108 (47 %) | 40 % | 53 % | 5/10 | 18/84 lines |
| croquis-06 | ok | 1 | 30.1 s | 31/57 (54 %) | 20 % | 93 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 1 | 21 s | 6/43 (14 %) | 11 % | 17 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 1 | 24.4 s | 5/38 (13 %) | 6 % | 20 % | 0/4 | 0/32 lines |
| **All** | 8/8 ok | 8 | 219 s | 163/431 (38 %) | 27 % | 47 % | 23/42 (55 %) | 0/8 equal |

## croquis-01

Model notes:
- Sketch 'Ilot cuisine', ref. Aebischer: overall 1838 wide and 900 high are written; 1838 − 2×19 end panels = 1800, split into two equal 900 drawer units at the full-height middle line.
- Height 860 assumes a 40 mm worktop inside the 900 overall height; the plinth is included in the unit height.
- Depth is not written; workshop habit of 552 used. An island is often deeper or has units on both sides, so please confirm.
- Drawer fronts are not equal: the top drawer is drawn shallower than the two below. Their heights are not written.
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
- Sketch 'Croquis 2, Cuisine inspiration, Réf: Berlschy, Bureau'.
- The 638 width of the tall unit is read as a 600 unit between two 19 mm end panels, since both of its sides are drawn as double lines. If 638 is the carcass itself, change the width to 638.
- The handle is on the left edge of the tall door, so the door is hinged on the right. The band at the bottom of the tall unit is read as the plinth, included in the 2040 height.
- The number of adjustable shelves behind the tall door is not drawn; 4 assumed.
- The desk is 184 high with two drawer fronts side by side, so it is described as two columns with one drawer each. Its height above the floor is not written.
- Neither depth is written: 552 is taken from the workshop's tall-unit habit and 600 is the desk default.
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.1.depth`: expected 560, got 600

## croquis-03

Model notes:
- Only the overall 1800 width and 2400 height are written; the 2400 is taken to include a 100 fascia band drawn at the top, and the plinth at the bottom is included in the low units' height.
- The horizontal line crosses the whole run with short doors above and tall doors / open niche below, so the upper row is described as separate units standing on the low units.
- Widths: 1800 − 2×19 = 1762 cannot be shared as 1:2 in round sizes; I used 550 + 1100 with a ~112 filler at the right end (the right edge strip is drawn wider than the left one). It could also be 600 + 1100 with a smaller filler, or no end panels with 600 + 1200 – please check.
- Upper unit height 635 taken from the workshop's 635-high family; the low units get the rest (2300 − 635 = 1665).
- The 1100 units with two leaves are built as two columns with one door each, following the workshop's habit.
- Depth 552 taken from the workshop habits for all units; no side view is given.
- No shelves or hanging rail are drawn behind the doors; 0 shelves assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.1.columns.0.root.elements`, `cabinets.1.columns.1.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`, `cabinets.3.columns.1.root.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 681, got 550
- `cabinets.0.height`: expected 441, got 1665
- `cabinets.0.columns.0.width`: expected 643, got 512
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 1100
- `cabinets.1.height`: expected 1791, got 1665
- `cabinets.1.columns.length`: expected 1, got 2
- `cabinets.1.columns.0.width`: expected 962, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 1673, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 681, got 550
- `cabinets.2.height`: expected 500, got 635
- `cabinets.2.depth`: expected 579, got 552
- `cabinets.2.columns.0.width`: expected 643, got 512
- `cabinets.2.columns.0.sections.0.height`: expected 382, got 517
- `cabinets.2.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 1000, got 1100
- `cabinets.3.height`: expected 500, got 635
- `cabinets.3.depth`: expected 579, got 552
- `cabinets.3.columns.length`: expected 1, got 2
- `cabinets.3.columns.0.width`: expected 962, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 382, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 1, got —

## croquis-04

Model notes:
- Only the overall 2438 × 2400 is written; 2438 − 2×19 end panels = 2400 = four 600 modules.
- The board above the doors crosses the whole run with doors below and open shelves above, so it is read as two rows of units: four low double-door cupboards and four open shelving units on top.
- Height of the low cupboards is not written: taken from the workshop family 882 high × 552 deep (600 wide); the shelving units get the rest, 2400 − 882 = 1518.
- No depth is given; low cupboards 552 (workshop habit), shelving 300 (industry default). For binders (classeurs) a deeper shelving (≈350) or the same depth as the cupboards may be wanted – please check.
- Each shelving unit shows 4 open compartments: read as 3 adjustable shelves; they could also be fixed shelves.
- One adjustable shelf assumed behind each double door.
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
- Only the overall sizes 4388 × 2379 are written; all unit widths are taken as 600 modules (the left tall unit and the double-door base unit drawn as 2 modules = 1200).
- 4388 − 19 left end panel − 4200 of units leaves about 169 mm at the right end, put into the right-hand strip (filler, possibly a 19 end panel + 150 filler).
- Fascia height taken as the 100 default, so the tall units are 2279 high; please check the real fascia height.
- Base and wall unit heights and all depths come from the workshop's families (880 × 559 base, 812 × 279 wall, 559 for tall units); none is written.
- The niche shelves are counted as 2 shelves in one open section; they may be fixed shelves.
- The top doors of the wall units and the two middle tall units have horizontal handles at the bottom: they may be lift-up flaps; the hinge side is guessed.
- The two first base doors have their handles side by side, read as one 1200 unit with a double door; it could also be two 600 units.
- Adjustable shelf counts behind doors are not drawn and are guessed.
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.elements`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.front.kind`, `cabinets.5.columns.0.root.elements`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.6.columns.0.root.elements`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`, `cabinets.7.columns.0.root.elements`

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
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.depth`: expected 552, got 559
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1071
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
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
- Only the overall width 3137 and height 2189 are written; all unit sizes are deduced.
- 3099 mm between the end panels divided by three low units gives 1033, not round: units taken as 1000 wide, with 99 mm of filler at the ends. The upper row 600 + 1800 + 600 matches the same 3000.
- Height of the low units not written: workshop family 500 high × 579 deep used; upper units = 2189 − 500 = 1689.
- The low fronts have one horizontal handle at the top: read as one large drawer each; they could also be flap or lift-up doors.
- Depth of the upper units not given: assumed flush with the low units (579); they may be shallower.
- Number of adjustable shelves behind the tall doors not shown: 3 assumed.
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`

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
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 3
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
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 3

## croquis-08

Model notes:
- Only the overall width 3664 and height 1981 are written. Six doors of the standard 600 module; 3664 − 19 (left end panel) − 3600 leaves 45 mm, assumed to be a filler strip at the right end (drawn as a narrow strip there).
- The two leftmost doors both have their handles on the left edge, read as two single 600 units hinged on the right.
- Doors 3–4 and 5–6 have handles meeting in the middle: read as two 1200 units with a double door (workshop habit for wide two-leaf units). They could also be built as pairs of 600 single-door units.
- The band at the bottom is read as the plinth, included in the 1981 height.
- Depth not given: taken from the workshop's tall-unit family (552).
- Interior fittings (shelves, rails) are not shown; no adjustable shelves assumed.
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
- Only the overall width 1975 (the top board, which overhangs the carcass on both sides) and the overall height 920 are written.
- The top board is taken as 40 thick, so the units are 880 high including the plinth (close to the workshop's 882×552 family).
- The carcass widths are not written: assumed 500 + 500 + 900 = 1900, leaving about 37 mm of overhang on each side of the top. Please check the real unit widths and the overhang.
- The drawer block could also be one 1000 unit with two columns of 3 drawers.
- The niche height is not written. It is drawn smaller than the door section, but equal sharing is used here. Give the clear height if known.
- Depth not given: the workshop's 552 is used.
- One adjustable shelf assumed behind the double door.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.2.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 924, got 500
- `cabinets.0.depth`: expected 600, got 552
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
- `cabinets.1.width`: expected 924, got 500
- `cabinets.1.height`: expected 688, got 880
- `cabinets.1.depth`: expected 600, got 552
- `cabinets.1.columns.0.width`: expected 886, got 462
- `cabinets.1.columns.0.sections.0.height`: expected 570, got 762
- `cabinets.1.columns.0.sections.0.kind`: expected door, got drawers
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.2.width`: expected 924, got 900
- `cabinets.2.height`: expected 196, got 880
- `cabinets.2.depth`: expected 320, got 552
- `cabinets.2.columns.0.width`: expected 886, got 862
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
- `cabinets.2.columns.0.sections.0.height`: expected 78, got —
- `cabinets.2.columns.0.sections.0.kind`: expected open, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —

