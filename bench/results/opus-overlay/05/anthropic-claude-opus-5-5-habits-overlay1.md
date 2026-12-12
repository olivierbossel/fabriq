# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-12T00:19:24.340Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %) · 18916 in (8059 cached) / 12796 out tokens ≈ $0.31

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 2 | 118.5 s | 77/136 (57 %) | 34 % | 78 % | 7/10 | 0/83 lines |
| **All** | 1/1 ok | 2 | 119 s | 77/136 (57 %) | 34 % | 78 % | 7/10 (70 %) | 0/1 equal |

## croquis-05

Model notes:
- The units of the previous reading followed the pencil. The red ran short on the right only because the frame was too narrow, so only the frame is corrected.
- Only 4388 (overall width) and 2379 (overall height) are written. The units are taken as 600 modules, with a 1200 double-door tall unit; the rest of the width (169) is a filler at the right end, under and beside the wall units.
- The filler looks a little narrower than 169 on the sketch. The tall double-door unit could be wider (1250) with a smaller filler. Please check on site.
- Fascia 100 and plinth 150 are defaults. The wall units' underside lines up with the split in the tall units (1559 from the floor).
Marked uncertain: `cabinets.0.width`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.split.children.0.size`, `cabinets.1.columns.0.root.split.children.1.size`, `cabinets.2.columns.0.root.split.children.0.size`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.worktop.thickness`, `cabinets.3.worktop.overhang`, `cabinets.5.fillers.right`, `cabinets.6.depth`, `cabinets.6.height`, `cabinets.8.fillers.right`, `cabinets.0.fascia.height`, `cabinets.0.base.height`

Wrong or missing fields:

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
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 580
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 791
- `cabinets.1.columns.0.sections.2.height`: expected 616, got 682
- `cabinets.2.depth`: expected 552, got 559
- `cabinets.2.fascia`: expected 110, got 100
- `cabinets.2.base.height`: expected 120, got 150
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1390
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 597, got 682
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.base.height`: expected 120, got 150
- `cabinets.3.columns.0.sections.0.height`: expected 724, got 692
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.base.height`: expected 120, got 150
- `cabinets.4.columns.0.sections.0.height`: expected 724, got 692
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.depth`: expected 552, got 559
- `cabinets.5.fillers.right`: expected 100, got 169
- `cabinets.5.base.height`: expected 120, got 150
- `cabinets.5.columns.0.sections.0.height`: expected 724, got 692
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.placement.z`: expected 1644, got 1559
- `cabinets.6.fascia`: expected 110, got 100
- `cabinets.6.columns.0.sections.0.height`: expected 597, got 682
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.placement.z`: expected 1644, got 1559
- `cabinets.7.fascia`: expected 110, got 100
- `cabinets.7.columns.0.sections.0.height`: expected 597, got 682
- `cabinets.8.height`: expected 635, got 720
- `cabinets.8.depth`: expected 320, got 279
- `cabinets.8.placement.z`: expected 1644, got 1559
- `cabinets.8.fascia`: expected 110, got 100
- `cabinets.8.fillers.right`: expected 100, got 169
- `cabinets.8.columns.0.sections.0.height`: expected 597, got 682

