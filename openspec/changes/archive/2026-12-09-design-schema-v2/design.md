## Context

Plan step 2.2 (`distributed-inventing-torvalds`): the re-scoped timbr goes from a sketch to an editable 3D model shown to the customer. Design v1 is a strict grid (cabinet → columns → sections of kind open, door or drawers) with back, base, top, handles and materials fixed once per workshop. `docs/scope/configurator-features.md` lists what dessinetonmeuble.fr (DTM) lets a customer draw; `docs/scope/editor-ux.md` the edit flows the 3D editor (2.3) needs. This change puts the model, its derivation and its pure edit operations in the engine, with tests, and keeps the app working on it with the smallest changes.

## Goals / Non-Goals

**Goals:**
- One design model (v2) that holds the DTM features timbr wants to build, with stable ids for editing.
- Every v1 design still derives the same parts, hardware, messages and layout after migration.
- Pure, tested edit operations the 3D editor can call.
- The app reads and writes v2 everywhere without a new editor.

**Non-Goals:**
- 3D editor, palette, drag handles, material picker, handle catalogue (2.3).
- Intake producing v2 (`intake-v2` later).
- Pricing changes.

## Decisions

### Shape of v2
- `Design = { schemaVersion: 2, defaults?: { materials?, handle? }, cabinets[] }`.
- `Cabinet = { id, name?, width, height, depth, placement?: { x, y, rotation 0|90|180|270, against wall|free }, base?: { kind plinth|feet|none, height?, setback?, skirting? }, top?: { kind board|none, overhang?{front,back,left,right} }, back?: { kind inset|overlay|none }, fillers?: { left?, right? }, doubleSided?, materials?, handle?, columns[] }`.
- `Column = { id, width?, materials?, handle?, root: Compartment }`.
- `Compartment = { id, size?, split?: { along: height|width, children ≥ 2, divider? (its board) }, elements?, front?, materials?, handle? }`. A node is a leaf (elements) or a split (children); `elements_on_split` rejects both.
- `Element` (discriminated on `type`): `shelf` (adjustable|fixed, depth full|half, glass, count or positions), `pullout_shelf`, `rail` (fixed|fold_down|pull_out), `drawers` (count, runner, inner, inset), `back` (board, position), `cutout` (round|rect, panel, size, position).
- `Front = { kind hinged_left|hinged_right|double|panel|lift_up|drop_down, glass?, position?: overlay|inset, opening?: standard|wide, material?, handle? }` (a glass `double` is the double glass door), on any node, so one door spans every slot below it. `nested_front` rejects a front inside a fronted node; `drawers_exclusive` rejects drawers with other elements in one leaf; drawers behind a front become inner drawers automatically.
- Ids are free strings, unique per parent. Paths are `cabinet/column/node[/element|door|doorL|doorR|panel|flap|drawer{k}|top|right]`.
- Rationale: a tree with sizes on children is the smallest structure that holds niches split in two, doors over several slots and mixed widths, and it maps one-to-one to the editor's split/merge operations. A free grid of boards was considered and rejected: the engine would have to find compartments itself and the rules could not name them.

### Migration and versions
- `parseDesign` accepts v1 and v2, always returns v2, rejects any other version (`unsupported_version` input error). `AnyDesignInput = DesignInput | DesignV1Input` is accepted by every engine entry point.
- `migrateDesign` maps v1 column `j` to `col{j}`, its sections to a height split of `sec{k}` (bottom first, as v1) under `root`, shelves to `shelf{k}` and drawers to `drawers`; a single section becomes the root itself. `migrateDesignPath` / `v1PathOf` translate paths both ways, so messages and guesses keep pointing at the same place.
- `downgradeDesign(v2)` returns the v1 design when the v2 one is expressible in v1 (grid only, no new options), else `null`. It lets intake examples from the library stay in v1 prompts.
- A seeded fast-check property derives random v1 designs with the v1 engine (kept under `test/legacy-v1/`) and with v2 after migration and compares parts, hardware, messages and layout exactly.

### Materials and handles
- Slots: carcass, shelf, front, back, drawerBox, glass. Lookup order: element → compartment and its ancestors → column → cabinet → design defaults → profile (`carcassBoardId`, `frontBoardId`, `backBoardId`, `drawerBoxBoardId`, `glassBoardId` or first board of kind glass; shelf falls back to carcass).
- `resolveMaterial` / `resolveHandle` return the value with its source level and id and whether it is inherited (the editor's "Default" badge).
- Handles: `{ kind model, hardwareId?, orientation?, position? } | { kind push } | { kind predrill, hardwareId? } | { kind none }`, from the profile `handleId` by default. A push handle adds a push latch from the fittings.

### Profile additions (all optional or defaulted)
- Board `finish` (texture, roughness, tint) and kind `glass`; slide `runner`.
- Construction: `glassBoardId`, `fittings` (rails, lift-up and drop-down stays, push latch, glass hinge, wide hinge, panel clip), `limits` (glass, flap, overhang, cut-out edge distance).
- A fitting that is not set is not listed in the hardware; `fitting_not_set` (info) says so. Choice: info, not warning, because sample and older profiles have none and the parts are still right.
- `no_glass_board` is blocking: a glass part cannot be cut without a board.
- `no_back_stability` stays info (v1 had no back rule; a warning would change v1 results).
- `cutout_no_panel` is a warning (the cut-out is dropped, parts are still right); `cutout_too_close` is a warning, blocking when the cut-out leaves the panel.

### Derivation
- Normalisation resolves sizes per split like v1 sections (shared omitted sizes, rounding remainder to the last, `dimensions_adjusted`/`dimensions_overflow` per split).
- New part roles: `divider`, `glass_shelf`, `pullout_shelf`, `filler`, `front_panel`, `flap`.
- Layout places each cabinet at its `placement` (x, y and rotation); without placement cabinets stand side by side as in v1.
- Machining lays out each cabinet in its local frame (rotation would otherwise move bores out of their pieces). New operation kind `cutout` (purpose `cutout` or `skirting`). Pull-out slides are chosen with `selectSlide` like drawers.

### Edit operations (`edit.ts`)
Pure functions on `Design` returning `{ design, issues? }`: update cabinet/column/node/element, add an element at a height, remove, nudge, split, splitAt, merge, setFront, frontSpan/setSpan, setColumnWidth (proportional or last-column redistribution), setCabinetWidth, equaliseColumns, nudgeUpright, addColumnAt, addCabinetFromTemplate, setMaterial/setHandle with scope element|type|cabinet, cabinetCompartments. A move changes only the boards next to it; sizes elsewhere stay as given.

### Templates
wardrobe (1600 wide so no shelf exceeds the span), bookcase, TV unit, desk (keeps its bottom board), sideboard, free-form. Each is tested manufacturable with the sample profile and without warnings, and machining stays consistent with the parts.

### App
- Storage migrates on load (`currentDesign`, `currentJob`) and saves v2; no database migration, the JSON column holds either version.
- The design form edits **rows**: the children of the column's root height split (or the root alone), with kind open/door/drawers, height, shelves, door kind (six front kinds) and drawer count. Content the form cannot show (nested splits, rails, cut-outs, glass…) shows a "more inside" note and is kept untouched. "Add cabinet" offers the templates.
- The 2D elevation draws the tree: dividers, shelves (glass and rails dashed), fronts coloured by their own board with glass translucent, flap swing, cut-outs, handles.
- The profile editor gets glass as a board kind and a "Glass and fittings" group.
- Machining exports: cut-outs go to the DXF layer `CUTOUT`; woodWOP MPR and bSolid CIX skip them (macro not validated on a machine).
- Intake stays v1: the prompt and JSON Schema are v1 (`designV1JsonSchema`), examples are downgraded (non-representable ones skipped), answers are migrated and guessed paths mapped with `uncertainPaths`.
- Sample project in v2; the sample profile gains a glass board, fittings and `footId`.

### Not modelled (from the feature matrix) and why
- Per-column height or depth, upright types: every column shares the cabinet's height and depth in derivation and machining; later change.
- Sloped, under-slope, under-stair, corner and staircase shapes, triangular shelves: need non-rectangular panels through nesting, machining and CAD.
- Mirror mode: an editor action (2.3), not a model feature.
- Trouser pull-outs, anti-fall lips, free boards: low demand; free boards break the compartment tree.
- Intake v2, material picker, handle catalogue: later changes.

## Risks / Trade-offs

- Two schemas live side by side (v1 for intake) → `downgradeDesign` and path mapping are tested both ways.
- The form hides v2 content it cannot edit → it is kept as is and flagged with "more inside"; the 3D editor will edit it.
- Old stored profiles have no glass board: a template with glass is blocked until the workshop adds one (the message says so).
- No new dependency or licence.
