## Why

Workshops sell real manufacturer decors (Egger, Kronospan, Fundermax…), and the client wants to see *that* oak on the furniture. timbr has no place to keep textures: a finish can only name the two bundled wood sets, the editor 3D view shows flat colours, design-level finishes are dropped on their way to Present, and glb exports carry no decor. A Textures library is the base the mtextur browser (next change) and any file import feed.

## What Changes

- **Texture records** in the engine (`TextureSchema`): maps by SHA-256 (albedo, normal with GL/DX convention, roughness or gloss, AO, height, metalness), the real tile size in mm, grain direction, default roughness and tint, source (file or mtextur, URL, manufacturer, reference, licence note). Library ids `tex_<12 hex of the albedo sha>`; finishes take built-in or library ids and gain `rotation` (0/90) and `scale`. Pure mm mapping (`textureMapping`, `faceUv`) and part finishes (`partFinish`, `texturesUsed`).
- **Project files** carry the textures they use: `textures.json` plus the maps as assets with role `texture`; manifest `formatMinor: 1`. Older files open unchanged and older apps open new files without the textures.
- **Storage**: SQLite migration 7 (`textures`, `texture_maps`), map bytes under `<app data>/library/textures/<sha256>`, commands to list, put, delete (refused while a profile board uses it) and read maps; safe zip reading with entry, size and path limits. Browser preview: localStorage records and IndexedDB maps.
- **Import** of a zip, loose images or a glb/gltf: maps detected from file-name tokens (`detectMaps`), tile size parsed from names (`_2800x2070mm`, `_60x60cm`) or asked with presets, 256 px thumbnails.
- **Rendering everywhere**: `MaterialKit` loads library maps with mm mapping, grain and rotation, and waits for them before a render; Present receives design finishes (fix at `FurnitureModel.tsx`); the editor 3D view shows textures through the shared kit at lighter quality; decor chips show texture thumbnails; glb exports embed base colour, normal and metallic-roughness textures with UVs; the client sheet names the decor, manufacturer and reference.
- **Interface**: Library gets tabs Jobs | Textures (grid, search, source filter, drop zone, Import…, detail sheet with live preview, maps, tile size, grain, rotation, roughness, tint, source and licence, Used by, Delete); Profile › Boards gets a Finish field; the editor's colour fields get a Texture override for the slot (element, type or cabinet) with recents. Shortcuts: ⇧⌘T Textures, ⇧⌘I Import texture…, in the palette and the tooltips.

## Non-goals

- No mtextur window, download capture or terms gate (next change, `mtextur-browser`).
- No texture editing (cropping, colour correction, seamless tiling), no displacement rendering (height maps are kept, shown as bump only where cheap).
- Room floors and walls do not take library textures yet.
- STEP, DXF, cut lists and machining are unchanged: they use the board, not the decor.

## Capabilities

### New Capabilities
- `texture-library`: texture records, storage, import, rendering of library textures and the Textures interface.

### Modified Capabilities
- `project-files`: `.timbr` files carry the textures they use.
- `furniture-design`: finishes take library textures, rotation and scale.
- `keyboard-shortcuts`: Textures and Import texture… keys.

## Impact

- `packages/engine/src/{textures,design,index}.ts`; `packages/project-file/src/index.ts`.
- `apps/desktop/src-tauri/src/{storage,textures,lib,dropped_files}.rs`.
- `apps/desktop/src/lib/textures/*`, `lib/platform.ts`, `lib/project-files.ts`, `lib/nav.ts`, `lib/session.ts`, `lib/shortcuts/keymap.ts`, `components/present/*`, `components/Preview3D.tsx`, `components/Chip.tsx`, `components/editor/ColourField.tsx`, `components/profile/sections.tsx`, `lib/cad/gltf.ts`, `lib/client-sheet-pdf.ts`, `screens/LibrarySection.tsx`, `screens/library/Textures*.tsx`, `i18n/*`.
- No new dependencies (fflate, zod, three already in use).
