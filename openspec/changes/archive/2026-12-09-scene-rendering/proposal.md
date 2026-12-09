## Why

The re-scope of timbr goes from a sketch to an editable 3D model to a **client presentation**. Workshops win orders with pictures. Today they send a front elevation, or they pay for an outside renderer to draw the furniture again. With the design already in timbr, the furniture can be shown in a room, lit by daylight, in pictures the customer believes. Those pictures can then go out with a short sheet, before any price is discussed. The user's brief: "photorealistic renders with beautiful shadows, materials, reflections", with an environment map.

## What Changes

**Present mode**
- A Present button in the project's top bar opens the mode, in place of the inspector. It sits beside Edit, and only one of them can be open at a time.
- The mode has a side panel with Room, Light and Camera tabs and a pinned render block, a WebGPU viewport framed to the output format, and a gallery strip.
- The mode is a lazy chunk. Leaving it cancels a running render and frees the GPU memory.

**Rooms**
- Six presets: kitchen, living room, bedroom, office, entrance and studio.
- Rooms are built from parameters:
  - walls and their colour;
  - floor: oak parquet, tiles, concrete or carpet;
  - skirting and ceiling;
  - a window with daylight;
  - an optional door opening;
  - procedural props: sofa, rug, lamps, plant, counter, bed and nightstand, desk and chair, bench, mirror, coat rack.
- The size is automatic from the furniture, or typed in.

**Furniture**
- The furniture reuses the editor's 3D model, built from the build's layout, with PBR materials:
  - wood grain along each part;
  - melamine and lacquer with clearcoat;
  - glass with an IOR of 1.5;
  - metal handles;
  - bevelled edges.
- Doors can be shown closed or open.
- The furniture is placed against the back wall, with an offset.

**Light**
- Four CC0 Poly Haven HDR environments: morning, midday, overcast and evening.
  - Each has a 1k file bundled with the app.
  - The 4k version is downloaded on demand on the desktop, with sha256 checks.
- The environment lights the room and shows its reflections. It is visible through the window.
- Controls: rotation, intensity, and the background visible, blurred or hidden.
- The sun is taken out of the image and becomes a directional light. The window acts as a sky portal.
- The editor's 3D preview gains a light environment map.

**Camera**
- Views: front, ¾ left, ¾ right, close-up, and a free orbit that is remembered.
- Focal lengths from 24 to 85 mm.
- Formats 16:9, 4:3, 1:1 and A4, with a framing guide.
- Optional depth of field.

**Rendering**
- The default is a progressive path tracer (three-gpu-pathtracer, WebGPU):
  - a samples counter and a target (Draft 32, Standard 128, High 256, Best 512);
  - sizes of 1920, 2560 or 3840 px;
  - Stop, which keeps what was reached, and Cancel;
  - OIDN denoising.
- A fast rasterised render is the fallback, with soft shadows, GTAO and the environment.
- All images share one grade: exposure and white balance per environment, AgX, a soft S-curve and a light vignette.

**Gallery**
- Each render is saved into the project with its settings.
- Each render offers a large view, export as PNG or JPEG, set as project thumbnail, "use these settings" and delete.

**Client sheet**
- An A4 PDF made with pdf-lib, from the Export menu. It holds:
  - the workshop letterhead, the title and the customer;
  - up to three renders;
  - the front view with its overall dimensions;
  - the boards with their colours and uses, the edge bands and the handles.
- It carries **no price**.

## Non-goals

- An optional pack of scanned CC0 props: the props are procedural.
- Custom textures or HDRIs imported by the user.
- Animations, turntables or video.
- Rendering on a server or in a worker. Rendering stays on the main thread, in small steps.
- Rendering where WebGPU is missing. The mode then says it needs WebGPU.

## Capabilities

### New Capabilities
- `scene-rendering`: Present mode, rooms, light, camera, path-traced and fast renders, the gallery, HD environments and the client sheet.

### Modified Capabilities
- `project-files`: `scene.json` holds the versioned presentation scene, and the renders are assets under `renders/`.
- `project-storage`: projects keep their presentation scene and renders, and the thumbnail can come from a render.

## Impact

- `@timbr/project-file`: a scene schema (zod, version 1) and render records.
- Rust: migration 6 adds the `scene` column. A new `scene_assets.rs` handles the 4k HDRI downloads (host allow-list, sha256, no redirects).
- Desktop: `components/present/*`, `components/three/HandleMesh.tsx`, `lib/scene/*` and `lib/client-sheet-pdf.ts`. Also `ExportMenu`, `ProjectScreen`, `Preview3D`, Settings › About credits, and i18n in four languages.
- Dependencies:
  - three-gpu-pathtracer 0.0.30 (MIT);
  - three-mesh-bvh 0.10.0 (MIT);
  - oidn-webgpu 0.6.2 (Apache-2.0 weights, MIT code).
- Assets: about 8.8 MB of CC0 textures and HDRIs in `public/scene/`.
