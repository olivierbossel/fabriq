# Tasks

## 1. Design schema v2 in the engine, intake and app

One commit: the app does not typecheck against the v2 engine without its changes.

- [x] 1.1 v2 schema (`design.ts`): cabinet placement, base, top, back, fillers, double-sided; columns with a compartment tree; elements; fronts; materials and handles; v1 schema kept in `design-v1.ts` with `designV1JsonSchema`
- [x] 1.2 `migrateDesign`, `migrateDesignPath`, `v1PathOf`, `downgradeDesign`; `parseDesign` accepts v1 and v2 and rejects other versions; `AnyDesignInput` on every entry point
- [x] 1.3 Profile: board finish and glass kind, slide runner, glass board, fittings, limits, with defaults; referential integrity of the new references; sample profile with a glass board, fittings and foot
- [x] 1.4 Normalisation of the tree, materials and handles with source (`materials.ts`, `tree.ts`); parts, hardware, layout with placement, drilling and machining (per-cabinet frame, cut-out operations, slides chosen like drawers)
- [x] 1.5 Rules: glass, flap and lift-up, cut-out, overhang, back stability, glass board, fittings
- [x] 1.6 Pure edit operations (`edit.ts`) and templates (`templates.ts`)
- [x] 1.7 Tests: seeded v1 equivalence against the legacy engine, downgrade round trip, every element and front, construction options, rules, templates manufacturable without warnings, machining consistency, edit operations; goldens unchanged apart from resolved cabinets and version
- [x] 1.8 Intake and extraction stay on v1 (prompt, schema, downgraded examples) and migrate answers and guessed paths (`uncertainPaths`); bench on `sections()` of resolved columns
- [x] 1.9 README quick start and "Design version 2" section
- [x] 1.10 Projects and library jobs migrate on load and save v2; sample project in v2
- [x] 1.11 Design form on rows of the tree with six door kinds, "more inside" note, add cabinet from a template; paths and messages on v2 paths
- [x] 1.12 2D elevation and quote PDF draw the tree: dividers, glass and rail shelves, fronts by board, glass, flaps, cut-outs, handles
- [x] 1.13 Profile editor: glass board kind, "Glass and fittings" group, nested reference renames
- [x] 1.14 Machining exports: cut-outs in the DXF layer `CUTOUT`, skipped in MPR and CIX; preview and labels
- [x] 1.15 New part roles, messages, flags and input issues in en, fr, de and it
- [x] 1.16 Typecheck and tests; checked in the running app: sample project migrated (2D, 3D, sheets, parts, exports menu), door kind lift-up, TV unit template, profile fittings; no console error
- [x] 1.17 Commit: `feat(engine): design schema v2, with the app, intake and bench on it`

## 2. Specs

- [x] 2.1 Proposal, design, spec deltas, tasks; `openspec validate design-schema-v2 --strict`
- [x] 2.2 Commit: `docs(openspec): design-schema-v2 change`
