# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-12T00:10:09.079Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %) · 8101 in (0 cached) / 5634 out tokens ≈ $0.15

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-03 | ok | 1 | 55.2 s | 13/51 (25 %) | 7 % | 48 % | 2/4 | 0/39 lines |
| **All** | 1/1 ok | 1 | 55 s | 13/51 (25 %) | 7 % | 48 % | 2/4 (50 %) | 0/1 equal |

## croquis-03

Model notes:
- Entrance unit (titled 'Entrée'): only the overall 1800 × 2400 is written; all other sizes are estimated from the proportions.
- The tall empty area between the drawer unit and the upper left unit is treated as free space (coats/bench), not as a cabinet.
- The horizontal line under the upper doors crosses the whole run, so the upper doors are separate units standing on/hung above the lower ones.
- Widths: 1800 − 19 left end panel = 1781; the left part is about half the right part, taken as round modules 550 and 1100, the 131 rest is the narrow strip drawn at the right end (filler). Check whether a 19 mm end panel is also wanted on the right.
- The 1100 double-door units are built as two columns with one door each (workshop habit); the drawing does not show a middle upright.
- Depths are not given: the workshop habit 552 is used for all units with flush fronts; the drawer unit (bench) may be shallower.
- Shelf counts behind the doors are not drawn: 4 adjustable shelves assumed per tall column, none in the upper units.
- Handles of the upper doors are drawn vertical near the bottom edge.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.base.height`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.base.height`, `cabinets.1.fillers.right`, `cabinets.1.columns.0.root.elements`, `cabinets.1.columns.1.root.elements`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.placement.z`, `cabinets.2.fascia.height`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.placement.z`, `cabinets.3.fillers.right`, `cabinets.3.fascia.height`

Wrong or missing fields:

- `cabinets.0.width`: expected 681, got 550
- `cabinets.0.height`: expected 441, got 630
- `cabinets.0.base.height`: expected 90, got 140
- `cabinets.0.columns.0.width`: expected 643, got 512
- `cabinets.0.columns.0.sections.0.height`: expected 313, got 452
- `cabinets.1.width`: expected 1000, got 1100
- `cabinets.1.height`: expected 1791, got 1710
- `cabinets.1.fillers.right`: expected 100, got 131
- `cabinets.1.base.height`: expected 90, got 140
- `cabinets.1.columns.length`: expected 1, got 2
- `cabinets.1.columns.0.width`: expected 962, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 1663, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.inside`: expected height[drawers:2,shelves:2], got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.2.width`: expected 681, got 550
- `cabinets.2.height`: expected 500, got 530
- `cabinets.2.depth`: expected 579, got 552
- `cabinets.2.placement.z`: expected 1810, got 1710
- `cabinets.2.fascia`: expected 100, got 160
- `cabinets.2.columns.0.width`: expected 643, got 512
- `cabinets.2.columns.0.sections.0.height`: expected 462, got 492
- `cabinets.2.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 1000, got 1100
- `cabinets.3.height`: expected 500, got 530
- `cabinets.3.depth`: expected 579, got 552
- `cabinets.3.placement.z`: expected 1810, got 1710
- `cabinets.3.fascia`: expected 100, got 160
- `cabinets.3.fillers.right`: expected 100, got 131
- `cabinets.3.columns.length`: expected 1, got 2
- `cabinets.3.columns.0.width`: expected 962, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 462, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 1, got —

