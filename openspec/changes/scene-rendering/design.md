## Context

The project screen already has a 3D preview (React Three Fiber, WebGL) and a build, the engine's parts and layout. `project-files` reserved `scene.json` and `renders/` in the `.timbr` format. The brief asks for photorealistic client renders, with the path tracer as the default output. It allows 3–5 minutes at 1920 px and asks for a Draft quality. It also asks for a client sheet without a price. No question could be asked during the work: decisions below were inferred from the brief, the product rules (PRODUCT.md, DESIGN.md) and measurements.

## Goals / Non-Goals

**Goals**
- Pictures a customer believes: soft sun and sky, global illumination, real materials, reflections and a good camera.
- The pictures and the scene live with the project and its file.
- The interface stays responsive while rendering.

**Non-goals**
- See the proposal: a scanned prop pack, user assets, animation, server or worker rendering, and rendering without WebGPU.

## Decisions

### 1. WebGPU everywhere in Present mode; three-gpu-pathtracer for the final image
- The viewport uses `WebGPURenderer` from `three/webgpu` (three 0.187), in an R3F canvas with a stable module-level `gl` factory. The factory is not inline, because an inline one recreated the renderer mid-render.
- The final image uses `WebGPUPathTracer` from three-gpu-pathtracer 0.0.30 (MIT, with three-mesh-bvh), in the same device:
  - progressive, `maxBounces` 10, `filterGlossyFactor` 0.35, `clampIndirect` 6;
  - stepped with `setTimeout` and `onSubmittedWorkDone`, so the UI never blocks.
- Alternatives rejected:
  - WebGL path tracing: a second renderer and context, and slower on Apple GPUs.
  - Rendering in a worker: OffscreenCanvas and WebGPU in workers is not reliable in WKWebView.
- Without WebGPU the mode shows a short message.

### 2. One grade for preview, path trace and fast render
A TSL output node does the grading. The steps, in order:
1. exposure × white balance (per environment);
2. AgX;
3. a 22 % smoothstep S-curve;
4. vignette 0.16;
5. sRGB.

The preview draws through a `RenderPipeline` with GTAO (half resolution, radius 0.35, mixed at 70 %). The path tracer's output goes through the same node, so the preview, the fast render and the final render match in tone.

### 3. Light: HDRI with the sun taken out, a sky portal and interior exposure
- Each 1k HDR is loaded as float.
- `extractSun` finds the sun disc. It removes the disc from the image and returns a direction, a colour and an intensity (irradiance divided by the colour's luminance) for a `DirectionalLight` with soft PCF shadows.
- The image is turned by moving its pixels (`rotateEquirect`), so the sun comes through the right-hand window at azimuth atan2(0.75, 1) plus the user's rotation. Moving the pixels keeps the path tracer and the rasteriser consistent; three's environment rotation is not honoured the same way by both.
- For the path tracer, a `RectAreaLight` in the window opening acts as a sky portal. Its radiance is the cosine-weighted irradiance of the outward half of the sky, divided by π (`skyPortal`). Cameras do not see it. The window glass casts no shadow rays.
- Without the portal, indoor scenes stayed dark and noisy after 128 samples.
- Interiors are exposed ×4 (`INTERIOR_EXPOSURE`; ×1 in the studio), as a photographer would.
- The rasterised preview has no bounced light. Two adjustments make it read like the room:
  - the sky is turned down to 25 % indoors;
  - a hemisphere light stands in for the window's daylight and the sun's bounce. It is hidden during path tracing.

### 4. Environments: four CC0 Poly Haven HDRIs, 1k bundled, 4k on demand
- Morning (spruit_sunrise), midday (meadow_2), overcast (kloofendal_overcast) and evening (venice_sunset).
- The 1k files and a JPEG thumbnail each are bundled.
- The 4k files (20–25 MB) are downloaded on the desktop through `scene_assets.rs`:
  - https only, host `dl.polyhaven.org`, a fixed path pattern and no query;
  - redirects disabled;
  - sha256 and size pinned in `presets.ts`;
  - the shared `fetch_file` of the local-models download, with progress and resume.
- When the 4k file is present, the final render uses it; the preview keeps the 1k file. The browser preview says 4k is for the desktop app only.

### 5. Geometry and materials
- Parts are `RoundedBoxGeometry` with a ~1 mm bevel, shrunk by 0.1 mm per side so neighbouring parts do not z-fight.
- UVs are in mm along the grain axis. Each face group has its own material, face or edge band.
- `MaterialKit` builds the materials from CC0 PBR textures:

  | Material | Texture | Physical settings |
  |---|---|---|
  | Oak and walnut veneer | Poly Haven | |
  | Herringbone parquet | Poly Haven | clearcoat 0.18 |
  | Tiles with grout | Poly Haven | |
  | Concrete | Poly Haven | |
  | Plaster (walls, normal only) | Poly Haven | |
  | Carpet | ambientCG | |
  | Fabric | ambientCG | |
  | Lacquer | | clearcoat |
  | Glass | | transmission, IOR 1.5 |
  | Brushed metal (handles) | | |
  | Stone, ceramic, leaf | | |

  The board's colour tints the texture.
- A render waits for every texture job (`kit.ready()`) before it starts.

### 6. Rooms are parameters, props are procedural
- `lib/scene/room.ts` computes the room from the preset, the parameters and the furniture bounds:
  - automatic size, with room for the camera;
  - window on the right-hand wall;
  - door on the left;
  - skirting;
  - props placed clear of the furniture and of the camera's line.
- Props are built from boxes, lathes and rods in the kit's materials, with no downloads. They are close enough to read as furnishing, but stylised up close (the plant most of all).
- The kitchen counter is short and near the back, so the camera does not cut it at the frame's edge.

### 7. Camera
- Presets frame the furniture bounds with the chosen focal length and aspect, then walk back along the view line to stay inside the room.
- The free orbit (drei `CameraControls`) is stored in mm.
- Depth of field uses the `PhysicalCamera` f-stop and the focus distance to the target.
- The viewport is letterboxed to the output aspect, so what is seen is what is rendered.

### 8. Quality and time
- Qualities: Draft 32, Standard 128 (default), High 256 and Best 512 samples. OIDN denoising is on by default.
- OIDN uses the "small" HDR + albedo + normal weights, 1.7 MB, Apache-2.0, through oidn-webgpu.
- Stop ends the render with the samples reached, then denoises and saves. Cancel drops the render.

Measured in headless Chrome on an Apple M3 Pro (Metal), 1920 × 1080, Standard quality, denoised:

| Scene | Time |
|---|---|
| Living room, ¾ left, morning | 74.3 s |
| Kitchen, ¾ left, midday (first run) | 66.2 s |
| Kitchen, ¾ left, midday (second run) | 63.8 s |
| Kitchen, ¾ left, midday (shorter counter) | 59.5 s |
| Bedroom, evening | 66.1 s |
| Fast render | 0.4 s |

The path tracer runs at about 9–10 samples per second at 1920 px. Best (512 samples) at 1920 px is therefore about 1 minute, and well inside the brief's 3–5 minutes.

### 9. Storage
- `scene.json` follows a zod schema, version 1, with room, environment, furniture placement, camera, render settings, the render records and the thumbnail render.
- `parseScene` is tolerant: missing fields get defaults, broken renders are dropped, and a damaged scene opens as the default scene.
- Renders are PNG assets with role `render` under `renders/<sha256>.png`.
- On the desktop, SQLite migration 6 adds `projects.scene`. In the browser preview, the scene is kept in the project document.
- The project thumbnail is the chosen render, scaled down, or else the front elevation.

### 10. Client sheet
- `lib/client-sheet-pdf.ts` uses pdf-lib with standard fonts, as the quote PDF does.
- Page 1: the letterhead from the profile's contact, the title, the date and the customer, then the main render (the thumbnail render, else the latest) and up to two more.
- Page 2: the front view and the materials.
  - The front view draws the cabinets where the layout places them. It shows the overall width, the overall height and, when there are several cabinets, each cabinet's width. A line gives the overall width × height × depth.
  - The materials: boards with a colour swatch, thickness and use (carcass, fronts, back, other parts), then edge bands and handles with their quantity.
- Without renders, everything fits on one page.
- Tests check the content, the pages, the embedded images and that no price (CHF, VAT, totals, sheet prices) appears.

### 11. Verification without the Tauri window
The Tauri window and the user's browser tabs belong to the user. The checks therefore ran in a private headless Chrome (playwright-core, `channel: "chrome"`, `--enable-unsafe-webgpu`, Metal adapter), with its own profile, against the running Vite server. That covered:
- the renders above;
- save and reopen (gallery and scene restored in a fresh browser);
- the client sheet export, its pages drawn to PNG with pdf.js;
- light and dark, English and French, at 960, 1280 and 1600 px.

The 4k download was tested with Rust unit tests (URL and name checks), not end to end in the Tauri window.

### 12. Design process note
The impeccable workflow normally starts with a short interview. This work ran as a subagent that could not ask questions, so the direction was inferred from the brief, PRODUCT.md and DESIGN.md: an Operate surface, quiet and precise, with the pictures as the hero. An impeccable finish reviewer then checked the result. Its fixes are in the polish commit:
- field layout and hints;
- selects from `Field`;
- a destructive delete confirm;
- headings on the scale;
- focal lengths in mm;
- a focusable Free view with its reason;
- shorter labels;
- no hex codes on the client sheet.

## Licences

| Asset or code | Source | Licence |
|---|---|---|
| spruit_sunrise, kloofendal_overcast, venice_sunset | Greg Zaal, Poly Haven | CC0 |
| meadow_2 | Sergej Majboroda, Poly Haven | CC0 |
| Oak and walnut veneers | Jenelle van Heerden, Poly Haven | CC0 |
| herringbone_parquet | Jenelle van Heerden, Sergej Majboroda, Poly Haven | CC0 |
| interior_tiles | Charlotte Baglioni, Poly Haven | CC0 |
| concrete_floor_01, white_plaster_02 | Rob Tuytel, Poly Haven | CC0 |
| Carpet016, Fabric026 | ambientCG | CC0 |
| three-gpu-pathtracer, three-mesh-bvh | Garrett Johnson | MIT |
| oidn-webgpu | | MIT |
| OIDN weights | Intel | Apache-2.0 |

The credits are also listed in Settings › About. There is no GPL code in the frontend.

## Risks / Trade-offs

- **WebGPU in WKWebView.** WebGPU in WKWebView depends on the macOS version. Without it, Present mode only shows its message, and the rest of the app is unaffected.
- **Procedural props.** The props are simpler than scanned assets. An optional CC0 prop pack can replace them later without a format change, because props are named kinds in the scene.
- **Path tracer memory at 4k.** At 3840 px, the path tracer holds several float buffers. Leaving the mode disposes them, and the renderer is shared, never duplicated.
