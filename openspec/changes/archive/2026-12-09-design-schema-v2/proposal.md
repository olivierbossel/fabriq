## Why

The re-scoped timbr (sketch → editable 3D model → client presentation, plan `distributed-inventing-torvalds` step 2.2) needs a design model rich enough to describe what dessinetonmeuble.fr (DTM) lets a customer draw, as recorded in `docs/scope/configurator-features.md`, and cheap to edit with the flows of `docs/scope/editor-ux.md`. Design schema v1 is a strict grid (cabinet → columns → sections of kind open, door or drawers); back, base, top, handles and materials are fixed once per workshop. It cannot hold a niche split in two, a door over several slots, a glass shelf, a rail, a cut-out, a niche in another colour or a cabinet placed in a room. The 3D editor (2.3) is built on the new model, so the model, its derivation and its edit operations come first, in the engine, with tests.

## What Changes

- **Design schema v2** (`schemaVersion: 2`): cabinets with placement in the room, base (plinth, feet, none, skirting cut-out), top (board, none, overhang), back (inset, overlay, none), fillers and a double-sided option. Each column holds a **compartment tree** with stable node ids: a node is a leaf or splits along the height or the width into children of fixed or shared size.
- **Elements** in leaves: shelves (adjustable or fixed, full or half depth, glass), pull-out shelf, rails (fixed, fold-down, pull-out), drawers (count, runner, inner behind a door, inset), per-niche backs (board and position) and cut-outs (round or rectangular, on a bounding panel). **Fronts** on any node, so a door spans several slots: hinged left or right, double, panel, lift-up, drop-down, single or double glass; overlay or inset; standard or wide opening.
- **Materials and handles with inheritance:** material slots (carcass, shelf, front, back, drawer box, glass) on design defaults, cabinet, column, node and element, falling back to the company profile; a handle (model, push, pre-drill, none) per front with the same fallback. The engine tells where an effective value comes from (the editor's "Default" badge).
- **Profile:** boards gain a `finish` (texture, roughness, tint) and a `glass` kind; slides a runner type; construction gains an optional glass board, optional fittings (rails, stays, push latch, glass hinge, wide hinge) and limits for glass, flaps, overhangs and cut-outs, all with defaults so stored profiles stay valid.
- **Migration:** `migrateDesign` turns a v1 design into v2. `parseDesign` accepts v1 and v2, always returns v2, and rejects newer versions. A seeded property test checks that every v1 design derives exactly the same parts, hardware, messages and layout after migration as the v1 engine did.
- **Derivation:** normalisation, parts, hardware, layout (with cabinet placement), machining and the manufacturing rules handle the tree and every element. Source paths use node ids (`c1/col0/sec1/shelf0`); migrated designs keep their v1 paths. New rules: glass sizes, flap and lift-up limits (and a lift-up door rising above the cabinet), cut-outs too close to an edge, overhang limits, missing back (stability), missing fittings, glass without a glass board.
- **Edit operations** (`edit.ts`, pure): add an element at a height, split, merge, remove, nudge, door span, column width with proportional or last-column redistribution, cabinet width, equalise columns, add a column at an upright, add a cabinet from a template, set material or handle with an apply scope (element, type, cabinet) and resolve them with their source.
- **Templates:** wardrobe, bookcase, TV unit, desk, sideboard and free-form as tested v2 presets.
- **JSON Schema:** `designJsonSchema()` describes v2; `designV1JsonSchema()` keeps the v1 schema for drawing intake, whose answers are migrated.
- **App kept working on v2** with minimal changes: the design form edits the column rows of the tree, the 2D elevation draws the tree, project storage migrates stored v1 designs on load and saves v2, intake review maps the model's guessed paths, library similarity reads both versions, the sample project is v2. Engine version 0.4.0.

## Non-goals

- No 3D editor, palette, drag handles, material picker or handle catalogue (change 2.3); the form stays the only editor.
- No per-column height or depth, upright types, sloped (under-slope, under-stair), corner or staircase shapes, triangular shelves, mirror mode, trouser pull-outs, anti-fall lips or free boards (recorded as later in design.md).
- Intake keeps producing v1 (`intake-v2` comes later).
- No change to pricing; `createQuote` reads the same parts.

## Capabilities

### New Capabilities

### Modified Capabilities
- `furniture-design`: v2 structure (compartment tree, elements, fronts, cabinet options), materials and handles with inheritance, templates; schema versioning migrates older versions and rejects newer ones; JSON Schema of v2.
- `parts-derivation`: parts and hardware of the tree and of every element; migrated v1 designs derive the same parts.
- `part-layout`: tree, new parts and cabinet placement.
- `manufacturing-rules`: glass, flap and lift-up, cut-out, overhang, back stability, fittings rules.
- `company-profile`: board finish and glass kind, slide runner, glass board, fittings and limits.
- `design-editor`: pure edit operations on the v2 tree; the form on v2 rows.
- `project-storage`: stored v1 designs migrate on load, v2 is saved.
- `drawing-intake`: v1 answers migrated, guessed paths mapped to v2.

## Impact

- `packages/engine`: `design.ts`, new `design-v1.ts`, `migrate.ts`, `tree.ts`, `materials.ts`, `edit.ts`, `templates.ts`; `normalize.ts`, `derive.ts`, `layout.ts`, `rules.ts`, `drilling.ts`, `machining.ts`, `similarity.ts`, `profile.ts`, `parts.ts`, `messages.ts`, the sample profile; tests and golden files (resolved cabinets and version only).
- `packages/ai`: intake and extraction stay on v1 and migrate.
- `apps/desktop`: `lib/design-edit.ts`, `DesignEditor`, `elevation-geometry`, `Elevation`, `projects`, `sample-project`, `labels`, `profile-edit`, `quote-pdf`, intake review, i18n (new part roles and messages).
