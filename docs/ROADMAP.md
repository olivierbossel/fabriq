# Roadmap

The work is planned as OpenSpec changes (`openspec/changes/`). Only the next changes are fully specified; later ones get proposed when we reach them, using what we have learnt by then. One commit per integrated feature (task group).

| # | Change | Status | Delivers |
|---|---|---|---|
| 1 | `setup-foundation` | **Planned** | pnpm workspace, Tauri 2 + React + Tailwind shell, test tooling, design context (impeccable) |
| 2 | `add-engine-core` | **Planned** | Furniture description and company profile schemas → **parts list** + hardware + manufacturing rules (Loic's core need) |
| 3 | `add-quote-costing` | **Planned** | Traceable cost lines, market pricing (CHF/EUR, VAT, rounding), immutable quote snapshot, coherence property tests |
| 4 | `add-ai-providers` | Next to propose | Settings for cloud models (Anthropic, OpenAI, Mistral, Google) and local ones (Ollama, LM Studio, llama.cpp); per-task routing; capability checks; keys in the OS keychain |
| 5 | `add-drawing-intake` | To propose | Scanned drawing → vision model → description (validated against the engine schema) → repair loop → "confirm these values" review screen; benchmark on reference drawings |
| 6 | `add-3d-preview` | To propose | Part layout (positions) + react-three-fiber viewer generated from the parts list |
| 7 | `add-project-storage` | To propose | Local projects, designs and quotes (SQLite); quote history |
| 8 | `add-profile-management` | To propose | UI for machines, boards, edge bands, hardware, construction standards, pricing, markets; profile versioning |
| 9 | `add-cutlist-export` | To propose | Cut list CSV/Excel, quote PDF with Swiss QR-bill |
| 10 | `add-document-ingestion` | To propose | Drop quotes, drawings and price lists → AI extraction → review → profile data and calibration set |
| 11 | `add-cad-export` | To propose | STEP (OpenCascade), DXF per panel, glTF |
| 12 | `add-nesting` | To propose | Real sheet optimisation (PackingSolver), exact material cost |
| 13 | `add-calibration` | To propose | Re-price historical jobs, compare with actual costs, track the gap |
| 14 | `add-machine-exporters` | To propose | Homag MPR, Biesse CIX… validated on a partner's machines |

## Inputs needed from Loic (before change 5 and calibration)
- 10–20 scanned drawings, each with the parts list actually produced from it.
- Construction standards: board thicknesses, joints, back type, door gaps, plinth, hardware brands.
- How quotes are calculated today (sheet, software, rates), plus a few past quotes with their actual cost if available.
