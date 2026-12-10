## 1. Scene schema

- [x] 1.1 `SurfaceTextureSchema` and `room.floorTexture` / `room.wallTexture` (nullable, default `null`) in `packages/project-file/src/scene.ts`; `sceneTextures(scene)` lists the library ids
- [x] 1.2 Property tests: version 1 and 2 scenes without the fields parse to the same scene with `null`s; scenes with them round-trip through `writeProjectFile` / `readProjectFile`; `sceneTextures` returns library ids only
- [x] 1.3 Commit: `feat(project-file): room floor and wall textures in the scene`

## 2. Rendering

- [ ] 2.1 `RBox` takes a texture mapping; `MaterialKit.surface(textureId, place, onReady)` from the board path (library and built-in veneers; `null` when missing)
- [ ] 2.2 `RoomModel` uses the floor and wall textures (floor across the room, walls along their length, studio backdrop too), falling back to the built-in floor and painted walls; Present passes them and the render waits for their maps
- [ ] 2.3 Commit: `feat(desktop): room floors and walls in library and built-in textures at real size`

## 3. Room tab, keys, files

- [ ] 3.1 `TexturePickerDialog`: an extra section first (built-in floors), a "none" label and colour, no "none" for the floor; quarter turn and scale in the aside
- [ ] 3.2 Room tab: Floor and Walls as texture buttons opening the picker (Walls keeps its colour swatches while painted); a preset clears room textures; G and ⇧G open them (palette commands, key in the tooltips); i18n en, fr, de, it
- [ ] 3.3 `.timbr`: `projectTextures` adds the room's textures; the texture sheet's Used by checks rooms; test that a saved file carries a room-only texture
- [ ] 3.4 Check headless: pick a library texture and a built-in veneer for floor and walls, quarter turn and scale, render; screenshots light and dark
- [ ] 3.5 Commit: `feat(desktop): choose room floor and wall textures in the Room tab`

## 4. Docs

- [ ] 4.1 DESIGN.md (Render: Room tab, keyboard map); ROADMAP row 36
- [ ] 4.2 Commit: `docs(desktop): room-surface-textures in DESIGN.md and the roadmap`
