# Fabriq end-to-end tests

Playwright tests of the app's front end in its browser preview: the desktop app's React UI built by Vite, with
`platform.kind === "browser"` (projects, profile and settings in localStorage; files by download and upload).

```sh
pnpm e2e                                   # from the repository root: every test, headless
pnpm --filter @timbr/e2e e2e:ui            # Playwright's UI mode
pnpm --filter @timbr/e2e exec playwright test design   # one file
```

The first time: `pnpm --filter @timbr/e2e exec playwright install chromium`.

- Playwright builds the app into `e2e/.app` (`apps/desktop/vite.e2e.config.ts`, a few seconds) and serves it on a port of
  its own for each checkout: a `pnpm dev` and the tests of other worktrees can run at the same time. `E2E_DEV=1` (and UI
  mode) uses the dev server instead.
- The modules that call the shell (`lib/folders/api.ts`, `lib/updates/api.ts`) or stand for it (`lib/browser-files.ts`) stay apart in that build, so that a test can
  replace them. A new one to fake goes in `FAKED` in the same file.
- The 3D views are drawn by the graphics card on macOS and Windows. GitHub's runners have none: `E2E_SOFTWARE_GL=1` draws
  like them, about ten times slower. There the suite is shared between eight machines.
- On a recent Mac the whole suite takes about 2 minutes with the default number of workers; more workers gain little.
- Each test gets a fresh browser context, so an empty localStorage: a first launch with the sample project
  "Living-room wall unit" and the sample profile. Tests use roles and accessible names in English (`locale: en-US`).
- A test fails on any uncaught error in the page (`tests/fixtures.ts`).
- Shortcuts use `ControlOrMeta`, so the same tests run on macOS (⌘) and Windows/Linux (Ctrl).

| File | Covers |
|---|---|
| `projects.spec.ts` | first launch, new / edit / duplicate / delete project, a name given once (refused when creating and renaming, Open it, names of duplicates), .timbr download and open, close |
| `saving.spec.ts` | Save button and ⌘S (also the field being typed in), nothing to save once undone, kept after a reload; left without saving: recovered, marked in the list, Discard (and Cancel); scene changes; File › Discard changes; the question before leaving (Save, Don't save, Cancel) when closing the project, opening or making another one, closing the window (also in focus mode), and none after deleting it |
| `outside.spec.ts` | projects outside the workspace, on a fake disk (`disk.fake.ts`): Save outside (explained, cancelled, a place in the workspace's folder refused), the notice, its badge and the list's, Save in that file only, the workspace's project as last saved; the file changed elsewhere; a file whose project is in the workspace (cancel, separately, update then discard or save, a colleague has it open); Add to the workspace (a taken name, as a new project, into the one there, file gone); a file of the workspace's folder; kept after a reload |
| `design.spec.ts` | door triangles pointing at the handle, dimensions, width-change dialog, undo / redo, autosave, add cabinet, niches, cabinet menu, 3D tools, a plinth pointed at in 2D lit in 3D, a cabinet pointed at in the cabinet list lit in 2D and 3D, no checks button |
| `history.spec.ts` | one history per step (Design, Scene, Render) undone and redone by button and key without touching the others; the list: names, going back by mouse and key, its element lit in 2D; kept after saving and reopening, gone after a reload or Discard; a field with typed text, then applied; a slider is one change; a message undoes its own change only; the Profile across sections |
| `holes.spec.ts` | a hole in the back dragged both ways, into the niche above, Escape, undo / redo, kept after a reload, moved with keys and arrow buttons |
| `unit-pieces.spec.ts` | pieces of the unit in Design: a worktop added by key over the run, edited, its board, made shorter, cut, joined, deleted from its panel and the keyboard; a filler added on the free side by button and key, its width, none between two cabinets; a plinth front cut, joined, made shorter, deleted with each answer and put back; a side, the bottom and an upright deleted, the warning, put back; a cabinet deleted, the last one kept; undo, reload |
| `wall-units.spec.ts` | a wall unit stays over its base unit when a cabinet is added before them; undo; cabinets in the same place: named and outlined, moved to a free place; none free, each button lighting its cabinets in 2D and 3D: an empty cabinet lowered, base units added, put at the end, deleted, each undone, one kept after a reload; a base unit made tall moves the wall unit over it, undone from the message; a base unit deleted with no place left (menu, key, right-click) puts its wall unit at the right end, undone, kept after a reload; a wall unit moved by its field and by dragging, Escape |
| `stay-put.spec.ts` | a fixed shelf dragged and nudged under a clothes rail leaves the rail where it is, pushes it when it reaches it, Escape, undo, kept after a reload; a shelf among evenly spread ones moved and deleted without moving the others |
| `hardware-3d.spec.ts` | a clothes rail in the 3D view: pointed at and selected in 2D it lights up there, deleted, undo; a hole in the back seen through in Design and in the render scene; Hide fronts with a door, a lift-up door, a drop-down flap and a fixed panel; a fold-down and a pull-out clothes rail opened and closed with Open fronts, with a click (in Design and in Scene) and by name in Scene |
| `grain.spec.ts` | turning the grain from the parts list, the 3D view (one piece, all fronts, keys) and Build; undo, reload, sheet too small, the arrow's colour in both themes, CSV |
| `flat-textures.spec.ts` | Textures on the 2D drawings: off at first, by button, key (not in a field), palette and right-click menu; lines along the grain of a board without an image, a texture, its direction turned and undone, an imported texture at its size; the same setting in Build, on the cutting plan and in the parts list, kept after a reload; the cutting plan and client sheet PDFs with the image in them |
| `units.spec.ts` | add / rename / duplicate / delete / switch units, "All units" in Build |
| `build.spec.ts` | front view, parts list, board filter, Hardware tab, 2D / 3D / Sheets, no checks or warnings |
| `cutting.spec.ts` | how the sheets are cut: a project's own recut limit and priority in the cutting plan (the sheet the limit costs, undo, redo, by key, kept after saving and a reload, back to the workshop's), the workshop's defaults on its saw in the Profile, followed by a project |
| `export.spec.ts` | Export menu: client sheet PDF, CSV (both separators), Excel, STEP (one solid per piece), cutting plan PDF |
| `drawing.spec.ts` | Drawing step, conversion without an AI model, instructions before the reading (fake model), a base unit deleted in the review and a reading with two cabinets in the same place, both separated, refused files |
| `scene.spec.ts` | Scene step: room type, walls, window kept after reload; its place before Render, tabs and step keys; objects hidden, removed, added, turned, placed automatically again, kept after reload; one switch for them all, in Render too |
| `room-plan.spec.ts` | plan of the real room: drawn from the room on screen, wall lengths typed, used, kept after reload, back to a standard room; add, undo, redo, delete, move by key; problems hold it back; a unit that does not fit its place; cancel |
| `room-sketch.spec.ts` | the room read from a sketch with a fake AI answer: instruction, plan beside the sketch, correction, a wall changed and undone, used, kept after reload; failed reading, by hand, leaving; a drawing dropped on Scene or elsewhere; no AI model |
| `render.spec.ts` | Render step: Light and Camera tabs, renderers, empty gallery; saved views (named, gone back to, updated, removed, kept after reload), all rendered with the fast renderer; a render asked for before the 3D view is loaded |
| `profile.spec.ts` | visible sections, editing (kept after reload), add / remove a board, JSON export, bad import |
| `rule-packs.spec.ts` | Profile › Drawing rules and Values: the packs General and Swiss kitchens in a new workspace, a General rule following its value, off, copied, kept after reload; General removed, undone, applied again without a size system; starter rules of earlier versions converted to General; the pack Swiss kitchens cancelled, applied for EURO with one rule off, nothing to edit in it, rule and whole pack off and on, changed to SMS; a pack's value changed and reset beside an own value of the same name; a rule copied to word it differently; pack removed and undone; rules added by an update marked New until seen; copies from earlier versions converted; the Group select, new rule in the group shown, rule moved, group removed and undone, the only group kept; kept after reload |
| `panels.spec.ts` | generic panels: in a new workspace, added from the profile (cancel, some, the rest, never twice, kept after reload) and from the panel choice in Design; another panel keeps the texture; a texture on one piece from 3D (key, undo, back to the group's), from 2D and on a parts line; its own sheets in Build, CSV, Excel and cutting plan, kept after reload |
| `settings.spec.ts` | theme, French interface, AI models (drawing intake only, cloud service), About |
| `shares.spec.ts` | Settings › SMB shares: add, wrong password, hidden share, edit the login, remove with what uses it, kept after reload; chosen for textures and the workspace without a login (the shell's folders are replaced by fake ones) |
| `workspaces.spec.ts` | start screen, new workspace on a share, opened on a second simulated computer; projects, profile and settings both ways, deletion; each project a folder: its file only after Save, a new name, a file added by hand, deletion; a name a colleague just gave refused; a rule pack with its choices on the second computer; read-only project (a change shown once saved), Edit anyway, freed; offline, conflict copy; password of the keys (wrong, skipped, right); switching (asked first with unsaved changes), rename, remove; history and Restore; kept after reload; nothing else shown without a folder; Settings › Workspace: share and folder, new folder (refused name), moved to another folder and the second computer told, current folder not answering (fake folders, as above) |
| `updates.spec.ts` | update notice, install, Later, Check for updates, failures, last change saved first (the shell's updater is replaced by a fake one) |
| `navigation.spec.ts` | command palette (projects, commands, theme, straight to a profile section or Settings page), keyboard steps, tooltips (none from the browser, on hover, for cut-off names), shortcuts help, focus mode, overlay, session restore, the logo and the equal space around it at three window sizes, Textures |
| `context-menu.spec.ts` | right-click menus: the browser's own never shows, on any step; Cut, Copy, Paste and Select all in text fields, in a dialog and in the overlay; in Design, a cabinet added left, right and above (kept after a reload), moved, copied and deleted, a niche divided, filled, copied, a piece deleted from the 3D view and undone, a door's type, a right drag that opens nothing, ⇧F10, the empty space; in Scene, the unit in the 3D room opened, hidden, shown again, turned and edited, an object added and removed, the view saved, renamed and removed; in the room plan, a window added where the wall was clicked, duplicated, undone and deleted; a project, a unit and a line of the parts list from their rows |
| `splash.spec.ts` | the splash screen at launch: twelve different F's, a quarter of a second each, the fade, another draw at the next launch. The other tests run without it (`navigator.webdriver`) |

Not covered (desktop only): the macOS window without its buttons, the file dialogs and the shell's reading and writing of files (`cargo test`), Show in Finder / Explorer, the native menu (Quit, ⌘Q, Edit › Undo and Redo), the window's own close button, native file
drops, local models, the keychain, a real SMB server (`apps/desktop/scripts/test-smb.sh`), the mtextur webview, downloading and installing an update. Not covered on purpose: an actual AI reading, of furniture or of a room (needs a cloud key)
and a path-traced render (needs WebGPU). Dragging units and objects in the 3D room is not tested. The mtextur tab is never opened.
