## Why

The design form in the inspector edits a cabinet as rows in a list: it is slow, abstract and far from how a cabinetmaker thinks about a piece of furniture. The study of a leading online configurator (docs/scope/editor-ux.md) shows the editing model workshops expect: a direct front elevation where a click on a niche adds something, pieces dragged into place with snapping, picture cards instead of selects, a live 3D preview beside the drawing, and colours and handles applied to one element, a type or the cabinet. Schema v2 (design-schema-v2) gave the engine the compartment tree and pure edit operations this needs.

## What Changes

- An editing mode of the project screen (Edit in the top bar) replaces the inspector's Design tab with a three-pane workspace: a left column (cabinet menu or selection inspector), the 2D front elevation as the editing surface with Interior / Fronts / Back tabs, and the live 3D preview (or the parts list) with the checks. Panes are resizable; in a narrow window (about 1260 px and less) the 2D and 3D views share the middle pane.
- One selection for cabinet, upright, column, compartment, board, element and front, shared by 2D, 3D, inspector and checks; Escape goes up a level, Delete removes.
- Click on an empty niche opens an "add" popover at the cursor with picture cards per kind (shelves, drawers, hanging rails, dividers; doors, flaps, panel; back, cut-outs), placed at the clicked height.
- Direct controls in 2D: drag uprights, fixed boards and shelves with snapping (32 mm pitch, equal shares, neighbours) and live dimension labels; nudge buttons; "+" on an upright adds a column; door top/bottom grips and buttons change a front's span; double-click a dimension to type an exact value; one drag is one undo step.
- Width change of a cabinet with several columns asks how the columns share it (all in proportion, or the last column).
- Picture cards instead of selects for door kind, overlay/inset, runners, base, rail kind, top, back, width policy.
- Colours and handles per slot with scope element / type / cabinet, recent choices, "Default" badge when inherited; colour picker grouped by board kind; handle catalogue with parametric styles (bar, knob, edge pull), finishes, orientation and position, push-to-open and none.
- 3D preview: lit materials, soft shadow, handles, transparent glass, animated door/drawer opening, camera presets (front, 3/4, side, top), fit and zoom buttons, optional dimensions; selection highlighted and clickable.
- Checks button with count over the 3D view; clicking a message selects what it is about.
- Undo/redo buttons in the editor.
- Engine: templates and "add cabinet" never bring glass when the profile has no glass board (`withoutGlass`, template option `glass`); `setNodeSize` (a niche's height or width typed exactly); `mirrorCabinet`; handle `style` for display.
- `fitting_not_set` reworded short and clear in en, fr, de, it, naming the fitting.

## Non-goals

- Replace-everywhere of a colour, colour per design-wide scope, free colour/RAL entry.
- Drag of whole cabinets in a room plan, wall/room context, several cabinets in one elevation.
- Message markers in the 3D scene (the list and count only).
- Touch gestures beyond pointer events; mobile layouts below 960 px.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-editor`: editing moves from the inspector form to the editor workspace with direct manipulation.
- `preview-3d`: richer rendering, opening animation, handles, camera presets, shared selection.
- `app-shell`: the project preview's inspector loses the Design tab; Edit opens the editor workspace.
- `furniture-design`: templates without glass, mirror, exact niche size.

## Impact

- New: `apps/desktop/src/components/editor/*`, `apps/desktop/src/lib/editor/*`, `src/i18n/editor3d.{en,fr,de,it}.ts`, shadcn `popover`, `resizable`, `radio-group`.
- Changed: `ProjectScreen.tsx` (edit mode), `Preview3D.tsx` (rewrite), `preview3d.ts`, `elevation-geometry.ts`, `design-edit.ts`, engine `templates.ts`, `edit.ts`, `design.ts`, `normalize.ts`.
- Dependencies: `@react-three/drei` (MIT), `react-resizable-panels` (MIT).
- `DesignEditor.tsx` (the row form) stays for intake review; it is no longer used on the project screen.
