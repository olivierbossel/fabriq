## Context

Present builds the room in `RoomModel.tsx` from `scene.room`: a floor box with one of four built-in floor materials (`MaterialKit.floor`, CC0 scans under `/scene/textures`, a square `tile` in mm) and wall boxes in painted plaster (`MaterialKit.wall`). Boards already use library textures through `MaterialKit.board`, which reads the texture record (`peekTexture` / `loadTexture`), its maps at real size (`textureMapping`) and writes UVs in mm (`partGeometry` → `writeUvs`). `.timbr` files carry the library textures of the design and the profile's boards (`projectTextures`).

## Goals / Non-Goals

**Goals:** library and built-in textures on the room's floor and walls, at real size, chosen in the Room tab with keys, saved in `scene.json`, carried in `.timbr`; old scenes unchanged.

**Non-Goals:** see the proposal.

## Decisions

### Scene fields, no version bump
`room.floorTexture` and `room.wallTexture`: `SurfaceTextureSchema = { textureId: string (1–64), rotation: 0 | 90 (default 0), scale: 0.1–10 (default 1) }`, nullable, default `null`.
- *Why no `SCENE_SCHEMA_VERSION` bump*: both fields default to `null`, so every older scene reads unchanged, and an older app reading a newer scene drops the unknown fields (zod strips them) and shows the built-in floor and the wall colour. The migration is the identity; property tests check that any version 2 scene without the fields parses to the same scene with `null`s, and that scenes with them round-trip.
- `floor` (the built-in kind) stays: with `floorTexture` set it is the fallback when the texture is missing; choosing a built-in floor clears `floorTexture`. Painted walls = `wallTexture: null`.
- A preset (Kitchen, …) brings its built-in floor and wall colour and clears both textures, as it resets the floor today.

### Materials from the board path
`MaterialKit.surface(textureId, place, onReady)` returns `{ material, mapping }` by calling `board()` with a pseudo board (`kind: "solid"` for a wood decor, `"chipboard"` otherwise, colour `#ffffff`) and a finish `{ textureId, rotation, scale }`.
- *Why*: one path for decoding maps (DirectX normals, gloss inversion, AO, metalness), at the kit's quality, cached and disposed with the kit; `ready()` waits for them before a render.
- Library textures show their own colour (no tint); the built-in veneers show their scan colour (named textures).
- A library texture not in the library: `surface` returns `null` and the room uses the built-in floor or the painted wall.

### Real size on room boxes
`RBox` takes `tile: number | TextureMapping` and passes it to `partGeometry` (which already accepts a mapping). Floor: grain along X (across the room); walls: grain along each wall's length, so a vertical-grain panelling texture runs floor to ceiling. Rotation and scale come from the scene field through `textureMapping`.

### Picker
`TexturePickerDialog` gains:
- `extra?: { label; options: { id; name; thumb }[] }` shown first (the built-in floors as `floor:oak`, `floor:tiles`, …, with their scan as thumbnail);
- `noneLabel?` and `noneColor?` for the "none" tile (Walls: "Painted" in the wall colour), and `allowNone` (false for the floor: a floor is always one of the options);
- `aside`: the quarter turn (0° / 90° segmented) and scale (%) for the chosen texture, applied with it.
The Room tab shows Floor and Walls as `TextureButton`s (thumbnail and name) opening it; Walls keeps its colour swatches under the button while painted.

### Keys
Render scope: `floorTexture: "g"` (G for ground), `wallTexture: "shift+g"`. Both open the Room tab and the picker. G and ⇧G are free in the Render, global and project scopes; the keymap conflict test covers them.

### Files and "Used by"
`sceneTextures(scene)` (project-file) lists the library texture ids of the room. `projectTextures(project, profile, deps, scene?)` adds them, so `.timbr` files carry them; `restoreTextures` already adds missing textures on open. The texture sheet's "Used by" checks `texturesUsed(design)` and `sceneTextures(scene)` for each project.

## Risks / Trade-offs

- **Large floor textures** (4k maps on a 6 m floor) → the kit already caps map size (4096 full, 1024 light) and decodes off the main thread via `mapBitmap`.
- **Repetition on large floors** at real size is visible with small scans → the scale lets the user enlarge; no anti-tiling (non-goal).
- **Older app opening a newer `.timbr`** → the room shows its built-in floor and painted walls; the carried textures still enter the library.
