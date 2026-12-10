# Design

## Context

- Intake today: `IntakeScreen.tsx` lives inside the Drawing step (`ProjectScreen` → `ProjectHost.intake`). It is a full-size `DropArea`, then a single `runIntake` (first reading plus at most 2 repairs, `packages/ai/src/intake.ts`), then `Review` (`DesignEditor` + `Elevation` + Apply / New project / Discard). The proposal and its `History` exist only in React state.
- Drops: Tauri's native drag-drop goes through `useNativeFileDrop`, which keeps a module-level zone registry. `dropTarget` sends a drop to the zone under the point, else to the only zone on screen. `.timbr` drops are handled in Rust (`lib.rs`).
- `multi-furniture` (prerequisite) brings design v3 (`meubles[]`), `addMeuble`/`withMeubleDesign` (`packages/engine/src/project.ts`), `project_assets.meuble_id`, the meuble switcher and the selected meuble in `ProjectView`.
- Assets: `role IN ('source','texture','render','other')` is a SQLite CHECK. Assets are written into `.timbr` files.
- `Preview3D` already supports `onSelectSource`/`isSelected`; `Elevation` supports `onSelectSource`/`highlight`.

## Goals / Non-Goals

**Goals:**
- One conversion entry point (the workspace) reachable from anywhere by dropping or choosing a file.
- An iterative loop where AI rounds, pointing and hand edits all produce comparable versions.
- Validating chooses the destination; nothing is stored before.
- The Drawing step becomes a read view of a meuble's drawing and conversion history.

**Non-Goals:**
- Several workspaces at once, pointing on the scan, storing prompts or raw answers, pricing.

## Decisions

### Workspace as a shell layer, not a project step
The workspace is mounted in `RestoredShell` next to `<Overlay>`, as a Radix Dialog layer that covers the window. It has its own context (`ConversionContext`) and a pure reducer (`lib/conversion/session.ts`).
- *Why*: it must work with no project open, and a drop on any screen must reach it.
- *Alternative rejected*: a 5th overlay tab. The overlay is about browsing (projects, library), it is not dismissible without a project, and a conversion is a focused task with its own shortcuts.
- Shortcuts use the `overlay` scope rule: the topmost dialog owns the keys, so project keys sleep while the workspace is open.

### Drop routing: a fallback zone
`dropTarget(zones, x, y, dpr, { fallback })` resolves a drop in this order:
1. the zone under the point
2. the fallback zone, if it accepts the files
3. the existing "single zone on screen" rule

`useNativeFileDrop` gets a `fallback: { accept }` option. The fallback zone is registered once by `useGlobalDrawingDrop` and accepts the paths whose extension is a drawing kind (`drawingKind`).
- In the browser preview, window `dragover`/`drop` listeners act only when no zone handled the event (`defaultPrevented`).
- The veil uses the hook's `over` state, which is true only when the fallback is the target.
- The single-zone rule stays as it is, so screens whose zone covers their work area are unchanged. Because the fallback comes before that rule, a drawing dropped outside a library zone (for example on the overlay header) is converted. That is intended.

### Versions in the reducer; History stays for fine undo
`Version = { n, by: "ai" | "edit", basedOn, feedback?, pointed?, design, notes, uncertain, guessed, locked, model?, ms?, at }`.
- **Hand edits** on a version `by: "ai"` create `n+1` with `by: "edit"`. Further edits replace that version's design while it is the current one.
- **Locks**: `locked` is the set of paths changed by hand, computed from `diffDesigns(basedOn.design, design)`, with their values. Locks are inherited by later versions (unless the user edits them again), so an AI round cannot silently undo a fix.
- `DesignEditor` still gets `History` for ⌘Z inside the current edit version. The history is reset when the user opens another version.

### Rework: shared loop in `packages/ai`
`runIntake` and the new `runRework` share a private `askDesign(o, firstText)` loop: attempts, validation, repair and cancel. Only the first user text differs:
- `runIntake` sends `INTAKE_INSTRUCTION`.
- `runRework` sends `reworkText(current, feedback, pointed, locked, earlier)`.

Details of `runRework`:
- The current design is sent in v1 shape (`downgradeDesign`), with pointed and locked paths in v1 form (new `downgradeDesignPath`). When the design cannot be shown as v1, its v2 JSON is sent and a v2 answer is accepted: `validateProposal` already parses any version.
- After a valid answer, the locks are written back on the v2 design where their path exists, and the result is checked again by the engine. If writing a lock back makes the design invalid, the lock is dropped and listed in `conflicts`, with `kept: false`.
- The result is `IntakeResult` plus `conflicts: { path, value, proposed }[]`.
- Earlier feedback is limited to the last 3 rounds of the chain that led to the current version.

### Pointing
Pointing reuses the existing `onSelectSource` from `Preview3D` and `Elevation`. The source maps to a design path with `selectionOfPath`, already used in `Review`. The chip label is built from the resolved cabinet: column index, size and section kind.
- The ⌥-click shortcut points without turning point mode on.
- Outlines reuse `highlight` / `isSelected`.

### Diff
`diffDesigns(a, b)` in `packages/engine/src/diff.ts` compares two v2 designs.
- It matches cabinets by `id`, falling back to index. Columns and sections are matched by index.
- It compares leaf values (dimensions, kinds, door, drawers, shelves, board ids, handles) and reports added and removed elements.
- Paths use the same notation as `uncertain`, so the UI can turn them into labels with the existing `messageText` / path labels.

### Validate and commit
`lib/conversion/commit.ts` exports `commitConversion(store, blobs, { target, version, drawingFile, record, meubleName })`:
1. `addAsset` source (`role: "source"`, `meubleId`)
2. `addMeuble` or `withMeubleDesign` (update), or `ProjectStore.create` (new project)
3. `addAsset` record
4. `update(project)`

It returns the `ProjectView` to navigate to. A failure before step 4 removes the assets that were added.

### Conversion record as an `other` asset
The record is stored with `mediaType: "application/vnd.timbr.conversion+json"` and `role: "other"`, linked through `meuble_id`.
- *Why*: adding a role needs a table rebuild, because SQLite cannot alter a CHECK. `other` already exists, travels in `.timbr` files and is linked per meuble.
- A new record for the same meuble replaces the previous one (the old asset is removed).
- Schema `{ schema: 1, source, page?, model, versions, kept }`, parsed with zod in `lib/conversion/record.ts`. An unknown schema reads as `null`.

### Drawing step
`DrawingStep` reads the selected meuble's source asset (per multi-furniture's rule) and its record. It shows:
- `ScanViewer` | a narrow column with `Elevation` (small), the record timeline, the values to check, and "Edited since" (`diffDesigns(record.kept.design, meuble design)`).

Rework with AI rebuilds a session from the record. The current meuble design becomes the last version (`by: "edit"`) when it differs from the kept version. Replace drawing… opens the picker and then the workspace with `target`. The `reading` state, `IntakeFrame` and `IntakeScreen.tsx` are removed.

### Decisions made while building
- **Keys**: the workspace's keys are a `conversion` scope active with the global one (`ACTIVE_TOGETHER`). They run as "tool" keys because the workspace is a Dialog, guarded so they act only while it is the topmost layer (no menu, listbox or inner dialog open). Esc is a key of the scope (Discard), and Radix's own Esc is prevented, so an inner layer closes first. ⌥← / ⌥→ (versions) are text-editing keys in a field; the registry never fires named keys in text fields, so the reserved-key test lists them in `OUTSIDE_FIELDS` instead of refusing them. ⌥1 / ⌥2 switch the rail tabs. ⇧⌘O converts from anywhere, also while a dialog is open.
- **Drawing step keys**: R reworks with AI, ⇧R replaces the drawing (every action has a key). Replace and Open in Design are icon buttons so the project name and the meuble switcher keep their room at 1280 px; Rework's label shows from an 84 rem top bar.
- **Update keeps the meuble**: Update replaces the cabinets only. The meuble keeps its id, name, `defaults` (styling), room placement and quote lines; its `sourceAssetSha` points to the new drawing, and the old drawing is removed when no meuble uses it any more.
- **Validate's default**: Update when opened from a meuble, else Add to the open project, else New project (ready at once; another project needs a pick). ↵ on a choice confirms it.
- **Edits keep the record current**: an edited unsure value stops being "to check" at once (computed), and the record is rewritten about 1.2 s after the edits settle, so an undo does not bring the mark back after a reopen. Confirm (✓) rewrites it at once. Each rewrite also writes the project file.
- **While a round runs** the sent feedback shows in the thread as the next version, dashed, so the person sees what is being worked on.
- **Headless verification** used a stubbed `drawing_intake` route (an OpenAI-compatible stub answering with fixed designs), as no vision model runs headless; the real model is checked in the Tauri app.

## Risks / Trade-offs

- **Fallback steals drops meant for a small zone** → zones resolve first. Only drawing types reach the fallback, and the veil shows the target before the drop.
- **Model ignores locks** → locks are written back after the answer and conflicts are shown. A lock that cannot be applied is reported, never hidden.
- **v2-only designs in rework** (cut-outs and the like after hand edits) → v2 JSON is sent; models may answer less reliably. A test checks that a v2 answer is accepted.
- **Records grow** (one design per version) → designs are small (a few KB). There is no cap now; old records are replaced on update.
- **Dependency on multi-furniture** → UI groups start only once multi-furniture is archived. The AI, engine and drop-routing groups are independent of it.
- **Two layers (overlay + workspace)** → the workspace is always on top. Opening it closes the palette and the shortcut dialogs; the overlay stays below and shows again after Discard.
