# Drawing intake benchmark: Anthropic · `claude-sonnet-5-5`

Run 2026-12-11T18:44:29.139Z · engine 0.7.0 · profile atelier-demo v1 · 3 drawings · tolerance max(5 mm, 1 %) · 19258 in (7144 cached) / 4030 out tokens ≈ $0.07

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| synthetic-sideboard | ok | 1 | 4.4 s | 20/22 (91 %) | 100 % | 85 % | 3/3 | 12/13 lines |
| synthetic-wall-unit | ok | 1 | 18 s | 1/31 (3 %) | 8 % | 0 % | 0/3 | 1/17 lines |
| synthetic-wardrobe | ok | 1 | 7.7 s | 20/20 (100 %) | 100 % | 100 % | 2/2 | equal |
| **All** | 3/3 ok | 3 | 30 s | 41/73 (56 %) | 62 % | 52 % | 5/8 (63 %) | 1/3 equal |

## synthetic-sideboard

Model notes:
- Door hinge sides deduced from the handle positions and the dashed hinge diagram lines.
- Number of adjustable shelves behind the doors is not shown; assumed 0.
- Clear widths 600/524/600 are written on the drawing.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.2.root.elements`

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got 0

## synthetic-wall-unit

Model notes:
- The line across the whole run at the top of the doors and drawers separates a lower row of units from an upper row of open units, so I described them as six cabinets.
- Widths are 2400 divided by 3 equal modules. No separate end panels were assumed.
- The 80 mm plinth is taken as part of the 2000 height. The lower height 838 = 80 + 19 + 720 + 19 assumes 19 mm boards. The upper height 1162 is 2000 - 838.
- The dashed diamonds on the doors are hinge indications. The dashed horizontal lines in the upper row are read as 2 adjustable shelves per unit.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.3.columns.0.root.elements`, `cabinets.4.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 1, got 6
- `cabinets.0.width`: expected 2400, got 800
- `cabinets.0.height`: expected 2000, got 838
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
- Hinge sides were read from the dashed opening triangles: the left door is hinged on the left, the right door on the right.
- Shelf counts come from the dashed horizontal lines: 4 in the left door, 2 in the upper right door.
- The 600 'clear height' was taken as the height of the drawer section.
- Column widths are not given, so they are left to be shared equally.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.1.root.split.children.1.elements`, `cabinets.0.columns.1.root.split.children.0.size`

Wrong or missing fields:

- none

