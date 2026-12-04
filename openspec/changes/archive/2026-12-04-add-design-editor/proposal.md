# Proposal

## Why

Projects are stored, but their design cannot be changed: every new project is a copy of the sample wall unit. A workshop cannot describe the cabinet its customer asked for, so it cannot quote anything real. Drawing intake (change `add-drawing-intake`) will also need a place where a person reviews and corrects what the model read. Both need a design editor on the project screen.

## What Changes

- **Edit design mode** on the project screen of a stored project. The editor covers everything the design schema (`DesignInput`) allows:
  - cabinets: add, duplicate, remove; reference (id), name, width, height, depth, carcass board and front board (workshop default or any board of the company profile);
  - columns: add, duplicate, remove, move left or right; clear width given or shared automatically;
  - sections of a column: add, remove, move up or down; kind (open, door, drawers), clear height given or shared automatically, adjustable shelves, door type (left, right, double), drawer count.
- **Live result:** each change is recomputed by the engine at once; the elevation, parts list, checks and price follow. Engine messages about a cabinet, column or section are also shown next to it in the editor.
- **Invalid input never breaks the screen:** schema errors are shown next to the field, in the interface language; the screen keeps showing the last valid result, marked as such, and no quote or price is offered until the design is valid.
- **Coded validation issues in the engine:** `InputIssue` gains a `code` and `params` (from zod, plus `door_required`, `drawers_required`, `duplicate_id`), so the interface translates them like engine messages.
- **Selection:** clicking a piece in the elevation selects its cabinet, column and section in the editor; the selected opening is outlined in the drawing. The hover link between drawing and parts list keeps working.
- **Several cabinets:** the drawing shows one cabinet at a time, chosen in the drawing sheet when a design has more than one.
- **Autosave** of valid designs to the project, debounced; stored quotes are never touched. **Undo / redo** of design changes.
- New project form text updated: a new project starts from the sample design and can then be edited.

## Non-goals

- New construction options beyond the current schema (plinth per cabinet, hinge side per leaf, worktops, corner cabinets, 3D).
- Drawing several cabinets side by side or a room layout.
- Editing the company profile (change `add-profile-management`).
- Editing a stored quote: quotes stay immutable snapshots.
- Collaborative editing or edit history across sessions (undo lasts while the project is open).

## Capabilities

### New Capabilities
- `design-editor`: editing a project's design on the project screen, with live engine results, field-level validation, selection from the drawing, autosave and undo.

### Modified Capabilities
- `furniture-design`: validation issues carry a code and parameters, so they can be translated.
- `app-shell`: the project preview shows one cabinet at a time with a cabinet choice, and survives an invalid design.

## Impact

- `packages/engine`: `InputIssue` gets `code` and `params`; custom design issues carry codes; tests.
- `apps/desktop/src`: pure design-editing functions and undo history (`lib/design-edit.ts`, `lib/history.ts`, vitest), `DesignEditor` component, project screen edit mode, elevation selection, autosave wired to the project store, translations in en, fr, de, it.
- `apps/desktop/DESIGN.md`: editor panel, number field and segmented switch patterns.
- `docs/ROADMAP.md`: new row `add-design-editor`.
