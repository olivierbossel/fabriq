## Context

Finishes (`FinishSchema`) sit on `MaterialRef` and on profile boards but only `oak`/`walnut` render; design finishes are dropped at `FurnitureModel.tsx`; the editor 3D view uses flat colours; glb exports have no textures. The project file format already has the `texture` asset role. See the plan's survey for file references.

## Goals / Non-Goals

Goals: one texture model used by the profile, the editor, Present, glb and `.timbr`; real-scale mm mapping; import from the files manufacturers and CC0 sites ship. Non-goals: mtextur window (next change), texture editing, room textures, displacement.

## Decisions

### Ids from content
`tex_` + 12 hex digits of the albedo SHA-256 (48 bits): stable across machines, so a project file names the same texture everywhere and re-importing the same images updates instead of duplicating. A collision would need two albedos sharing 48 bits of hash; ignored.

### Mapping in mm, in the geometry
UVs are written per face from mm (`faceUv(along, across, mapping)`), not through `Texture.repeat/rotation`: the path tracer, the rasteriser and glb all read plain UVs, so one function serves all three. `textureMapping` turns a vertical-grain image a quarter so its grain runs along the part's length (the engine's grain axis), the finish rotation adds a quarter, scale multiplies the tile. Built-in sets keep their 1830 mm square tile.

### Part finishes in the engine
`partFinish(design, profile, part)` resolves the part's slot from its role, its design reference from its source path, and takes the design finish only when that level also chose the part's board (so a carcass finish never leaks onto a different glass board). `mergeFinish`: design over board; a different texture drops the board's rotation/scale.

### Storage
Migration 7: `textures(id, name, texture JSON, thumbnail data URL, dates)` and `texture_maps(texture_id, sha256)`. Map bytes in `<app data>/library/textures/<sha>` — a subfolder, not `library/` itself, because deleting a library job removes its files by hash and must never take a texture map. The interface validates records with zod; Rust checks ids, map presence, thumbnail type and size. Delete is refused (`in_use:` + board names) while the published profile or the draft uses the texture; the interface offers to delete anyway (`force`). Browser preview: records in localStorage (`timbr.textures`), thumbnails and maps in IndexedDB (`timbr-textures`), same API.

### Zip reading
Archives the interface holds as bytes (file picker, browser drops) are unzipped in TypeScript with fflate under the same limits as Rust (2,000 entries, 1 GB, 256 MB per entry, enclosed names only). Paths (native drops; downloads in the next change) go through Rust: `texture_import_archive` lists entries, `texture_import_entry` reads one, with `zip`'s `enclosed_name` and byte-counted reads. Only dropped paths, explicitly allowed paths and `<app data>/downloads/textures/` may be read.

### Detection
`detectMaps` splits names into lowercase tokens (`_ - . space` and camelCase), matches role tokens (multilingual where cheap: `farbe`, `couleur`), `gl`/`dx`/`opengl`/`directx` for normals, `gloss` → roughness inverted; when two files claim albedo, the one without `ao`-like tokens and with the larger resolution suffix wins. Tile size: `(\d+)x(\d+)(mm|cm|m)` in a name, else `width`/`height` in a JSON/XML/TXT metadata entry, else asked.

### Rendering
`MaterialKit.board()` gets a quality (`full` for Present, `light` for the editor: albedo and normal, maps downsized to 1024 px). Library maps are read through the platform (`texture_map_read` / IndexedDB), turned into blob URLs once per SHA (module cache shared by every kit) and decoded with `createImageBitmap`. DX normals: `normalScale.y` negated. Gloss: inverted on a canvas once. `ready()` already waits for every job. Materials whose textures arrive later notify variants (editor selection tints) so they get the maps too. A missing texture keeps the board colour.

### glb
The exporter takes prepared images (`GlbTexture`: base colour bytes, optional normal, optional metallic-roughness packed into G by the caller on a canvas) and a `finishOf(piece)`; textured pieces get `TEXCOORD_0` from `faceUv` and one material per board + finish. Images are embedded as bufferViews (`image/jpeg` or `image/png`). Untextured output is byte-identical to before.

### Project files
Format stays 1 (older apps read new files and ignore `textures.json`); manifest `formatMinor: 1` records the addition. `texturesUsed(design, profile, boardIds)` picks the textures of the design and of the boards its parts use. On open, missing textures are written to the library with `fromProject: true`.

### Interface
Library tab in the session (`libraryTab`). Textures list and detail are `screens/library/Textures*.tsx`; import dialog `components/textures/ImportTextureDialog.tsx`, reachable from the Textures tab, the profile Finish field and the editor Texture picker. Keys ⇧⌘T (Textures) and ⇧⌘I (Import texture…), global scope; ⇧⌘I is free in WebKit (the inspector is ⌥⌘I) and not reserved.

## Risks / Trade-offs

- Large maps (8k) cost memory: the editor uses 1024 px versions; Present uses originals (the path tracer needs them).
- TIFF: WebKit decodes TIFF, Chromium does not; a TIFF that does not decode is refused with a message.
- Licences: timbr bundles no texture; imported files are the user's, stored per user. Test fixtures are synthetic PNGs; the walkthrough uses a CC0 Poly Haven/ambientCG texture downloaded at test time only.

## Decisions made while building the interface

- **Texture override scope.** The editor's Texture override writes a `MaterialRef` with the slot's current board and the finish, through `setMaterial` with the same scopes as colours (this one, all of this kind, whole cabinet). Choosing another board for a slot drops its override: a finish only applies on the board it was chosen with (`partFinish`).
- **Pending targets** live in one `TextureImportProvider`. `choose()` without a target clears any earlier one, and so do cancelling the file chooser and closing the dialog, so an unrelated import never applies to an old slot.
- **Sheet edits** save 400 ms after the last change and at once when the sheet closes.
- **Delete** in a texture's sheet is ⌘⌫ (not in text fields), shown in its tooltip; it asks first and names the boards and projects that use the texture.
- **glb** embeds library textures only; the built-in oak and walnut veneers keep their colour in exports, as before.
- **Fast renders under WebGL 2.** Where WebGPU is missing (WebGL 2 fallback), render targets read bottom up; captures are flipped so fast renders are upright.
