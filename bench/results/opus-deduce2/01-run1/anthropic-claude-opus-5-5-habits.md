# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:52:10.534Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 2 | 18.8 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| **All** | 1/1 ok | 2 | 19 s | 13/19 (68 %) | 40 % | 100 % | 2/2 (100 %) | 0/1 equal |

## croquis-01

Model notes:
- Kitchen island 'Ilot cuisine' (ref. Aebischer): the 1838 overall width includes two 19 mm end panels, which leaves two 900 mm drawer units.
- The 900 overall height includes the worktop. Its thickness is not written, so the 40 mm default is assumed, making the units 860 high including the plinth.
- The drawers are drawn unequal: the top drawer is shallower than the two lower ones. Drawer front heights are not written.
- A recessed plinth is drawn at the bottom and is included in the unit height.
- The depth is not written; the workshop habit of 552 mm for low kitchen units is assumed.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.0.depth`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.height`: expected 880, got 860
- `cabinets.0.depth`: expected 559, got 552
- `cabinets.0.columns.0.sections.0.height`: expected 762, got 742
- `cabinets.1.height`: expected 880, got 860
- `cabinets.1.depth`: expected 559, got 552
- `cabinets.1.columns.0.sections.0.height`: expected 762, got 742

