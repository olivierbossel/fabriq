# Tasks

## 1. Part layout in the engine

- [x] 1.1 `layout.ts`: `layoutParts(cabinets, parts, profile)` placing every piece (carcass, shelves, back, plinth, fronts, drawer boxes) with sizes from the part lines; cabinets side by side; exported types `PlacedPart`, `PartLayout`, `Axis`
- [x] 1.2 Vitest: quantities placed, extents equal line sizes, determinism, no carcass overlap, envelope rules, door and inset back positions, overlay back and feet variants, two cabinets; fast-check property over manufacturable cabinets
- [x] 1.3 Commit: `feat(engine): part layout in cabinet coordinates`

## 2. 3D preview on the project screen

- [ ] 2.1 Add `three` and `@react-three/fiber` (MIT), `@types/three`; pure scene helpers in `lib/preview3d.ts` (axis mapping, colours, explode offsets, camera fit) with vitest
- [ ] 2.2 `Preview3D` component: boards in decor colour with edge lines, orbit/zoom/pan, reset view, hide fronts, exploded view (no animation with reduced motion), hover link and click selection; error boundary without WebGL
- [ ] 2.3 Project screen: 2D | 3D switch on the drawing sheet, lazy import, cabinet choice in 2D only
- [ ] 2.4 Translations in en, fr, de, it; DESIGN.md (3D sheet)
- [ ] 2.5 Verify in the browser: sample project, an edited design with drawers and a double door, two cabinets, hover both ways, fronts and exploded toggles, reset, console clean, separate three.js chunk in the production build
- [ ] 2.6 Commit: `feat(desktop): 3D preview of the placed parts`

## 3. Archive

- [ ] 3.1 Mark the `add-3d-preview` row Done in docs/ROADMAP.md, archive the change
- [ ] 3.2 Commit: `chore(openspec): archive add-3d-preview`
