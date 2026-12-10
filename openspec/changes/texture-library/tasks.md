## 1. Texture records and project files

- [x] 1.1 Engine `textures.ts`: `TextureSchema`, ids, `textureMapping`, `faceUv`, `slotOfRole`, `mergeFinish`, `partFinish`, `texturesUsed`; finish `rotation` and `scale` (tests)
- [x] 1.2 `@timbr/project-file`: `textures.json`, `formatMinor`, maps as `texture` assets, tolerant reading (tests)
- [x] 1.3 Commit: `feat(engine): texture records, mm mapping and textures in project files`

## 2. Storage

- [ ] 2.1 Migration 7, `textures.rs` (list, get, map add/read, put, delete with in-use check, archive listing and entry reading with limits, path rules), commands registered (cargo tests)
- [ ] 2.2 Platform `textures` API: Tauri commands and the browser preview's localStorage + IndexedDB store (tests)
- [ ] 2.3 Commit: `feat(desktop): texture library storage`

## 3. Import

- [ ] 3.1 `detectMaps`, tile size from names and metadata, zip reading with limits, glb/gltf maps (tests)
- [ ] 3.2 Thumbnails, image decoding, `importTexture` service; project files carry and restore textures (tests)
- [ ] 3.3 Commit: `feat(desktop): import textures from zips, images and glTF`

## 4. Rendering

- [ ] 4.1 `MaterialKit`: library maps, mm mapping, grain, rotation, DX normals, gloss, light quality, variants; `FurnitureModel` gets part finishes
- [ ] 4.2 Editor `Preview3D` uses the kit for textured parts; chips show thumbnails
- [ ] 4.3 glb export embeds textures with UVs (tests with gltf-validator); client sheet names decors
- [ ] 4.4 Commit: `feat(desktop): render library textures in the editor, Present and exports`

## 5. Interface

- [ ] 5.1 Library tabs Jobs | Textures, grid, search, filter, drop zone, Import… dialog, detail sheet
- [ ] 5.2 Profile › Boards Finish field; editor Texture override with recents
- [ ] 5.3 Shortcuts ⇧⌘T and ⇧⌘I, palette, tooltips, keymap test; en/fr/de/it
- [ ] 5.4 Headless walkthrough, screenshots, finish review and fixes
- [ ] 5.5 Commit: `feat(desktop): Textures library, board finishes and texture overrides`
