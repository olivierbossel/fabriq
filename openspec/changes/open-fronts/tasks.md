## 1. Collision-free open poses

- [x] 1.1 Tests first: OBB separation, design angles and runner lengths, the sample's door beside drawers, priority and determinism, a fast-check property over random designs and open sets (no overlaps at any sampled progress)
- [x] 1.2 `motion.ts`: hinge angle from the design (110° / 165°), lift-up 95°, drop-down 88°, extension = runner length
- [x] 1.3 `open-fronts.ts`: front bodies with handles, static obstacles, sampled sweep, resolution order (door angle, then drawer extension, then close lower priority), front labels
- [x] 1.4 Editor 3D preview uses the resolved poses
- [x] 1.5 Commit: `feat(desktop): collision-free open fronts in the 3D preview`

## 2. Chosen open fronts in Present

- [x] 2.1 Scene schema `furniture.openFronts` (default null) with tests for older scenes
- [x] 2.2 Room obstacles (walls, ceiling, prop footprints) in the furniture's frame; FurnitureModel draws the resolved poses; click to toggle in Custom
- [x] 2.3 Fronts control (Closed / Open / Custom, grouped list, Open all / Close all, limited marks) replacing the Doors open switch; i18n en/fr/de/it
- [x] 2.4 Screenshots before/after in the editor 3D and Present, a Fast render and a Standard path-traced render with a custom set; finish review
- [ ] 2.5 Commit: `feat(desktop): choose which fronts are open in Present renders`
