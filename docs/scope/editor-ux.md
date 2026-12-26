# Editor UX study

How DTM's editor behaves, recorded in December 2026 so timbr's 3D editor (phase 2.3) can follow the same flows. This file records behaviour only. Wording, icons, colours and brand in timbr are its own.

## 1. Screen layout

Two modes share one frame. **Project mode** is shown when nothing is selected. **Module mode** is shown after a click on a cabinet.

```
Project mode
+--------------+-------------------------------------------------+
| Project ⋯    | Home            Save                 (price)    |
|              |                                                 |
| + Add module |                                       [outline] |
| Resize all   |                 3D viewport                     |
|              |              (whole set, orbit)                 |
| hint: click  |                                                 |
| a module     |                                                 |
|              | [views][doors][colours][camera]  [undo][redo]  [fit] |
| Help         |                                                 |
+--------------+-------------------------------------------------+

Module mode (cabinet selected)
+--------------+----------------------------+--+------------------+
| Project ⋯    | [Interior|Fronts|Back]  [x]|  |        [outline] |
|--------------|                            |R |                  |
| EDIT         |   2D front elevation       |-+|   3D viewport    |
| > Layout     |   (click niches/elements)  |C |   (zoomed on the |
|   Dimensions |                            |+ |   cabinet, doors |
|   Top        |   column widths under it   |! |   open)          |
|   Base       |                            |  |                  |
|   Options    |                            |  | [warnings panel] |
| FINISH       |                            |  |                  |
|   Colours v  |                            |  |                  |
|   Handles v  |                            |  | [views][doors]…  |
| Help         |                            |  |    [undo][redo]  |
+--------------+----------------------------+--+------------------+
  left menu  →  becomes the inspector when an element is selected
  R = dimensions toggle, - / C / + = zoom out, centre, zoom in, ! = warnings with count
```

- The left column is one stack. It shows the module menu, and is replaced by an **inspector** (back arrow, title, info, delete) when an element is selected. The back arrow returns to the menu.
- The 2D elevation is the main editing surface. The 3D view follows it and is mostly for checking.
- The right outline drawer lists the project's modules, groups, expert mode and 3D download.
- Panels such as Dimensions, Top, Base and Options replace the left menu the same way the inspector does.

**timbr implementation note.** Use a resizable three-pane shell: left inspector (`ScrollArea` inside a `ResizablePanel`), centre 2D elevation (SVG), right 3D (`<Canvas>` with drei). Put the 2D tabs in a `Tabs` component and the outline drawer in a `Sheet` on the right. On narrow windows, collapse the 2D pane into a `Tabs` switch with 3D. The plan's "3D takes the whole canvas" default is overridden here: DTM's model is a 2D elevation plus a 3D preview side by side.

## 2. Selection model

| Click target | Result |
|---|---|
| Empty 3D background (project mode) | Nothing selected; project menu. |
| Cabinet in 3D | Enters module mode for that cabinet. |
| Empty niche in 2D | Niche turns blue and an **add-element popover** opens at the cursor. |
| Shelf, drawer, upright, door in 2D | Element highlighted in blue; inspector opens on the left; inline controls appear around it in 2D. |
| Niche with content | Niche inspector (dividers, forced dimensions). |
| Escape | Leaves module mode. |
| × next to the 2D tabs | Leaves module mode. |

- Selection is visible in **2D only**, as a blue fill or outline. The 3D view does not show the selection.
- A cabinet pointed at in any list of cabinets (the cabinet list over the views, the side panel's cabinet select, a plinth's or a trim's From / To / Cut after, a filler's Beside, the ⌘P picker, the cabinet select of a conversion) lights up in the 3D view and the 2D drawing, by pointer or by arrow keys, and goes dark when the list closes.
- Inline 2D controls by element:
  - shelf and drawer: delete icon on the left, ▲▼ nudge arrows on the right;
  - upright: ‹ › 1 mm nudges and a drag grip at the bottom, plus a "+" on the upright that adds a column;
  - door: a delete icon, ▲▼ arrows and ↕ grips on the top and bottom edges to change how many slots it covers; its height shows in the middle.

**timbr implementation note.** Store selection as a node id from the v2 tree. Show it in both 2D and 3D: drei `Outlines` or `Edges` on the selected mesh, and hover highlight with `onPointerOver`. Keep DTM's two levels (cabinet, then element), and add Esc to go up one level. Render inline 2D controls as absolutely positioned `Button size="icon"` elements with `Tooltip`s over the SVG.

## 3. Flows

### 3.1 Start a design
1. A new design opens the "Add a module" dialog straight away.
2. Shape cards: rectangular, under-slope, corner, staircase; then extra items (free board, metal frame, bar).
3. Picking rectangular creates an 800 × 1000 × 450 mm cabinet with two columns and opens module mode directly.
4. Templates (wardrobe, TV unit, desk, under-slope) are entered from the website, not from the editor *(not studied in detail)*.

*timbr:* `Dialog` with a grid of shape and template cards, `ToggleGroup` for the shape. Templates are v2 presets from the engine. After creation, select the new cabinet.

### 3.2 Change overall dimensions
1. Module menu → Dimensions. The centre pane shows an isometric drawing of the box with width, height and depth fields and drag handles on each axis.
2. Type a value; Enter or leaving the field applies it.
3. A width change asks how to distribute it: proportionally across columns, or only to the last column. Confirm.
4. The 2D view updates at once; the 3D view shows a "redraw" overlay and refreshes.
5. Resize the whole set (project mode): a translucent bounding box with a chip per side. Click a chip to type a length; Enter applies. Drag circles resize. A bottom bar shows how many modules follow, local undo and redo, cancel and confirm.

*timbr:* inputs with units in the inspector (`Input` + suffix), and drei `Html` dimension chips in 3D that turn into inputs on click. Width policy in an `AlertDialog` with a `RadioGroup`, remembered per session. Axis drag handles as small meshes with `useDrag`-style pointer capture, snapping to whole mm.

### 3.3 Add a column
1. Select an upright in 2D.
2. Click the "+" on it: the column to its right is split into two equal columns.
3. Alternatively, raise the column count (Layout) *(strings only)*. Balancing columns offers equal inner width or equal door width.

*timbr:* the same "+" affordance on uprights in 2D and 3D, plus a `ContextMenu` item "Split column". Engine helper `splitColumn(id)` then `equalise`.

### 3.4 Split a niche
1. Click an empty niche → add popover → "Vertical dividers". The niche is split in the middle.
2. Select the niche to set the divider count with a stepper, and the divider thickness and colour.
3. Horizontal splits come from adding a shelf at the clicked height.

*timbr:* `Popover` anchored at the click point. Divider count as a number stepper (`Input` with − / + buttons). Engine: vertical split with `n` equal shares; shelf insert creates a horizontal split.

### 3.5 Add each element type
1. **Interior tab.** Click a niche → popover with accordion groups:
   - shelves: fixed, adjustable, triangular, glass, pull-out, half;
   - drawers: standard, double;
   - wardrobe: rail, fold-down rail, pull-out rail;
   - vertical dividers.
2. **Fronts tab.** Click a niche → popover groups:
   - standard doors: left hinges, right hinges, double, clip-on panel;
   - glass doors;
   - vertical opening: drop-down flap, lift-up door.
3. **Back tab.** One select: none, 3 mm HDF, 18 mm solid; plus toggles for wall brackets and rear edge banding.
4. Each option is a card with a small picture. One click inserts it; shelves and drawers go at the clicked height.
5. The new element appears in 2D at once. Fronts are drawn light grey in the Fronts tab and hidden in the Interior tab.

*timbr:* `Popover` + `Accordion` + card grid (`ToggleGroup` of cards). Keep the three tabs as `Tabs` over the 2D pane; they filter what is clickable and shown. Also allow drag from a palette into a niche, with a drop preview in 2D and 3D (plan 2.3).

### 3.6 Edit an element (inspector contents)

| Selection | Inspector |
|---|---|
| Shelf | Height from floor (read-only), thickness, mount (fixed / 1 / 3 / every 32 mm), colour, grommet, anti-fall lip, reinforcement, forced dimensions. |
| Drawer | Inner width (read-only), total and usable height, runner type cards, box colour and thickness, overlay or inset cards, handle card, handle position (direction, height, fixed offset), front colour with "Default" badge, forced dimensions. |
| Door | Type cards (left, right, double, lift-up, drop-down), overlay or inset cards, handle card, handle position, colour. |
| Upright | Type (standard, double, decoupling, none), thickness, height stepper, top and bottom join, forced dimensions, colour, delete. |
| Niche | Divider count, divider thickness and colour, front and rear setback. |
| Cabinet (menu) | Layout, Dimensions, Top (normal or none, 18 / 36 mm), Base (plinth kinds, rail thickness, plinth height and setback, skirting cut-out), Options (extra round or rectangular holes), Move, Position, Colours, Handles. |

*timbr:* one inspector component per node type inside the left `ScrollArea`; option cards as `ToggleGroup`; secondary settings in `Accordion`s ("Forced dimensions", "Handle position"); a header with `Breadcrumb`, info `Tooltip` and delete. Read-only values as muted text.

### 3.7 Change a colour
1. In any inspector, the colour card shows the current material and a row of recently used colours plus "+".
2. Click a recent circle to apply directly, or the card to open the picker.
3. Picker: grid of swatches, favourites first; a side pane with name, reference, large preview and finish.
4. Choose the scope: this element, every element of this type, or the whole cabinet. Confirm.
5. Finish → Colours lists the materials in use; editing one replaces it everywhere.
6. A toolbar toggle shows the model without colours.

*timbr:* recent colours as small round `Button`s; picker in a `Dialog` (large) with a swatch grid and a preview pane rendered with the real PBR material; scope as a `RadioGroup`. "Colours in use" as a list in the Finish section.

### 3.8 Pick a handle
1. The handle card (pencil) opens a full-screen catalogue.
2. Modes on the left: handle, push-to-open, pre-drill only, nothing.
3. Category filter and a strip of handles already used in the cabinet.
4. Pick a card: a side pane shows its reference, length and hole spacing, and the scope (this front, all fronts of this type, whole cabinet). Confirm.
5. Handle position is set per front: direction and preset height in the catalogue, then X / Y offsets from the preset in the inspector ("Handle position"), for this front, every front of its kind, the cabinet or every cabinet. On doors X goes from the opening edge towards the hinges, so a pair stays mirrored. The handle can also be dragged in the 2D drawing (Shift: every handle of its kind), snapping to its preset and the front's middle lines; Escape cancels. The handle stays on its front, and the holes are drilled where it is drawn.

*timbr:* `Dialog` with `Tabs` (vertical) for the modes, a `Select` for category, a card grid and a side pane. GLB handle models loaded lazily with drei `useGLTF`.

### 3.8b Edge banding
1. The workshop's rules: Profile › Construction › Edge banding. Per kind of piece, the band on each of its four edges: none, the carcass band, the front band (both follow the two bands chosen above) or any band of the profile. A small picture shows the banded edges; "Usual edges" gives a kind its built-in ones back.
2. The automatic cases stay: the back edge of a double-sided cabinet's boards, the overhanging ends of a top on the sides, nothing on glass.
3. One piece: the piece bar's Edges button (or "Edges…" in the right-click menu) opens a dialog with a box per edge and its band, for this piece or every piece of its kind in the cabinet. "Follow the workshop rules" removes the piece's own choice.
4. Edges are named in the piece's own frame, so turning the grain keeps the same physical edges banded. The parts list, the cut list, the cost and the exports follow.

### 3.8c Thicknesses
1. The workshop's: Profile › Construction › Thicknesses. One select per kind of piece (sides, top, bottom, uprights, dividers, shelves, back): the board's own thickness, or another of the same panel. A thickness the profile has no board of that panel for adds the generic panel ("22 mm · adds MEL-22").
2. Backs are 8 mm white melamine (MEL-8) in a new profile; a profile still on the sample's 3 mm hardboard back moves to it once. Drawer bottoms stay on the hardboard.
3. A divider or a shelf given a board of its own keeps that board's thickness.
4. One cabinet: Dimensions › Thicknesses, the same selects over the workshop's ("19 mm · workshop" gives it back). Uprights show with two columns or more. The boards inside each column stay where they are in the cabinet; columns of a given width keep it, the last one giving way. History: "Thickness · Top".
5. The 2D drawing, the 3D view, the drilling, the parts list and the cut list follow each piece's thickness.

### 3.8d Panel of the pieces of the unit
1. The plinth front, the fascia, the fillers and the worktop take, by default, the panel of their cabinet: the fronts' for the fascia, the fillers and the worktop, the carcass's for the plinth front.
2. Another panel: the "Board" select in the piece's side panel, or "Panel…" in the piece bar and its right-click menu (the panel picker, "Use default" back to the usual one). The piece keeps its own texture.
3. Behind the plinth front, by default, there is no board: each cabinet stands on adjustable feet, one in each corner and another row wherever two would be more than 500 mm apart, across the width and the depth, the front row behind the plinth front board. They are counted in the hardware (a count of the cabinet's own overrides the rule), drawn in 3D, and drawn dashed through the plinth front in the front view. A workshop can choose a rear plinth board instead (Profile › Construction › Base › Behind the plinth front), on the carcass board: one per cabinet, or one behind a row of cabinets side by side on the same plinth, as the front board is (cut where the front board is cut, where the backs are not on one line, where a cabinet has none, and in equal lengths past a board's length). A plinth front's panel goes with it when it starts under another cabinet, is cut or joined. History: "Filler · Panel", "Plinth front · Panel".

### 3.8e Rounded corners
Rounded corners (Figma's corner radius). With the cabinet selected, the elevation (cabinet alone and whole unit) shows a dot inside each corner where the top or the bottom meets a side and can be round: drag it in along the diagonal to round the corner (the live label gives the radius; it snaps to the board's thickness and to the other corners' radii), out to the corner to square it again; ⌥ (Alt on Windows) rounds the corner across the cabinet too; the arrows step 5 mm (⇧ 50); Escape cancels; one drag is one undo step. The cabinet menu has a **Corners** row (⇧K) with the four radii (0 = square; a corner that cannot be round is read-only with its reason), "Same radius for all corners", and per rounded corner how it is made (Solid block, Kerf-bent, Bent plywood) with a line on what that adds ("2 solid blocks"). The Top panel, with an overhang, and the Worktop panel have **Rounded corners seen from above** (four radii and "same for all"). The workshop's way and the kerf settings are in Profile › Construction › Rounded corners. The cut list has a Shape column (kerf bends, rounded corners, curves). Doors and flaps that reach a rounded corner follow the curve (their corner is cut round: overlay to the outside less the gap, inset to the inside where the corner is round inside); the door panel's "Follow the curve" box and the door's right-click menu ("Unfollow curves" / "Follow curves") keep one square: an overlay door then stands in front of the curve, an inset one at a corner round inside runs into it, said under the box (a warning, not refused). A corner that cannot be round (a sloped top, a board taken out…) shows a faded dashed dot whose tooltip says why. Bottom corners round on a plinth too: the plinth front and the rear board stop where the bottom is flat, and feet (behind the plinth or under a cabinet on feet) stand at least 50 mm past the curve. The hinges of a door or flap keep to the straight part of its hinge edge, as on a door of that length. In the Scene and Render steps a cabinet on feet stands on them. The hover and selection outlines of the cabinet, and of its niches (their dotted line along the curve), follow the curves. The Corners panel has three views, **Front**, **Top** and **Side**, so that all twelve outer edges can be round: seen from above, where a side meets the front or the back; seen from the side, where the top or the bottom does. Each view has a small drawing to scale (from above the front is at the bottom, from the side on the left) with the same dots, dragged and stepped by the same keys; with "Same radius for all corners" a drag sets the four of the view. Doors and drawers start where a front curve ends; a door hinged there gets a post for its hinges. Two curves of different views cannot meet at the same corner: the second shows a dashed ring and its reason.

### 3.9 Open doors
1. The doors toggle appears in the bottom toolbar once the cabinet has a front.
2. Module mode opens doors in 3D automatically so the interior is visible.
3. Doors rotate around their hinge axis (0° to 90°); drawers slide out.
4. The layer menu (eye icon) hides fronts entirely.

*timbr:* `Toggle` in the view toolbar; animate with a spring on each front's pivot (rotation for doors, translation for drawers), driven by the derived animation data. Auto-open on entering a cabinet, as DTM does.

### 3.10 Check dimensions
1. 2D: the ruler toggle shows every niche height, the base height and the column widths. Column widths are always shown under the elevation.
2. 3D: the layer menu has a Dimensions checkbox that draws overall width and depth lines.
3. Labels are read-only; values are typed in inspectors or the Dimensions panel.
4. Cabinets of different depths: the Dimensions panel's "Position in depth" puts a cabinet front flush (its front on the furniture's front line, the default), back flush (its back in line with the deepest cabinet's, against the wall) or set back by a distance. The choice is kept, not a distance, so a back-flush cabinet stays against the wall when a depth changes. The cabinet's right-click menu has the same choice, and "Every floor cabinet front flush / back flush" for the whole furniture; wall units keep their place. In 3D, the selected cabinet has a handle on its front top edge (when there are several cabinets, and not on a turned one): dragged, it slides in depth and snaps where its front or back is in line with another cabinet's (Alt: no snapping), stops against a cabinet in its way, and Escape puts it back; arrow keys move it by 1 mm, Shift 10 mm. Only that cabinet moves: when the deepest one slides, a back-flush cabinet stays and becomes set back by its distance. The worktop runs from the frontmost front to the deepest back, and the plinth front is cut where the fronts are not on one line.

*timbr:* dimension lines as drei `Line` + `Html` labels; DTM's read-only labels are a gap. timbr adds double-click on a label to type a value (plan 2.3), going through the same engine helpers.

### 3.11 Undo
1. Undo and redo buttons sit at the bottom centre of the 3D pane. Redo is disabled until something is undone.
2. Cmd/Ctrl+Z undoes (confirmed). Each discrete change is one step.
3. When the server fails to redraw, a message suggests undoing the last change.
4. Leaving with unsaved changes shows a warning.

*timbr:* reuse `lib/history.ts`. One drag is one step. Bind Cmd/Ctrl+Z and Shift+Cmd/Ctrl+Z, Delete for the selection, Escape to go up a level, and add tooltips that show the shortcut.

**Fabriq, the mouse's side buttons** (`lib/shortcuts/back-forward.ts`). The back button does what Escape does, wherever the focus is (an Escape key is sent to the focused element): closes a dialog or the overlay, goes up a level in the editor, cancels a drag, leaves focus mode. The forward button brings back what the last back or Escape left: the editor's piece, panel, selection or single-cabinet view, the overlay tab, focus mode, the object in Present. A cancelled dialog is not opened again. Any other click or key forgets what forward could bring back. The browser's own history moves are stopped.

## 4. Drag and snap rules

- Kapture has no drag tool, so drags were inferred from the affordances, not exercised.
- Draggable handles: cabinet width, height and depth handles in the Dimensions view; upright grips; door edge grips (snap to whole slots); resize-set circles.
- Nudge buttons move by 1 mm (uprights) or one step (shelves, drawers).
- Adjustable shelves sit on a 32 mm pitch.
- Limits clamp values and appear as messages: column ≥ 27 cm (≥ 56 cm with a rail), drawer ≥ 92 mm, door ≤ 2300 mm, panel ≤ 2300 mm, lift-up door ≥ 20 × 12 cm, glass door ≤ 100 × 60 cm.

*timbr:* snap to whole mm by default, to the 32 mm pitch for adjustable shelves, and to equal shares when within a few mm. Show a live dimension label while dragging. Hold Alt to disable snapping.

**Fabriq, the whole unit.** In the front view of the whole unit, the selected cabinet or piece of the unit has grips on its edges (`lib/editor/whole-grips.ts`):
- a floor cabinet: its right side (width; the cabinets after it move along, the wall units over them follow) and its top (height);
- a wall unit or a cabinet standing on another: all four sides (the left side keeps the right one in place, the bottom keeps the top);
- a plinth front: its top (the plinth height of every cabinet over it) and its ends, which go from one cabinet side to another (a shorter run leaves the rest without a board, or to a new one);
- a fascia: its top and its ends; a filler: its outer side; a worktop: its overhangs at both ends and its thickness.

A cabinet's new width is shared among its columns by the rule last chosen in the width dialog ("in proportion" at first), named beside the live size. While dragging, guides (`lib/editor/guides.ts`) snap within 8 px and are drawn: an edge in line with another piece's edge (dashed line), the same width or height as a piece of the same family ("=" on each), the same gap between wall units of a row as between two others ("=" in each gap). Nothing snaps to what moves along with the edge (the cabinets after a widened base unit, the wall units following them, a worktop or plinth front that stretches): this is measured when a grip is taken, by trying the edit, so a piece that stays put (a wall unit's filler over a base unit's) is always lined up with. After a step by key the guides show for a moment. Alt turns snapping off; Escape puts everything back; letting go records one undo step. Each grip is a slider for the keyboard: arrows move it by 1 mm (Shift: 10 mm), or a run's end to the next cabinet side.

The same grips work on a cabinet shown alone (`components/GripLayer.tsx`, shared by both views): its width and height, a wall unit's left side, the height of its plinth front and fascia, its fillers' width and the worktop's thickness. A wall unit's bottom too: dragged, the cabinet gets taller and lower and the drawing keeps its top where it was (and its right side for its left grip). What reaches past the cabinet (a run's ends, a worktop's overhangs) stays in the whole view. Guides there are drawn only across what the view shows; a match with a piece not drawn ("same width as cabinet 2") is named in the live label. A piece that only moves along with the edge still counts for same-size guides: only pieces whose size the edit changes are left out.

**Moving cases.** In the 3D view, and in the front view of the whole unit, a case dragged with ⌘ held (Ctrl on Windows) moves (`packages/engine/src/drag-cabinet.ts`, `components/three/CaseMover.tsx`). A floor case slides on the floor, along the row and, in 3D, front to back; a wall unit along the wall and up or down; a turned one keeps its turn. It takes its place as its own, and so do the cases after it in the row, so dragging it away separates it (a gap opens, the others stay) and dragging it back closes the gap. Within 8 px it snaps: side against another case's side, its front or back in line with another's, its sides in line with a case above or below, its top or bottom level with another's; lines show what it lined up with and, in 3D, the free space on each side. It does not go into another case: it stops against it, and goes on once the place past it is free; nothing is pushed, and the wall units over a moved base unit stay where they are. Alt turns snapping off; Escape (or the mouse's back button) puts it back; letting go records one undo step. A floor case placed back in the row (behind another one, say) no longer sends the next cases of the row back into the ones already there.

## 5. Exact value entry

- Number fields with steppers in inspectors; Enter or blur applies.
- Resize chips: click, type, Enter.
- Out-of-range values are clamped and the min/max is shown.

*timbr:* `Input type=number` with a unit suffix and − / + buttons; arrow keys step by 1 mm, Shift by 10 mm. Show the allowed range under the field when invalid.

## 6. Camera

- Orbit, zoom and pan in 3D; zoom −, centre and zoom + buttons on the vertical strip; a fit button bottom right.
- Module mode zooms on the selected cabinet; leaving it frames the set.
- A "camera" toolbar toggle exists; its effect was not clear.

*timbr:* drei `CameraControls` with `fitToBox` on selection change; preset views (front, side, top, 3/4) in a `DropdownMenu`; smooth transitions.

## 7. Messages

- A "points of attention" panel slides up over the 3D view, with a count and one row per issue, and a close button.
- A warning icon with a count badge sits on the 3D tool strip and reopens the panel.
- Examples: no back (less stable, fix to the wall); flat assembly needs a given ceiling height to stand the cabinet up; lift-up door rises above the cabinet; a long shelf may sag; a part is too small to make.
- Messages update after each change (adding a back removed the no-back warning).

*timbr:* engine `messages` with a node id. List them in a collapsible panel (`Collapsible` or `Sheet`), show a `Badge` with the count on the toolbar, and place small badges on the 3D element (drei `Html`). Clicking a message selects its node.

## 8. Price (note only)

DTM shows a live price and an add-to-cart button in the top bar, updated after each redraw. timbr has no pricing in this phase.

## 9. Ten patterns to copy

1. 2D front elevation as the main editing surface, with the 3D preview beside it.
2. Click an empty niche to get an add popover at the cursor; the element lands at the clicked height.
3. Interior / Fronts / Back tabs that filter what the 2D shows and what a click adds.
4. One left column that swaps between the cabinet menu and the selection inspector, with a back arrow.
5. Inline 2D controls on the selection: delete, nudge arrows, drag grips, "+" on uprights.
6. Option cards with pictures instead of selects, for every type choice.
7. Apply scope on colours and handles: this element / all of this type / whole cabinet.
8. Recent colours and handles as one-click circles inside every inspector, plus a "Default" badge when inherited.
9. Width-change dialog asking how to share the difference across columns.
10. A warnings panel with a count badge that updates live after each change.
