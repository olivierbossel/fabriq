# Roadmap

The work is planned as OpenSpec changes (`openspec/changes/`). Only the next changes are fully specified; later ones get proposed when we reach them, using what we have learnt by then. One commit per integrated feature (task group).

| # | Change | Status | Delivers |
|---|---|---|---|
| 1 | `setup-foundation` | **Done** | pnpm workspace, Tauri 2 + React + Tailwind shell, test tooling, design context (impeccable) |
| 2 | `add-engine-core` | **Done** | Furniture description and company profile schemas → **parts list** + hardware + manufacturing rules (Loic's core need) |
| 3 | `add-quote-costing` | **Done** | Traceable cost lines, market pricing (CHF/EUR, VAT, rounding), immutable quote snapshot, coherence property tests |
| 4 | `add-ai-providers` | **Done** | Settings for cloud models (Anthropic, OpenAI, Mistral, Google) and local ones (Ollama, LM Studio, llama.cpp); per-task routing; capability checks; keys in the OS keychain |
| 5 | `add-design-editor` | **Done** | Design editor on the project screen: cabinets, columns and sections with every schema field, board choices from the profile, live parts/checks/price, field-level validation, selection from the drawing, autosave and undo |
| 6 | `add-drawing-intake` | **Done** | Scanned drawing → vision model → description (validated against the engine schema) → repair loop → "confirm these values" review screen; benchmark on reference drawings |
| 7 | `add-3d-preview` | **Done** | Part layout (positions) + react-three-fiber viewer generated from the parts list: 2D/3D switch on the drawing sheet, decor colours, hide fronts, exploded view, hover link with the parts list |
| 8 | `add-project-storage` | **Done** | Local projects, designs and quotes (SQLite); quote history |
| 9 | `redesign-ui-shadcn` | **Done** | shadcn/ui components; floating-panel layout (sidebar with the projects tree, top bar, canvas on a grid with floating controls, inspector with Parts / Design / Checks / Quotes tabs); command palette; light, dark and system themes |
| 10 | `add-profile-management` | **Done** | UI for machines, boards, edge bands, hardware, construction standards, pricing, markets; profile versioning |
| 11 | `add-cutlist-export` | **Done** | Cut list CSV/Excel, quote PDF with Swiss QR-bill |
| 11b | `restore-session` | **Done** | The app reopens where it was left: section, project or quote, inspector tab, 2D/3D; window size, place and maximised/fullscreen; on macOS the same desktop (Space, private window-server functions, guarded) |
| 12 | `add-knowledge-base` | **Done** | Document ingestion merged with retrieval: drop past quotes, drawings, price lists and 3D models → AI extraction → review → a local library of past jobs (design + parts + cost + actual price). Hybrid search (structured similarity on dimensions/structure/boards + vector search with sqlite-vec and local or cloud embeddings). Used for few-shot examples in drawing intake, "similar past jobs" shown beside a quote, price sanity checks, and the calibration set. Retrieval informs the AI and the user; it never sets a price |
| 13 | `add-cad-export` | **Done** | STEP (AP214 assembly written in TypeScript, checked with OpenCascade), DXF R12 per panel (zip), glTF; panels as boxes, no holes or grooves yet |
| 14 | `add-nesting` | **Done** | Guillotine sheet optimisation in the engine (own heuristic; PackingSolver, MIT, kept as the dev-time benchmark), material cost from the plan with offcut credit, Sheets view, cutting plan PDF |
| 15 | `add-calibration` | **Done** | Re-price historical jobs from the knowledge base, compare with actual costs, track the gap: stored runs, Library › Calibration (gap metrics, scatter, trend, outliers), least-squares suggestions added to the profile draft only, synthetic bench actuals |
| 16 | `add-machine-exporters` | **Done** | Machining operations with positions per part (shelf pins, hinges, cam and dowel connectors, grooves, slide and handle holes) from profile data; woodWOP MPR, bSolid CIX and DXF-layer programs zipped per part and hand; machining preview. Not yet validated on a partner's machine or in woodWOP/bSolid |
| 17 | `polish-release` | **Done** | Release polish: project screen usable at 960 × 600 and 1280 × 720 in four languages, toasts clear of the inspector, non-breaking space before "%", DXF edge names in the interface language, dark tree line and native window background from the theme, seeded property tests with a thorough run, fixtures without an engine version, start-up entry 1,231 → 201 kB (lazy sections and dictionaries), Fast Refresh boundaries, dev relaunch keeps the desktop, clippy clean, end-to-end pass |
| 18 | `add-local-models` | **Done** | One-click local models: Settings › AI models (Settings gets General / AI models / About) with a verified Hugging Face catalogue (Gemma 3 4B/12B, Qwen2.5-VL 7B, Qwen3 4B/8B, BGE-M3, nomic-embed-text) downloaded with resume and sha256 checks, run by a bundled static llama.cpp `llama-server` (pinned b12991, Metal) behind `http://timbr.local/v1`; automatic checks and task routes after a download; cloud services and own servers on the same page |
| 19 | `refine-visual-density` | **Done** | Calmer, more readable interface: type scale on theme tokens (15 px body, 13 px labels, 12 px floor, 18 px screen titles), 40 px controls, 24/32 px panel gutters, roomier rows, fewer boxes inside boxes, wider sidebar and inspector; concise copy with explanations in keyboard-reachable info tooltips; DESIGN.md scale, spacing and copy rules |
| 20 | `remove-pricing-ui` | **Done** | Pricing out of the interface: the project screen computes parts, layout and the cutting plan only (engine `createBuild`, `boardUse`, `edgeUse`) with a build line in the inspector; every export takes the build; quotes, cost summary, market and channel, quote PDF and price sanity note removed; Similar kept without prices; pricing profile sections, impact panel, calibration and price list import hidden behind `PRICING_UI`; engine pricing and stored quotes kept |

## Inputs needed from Loic (before drawing intake and calibration)
- 10–20 scanned drawings, each with the parts list actually produced from it.
- Construction standards: board thicknesses, joints, back type, door gaps, plinth, hardware brands.
- How quotes are calculated today (sheet, software, rates), plus a few past quotes with their actual cost if available.
