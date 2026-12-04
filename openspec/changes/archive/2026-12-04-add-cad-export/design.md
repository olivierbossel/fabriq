# Design

## Context

`layoutParts` (packages/engine/src/layout.ts) gives every piece of the parts list as an axis-aligned box in millimetres (x width, y depth from the carcass front, z height), with its line id, role, board, cabinet and which axis carries its length, width and thickness. The 3D preview draws these boxes. Stored quotes keep the resolved cabinets and the parts list in their snapshot and record the profile version they were priced with (already loaded for a stored quote's screen through `pricedWith`). The export plumbing exists: `platform.saveAs` (native save dialog opened by Rust, or a browser download), `saveDocument` with the "Show in folder" notice, `exportName` for file names, and the Export menu in the project's top bar.

## Decisions

### 1. One export model from the layout
`lib/cad/model.ts` builds `{ cabinets: [{ cabinet, placement, name, parts: [{ line, name, board, color, pieces }] }] }` from `layoutParts(quote, profile)`: cabinets in design order, lines in parts-list order, pieces in layout order. The three writers read only this model, so they agree on names, colours and positions, and nothing is recomputed: sizes are the part lines', positions the layout's.

For a **stored quote** the input is the snapshot's `cabinets` and `parts` and the profile version the quote was priced with (the profile the stored quote screen already uses). The layout needs the construction standards (back type, door gap…) that version holds; when that version is not stored any more the screen falls back to the profile in use, as it does for the 3D preview.

**Piece frame.** Each piece also gets its own frame: X along the length (the grain), Y along the width, Z through the thickness, origin at a corner, right-handed. When length × thickness would point against the width axis, the origin moves to the far side of the width so the local box [0, L] × [0, W] × [0, T] covers the piece exactly. STEP uses it; a test checks the eight corners against the layout box for every piece.

### 2. STEP written in TypeScript, not with OpenCascade
OpenCascade (and opencascade.js) is LGPL-2.1, which the project keeps out of the frontend bundle, and a 10–40 MB WebAssembly kernel is out of proportion for boxes. A box B-rep is small and fully specified, so `lib/cad/step.ts` writes ISO 10303-21 directly:

- **Schema** AP214 (`AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }`): what OpenCascade, FreeCAD, SolidWorks, Fusion, Inventor, Rhino and Onshape all read with colours and assembly names. AP242 adds PMI and tessellation we do not use.
- **Units**: millimetre length unit, radian, steradian, uncertainty 1e-7 mm.
- **Product structure**: root PRODUCT (the project) → one PRODUCT per cabinet ("c1 Wall unit", described with its outside size) → one PRODUCT per parts-list line ("P01 Side", described with its board and size). Children are attached by NEXT_ASSEMBLY_USAGE_OCCURRENCE with a CONTEXT_DEPENDENT_SHAPE_REPRESENTATION whose ITEM_DEFINED_TRANSFORMATION maps the child's origin axis to an AXIS2_PLACEMENT_3D in the parent's SHAPE_REPRESENTATION. A line with quantity 3 is one part used three times, as in a CAD bill of materials. Pieces sit in cabinet coordinates, cabinets at their layout origin.
- **Geometry** per part line: ADVANCED_BREP_SHAPE_REPRESENTATION with a MANIFOLD_SOLID_BREP of a CLOSED_SHELL of 6 ADVANCED_FACEs on PLANEs, 12 EDGE_CURVEs on LINEs, 8 VERTEX_POINTs; face loops counter-clockwise seen from outside, so normals point out (positive volume). Holes, grooves and edge banding are not modelled: the solid is the panel's cut size.
- **Colours**: per part, STYLED_ITEM on the solid → PRESENTATION_STYLE_ASSIGNMENT → SURFACE_STYLE_USAGE(.BOTH.) → … → COLOUR_RGB of the board's decor colour (sRGB 0–1, as CAD systems read it), one style chain per colour, all in a MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION. A board without a colour gets the preview's neutral fallback (data, not a made-up decor).
- **Strings**: names in the interface language; characters outside printable ASCII as `\X2\…\X0\` (UTF-16, ISO 10303-21 §6.4.3.3), apostrophes and backslashes doubled. Reals always carry a decimal point, rounded to 1e-6 mm.
- **Determinism**: entities are numbered in model order (forward references to reserved ids where a representation lists placements written later). The header's FILE_NAME time stamp is the only variable part and is passed in.

**Validation** (dev time, outside the product): the files of the sample project (also in French with accents and «» in the project name) and of a two-cabinet design were read with OpenCascade 8.0 through OCP 8.0.1 (`cadquery-ocp`: OCP bindings Apache-2.0, OpenCascade LGPL-2.1; in a scratch Python venv, not in the repo): `STEPControl_Reader` finds one solid per piece, every solid passes `BRepCheck_Analyzer`, every volume is positive and equals its bounding box, the bounding boxes equal the layout's boxes; `STEPCAFControl_Reader` (XCAF) finds one root assembly with one sub-assembly per cabinet, every leaf name ("P01 Côté") and every colour equal to the board's. The vitest suite checks the entity graph (counts per entity type, every reference resolves, units, names, sizes, determinism).

### 3. DXF: R12, one drawing per part line, zipped
- **Version**: AC1009 (R12) ASCII. Every CAM and nesting program (and AutoCAD, LibreCAD, QCAD, Inkscape) reads R12; it needs no handles, classes or objects section, and its closed POLYLINE is what CAM contour tools pick up. Newer versions buy nothing for outlines and text.
- **Units**: millimetres, written at true size; `$INSUNITS` 4 and `$MEASUREMENT` 1 in the header for readers that honour them.
- **Encoding**: Windows-1252 as R12 files are, declared with `$DWGCODEPAGE ANSI_1252`, so é, ü, à, ç in roles and board names stay readable; characters outside it as `\U+XXXX`; CRLF line ends.
- **Drawing** (the panel seen from its face): X along the length (grain), Y along the width, lower-left corner at 0,0. Layers with fixed colours: OUTLINE (7) the closed contour; EDGES (1) a line just inside each banded side with "L1 ABS-W1000-1" beside it (L1 at y = 0, the visible front edge of carcass parts; L2 at y = width; W1 at x = 0; W2 at x = length, the cut list's naming); GRAIN (3) an arrow along X with the word "Grain" when the board has a grain and the part follows it; TEXT (5) five lines: "P01 Side", "Board W1000-19 Premium white", "1920 x 420 mm, thickness 19 mm, qty 2", "Cabinet c1 Wall unit", "Holes 16, hinge cups 0, grooves 1". Text height follows the panel size (1–20 mm) so the block fits inside small drawer parts.
- **Operations**: counts only. Hole and groove positions are not in the engine's output yet; machine exporters (row 16) will place them.
- **Files**: `P01-side.dxf` (line id and role in the interface language), all in one zip built with `fflate` (MIT, already a dependency of write-excel-file); entry times take the injectable timestamp, so the archive is byte-identical for the same input.
- **Validation**: tests parse every drawing back with `dxf-parser` (MIT) and check the version, layers, the outline's vertices at true size, the texts, the number of edge marks and grain lines. At dev time every file was read with `ezdxf` 1.4 (`readfile`, not recover) and passed `doc.audit()` with no error and no fix, and was rendered to PNG with ezdxf's drawing add-on to look at the layout.

### 4. glTF written directly
three.js `GLTFExporter` needs a scene graph and, for .glb, `FileReader`/`Blob` (browser only), and its output is not under our tests in Node. The model is boxes, so `lib/cad/gltf.ts` writes the GLB container itself (JSON chunk + BIN chunk):
- glTF axes and units: metres, Y up; X = x, Y = z, Z = −y as the 3D preview's `sceneBox`; a test checks every node's box against `sceneBox` of the same piece.
- Nodes: root (project) → cabinets (translation to their origin) → pieces ("P07 Shelf, adjustable (2/6)", `extras` with part id, role, cabinet, board, length, width, thickness). One box mesh per part line (24 vertices with flat normals, 36 uint16 indices), shared by its pieces. One material per board (`"H1145-19 Bardolino oak"`), `baseColorFactor` = decor colour converted from sRGB to linear, metallic 0, roughness 0.8.
- **Validation**: the Khronos glTF validator (`gltf-validator`, Apache-2.0, dev dependency) reports no error, warning, info or hint in the tests.

### 5. Interface
- Export menu (top bar, both live project and stored quote): Cut list · CSV, Cut list · Excel, separator, **3D model · STEP**, **Panels · DXF (zip)**, **3D model · glTF** with a one-line note "Panels as boxes: holes and grooves are not modelled", separator, the PDF entry. Lucide icons: Box, Layers, Shapes. Same disabled state as the cut list (an invalid design shows the last valid result, which is not exported).
- File names via `exportName`: `living-room-wall-unit-quote-2-3d-model.step`, `…-panels-dxf.zip`, `…-3d-model.glb`; words translated.
- The writers are loaded with `import()` when chosen, so they stay out of the start-up chunk; saving goes through `saveDocument` (native dialog and "Show in folder" on the desktop, download in the browser). The Rust `export_save` command already takes any extension: no Rust change.

### 6. Libraries
| Package | Version | Licence | Use |
|---|---|---|---|
| `fflate` | 0.8.3 | MIT | zip of the DXF drawings (app) |
| `dxf-parser` | 1.1.2 | MIT (dep `loglevel` MIT) | tests: parse the DXF back |
| `gltf-validator` | 2.0.0-dev.3.10 | Apache-2.0 | tests: Khronos validation of the .glb |
| `cadquery-ocp` (Python) | 8.0.1 | Apache-2.0 bindings, OpenCascade LGPL-2.1 | dev-time check only, scratch venv, not in the repo |
| `ezdxf` (Python) | 1.4.5 | MIT | dev-time check only |

## Risks / Trade-offs
- Panels are boxes at cut size: an edge band's thickness is not added, and doors overlap nothing. CAD users who need machining detail must wait for the machine exporters.
- STEP colours are on the part (solid), not per piece: all pieces of a line share a board, so this loses nothing.
- Some old R12-only readers show `\U+XXXX` literally for characters outside Windows-1252 (rare in FR/DE/IT names).
- glTF meshes per line are axis-aligned in the scene (no rotation), so a viewer sees the same orientation as the preview but the mesh's own axes are not the panel's length/width; the panel's dimensions are in `extras`.
