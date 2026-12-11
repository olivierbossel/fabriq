# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T22:40:29.636Z · engine 0.7.0 · profile atelier-demo v1 · 3 drawings · tolerance max(5 mm, 1 %) · 22315 in (9182 cached) / 3542 out tokens ≈ $0.14

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| synthetic-sideboard | ok | 1 | 11.8 s | 20/22 (91 %) | 100 % | 85 % | 3/3 | 12/13 lines |
| synthetic-wall-unit | ok | 1 | 16.8 s | 31/31 (100 %) | 100 % | 100 % | 3/3 | equal |
| synthetic-wardrobe | ok | 1 | 7 s | 20/20 (100 %) | 100 % | 100 % | 2/2 | equal |
| **All** | 3/3 ok | 3 | 36 s | 71/73 (97 %) | 100 % | 95 % | 8/8 (100 %) | 2/3 equal |

## synthetic-sideboard

Model notes:
- Overall height 850 includes the 80 mm plinth, as the dimension chain shows.
- Left door hinged on the left and right door hinged on the right: the opening symbols point to the outer sides and the handles are near the middle drawer column.
- Drawer handles are drawn as horizontal lines near the top of each drawer front; the four drawer fronts are drawn equal.
- No adjustable shelves are drawn behind the doors, so 0 is given.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.2.root.elements`

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got 0

## synthetic-wall-unit

Model notes:
- Read as one carcass with three columns. The uprights are drawn as single boards running the full height, not as two side panels next to each other.
- The horizontal board at 720 clear above the bottom is read as a fixed shelf in each column. It is not read as a split into two stacked rows of units.
- The 80 plinth is included in the 2000 height.
- Column widths are not written, so they are left equal.
- The upper open sections take the remaining height above the 720 lower sections.
- The dashed lines are read as adjustable shelves: 2 in each open upper section and 1 behind each pair of lower doors.
- The drawer handles are drawn horizontal near the top of each front. The door handles are vertical in the middle (the default).
Marked uncertain: `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.0.columns.2.root.split.children.0.elements`

Wrong or missing fields:

- none

## synthetic-wardrobe

Model notes:
- The hinge sides are read from the dashed swing lines and the handle positions. The left door is hinged on the left and the right door on the right.
- The left column has 4 adjustable shelves and the upper right door section has 2, both drawn dashed.
- Column widths are not written, so they are shared equally.
- The 80 mm plinth is included in the 2200 height.
- The drawer handles are drawn as horizontal lines in the middle of the drawer fronts.

Wrong or missing fields:

- none

