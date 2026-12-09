# Tasks

The groups below were planned as one commit each. Layout, selection, the add popover, drags and fronts share the
elevation editor and its context, and the side panel imports the colour and handle fields, so the app work could not be
split into commits that typecheck on their own: it lands in one commit after the engine one.

## 1. Engine support

- [x] 1.1 Templates without glass (`TemplateOptions.glass`, `withoutGlass`); `addCabinetFromTemplate` passes options
- [x] 1.2 `setNodeSize` (exact niche height or width) and `mirrorCabinet`
- [x] 1.3 Handle `style` and `finish` carried to the resolved handle (display only)
- [x] 1.4 Tests: templates without glass, compartment size, mirror
- [x] 1.5 Commit: `feat(engine): templates without glass, exact niche size and mirror`

## 2. Layout & selection, add popover, drag & snap, fronts & spans, colours & handles, 3D, warnings & undo

- [x] 2.1 Pure editor logic with tests: selection model and source mapping, snapping, hit targets and front slots, front motions, finish helpers, delete/settle
- [x] 2.2 Editor workspace: resizable panes, Interior/Fronts/Back tabs, compact mode when the workspace is under 980 px, edit mode on the project screen (Design tab removed; old form kept for intake and library jobs)
- [x] 2.3 Cabinet menu and selection inspector with picture cards; template dialog offering glass only with a glass board
- [x] 2.4 Add popover at the cursor per tab; drawers band in tall niches
- [x] 2.5 Drags of uprights, boards and shelves with snapping and live labels; nudges; add column; front span grips and buttons; exact values on dimensions; width-change dialog
- [x] 2.6 Colours (slots, Default badge, recent, picker by board kind, scopes) and handles (catalogue, styles, finishes, orientation, position, scopes)
- [x] 2.7 3D preview: lit materials, shadow, glass, handles, opening animation, camera presets, fit/zoom, dimensions, selection highlight and click
- [x] 2.8 Checks button and list selecting the message's target; undo/redo buttons; Delete and Escape
- [x] 2.9 Strings in en, fr, de, it; `fitting_not_set` reworded
- [x] 2.10 Commit: `feat(desktop): editor workspace with 2D direct editing and live 3D`

## 3. Specs

- [x] 3.1 Proposal, design, spec deltas, tasks; `openspec validate editor-3d --strict`
- [x] 3.2 Commit: `docs(openspec): editor-3d change`

## 4. Verification & polish

- [x] 4.1 Checked in the running app (FR dark, EN light, 1728 px; the 960 px compact mode could not be captured with the browser tooling); fixes: `fix(desktop): editor fixes from the first run in the app`
- [x] 4.2 Finish and motion reviews; material fixes applied: `fix(desktop): editor polish after finish and motion reviews`
- [x] 4.3 DESIGN.md updated for the editor
- [x] 4.4 Commit: `docs(desktop): DESIGN.md for the editor workspace`
