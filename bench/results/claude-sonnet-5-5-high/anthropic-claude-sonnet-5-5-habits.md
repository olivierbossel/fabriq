# Drawing intake benchmark: Anthropic · `claude-sonnet-5-5`

Run 2026-12-11T18:39:34.030Z · engine 0.7.0 · profile atelier-demo v1 · 8 drawings · tolerance max(5 mm, 1 %) · 42718 in (0 cached) / 20290 out tokens ≈ $0.31

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 7.8 s | 15/19 (79 %) | 60 % | 100 % | 2/2 | 6/20 lines |
| croquis-02 | ok | 1 | 4.7 s | 20/25 (80 %) | 67 % | 92 % | 3/3 | 5/20 lines |
| croquis-03 | ok | 1 | 25.8 s | 19/40 (48 %) | 30 % | 65 % | 1/4 | 0/34 lines |
| croquis-04 | ok | 1 | 17.7 s | 24/101 (24 %) | 19 % | 28 % | 8/8 | 8/41 lines |
| croquis-05 | ok | 1 | 37.6 s | 51/108 (47 %) | 38 % | 55 % | 4/10 | 18/84 lines |
| croquis-06 | ok | 1 | 24 s | 28/57 (49 %) | 20 % | 81 % | 6/6 | 0/54 lines |
| croquis-08 | ok | 1 | 19.6 s | 6/43 (14 %) | 11 % | 17 % | 2/5 | 0/28 lines |
| croquis-09 | ok | 1 | 12.7 s | 6/38 (16 %) | 11 % | 20 % | 0/4 | 0/32 lines |
| **All** | 8/8 ok | 8 | 150 s | 169/431 (39 %) | 28 % | 49 % | 26/42 (62 %) | 0/8 equal |

## croquis-01

Model notes:
- The overall height of 900 is assumed to include a 40 mm worktop and the plinth.
- The 1838 width is assumed to include two 19 mm end panels, leaving 1800 and two equal units of 900.
- Depth is not given, so the kitchen base default is used.
- The top drawer is drawn shallower than the other two, but the drawer count is the same, so the fronts are left to the software.
Marked uncertain: `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.0.height`, `cabinets.1.height`

Wrong or missing fields:

- `cabinets.0.height`: expected 880, got 860
- `cabinets.0.columns.0.sections.0.height`: expected 762, got 742
- `cabinets.1.height`: expected 880, got 860
- `cabinets.1.columns.0.sections.0.height`: expected 762, got 742

## croquis-02

Model notes:
- The 1838 overall width equals 638 + 1200, so no end panels were subtracted.
- The tall unit's door hinge side is assumed: the handle is on the left, so the door is hinged on the right.
- The number of shelves in the tall unit is assumed.
- The depths are industry defaults, because no side view is given.
- The 184 mm drawer box is read as two side-by-side drawers, each with its own column. A floor-to-desk support is not drawn, so the desk is assumed to be fixed to the tall unit.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.0.root.front.kind`, `cabinets.1.depth`, `cabinets.1.columns.0.root.elements.0.count`, `cabinets.1.columns.1.root.elements.0.count`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 580
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 2
- `cabinets.1.depth`: expected 560, got 600

## croquis-03

Model notes:
- Only the overall 1800 × 2400 is written; all other sizes are deduced or assumed.
- The horizontal line at the top crosses the whole run, so the upper row is described as separate cabinets standing on the lower row.
- The left middle area has no handles; read as an open niche above the drawers, but it could be a door or a mirror.
- The split between the lower and upper rows (1800 / 500) is a guess; the 100 mm fascia is the default.
- Unit widths 600/600/550 are assumed; the real widths and the filler at the right end should be checked.
- The number of adjustable shelves is not shown; one per door section is assumed.
Marked uncertain: `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.columns.0.root.split.children.1`, `cabinets.0.columns.0.root.split.children.0.elements.0.count`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.elements`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.columns.0.root.elements`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.elements`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 4, got 6
- `cabinets.0.width`: expected 681, got 600
- `cabinets.0.height`: expected 441, got 1800
- `cabinets.0.depth`: expected 550, got 580
- `cabinets.0.columns.0.width`: expected 643, got 562
- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 323, got —
- `cabinets.0.columns.0.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.0.sections.0.drawers`: expected 2, got —
- `cabinets.1.width`: expected 1000, got 600
- `cabinets.1.depth`: expected 550, got 580
- `cabinets.1.columns.0.width`: expected 962, got 562
- `cabinets.1.columns.0.sections.0.door`: expected double, got left
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.2.width`: expected 681, got 550
- `cabinets.2.height`: expected 500, got 1800
- `cabinets.2.columns.0.width`: expected 643, got 512
- `cabinets.2.columns.0.sections.0.height`: expected 382, got 1682
- `cabinets.2.columns.0.sections.0.door`: expected double, got right
- `cabinets.3.width`: expected 1000, got 600
- `cabinets.3.columns.0.width`: expected 962, got 562

## croquis-04

Model notes:
- Sketch title: 'Armoire rangement (classeur) au bureau' — storage cabinet for binders in an office.
- Only the overall size 2438 × 2400 is written; no depth or inner heights given.
- The full-width horizontal line above the doors splits the run into a base row and an upper row, so the upper row is described as separate cabinets.
- Base height 900 / upper 1500 is an assumption; the split is not written.
- Four equal 600 modules are deduced: (2438 − 2×19) / 4 = 600.
- The 4 open compartments above the doors are read from the sketch; adjustable shelves in the doors are assumed (1 per base unit).
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 5, got 8
- `cabinets.0.height`: expected 812, got 900
- `cabinets.0.depth`: expected 279, got 550
- `cabinets.0.columns.0.sections.0.height`: expected 694, got 782
- `cabinets.0.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.height`: expected 812, got 900
- `cabinets.1.depth`: expected 279, got 550
- `cabinets.1.columns.0.sections.0.height`: expected 694, got 782
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.2.height`: expected 812, got 900
- `cabinets.2.depth`: expected 279, got 550
- `cabinets.2.columns.0.sections.0.height`: expected 694, got 782
- `cabinets.2.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.3.height`: expected 812, got 900
- `cabinets.3.depth`: expected 279, got 550
- `cabinets.3.columns.0.sections.0.height`: expected 694, got 782
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.width`: expected 2438, got 600
- `cabinets.4.height`: expected 1588, got 1500
- `cabinets.4.depth`: expected 300, got 350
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
- Unit widths are not written; I took the standard 600 module and 1200 for double-door units, and the remaining ~150 mm is a filler strip at the right end.
- The 2379 overall height is assumed to include a 100 mm fascia and the plinth.
- Heights and depths of the wall and base units are not written, so they come from the workshop habit or the industry default.
- The upper doors in c2 and c3 and all the wall doors have horizontal handles. They may be flaps; I modelled them as hinged doors, and the hinge sides are guesses.
- Shelf counts are guesses; the open niche in c2 shows 2 shelf lines.
- The fixed shelf line at about 437 in c2 and c3 is read as a split between the upper door and the lower sections. The door heights are shared equally.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.width`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.depth`, `cabinets.2.columns.0.root.split.children.0.front.kind`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.elements`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.front.kind`, `cabinets.5.columns.0.root.elements`, `cabinets.6.width`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.6.columns.0.root.elements`, `cabinets.7.width`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`, `cabinets.7.columns.0.root.elements`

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
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 707.7
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 707.7
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 707.6
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1071
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 1071
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 600, got 1200
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 560
- `cabinets.3.columns.0.width`: expected 562, got 1162
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 560
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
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
- Only the overall width 3137 and height 2189 are written; all other sizes are deduced or assumed.
- The height of the lower row (700) is a guess, so the upper height 1489 is a guess too.
- The three lower fronts have horizontal handles at the top, so I read them as one drawer each; they could be flap or hinged doors.
- The central framed niche may be a TV recess or a wall opening rather than units; I described it as two open 900 units.
- The remaining ≈ 99 mm of width is assumed to be filler strips.
- Shelf counts in the tall units are assumed.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.6.depth`, `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.4.width`, `cabinets.5.width`, `cabinets.6.width`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.0.columns.0.root.elements.0.count`, `cabinets.1.columns.0.root.elements.0.count`, `cabinets.2.columns.0.root.elements.0.count`, `cabinets.3.columns.0.root.elements`, `cabinets.6.columns.0.root.elements`, `cabinets.4.columns.0.root`, `cabinets.5.columns.0.root`

Wrong or missing fields:

- `cabinets.length`: expected 6, got 7
- `cabinets.0.height`: expected 392, got 700
- `cabinets.0.depth`: expected 559, got 550
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 582
- `cabinets.1.height`: expected 392, got 700
- `cabinets.1.depth`: expected 559, got 550
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 582
- `cabinets.2.height`: expected 392, got 700
- `cabinets.2.depth`: expected 559, got 550
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 582
- `cabinets.3.width`: expected 442, got 600
- `cabinets.3.height`: expected 1797, got 1489
- `cabinets.3.depth`: expected 559, got 550
- `cabinets.3.columns.0.width`: expected 404, got 562
- `cabinets.3.columns.0.sections.0.height`: expected 1679, got 1371
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 3
- `cabinets.4.width`: expected 2106, got 900
- `cabinets.4.height`: expected 1797, got 1489
- `cabinets.4.depth`: expected 600, got 550
- `cabinets.4.columns.0.width`: expected 2068, got 862
- `cabinets.4.columns.0.sections.0.height`: expected 1679, got 1371
- `cabinets.5.width`: expected 441, got 900
- `cabinets.5.height`: expected 1797, got 1489
- `cabinets.5.depth`: expected 559, got 550
- `cabinets.5.columns.0.width`: expected 403, got 862
- `cabinets.5.columns.0.sections.0.height`: expected 1679, got 1371
- `cabinets.5.columns.0.sections.0.kind`: expected door, got open
- `cabinets.5.columns.0.sections.0.door`: expected right, got —
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 0

## croquis-08

Model notes:
- Only the overall size 3664 × 1981 is written; the unit widths are deduced as round modules: 3664 − 2×19 = 3626, units 600+600+1200+1200 = 3600, remainder about 26 mm in a filler strip at the right end.
- The right-hand strip could also be a second end panel; widths could differ if so.
- The interior is not drawn: no shelves assumed, and depth is the wardrobe default.
- Hinge sides are deduced from the handle positions: handles on the left edge mean hinged on the right.
- The drawing is not to scale; the unit split follows the full-height vertical lines and the handle pairs.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.3.width`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.elements`, `cabinets.2.columns.0.root.elements`, `cabinets.3.columns.0.root.elements`, `cabinets.0.columns.0.root.front.kind`, `cabinets.1.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 4
- `cabinets.0.height`: expected 1941, got 1981
- `cabinets.0.depth`: expected 570, got 580
- `cabinets.0.columns.0.width`: expected 568, got 562
- `cabinets.0.columns.0.sections.0.height`: expected 1823, got 1863
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got 0
- `cabinets.1.width`: expected 1193, got 600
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
- `cabinets.2.height`: expected 1941, got 1981
- `cabinets.2.depth`: expected 570, got 580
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
- Only the overall width 1975 (worktop included) and the overall height 920 are written.
- The split between the drawer unit and the door/niche unit is assumed: 1200 + 700, the rest is end panels and worktop overhang.
- Overall height 920 is assumed to include the 40 mm worktop and the plinth.
- Depth is taken from the workshop's habit for this height (552).
- The niche above the doors is assumed to have no adjustable shelf.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.1.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 2
- `cabinets.0.width`: expected 924, got 1200
- `cabinets.0.depth`: expected 600, got 552
- `cabinets.0.columns.0.width`: expected 433.5, got 571.5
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
- `cabinets.1.width`: expected 924, got 700
- `cabinets.1.height`: expected 688, got 880
- `cabinets.1.depth`: expected 600, got 552
- `cabinets.1.columns.0.width`: expected 886, got 662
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

