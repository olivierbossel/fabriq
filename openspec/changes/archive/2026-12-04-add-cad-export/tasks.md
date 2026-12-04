# Tasks

## 1. CAD writers

- [x] 1.1 `lib/cad/model.ts`: export model from `layoutParts` (cabinets, part lines, pieces, names, board colours) and the right-handed frame of each piece
- [x] 1.2 `lib/cad/step.ts`: AP214 writer (units, product structure with assemblies and occurrences, box B-rep, colours, string and real encoding, injectable timestamp)
- [x] 1.3 `lib/cad/dxf.ts`: DXF R12 per part line (outline, edge marks, grain arrow, texts, Windows-1252), zip with fflate
- [x] 1.4 `lib/cad/gltf.ts`: GLB writer (nodes per project, cabinet and piece, mesh per line, materials per board)
- [x] 1.5 Tests: STEP entity counts, units, names, references and determinism; DXF parse-back with dxf-parser; glb with the Khronos validator and against the preview's boxes; determinism
- [x] 1.6 Dev-time validation outside the repo: STEP with OpenCascade (STEPControl and XCAF: solids, validity, volumes, boxes, names, colours), DXF with ezdxf audit and a rendering
- [x] 1.7 Commit: `feat(desktop): STEP, DXF and glTF writers for the furniture model`

## 2. Export menu

- [x] 2.1 Export menu entries STEP, DXF (zip), glTF for live projects and stored quotes (profile version of the quote), file names, notes; translations en, fr, de, it
- [x] 2.2 Verify in the app: menu light/dark, en/fr, 960/1280/1600; download the three files from the browser preview and check them again (OpenCascade, ezdxf, glTF validator)
- [x] 2.3 Commit: `feat(desktop): export the furniture as STEP, DXF per panel and glTF`
