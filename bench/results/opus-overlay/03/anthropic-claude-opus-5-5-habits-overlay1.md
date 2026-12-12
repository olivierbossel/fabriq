# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-12T00:17:25.564Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %) · 18481 in (8067 cached) / 8528 out tokens ≈ $0.22

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-03 | ok | 2 | 79.6 s | 16/51 (31 %) | 14 % | 52 % | 2/4 | 0/39 lines |
| **All** | 1/1 ok | 2 | 80 s | 16/51 (31 %) | 14 % | 52 % | 2/4 (50 %) | 0/1 equal |

## croquis-03

Model notes:
- The red overlay follows the pencil unit by unit, so the previous reading is kept.
- Only 1800 and 2400 are written. The unit widths, the fascia, the plinth, the top unit height and the drawer unit height are estimated from the proportions.
- The tall area between the drawer unit and the left top unit has nothing drawn in it. It is read as an open coat niche, not a cabinet.
- The right strip is read as a 100 mm filler beside the wardrobe and its top unit.
- No depth is given. The habit depth of 550 is used for all units, the top units included, since they line up over the wardrobe.
- The shelf counts behind the doors are not drawn and are assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.base.height`, `cabinets.1.depth`, `cabinets.1.base.height`, `cabinets.1.fillers.right`, `cabinets.1.columns.0.root.elements`, `cabinets.1.columns.1.root.elements`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.fascia.height`, `cabinets.2.columns.0.root.elements`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.fascia.height`, `cabinets.3.fillers.right`, `cabinets.3.columns.0.root.elements`, `cabinets.3.columns.1.root.elements`

Wrong or missing fields:

- `cabinets.0.width`: expected 681, got 600
- `cabinets.0.height`: expected 441, got 630
- `cabinets.0.base.height`: expected 90, got 140
- `cabinets.0.columns.0.width`: expected 643, got 562
- `cabinets.0.columns.0.sections.0.height`: expected 313, got 452
- `cabinets.1.width`: expected 1000, got 1100
- `cabinets.1.height`: expected 1791, got 1700
- `cabinets.1.base.height`: expected 90, got 140
- `cabinets.1.columns.length`: expected 1, got 2
- `cabinets.1.columns.0.width`: expected 962, got —
- `cabinets.1.columns.0.sections.length`: expected 1, got —
- `cabinets.1.columns.0.sections.0.height`: expected 1663, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.inside`: expected height[drawers:2,shelves:2], got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.2.width`: expected 681, got 600
- `cabinets.2.height`: expected 500, got 540
- `cabinets.2.depth`: expected 579, got 550
- `cabinets.2.placement.z`: expected 1810, got 1700
- `cabinets.2.fascia`: expected 100, got 160
- `cabinets.2.columns.0.width`: expected 643, got 562
- `cabinets.2.columns.0.sections.0.height`: expected 462, got 502
- `cabinets.3.width`: expected 1000, got 1100
- `cabinets.3.height`: expected 500, got 540
- `cabinets.3.depth`: expected 579, got 550
- `cabinets.3.placement.z`: expected 1810, got 1700
- `cabinets.3.fascia`: expected 100, got 160
- `cabinets.3.columns.length`: expected 1, got 2
- `cabinets.3.columns.0.width`: expected 962, got —
- `cabinets.3.columns.0.sections.length`: expected 1, got —
- `cabinets.3.columns.0.sections.0.height`: expected 462, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected double, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 1, got —

