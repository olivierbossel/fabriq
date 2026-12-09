# Tasks

## 1. Scene format

- [x] 1.1 `@timbr/project-file`: versioned scene schema (zod) for room, environment, placement, camera and render settings, render records and the thumbnail render; tolerant `parseScene` (defaults, keeps valid renders)
- [x] 1.2 Renders stored under `renders/<sha256>.<ext>` as assets with role `render`; `scene.json` written validated and read back; a damaged scene opens as the default scene
- [x] 1.3 Tests: defaults from the placeholder, partial scenes, ranges, fallback, renders round trip, damaged scene
- [x] 1.4 Commit: `feat(project-file): presentation scene and renders in .timbr files`

## 2. Storage

- [x] 2.1 Migration 6: `scene` column on projects (Rust), patch and duplicate; cargo tests
- [x] 2.2 Project stores (SQLite and browser) carry the scene and remove assets; file save and open write and read the scene and renders; the thumbnail comes from the chosen render
- [x] 2.3 Render records: add, delete (asset removed), set as thumbnail; tests
- [x] 2.4 Commit: `feat(desktop): scene and renders stored with the project`

## 3. Scene maths

- [x] 3.1 Room layout from the preset, the room parameters and the furniture bounds (size, window, door, skirting, props, furniture snapped to the back wall)
- [x] 3.2 Camera presets, focal length to field of view, output sizes per aspect, framing inside the room; environment sun extraction
- [x] 3.3 Tests for room maths, camera framing and output sizes
- [x] 3.4 Commit: `feat(desktop): room, placement and camera maths for presentation scenes`

## 4. Present mode

- [x] 4.1 Assets: CC0 PBR textures (Poly Haven, ambientCG), four CC0 HDRIs at 1k, OIDN small weights; licences in design.md and Settings › About
- [x] 4.2 Present workspace (lazy chunk): Room, Light, Camera and Render panels; WebGPU viewport framed to the output aspect; orbit and presets
- [x] 4.3 Room, props and furniture models with PBR materials (wood grain along the panel, melamine, lacquer, glass, metal handles, edge bands, bevelled edges)
- [x] 4.4 Path tracer (three-gpu-pathtracer, WebGPU) with samples counter, target, size, Stop, OIDN denoise; fast rasterised render (soft shadows, GTAO, environment); output with AgX, white balance and vignette
- [x] 4.5 Gallery: large view, export PNG/JPEG, delete, set as thumbnail, use the render's settings
- [x] 4.6 HD environments (4k) downloaded on demand with sha256 checks
- [x] 4.7 Strings in en, fr, de, it
- [x] 4.8 Commit: `feat(desktop): present mode with path-traced renders and a gallery`

## 5. Client sheet

- [x] 5.1 Client sheet PDF (pdf-lib): title, customer, workshop identity, chosen renders, front view with overall dimensions, materials and colours, no price; Export menu entry
- [x] 5.2 Tests: content, no price, pages
- [x] 5.3 Commit: `feat(desktop): client sheet PDF`

## 6. Verification

- [x] 6.1 Kitchen and living room renders of the sample to the target samples, timed; images reviewed and iterated
- [x] 6.2 Save, reopen, gallery and scene restored; client sheet exported and inspected
- [x] 6.3 Light/dark, EN/FR, 960/1280/1600; finish review fixes
- [x] 6.4 Commit: `fix(desktop): present mode polish after review`

## 7. Specs and archive

- [x] 7.1 Proposal, design, spec deltas, tasks; ROADMAP row; `openspec validate scene-rendering --strict`
- [x] 7.2 Commit: `docs(openspec): scene-rendering change`
