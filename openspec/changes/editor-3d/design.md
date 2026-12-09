## Context

The interface spec is docs/scope/editor-ux.md (a study of a leading online configurator's editing UX; behaviour only, timbr's own look and words). The plan's §2.3 asks for a split layout: the 2D front elevation is the editing surface, the 3D preview stands beside it, both on the same selection. Schema v2 supplies the compartment tree and the pure edit operations in `packages/engine/src/edit.ts`; this change is mostly app work on top of them.

## Goals / Non-Goals

Goals: direct manipulation in 2D (click to add, drag with snapping, exact values), a 3D preview good enough to judge the piece (materials, handles, opening fronts), colours and handles with scopes, live checks, undo of everything. Non-goals: see proposal.

## Decisions

1. **Edit mode instead of a Design tab.** The top bar's Edit button toggles the project screen between the view (canvas + inspector with Parts, Checks, Similar) and the editor workspace. The session keeps `inspectorTab: "design"` to reopen in edit mode, so `session-restore` is unchanged. *Alternative*: keep the form in the tab beside a larger canvas — rejected: the study's editor needs three panes.
2. **Old form kept for intake.** `DesignEditor.tsx` (rows form with guessed-value marks) is still used by the intake review and the library job screen, where values guessed by the AI must be confirmed field by field. It is no longer on the project screen. Porting the guessed marks to the new editor is future work.
3. **Layout.** `react-resizable-panels` (via shadcn `resizable`): left 300 px (260–420), middle ≥ 380 px, right 38 % (≥ 300 px). A ResizeObserver switches to compact when the workspace (the window less the sidebar and margins, about 280 px) is under 980 px, so a 1280 px window keeps 2D and 3D side by side: the right pane goes and a 2D | 3D switch takes turns in the middle; the 960 px minimum window still fits.
4. **One selection model** (`lib/editor/selection.ts`): cabinet, upright, column, compartment, board (a fixed divider, identified by the compartment before it), element, front; all carry a `DesignRef`. Part sources (`c1/col0/sec1/top`, `…/door`, `…/drawer2`) map to selections (`selectionOfPath`) so 3D clicks and checks select; `selectionMatcher` gives the reverse for highlighting. After undo or removal the selection settles on its nearest surviving ancestor (`settle`).
5. **Tabs filter layers.** Interior ghosts the fronts and opens them in 3D; Fronts dims the interior, closes the fronts and its niche click offers fronts; Back shows backs and offers back panel and cut-outs.
6. **Drags preview without history.** During a drag the workspace holds a draft design evaluated without a cutting plan (`evaluate(draft, profile, false)`); pointer up records it once. Snapping (`lib/editor/snap.ts`) is pure and tested: 32 mm pitch from the niche floor, equal shares, neighbour edges, a 7 px tolerance converted to mm; Alt drags freely.
7. **Drawers in a tall niche** take a band of 180 mm per drawer at the bottom (or top when clicked above the middle), split off with `splitAt`; a niche at most 1.3× that height is filled whole.
8. **Uprights are not deleted** (remove the column instead) — the study deletes the column too, which surprised us; the tooltip says so.
9. **Column width typed** uses last-column redistribution; **cabinet width typed** asks (proportional / last) when there are several columns.
10. **Glass only with a glass board.** Adding glass (shelf, glass door) is offered only when the profile has a board of kind glass; otherwise the card is disabled with a tooltip saying to add one in the company profile. Templates and "add cabinet" pass `glass: false` without one, and `withoutGlass` strips glass fronts and shelves — so templates never bring a blocking `no_glass_board`. The published profile is never changed.
11. **Handles.** `HandleRef.style` (bar, knob, edge) and `finish` are display data only; the engine keeps deriving hardware from the model id. 3D handles are parametric meshes; the 2D elevation draws them by style, position and orientation.
12. **Door animation** in 3D: doors turn ~100° about their hinge edge, flaps about top or bottom, drawers and pull-outs slide; 0.55 s ease, instant under reduced motion; cabinets with a rotation are not animated (their pivots would need the full transform).
13. **Colour scopes** map to `setMaterial` scopes: element, type (the cabinet's slot, clearing elements' own choice) and cabinet. Recent choices are kept for the session only.
14. **Mirror** (`mirrorCabinet`) reverses columns and width splits, swaps hinges, fillers, overhangs and side cut-outs and mirrors back/top/bottom cut-outs. Cheap and tested, offered in Options.
15. **fitting_not_set** names the fitting from the profile editor labels ("Lift-up mechanism not chosen in the company profile").

## Licences

- `@react-three/drei` 10.7 — MIT (pulls `camera-controls` MIT, `three-stdlib` MIT, `troika-three-text` MIT).
- `react-resizable-panels` 4 — MIT.
- shadcn components (popover, resizable, radio-group) — MIT, copied into the repo.

## Risks / Trade-offs

- Evaluating a draft per pointer move costs a derive per frame on big designs; nesting is skipped while dragging. Acceptable for cabinets of the size handled today.
- The 2D editor shows one cabinet at a time; several cabinets are chosen in the cabinet menu.
- drei adds ~150 kB to the 3D chunk (loaded on demand).
