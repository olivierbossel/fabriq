# Proposal

## Why

The engine places every piece of the parts list in space (`layoutParts`) and the app shows it in 3D, but the geometry cannot leave the app. Workshops hand furniture to CAD (an architect's or the workshop's own: SolidWorks, Fusion, FreeCAD, Inventor), to nesting and CAM software that reads one DXF outline per panel, and to viewers, configurators or customers who open glTF. Roadmap row 13 (`add-cad-export`): STEP, DXF per panel, glTF.

## What Changes

- **STEP** (ISO 10303-21, AP214 `AUTOMOTIVE_DESIGN`, millimetres) of the whole furniture: a root assembly named after the project, one sub-assembly per cabinet, one part per parts-list line placed once per piece, so a CAD bill of materials counts what the cut list counts. Each part is a rectangular box B-rep in its own frame (X along the length/grain, Y the width, Z the thickness), named "P01 Side" (id and role in the interface language), described with its board and size, coloured with the board's decor colour from the profile. Holes, grooves and edge banding are not modelled. Written in TypeScript in the app, no CAD kernel.
- **DXF per panel**: one drawing per parts-list line in a zip, DXF R12 (AC1009) ASCII in Windows-1252: the outline at true size on layer OUTLINE (closed polyline), the grain arrow on GRAIN when the board has a grain, a mark with the band code along every banded side on EDGES, and text on TEXT (part and role, board, size and thickness, quantity, cabinet, counts of holes, hinge cups and grooves). No hole or groove geometry yet (machine exporters, row 16).
- **glTF 2.0 binary (.glb)** of the 3D model: nodes named after the project, cabinets and pieces ("P07 Shelf, adjustable (2/6)") with the part's data in `extras`, one material per board with its decor colour, placed exactly as the 3D preview draws them.
- **Same input, same file**: entity numbers, node order and zip entries follow the parts list; the only time-dependent bytes (STEP header date, zip entry times) take an injectable timestamp.
- **UI**: three more entries in the project's Export menu, beside the cut list and PDF: "3D model · STEP", "Panels · DXF (zip)", "3D model · glTF", for the live project and for a stored quote (its snapshot's resolved cabinets and parts, laid out with the profile version the quote was priced with). File names from the project name and quote number. Texts in en, fr, de, it.

## Non-goals

- Holes, hinge cups, grooves, edge-band thickness or rounded edges in the geometry; machining data (Homag MPR, Biesse CIX…) is change 16.
- Hardware models (hinges, slides, handles) in the 3D files.
- Importing STEP, DXF or glTF.
- Sheet layouts (nesting) as DXF: change 14.
- An OpenCascade kernel in the app (LGPL-2.1; not needed for boxes).

## Capabilities

### New Capabilities
- `cad-export`: STEP, DXF per panel and glTF of a project's or stored quote's furniture, from the engine's part layout.

### Modified Capabilities
- None. The Export menu requirement of `cutlist-export` is unchanged; the new entries are specified in `cad-export`.

## Impact

- `apps/desktop/src/lib/cad/`: `model.ts` (export model from `layoutParts`, piece frames), `step.ts`, `dxf.ts`, `gltf.ts`, `export.ts` (file building for the menu, loaded on demand), vitest (`cad.test.ts`).
- `apps/desktop/src/components/ExportMenu.tsx`: three entries; `ProjectScreen.tsx` passes the profile the parts were laid out with.
- Translations en, fr, de, it.
- Dependencies: `fflate` (MIT, already in the tree through write-excel-file, now direct) for the zip; tests only: `dxf-parser` (MIT), `gltf-validator` (Apache-2.0). Dev-time checks outside the repo: OpenCascade via `cadquery-ocp` (LGPL-2.1, Python, scratch venv), `ezdxf` (MIT).
- `docs/ROADMAP.md`: row 13 marked Done.
