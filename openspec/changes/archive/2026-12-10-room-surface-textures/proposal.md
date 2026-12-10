## Why

Render rooms have four built-in floors and painted walls only. Workshops show their furniture to clients in rooms that look like the client's: a specific parquet, a stone tile, a wood-panelled wall. The texture library already holds real-size scans (imported or from mtextur) for boards; the room should be able to use them too, at their real size.

## What Changes

- **Room surfaces**: the Room tab's Floor and Walls each open a texture picker. Floor: the four built-in floors, the built-in veneers (oak, walnut) and the library. Walls: Painted (the wall colour, as today), the built-in veneers and the library. Each texture has a quarter turn and a scale (1 = real size).
- **Real-size mapping**: a texture's tile size in mm maps onto the floor and the walls as it does on boards (one image per tile, grain direction, quarter turn, scale). The ceiling, skirting and window stay as they are.
- **Scene**: `room.floorTexture` and `room.wallTexture` (`{ textureId, rotation, scale }` or `null`) in `scene.json`. Older scenes read with both `null` (the room looks as before); a texture missing from the library falls back to the built-in floor or the wall colour.
- **`.timbr` files** carry the library textures the room uses, with those of the furniture; opening a file adds them to the library.
- **Texture sheet**: "Used by" names projects whose room uses the texture.
- **Keys**: G opens the floor picker, ⇧G the walls picker (Render step).

## Non-goals

- Textures on the ceiling, skirting, window frame or room props.
- Different textures per wall, or tiled patterns composed from several textures.
- Tinting a room texture (the wall colour applies only to painted walls).
- Displacement / parallax from height maps.

## Capabilities

### Modified Capabilities
- `scene-rendering`: Rooms — floor and wall textures from the library and the built-ins, at real size.
- `project-files`: Textures in project files — also the textures the room uses.
- `texture-library`: Textures everywhere — the room's floor and walls; "Used by" lists projects using it in their room.

## Impact

- `packages/project-file` (`scene.ts`: `SurfaceTextureSchema`, `room.floorTexture` / `room.wallTexture`, `sceneTextures`; property tests).
- `apps/desktop`: `components/present/RoomModel.tsx`, `materials.ts` (room surfaces from a texture), `shapes.tsx` (`RBox` takes a texture mapping), `PresentWorkspace.tsx` (Room tab), `components/textures/TexturePicker.tsx` (extra built-in section, "none" label), `lib/project-files.ts` (room textures carried), `screens/library/TexturesScreen.tsx` (Used by), keymap, i18n (en, fr, de, it), `DESIGN.md`.
- No storage migration: the scene is JSON with defaults.
