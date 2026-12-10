## Why

A drawing can only enter timbr through a project's Drawing step, which is one large dashed drop zone, and the AI reads it once: if the result is not right the user must fix every value by hand. The user asked to drop a drawing anywhere, to rework the 3D result with feedback until it is good enough, and only then choose the project it goes into. With projects holding several meubles (`multi-furniture`), a converted drawing naturally becomes a new meuble of an existing project or a new project.

## What Changes

- **Drop anywhere**: a drawing (PNG, JPEG, WebP, PDF) dropped anywhere on the window starts a conversion — on the welcome screen, in a project, over the overlay — unless a drop area under the pointer takes the file itself (library, textures, jobs, price lists). A veil says "Drop to convert to 3D" while files are dragged. Also: Convert a drawing… (⌘⇧O) in the File menu and the command palette. `.timbr` files still open as projects.
- **Conversion workspace**: a full-window layer, with or without an open project: the drawing, the 3D model (or front view) and a Rework / Values rail.
- **Rework rounds** (AI): text feedback, optionally pointing at cabinets, columns or sections in the 3D or front view; the model gets the drawing, the current design, the feedback, the pointed parts, the values the user set by hand (kept exactly) and the earlier feedback. Every round passes the same engine validation and repair loop as the first reading.
- **Versions**: each reading and each round is a numbered version; hand edits make one "Your edits" version; step between versions, compare with the previous one (changed parts highlighted, list of changes).
- **Validate**: choose Add to the open project (a new meuble), Add to another project, or New project; name the meuble. When reopened from a meuble: Update that meuble.
- **Conversion record**: the versions, feedback and model are kept per meuble as a project asset (travels in `.timbr` files).
- **Drawing step** (the project's plan step): no drop zone any more; it shows the selected meuble's drawing beside its front view and conversion record (versions, values still to check, edited since), with Rework with AI (R), Replace drawing… and Open in Design. A meuble without drawing shows a compact hint.
- **Guesses stay marked in Design**: the values to check of the kept version stay marked in the Design step until edited or confirmed; the record follows.
- **BREAKING** (UI only): the intake review screen inside the Drawing step is replaced by the workspace; "Apply to this project" (replace the whole design) becomes "Add to project" (new meuble) or "Update <meuble>".
- AI package: `runRework`; engine: `diffDesigns`, `downgradeDesignPath`.

## Non-goals

- Converting several drawings at once or a queue of conversions (one workspace at a time).
- Free-form chat with the model about anything else than the design; the model still answers only with a design.
- Pointing at the drawing image (regions on the scan) — pointing is on the model only.
- Storing the model's raw answers or prompts in the record.
- Pricing in the workspace.

## Capabilities

### New Capabilities
- `drawing-conversion`: drop anywhere, conversion workspace, rework rounds, versions and comparison, validation into a project, conversion record, the Drawing step's content.

### Modified Capabilities
- `drawing-intake`: starting from a project, the review screen and applying are replaced by `drawing-conversion`; the drop requirement extends to the whole window; adds the rework request.

## Impact

- `packages/ai` (`intake.ts`: shared loop, `runRework`), `packages/engine` (`diff.ts`, `migrate.ts`).
- `apps/desktop`: `App.tsx`, `lib/dropped-files.ts`, `hooks/use-file-drop.ts`, new `lib/conversion/*` and `components/conversion/*`, `ProjectScreen.tsx` (Drawing step), `ProjectHost.tsx`, removal of `IntakeScreen.tsx`, keymap, i18n (en, fr, de, it), `DESIGN.md`.
- Depends on `multi-furniture` (meubles, `project_assets.meuble_id`, meuble switcher). No storage migration: the record is an asset with role `other`.
