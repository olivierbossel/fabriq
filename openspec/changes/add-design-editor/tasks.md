# Tasks

## 1. Coded validation issues in the engine

- [x] 1.1 Add `code` and `params` to `InputIssue`; fill them from zod issues and from the design checks (`door_required`, `drawers_required`, `duplicate_id`, `unsupported_version`, `unknown_board` at `cabinets.<i>.<field>`)
- [x] 1.2 Vitest: codes, params and paths for each case; existing tests still pass
- [x] 1.3 Add the `add-design-editor` row to docs/ROADMAP.md
- [x] 1.4 Commit: `feat(engine): coded validation issues for designs`

## 2. Design editing functions and undo history

- [x] 2.1 `lib/design-edit.ts`: add, duplicate, remove, move and update cabinets, columns and sections; kind changes; next free reference; design path parsing; issue lookup by field path; number parsing with dot or comma
- [x] 2.2 `lib/history.ts`: undo/redo history with merged consecutive typing
- [x] 2.3 Vitest for both (immutability, last element kept, moves at the edges, kind change defaults, merge window)
- [x] 2.4 Commit: `feat(desktop): design editing functions and undo history`

## 3. Design editor on the project screen

- [x] 3.1 Design sheet: toolbar (undo, redo, save status), cabinet, columns and section cards with every schema field; board choices from the profile; field errors and engine messages next to the elements
- [x] 3.2 Project screen edit mode: Edit design toggle, three columns from 1536px, Design/Parts switch below; live recompute with the last valid result kept while invalid; cabinet choice in the drawing sheet
- [x] 3.3 Elevation: click selects cabinet/column/section, selected opening outlined; hover link unchanged
- [x] 3.4 Debounced autosave of valid designs through the project store, flushed on leave and before Create quote; keyboard undo
- [x] 3.5 Translations in en, fr, de, it; new-project text; DESIGN.md (design sheet, number field, switch)
- [x] 3.6 Verify in the browser preview: edit every field kind, invalid input, autosave and reopen, stored quote unchanged, undo, selection from the drawing, French, widths 849/960/1280/1600px; console clean
- [x] 3.7 Commit: `feat(desktop): design editor with live result, autosave and undo`
