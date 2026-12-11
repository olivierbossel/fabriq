# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T18:25:56.674Z · engine 0.7.0 · profile atelier-demo v1 · 3 drawings · tolerance max(5 mm, 1 %) · 19258 in (7144 cached) / 3549 out tokens ≈ $0.13

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| synthetic-sideboard | ok | 1 | 9.1 s | 20/22 (91 %) | 100 % | 85 % | 3/3 | 12/13 lines |
| synthetic-wall-unit | ok | 1 | 17.7 s | 31/31 (100 %) | 100 % | 100 % | 3/3 | equal |
| synthetic-wardrobe | ok | 1 | 9.5 s | 20/20 (100 %) | 100 % | 100 % | 2/2 | equal |
| **All** | 3/3 ok | 3 | 36 s | 71/73 (97 %) | 100 % | 95 % | 8/8 (100 %) | 2/3 equal |

## synthetic-sideboard

Model notes:
- The clear widths 600 + 524 + 600 plus four 19 mm boards add up to the 1800 overall width, so this is one carcass with two inner uprights.
- Hinge sides are taken from the dashed opening lines, which point to the hinge side, and from the handle positions: left door hinged left, right door hinged right.
- The four drawer fronts are drawn equal.
- The doors are drawn closed, so adjustable shelves behind them are not visible; 0 assumed.
Marked uncertain: `cabinets.0.columns.0.root.elements`, `cabinets.0.columns.2.root.elements`

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got 0

## synthetic-wall-unit

Model notes:
- I read this as one carcass, because the uprights are drawn as single boards running the full height. The lower part could instead be a separate sideboard under an open shelving unit.
- The 720 clear height is applied to the lower section of each column, the doors and the drawers.
- The 80 mm plinth is included in the 2000 overall height.
- The dashed horizontal line behind each pair of doors is read as one adjustable shelf.
- The two dashed lines in each open upper section are read as two adjustable shelves.
- Column widths are not written, so they are shared equally.
- No board or decor is named on the drawing, so the workshop defaults apply.
Marked uncertain: `cabinets.0.columns.0.root.split.children.0.elements`, `cabinets.0.columns.2.root.split.children.0.elements`

Wrong or missing fields:

- none

## synthetic-wardrobe

Model notes:
- Height 2200 includes the 80 mm plinth.
- Hinge sides are read from the dashed opening triangles: the left door is hinged on the left and the right door on the right. The handles are on the opposite sides, which confirms this.
- Dashed horizontals are read as adjustable shelves: 4 in the left column and 2 behind the right door.
- Column widths are not written and are left to equal sharing.
- The 600 drawer height is written as a clear height. The upper door section takes the rest of the height.

Wrong or missing fields:

- none

