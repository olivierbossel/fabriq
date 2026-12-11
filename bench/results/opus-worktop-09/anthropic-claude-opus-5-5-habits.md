# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T23:45:08.151Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %) · 7687 in (0 cached) / 2358 out tokens ≈ $0.09

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-09 | ok | 1 | 24.1 s | 9/45 (20 %) | 13 % | 27 % | 0/4 | 0/31 lines |
| **All** | 1/1 ok | 1 | 24 s | 9/45 (20 %) | 13 % | 27 % | 0/4 (0 %) | 0/1 equal |

## croquis-09

Model notes:
- Only the worktop length 1975 and overall height 920 are written. Unit widths assumed as two equal 900 modules (door unit drawn about twice one drawer column); the remaining 175 is the top board overhang, split equally left and right.
- Worktop thickness 40 (industry default), so the carcasses are 880 high including the plinth (close to the workshop's 882 family).
- Depth not given: taken from the workshop family 882 × 552.
- Drawer unit built as one 900 unit with two columns (middle upright); it could also be two 450 units.
- One adjustable shelf assumed behind the double door; none is drawn.
- Plinth height not written: workshop default.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.0.worktop.thickness`, `cabinets.0.worktop.overhang`, `cabinets.1.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.length`: expected 3, got 2
- `cabinets.0.width`: expected 924, got 900
- `cabinets.0.depth`: expected 600, got 552
- `cabinets.0.base.height`: expected 100, got 80
- `cabinets.0.columns.0.width`: expected 433.5, got 421.5
- `cabinets.0.columns.0.sections.0.height`: expected 746, got 762
- `cabinets.0.columns.0.sections.0.drawers`: expected 4, got 3
- `cabinets.0.columns.1.width`: expected 433.5, got 421.5
- `cabinets.0.columns.1.sections.length`: expected 2, got 1
- `cabinets.0.columns.1.sections.0.height`: expected 566, got —
- `cabinets.0.columns.1.sections.0.kind`: expected door, got —
- `cabinets.0.columns.1.sections.0.door`: expected left, got —
- `cabinets.0.columns.1.sections.0.shelves`: expected 2, got —
- `cabinets.0.columns.1.sections.1.height`: expected 161, got —
- `cabinets.0.columns.1.sections.1.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.1.drawers`: expected 1, got —
- `cabinets.1.width`: expected 924, got 900
- `cabinets.1.height`: expected 688, got 880
- `cabinets.1.depth`: expected 600, got 552
- `cabinets.1.base.height`: expected 100, got 80
- `cabinets.1.columns.0.width`: expected 886, got 862
- `cabinets.1.columns.0.sections.length`: expected 1, got 2
- `cabinets.1.columns.0.sections.0.height`: expected 550, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected double, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.2.width`: expected 924, got —
- `cabinets.2.height`: expected 196, got —
- `cabinets.2.depth`: expected 320, got —
- `cabinets.2.placement.z`: expected 688, got —
- `cabinets.2.columns.length`: expected 1, got —
- `cabinets.2.columns.0.width`: expected 886, got —
- `cabinets.2.columns.0.sections.length`: expected 1, got —
- `cabinets.2.columns.0.sections.0.height`: expected 158, got —
- `cabinets.2.columns.0.sections.0.kind`: expected open, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —

