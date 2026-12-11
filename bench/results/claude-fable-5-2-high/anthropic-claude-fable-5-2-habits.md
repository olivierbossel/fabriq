# Drawing intake benchmark: Anthropic · `claude-fable-5-2`

Run 2026-12-11T18:41:15.566Z · engine 0.7.0 · profile atelier-demo v1 · 8 drawings · tolerance max(5 mm, 1 %) · 42718 in (0 cached) / 26049 out tokens ≈ $1.47

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 12.6 s | 17/19 (89 %) | 80 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 16.4 s | 24/25 (96 %) | 92 % | 100 % | 3/3 | 9/20 lines |
| croquis-03 | ok | 1 | 60.1 s | 8/40 (20 %) | 10 % | 30 % | 1/4 | 0/34 lines |
| croquis-04 | ok | 1 | 25.6 s | 24/101 (24 %) | 19 % | 28 % | 8/8 | 8/41 lines |
| croquis-05 | ok | 1 | 52 s | 55/108 (51 %) | 46 % | 55 % | 4/10 | 18/84 lines |
| croquis-06 | ok | 1 | 33.4 s | 31/57 (54 %) | 20 % | 93 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 1 | 22 s | 6/43 (14 %) | 11 % | 17 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 1 | 29.3 s | 5/38 (13 %) | 6 % | 20 % | 0/4 | 0/32 lines |
| **All** | 8/8 ok | 8 | 251 s | 170/431 (39 %) | 30 % | 48 % | 26/42 (62 %) | 0/8 equal |

## croquis-01

Model notes:
- Kitchen island (Ilot cuisine), front view only: overall 1838 wide × 900 high including the worktop.
- Double lines at both ends read as 19 mm end panels: 1838 − 38 = 1800, split into two equal 900 mm drawer units.
- Unit height is not written (only the 900 overall with worktop): taken from the workshop's base-unit family 882 × 552, which leaves 18 mm for the worktop. With a 40 mm worktop it would be 860.
- Depth is not shown (no side view): workshop habit 552.
- Each unit has 3 drawers; the top drawer is drawn shallower than the two below.
- The back of the island and any units on the other side are not drawn.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.0.depth`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.depth`: expected 559, got 552
- `cabinets.1.depth`: expected 559, got 552

## croquis-02

Model notes:
- Tall unit: the 638 width is read as a 600 unit plus a 19 mm end panel on each side (double lines drawn on both sides).
- Tall unit door: handle drawn on the left edge, so hinged on the right. The interior is not shown; 4 shelves assumed.
- The horizontal line at the bottom of the tall unit is read as the plinth, included in the 2040 height.
- Desk: a 1200 box with two drawers side by side (middle upright), 184 high as written. The 184 seems to include the thin top board drawn above; to be checked.
- No side view: depths are taken from the workshop habit (552) and the desk default (600).
Marked uncertain: `cabinets.0.depth`, `cabinets.0.width`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`, `cabinets.1.height`

Wrong or missing fields:

- `cabinets.1.depth`: expected 560, got 600

## croquis-03

Model notes:
- Only the overall sizes are written (1800 × 2400); every unit size is deduced or assumed.
- The horizontal line under the short doors crosses every column, so the run is read as two rows: two floor units and two units standing on them.
- Widths: the left unit is taken as one 600 module. The right unit is taken as 1050 with a filler of about 112 at the right end; it could equally be 1100 with a smaller filler, or 1000 with a larger one.
- Heights: the fascia is taken at the default 100, leaving 2300 for the two rows; the 1750 / 550 split is assumed and should be checked.
- In the left lower unit the two drawers are drawn much lower than the open niche, but no clear heights are written, so the section heights are left out; the software will share the space equally. Please give the drawer height.
- Depth is not shown (front view only); 550 is this workshop's habit for tall units, and the upper units are assumed aligned with it.
- No shelves or hanging rail are drawn behind the doors; shelves are set to 0.
- The right-hand tall doors and the short doors above them are split into two columns with one door each (workshop habit for wide two-leaf units, and a vertical line is drawn between the leaves).
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.elements`, `cabinets.1.columns.1.root.elements`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.columns.0.root.elements`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.3.columns.1.root.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 681, got 600
- `cabinets.0.height`: expected 441, got 1750
- `cabinets.0.columns.0.width`: expected 643, got 562
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 1050
- `cabinets.1.height`: expected 1791, got 1750
- `cabinets.1.columns.length`: expected 1, got 2
- `cabinets.1.columns.0.width`: expected 962, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 1673, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 681, got 600
- `cabinets.2.height`: expected 500, got 550
- `cabinets.2.depth`: expected 579, got 550
- `cabinets.2.columns.0.width`: expected 643, got 562
- `cabinets.2.columns.0.sections.0.height`: expected 382, got 432
- `cabinets.2.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 1000, got 1050
- `cabinets.3.height`: expected 500, got 550
- `cabinets.3.depth`: expected 579, got 550
- `cabinets.3.columns.length`: expected 1, got 2
- `cabinets.3.columns.0.width`: expected 962, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 382, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 1, got —

## croquis-04

Model notes:
- Overall width 2438 − 2×19 end panels = 2400, so four equal units of 600.
- A horizontal line crosses the whole run above the doors (doors below, open niches above): read as two stacked rows, 4 base units with double doors and 4 open shelving units.
- Only the overall height 2400 is written. Base units taken at the workshop habit of 882 (plinth included), upper units 2400 − 882 = 1518. Please check the split.
- No depth on the drawing: 552 (habit for the 882-high family) used for the base units, and the same assumed for the upper units since the end panels run full height.
- The upper shelves are read as fixed shelves, giving 4 open niches per unit. They could also be adjustable.
- One adjustable shelf assumed behind each double door; the drawing does not show the inside.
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

Model notes:
- Only the overall sizes are written: 4388 wide and 2379 high. Everything else is deduced or taken from habits.
- Widths: 4388 − 19 left end panel = 4369 over 7 modules gives 624, not round. I took 600 modules (4200) and put the remaining 169 in the filler strip drawn at the right end.
- Tall units: 2379 − 100 fascia = 2279, plinth included.
- Base unit height (880) and wall unit height (812) and depth (279) are workshop habits, not written. Tall depth 550 and base depth 559 are also habits.
- The short top doors of the two 600 tall units line up with the wall units, so I gave their clear height as 812 − 2×19 = 774. This is deduced from a habit, not written.
- The niche in the second tall unit shows two boards (three openings); I read them as 2 shelves in one open section.
- The top doors and wall unit doors have horizontal handles at the bottom edge. The hinge side is not readable and they may be lift-up flaps; I entered them as left-hinged.
- Shelves behind doors are not drawn; the counts are assumptions.
- The 1200 units with two leaves are entered as one column with a double door, with no middle upright.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.5.width`, `cabinets.6.width`, `cabinets.7.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.1.columns.0.root.split.children.2.size`, `cabinets.2.columns.0.root.split.children.1.size`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.5.columns.0.root.front.kind`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.columns.0.root.front.kind`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.2.elements`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.1.elements`, `cabinets.3.columns.0.root.elements`, `cabinets.4.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.6.columns.0.root.elements`, `cabinets.7.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 8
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
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 674.5
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 674.5
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 774
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1368
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 774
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
- Only two sizes are written: 3137 overall width and 2189 overall height. No depth is given.
- A horizontal line crosses the whole run above the three low fronts, so I read two rows: three low units on the floor, and two door units plus the niche standing on them.
- Low unit widths: (3137 − 2×19) / 3 = 1033 is not round, so I took the 1000 module, with the remaining 99 mm in filler strips at the ends (the end panels are drawn thick).
- Low unit height is not written: I took the workshop's 500 × 579 family, which leaves 2189 − 500 = 1689 for the upper row.
- Upper row widths are not written: 600 for each door unit and 1800 for the niche, adding up to 3000.
- The low fronts have a horizontal handle centred at the top: I read one large drawer each, but they could be flap doors.
- The middle niche is drawn with a mitred frame and is described as one open unit 1800 wide; it may instead be a framed lining around a TV space.
- The shelves behind the tall doors are not drawn; I assumed 3.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.0.columns.0.root.elements.0.count`, `cabinets.1.columns.0.root.elements.0.count`, `cabinets.2.columns.0.root.elements.0.count`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.5.width`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`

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
- Overall 3664 × 1981 written. Six full-height doors drawn alike, a double line (end panel) at the left and a narrow strip (filler) at the right.
- 3664 − 19 = 3645; divided by 6 doors this is 607.5, not round, so the doors are 600 modules and the remaining 45 mm is the filler strip on the right.
- The handles show doors 1 and 2 each with the handle on the left (hinged right), read as two single 600 units. Doors 3+4 and 5+6 have handles meeting, read as two 1200 units with a double door in one column (workshop habit).
- Depth is not drawn: taken from the workshop's tall-unit family (552). The industry default for wardrobes would be 580.
- The interior is not drawn (doors closed): no shelves or interior fittings described.
- The plinth drawn at the bottom is included in the 1981 height.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`, `cabinets.0.columns.0.root.front.kind`, `cabinets.1.columns.0.root.front.kind`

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
- Only two sizes are written: 1975 (worktop width) and 920 (overall height including worktop and plinth).
- The worktop overhangs the carcasses at both ends, so the unit widths cannot be deduced exactly. I took round modules of 450 + 450 + 900 = 1800 plus two 19 mm end panels; the rest is overhang. Please confirm.
- The two drawer stacks are described as two separate 450 units; they could also be built as one 900 unit with two columns.
- Height 882 = 920 minus a 38 mm worktop, which matches the workshop's 882 × 552 base unit family; with a 40 mm worktop it would be 880.
- Depth is not shown (no side view); 552 is taken from the workshop's base unit family.
- The top drawer is drawn taller than the two below, but no sizes are given.
- The niche is drawn lower than the door section, but no heights are written, so the section heights are left to be shared equally.
- No shelf is visible behind the doors; I assumed none.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.2.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 924, got 450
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
- `cabinets.1.width`: expected 924, got 450
- `cabinets.1.height`: expected 688, got 882
- `cabinets.1.depth`: expected 600, got 552
- `cabinets.1.columns.0.width`: expected 886, got 412
- `cabinets.1.columns.0.sections.0.height`: expected 570, got 764
- `cabinets.1.columns.0.sections.0.kind`: expected door, got drawers
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.2.width`: expected 924, got 900
- `cabinets.2.height`: expected 196, got 882
- `cabinets.2.depth`: expected 320, got 552
- `cabinets.2.columns.0.width`: expected 886, got 862
- `cabinets.2.columns.0.sections.length`: expected 1, got 2
- `cabinets.2.columns.0.sections.0.height`: expected 78, got —
- `cabinets.2.columns.0.sections.0.kind`: expected open, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —

