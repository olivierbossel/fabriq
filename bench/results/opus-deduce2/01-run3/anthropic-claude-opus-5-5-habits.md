# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:53:39.452Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-01 | ok | 1 | 10.2 s | 13/19 (68 %) | 40 % | 100 % | 2/2 | 6/20 lines |
| **All** | 1/1 ok | 1 | 10 s | 13/19 (68 %) | 40 % | 100 % | 2/2 (100 %) | 0/1 equal |

## croquis-01

Model notes:
- Island 1838 × 900 written; split at the central full-height line into two 900 units after removing two 19 mm end panels.
- Worktop thickness not written: 40 mm assumed, so units are 860 high including the plinth.
- Depth not written: workshop habit 552 used for low kitchen units.
- Drawers are drawn unequal: a shallow top drawer and two deeper ones below; the schema gives equal fronts, please adjust front heights if needed.
- Ref: Aebischer, 'Cuisine inspiration', sketch 1.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.0.depth`, `cabinets.1.depth`

Wrong or missing fields:

- `cabinets.0.height`: expected 880, got 860
- `cabinets.0.depth`: expected 559, got 552
- `cabinets.0.columns.0.sections.0.height`: expected 762, got 742
- `cabinets.1.height`: expected 880, got 860
- `cabinets.1.depth`: expected 559, got 552
- `cabinets.1.columns.0.sections.0.height`: expected 762, got 742

