# Proposal

## Why

The project screen shows a front elevation: it tells a joiner what the cabinet looks like from the front, but not how its parts go together in depth (backs, drawer boxes, plinth, shelf setbacks). A customer and the workshop both read a 3D model faster than a list of 30 parts, and the later exports (glTF, STEP, DXF per panel, change `add-cad-export`) need every part placed in space anyway. The engine computes the parts but not where they sit.

## What Changes

- **Part layout in the engine:** a pure, deterministic function `layoutParts` places every piece of the parts list (sides, top, bottom, uprights, fixed and adjustable shelves, back, plinth boards, doors, drawer fronts, drawer box sides, ends and bottoms) as an axis-aligned box in cabinet coordinates (mm), with the same thicknesses, gaps and construction standards the parts were derived with. Each placed box keeps its part line id, role, board and design source path, and says which axis carries the part's length, width and thickness. Several cabinets are placed side by side, left to right in design order, front faces aligned.
- **3D preview on the project screen:** a 2D | 3D switch on the drawing sheet. The 3D view (react-three-fiber over three.js) shows all cabinets of the design from the layout: boards in their decor colour from the company profile, thin graphite edge lines, orbit, zoom and pan, a reset view, a toggle to hide the fronts and an exploded view.
- **Same link as the elevation:** pointing at a part in 3D lights its parts-list row; pointing at a row lights its pieces in 3D. In edit mode, clicking a piece selects its cabinet, column and section in the editor.
- **Loaded on demand:** three.js is a separate chunk, fetched the first time the 3D view is opened; the initial bundle does not grow. No auto-rotation; animation of the exploded view is skipped when the system asks for reduced motion.
- Translations in English, French, German and Italian; DESIGN.md documents the 3D sheet.

## Non-goals

- Exports (glTF, STEP, DXF): change `add-cad-export` will reuse the layout.
- Hardware models (hinges, slides, handles, feet), edge band thickness, grooves and connector holes in 3D.
- Placing cabinets in a room, corner units or user-defined cabinet positions (the design schema has none).
- 3D in the drawing-intake review screen: the review keeps its elevation.
- Editing in 3D (dragging parts or resizing): the design editor stays the only way to change a design.

## Capabilities

### New Capabilities
- `part-layout`: positions and orientations of every derived part in cabinet coordinates.
- `preview-3d`: the 3D view of the placed parts on the project screen.

### Modified Capabilities
- `app-shell`: the project preview offers a 2D | 3D switch on the drawing sheet.

## Impact

- `packages/engine`: new `layout.ts` (`layoutParts`, `PlacedPart`, `PartLayout`), exported from the index; vitest with example and property tests (fast-check).
- `apps/desktop`: new dependencies `three` and `@react-three/fiber` (MIT), `@types/three` (dev); lazily loaded `Preview3D` component, pure scene helpers in `lib/preview3d.ts` with vitest; project screen switch and hover link; translations; DESIGN.md.
- `docs/ROADMAP.md`: row `add-3d-preview` marked done.
