# Design

## Where the editor lives
The project screen keeps its frame: top bar, drawing sheet on the left, parts sheet on the right, cost strip at the bottom. A secondary button **Edit design** in the top bar (stored projects only, never on a stored quote) switches the screen to edit mode; pressed, it reads **Close editor**. Below 1100px the toggle uses short labels (Edit / Done) and the "Quote N saved" confirmation is announced to screen readers only (the Quotes count shows it), so the top bar fits 960px in every language. Create quote stays the one primary button.

In edit mode the right column holds the **design sheet**:
- **From 1536px** the work area has three columns: drawing (30 %, min 280px), design sheet (23rem), parts sheet (rest). Everything is visible at once.
- **Below 1536px** (960 to 1535px, including 1280 and 1440px) there is no room for three readable sheets: at 1440px the parts sheet would be about 420px wide and its table would scroll sideways. The design sheet and the parts sheet share the right column; a two-option switch at the top of that column (Design | Parts list) chooses which one shows. The drawing, the status pill and the cost strip stay visible, so every change is still seen live.

The editor scrolls on its own; the shell, top bar and cost strip never move (the existing "only one area scrolls" rule).

## Editor content
Top to bottom, mirroring how a joiner reads a drawing:
1. **Toolbar:** Undo, Redo, save status.
2. **Cabinet:** a cabinet choice when the design has more than one; Add, Duplicate, Remove (Remove disabled for the last cabinet). Fields: name, reference (the schema's `id`, used in part sources), width, height, depth, carcass board, front board. Engine messages about the cabinet sit under these fields.
3. **Columns:** one toggle per column, left to right, numbered and showing its resolved clear width, plus Add column. For the selected column: width (given or automatic), Move left/right, Duplicate, Remove (disabled for the last column), and its engine messages.
4. **Sections of the selected column**, listed top to bottom as in the drawing (the schema orders them bottom to top; the list is reversed for display only). Each section is a compact card: kind switch (Open | Door | Drawers), height (given or automatic), shelves (open and door), door type (door), drawer count (drawers), Move up/down, Remove (disabled for the last section) and its engine messages. Add section inserts above the selected section (or at the top).

Every schema field of `DesignInput` is reachable: cabinet `id`, `name`, `width`, `height`, `depth`, `columns`, `carcassBoardId`, `frontBoardId`; column `width`, `sections`; section `height`, `kind`, `shelves`, `door`, `drawers`. `schemaVersion` is fixed at the supported version.

### Automatic sizes
Column width and section height are optional in the schema. Their field is empty when automatic and its placeholder shows the size the engine resolved ("auto · 581.0"). Typing a value fixes it; clearing the field returns to automatic.

### Kind changes
Changing the kind keeps the shelves between open and door, sets a door type (left) when becoming a door and a drawer count (2) when becoming drawers, and drops the fields that no longer apply (door type, drawer count, shelves in a drawer section, which the engine ignores). These defaults are structural, not workshop numbers; the engine checks the result.

### New elements
- Add cabinet: next free reference (`c1`, `c2`, …), the outside dimensions of the selected cabinet, one column with one open section. Copying the selected cabinet's dimensions avoids any hard-coded size.
- Add column: no width (shares the space), one open section.
- Add section: open, no height, no shelves.
- Duplicate cabinet: a deep copy with the next free reference and the name marked as a copy (translated).

All of this lives in pure functions in `apps/desktop/src/lib/design-edit.ts`, tested with vitest. They never mutate their input, so undo is a list of previous designs.

## Numbers in fields
Length fields are text inputs with `inputMode="decimal"`: they accept a dot or a comma as decimal mark (Swiss and French users type commas) and show the number in the interface language's style. A field keeps what the user typed while it has focus, so "12," is not rewritten under the cursor. Text that is not a number becomes `NaN` in the draft design, which the schema rejects with "Enter a number" next to the field. Required fields left empty become `undefined` and are rejected the same way.

## Validation and live result
On each change the screen runs `createQuote(draft, profile, …)` synchronously; the engine takes well under a millisecond per cabinet, so no debounce is needed for the computation.
- If the engine throws `EngineInputError`, its issues are mapped to fields by path (`cabinets.0.columns.1.sections.0.door`) and shown under the field, translated from the issue `code`. Issues with no matching field (an unknown board after a profile change, an unsupported schema version) are listed at the top of the editor.
- While the draft is invalid, the drawing and parts list keep the **last valid result**, dimmed, with a caption saying so; the status pill reads "Design incomplete"; Create quote is disabled; the cost strip shows no amounts. Field errors use ink text with an ink border, not brick: brick and amber stay reserved for engine messages.
- Engine messages keep showing as before (status pill, flags, checks list) and also next to the element whose `path` they name.

### Coded issues in the engine
`InputIssue` gets `code` and `params`. From zod: `invalid_type` (`expected`), `too_small` (`minimum`, `inclusive`), `too_big`, `invalid_value`. The design's own checks: `door_required`, `drawers_required`, `duplicate_id`, `unknown_board` (`boardId`), `unsupported_version`. The English `message` stays for logs and for the AI repair loop. `resolveCabinet` now reports board issues at the schema path `cabinets.<i>.carcassBoardId` / `frontBoardId`.

## Saving
**Debounced autosave** (700 ms after the last change) rather than an explicit Save button:
- the result on screen is always the stored design; nobody loses work by navigating away (a pending save is flushed when the screen closes and before Create quote);
- one primary button per screen stays Create quote;
- quotes are snapshots holding their own design copy, so saving a design never changes a stored quote.

Only designs that pass the schema are saved: the stored design is always quotable. While the draft is invalid, the status says "Not saved: check the marked fields"; the last valid design stays stored. A failed save shows its error in the status and is retried on the next change.

## Undo
The editor keeps an in-memory history (`lib/history.ts`, max 100 steps): every change pushes the previous design, except consecutive keystrokes in the same field within one second, which merge into one step. Undo and Redo buttons in the toolbar; Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) when focus is not in a text field (text fields keep their own native undo). Undone designs are saved like any change. The history ends when the project is closed.

## Selection and the drawing
Selection is cabinet, column and optionally section, held by the project screen. In edit mode, clicking a piece in the elevation selects the section (or column, or cabinet for carcass pieces) it comes from, using the design path in its source (`c1/col2/sec0/doorL`). The selected opening is outlined in forest (dashed) in the drawing; hover still lights the part row and its pieces. Selecting a section card or column in the editor selects it in the drawing.

The elevation draws one cabinet. When a design has several, a cabinet choice sits in the drawing sheet's caption row (both live and stored quotes); in edit mode it follows the editor's cabinet.

## New projects
New projects still start from the sample design (data shipped with the app), so no cabinet size is hard-coded. The form now says it can be edited after creation.

## Accessibility
Every field has a visible label; errors are linked with `aria-describedby` and set `aria-invalid`. The kind switch is a radio group; column toggles and section cards use `aria-pressed`. Undo/Redo have text labels.
