# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-12T00:31:20.994Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %) · 8239 in (0 cached) / 2275 out tokens ≈ $0.09

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-02 | ok | 1 | 22.2 s | 22/30 (73 %) | 60 % | 87 % | 3/3 | 3/18 lines |
| **All** | 1/1 ok | 1 | 22 s | 22/30 (73 %) | 60 % | 87 % | 3/3 (100 %) | 0/1 equal |

## croquis-02

Model notes:
- Sketch titled 'Bureau' (ref. Berlschy): a 638 tall cupboard and a 1200 x 184 hung desk box with two drawers; 638 + 1200 = 1838 written overall, so no end panels or fillers.
- The tall cupboard door has its handle at its left edge, so it is read as hinged on the right.
- The band under the cupboard door is read as a plinth. Its height is not written, so it is left to the workshop's usual plinth.
- No shelves are drawn behind the cupboard door. 0 is assumed; please confirm how many shelves are wanted.
- The band above the drawers is read as the desk top lying on the box's sides, with a 20 mm front overhang.
- The desk box's height above the floor is not written. About 940 mm to its underside is estimated from the drawing's proportions. A seated desk would normally have its top at about 750, so please check this height.
- Depths are not given: 580 for the cupboard and 600 for the desk are industry defaults.
Marked uncertain: `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.depth`, `cabinets.1.placement.z`, `cabinets.1.overhang.front`

Wrong or missing fields:

- `cabinets.0.width`: expected 600, got 638
- `cabinets.0.depth`: expected 550, got 580
- `cabinets.0.base.kind`: expected feet, got plinth
- `cabinets.0.base.height`: expected 90, got 80
- `cabinets.0.columns.0.width`: expected 562, got 600
- `cabinets.0.columns.0.sections.0.inside`: expected height[width[shelves:4,shelves:4],shelves:0], got —
- `cabinets.1.depth`: expected 560, got 600
- `cabinets.1.placement.z`: expected 870, got 940

