# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T22:58:31.242Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %) · 7340 in (0 cached) / 6203 out tokens ≈ $0.16

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 1 | 55.3 s | 60/136 (44 %) | 27 % | 61 % | 5/10 | 0/83 lines |
| **All** | 1/1 ok | 1 | 55 s | 60/136 (44 %) | 27 % | 61 % | 5/10 (50 %) | 0/1 equal |

## croquis-05

Model notes:
- Only the overall sizes 4388 × 2379 are written; all unit widths deduced as 600 modules (the left larder as 2 modules), the rest of the width (169) put in the right-end filler of base and wall units.
- No end panel seen at the right end; if there is one (19), the right fillers become 150.
- Fascia height taken as 100 (default), giving tall units 2279.
- Wall units and base units take the workshop's families (812 × 279 and 880 × 559); plinth assumed 150.
- Upper doors of the tall units and the wall unit doors drawn with a horizontal handle at the bottom: read as lift-up flaps.
- The open niche in the second tall unit is read as one open section with 2 shelves; the boards may be fixed.
- Adjustable shelf counts behind doors are not drawn and are assumed.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.fascia.height`, `cabinets.1.fascia.height`, `cabinets.2.fascia.height`, `cabinets.5.fascia.height`, `cabinets.6.fascia.height`, `cabinets.7.fascia.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.5.depth`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.5.placement.z`, `cabinets.6.placement.z`, `cabinets.7.placement.z`, `cabinets.0.base.height`, `cabinets.1.base.height`, `cabinets.2.base.height`, `cabinets.3.base.height`, `cabinets.4.base.height`, `cabinets.4.fillers.right`, `cabinets.7.fillers.right`, `cabinets.1.columns.0.root.split.children.2.size`, `cabinets.2.columns.0.root.split.children.0.size`, `cabinets.2.columns.0.root.split.children.1.size`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.1.elements`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.3.columns.0.root.elements`, `cabinets.4.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`, `cabinets.6.columns.0.root.elements`, `cabinets.7.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 8
- `cabinets.0.depth`: expected 552, got 559
- `cabinets.0.fascia`: expected 110, got 100
- `cabinets.0.base.height`: expected 120, got 150
- `cabinets.0.columns.length`: expected 2, got 1
- `cabinets.0.columns.0.width`: expected 571.5, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 2121, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected left, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 6, got —
- `cabinets.0.columns.1.width`: expected 571.5, got —
- `cabinets.0.columns.1.sections.length`: expected 1, got —
- `cabinets.0.columns.1.sections.0.height`: expected 2121, got —
- `cabinets.0.columns.1.sections.0.kind`: expected door, got —
- `cabinets.0.columns.1.sections.0.door`: expected right, got —
- `cabinets.0.columns.1.sections.0.shelves`: expected 6, got —
- `cabinets.1.depth`: expected 552, got 559
- `cabinets.1.fascia`: expected 110, got 100
- `cabinets.1.base.height`: expected 120, got 150
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 639.5
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 639.5
- `cabinets.1.columns.0.sections.2.height`: expected 616, got 774
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.depth`: expected 552, got 559
- `cabinets.2.fascia`: expected 110, got 100
- `cabinets.2.base.height`: expected 120, got 150
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1298
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 597, got 774
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 600, got 1200
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.base.height`: expected 120, got 150
- `cabinets.3.columns.0.width`: expected 562, got 1162
- `cabinets.3.columns.0.sections.0.height`: expected 724, got 692
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.base.height`: expected 120, got 150
- `cabinets.4.columns.0.sections.0.height`: expected 724, got 692
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 812
- `cabinets.5.depth`: expected 552, got 279
- `cabinets.5.fillers.right`: expected 100, got 0
- `cabinets.5.base.kind`: expected plinth, got none
- `cabinets.5.base.height`: expected 120, got 0
- `cabinets.5.columns.0.sections.0.height`: expected 724, got 774
- `cabinets.5.columns.0.sections.0.door`: expected right, got lift_up
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 812
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.placement.z`: expected 1644, got 1467
- `cabinets.6.fascia`: expected 110, got 100
- `cabinets.6.columns.0.sections.0.height`: expected 597, got 774
- `cabinets.7.height`: expected 635, got 812
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.placement.z`: expected 1644, got 1467
- `cabinets.7.fascia`: expected 110, got 100
- `cabinets.7.columns.0.sections.0.height`: expected 597, got 774
- `cabinets.8.width`: expected 600, got —
- `cabinets.8.height`: expected 635, got —
- `cabinets.8.depth`: expected 320, got —
- `cabinets.8.placement.z`: expected 1644, got —
- `cabinets.8.fascia`: expected 110, got —
- `cabinets.8.fillers.right`: expected 100, got —
- `cabinets.8.columns.length`: expected 1, got —
- `cabinets.8.columns.0.width`: expected 562, got —
- `cabinets.8.columns.0.sections.length`: expected 1, got —
- `cabinets.8.columns.0.sections.0.height`: expected 597, got —
- `cabinets.8.columns.0.sections.0.kind`: expected door, got —
- `cabinets.8.columns.0.sections.0.door`: expected lift_up, got —
- `cabinets.8.columns.0.sections.0.handle`: expected horizontal, got —
- `cabinets.8.columns.0.sections.0.shelves`: expected 1, got —

