## Context

`lib/editor/motion.ts` gives each front source a `FrontMotion`: a turn about a hinge pivot (doors and flaps) or a slide (drawers and pull-outs). Both the editor preview (`Preview3D`) and Present (`FurnitureModel`) apply it at full progress, with fixed angles (100°, 95°, 88°) and 80 % / 70 % extensions. Nothing checks for collisions. In the sample, column 3's left door swings 100° over column 2's drawers, and its handle passes through the open drawer.

## Decisions

### Geometry: oriented boxes, separating-axis test
- Every moving front is a set of boxes in its own frame: its parts (front, drawer sides, ends, bottom) and its handle (bar, knob or edge pull, with the same stand-off as `HandleMesh`).
- A pose (angle or distance at progress `p`) turns these boxes into oriented boxes (OBB) in scene space. Two OBBs are tested with the 15-axis separating-axis test, after a fast AABB rejection.
- Every box is shrunk by a 0.5 mm tolerance, so parts that only touch (a closed front on its carcass, a hinge edge) do not count as a collision.

### What a front can hit
- The other moving fronts, at the same progress.
- Static obstacles:
  - every part that does not move;
  - every moving front in its closed pose, with its handle. This is conservative: a front's closed volume stays an obstacle even when it opens, but opening fronts only move outward, so it costs nothing in practice;
  - the floor;
  - in Present mode, the side walls, the ceiling and the footprints of the room objects (`propFootprint`), in the furniture's frame.

### The sweep
The editor animates every front together from closed to open. The resolver therefore checks the whole configuration at progress 1/6, 2/6 … 1, not only the end pose. Present is static, but the same check is used, so the editor and the render agree.

### Resolution
1. Each requested front gets its full pose: the design's hinge angle (standard 110°, wide 165°; lift-up 95°, drop-down 88°) or its runner length (the drawer side, or the pull-out shelf depth, which the engine sizes from the profile's slide).
2. Against static obstacles, a front reduces itself step by step: doors and flaps by 5° down to 60°, slides by 5 % down to 40 % of the runner. If it still collides, it stays closed.
3. Fronts that collide with each other: the resolver reduces the angle of a door or flap first (the lower priority one first), then shortens a drawer, then closes the front with the lower priority.
4. The loop repeats until nothing collides. Every step reduces a pose or closes a front, so the loop ends.

Priority: fronts in the explicit list come first, the last one toggled highest. Then doors and flaps, then drawers and pull-outs, then the source path in alphabetical order. The result is deterministic.

### Persistence
- `furniture.openFronts: string[] | null`, default `null`, added to the scene schema. Schema version 1 is unchanged: the field is additive with a default.
- `doorsOpen: false` means all closed. `doorsOpen: true` with `null` means all open. `doorsOpen: true` with a list means Custom: only the listed fronts, in toggle order.
- Unknown sources (the design changed since) are ignored.
- Render records keep their settings, so "use these settings" restores the open set.

### UI
- The user calls the Present side panel the "Render" panel. It will become the Render step of `keyboard-first-layout`.
- The control replaces the Doors open switch in the Room tab's Furniture section, the only place where the furniture is set. The bottom render block stays compact.
- A `ToggleGroup` offers Closed / Open / Custom. Custom shows a list grouped by cabinet and column, with a `Switch` per front, plus "Open all" and "Close all".
- A front kept closed or limited by the resolver shows a muted note ("Limited" / "Kept closed") with an InfoTip.
- In Custom, clicking a front in the scene toggles it. The cursor shows a pointer over the fronts.
- Labels: "Door", "Left door", "Right door", "Flap", "Drawer n" (from the top), "Pull-out n". They are numbered within the column when there are several of a kind.

### Keyboard shortcut
The shortcut registry of `keyboard-first-layout` (`lib/shortcuts/keymap.ts`) landed while this change was under way, but its Render step had no `useShortcuts` wiring in `PresentWorkspace` yet, and that agent was still editing the file. To avoid two registrations on the same step scope, the shortcut is left for that change: map `render.fronts: "o"` (the same key as Open fronts in the Design 3D view) to cycle Closed → Open → Custom, with a palette command "Fronts: closed / open / custom".

### Licences
`fast-check` (MIT) is a dev dependency of the desktop app, already used by the engine.

## Risks

- A sampled sweep can miss a thin collision between two samples. Six samples over at most 165° is 27° per step. The end pose, the main concern for renders, is always checked exactly.
- The hinge pivot sits on the front's outer edge, as before, not on a real cup-hinge path. Close enough for pictures.

## Review follow-ups
- The finish review asked for a hover link from a list row to its front in the 3D view (forest tint), as the parts list does. Not done in this change: it needs a highlight channel into the presentation scene that renders must ignore. Left as a follow-up.
- Applied from the review: 15 px front names over small column headings, default-size switches, "N adjusted" opens a tooltip naming the fronts, Open all / Close all disabled when they would do nothing.
