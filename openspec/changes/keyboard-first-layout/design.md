## Context

The shell (App.tsx, TopBar) framed every screen with a 256 px floating sidebar (56 px rail), 12 px gutters and a 64 px top bar with a 12 px gap: about 100 px of height and 280–330 px of width. The project screen switched modes with two booleans (`editing`, `presenting`) from top-bar buttons; drawing intake was a separate screen. Shortcuts were raw listeners: ⌘K and ⌘O in App.tsx, ⌘S/⇧⌘S and undo/redo in ProjectScreen, Esc/Delete in EditorWorkspace, Esc during a drag in ElevationEditor, ⌘B inside shadcn's sidebar.

## Goals / Non-Goals

Goals: the work area takes at least 88 % of the window height at 1280 × 800; every step, view and tool can be reached by key and by name; the list of shortcuts is discoverable and always matches the screen. Non-goals: user-defined bindings, a native menu bar, keyboard drawing.

## Decisions

### Registry (`src/lib/shortcuts/`)
- `registry.ts` is pure: `parseKeys("mod+shift+s")` → `{mod, shift, alt, ctrl, key}`; `matchEvent(defs, event, platform)`; `formatKeys(keys, mac)`; `conflicts(defs)`; `isReserved(keys)`.
- `mod` is ⌘ on macOS and Ctrl elsewhere. Letters and digits match `event.key` (layout aware, so Y is where the key cap says Y on a Swiss keyboard) or, failing that, `event.code` (⌥1 on macOS gives "¡": `Digit1` matches). Symbols (`? / [ ] , . = \`) match `event.key` ignoring ⇧ and ⌥ (Swiss and French layouts need them to type the symbol) or `event.code` with the exact modifiers. An exact match wins over a loose one, so ⌥⌘\ and ⌘\ stay apart on a US layout.
- Aliases: a definition has one key or several (`["mod+?", "mod+shift+/"]`); the first is displayed.
- `ShortcutsProvider` keeps the registered sets; `useShortcuts(scope, defs)` registers a set while its component is mounted (re-registered when ids, keys or labels change; `run` and `when` are read live through a ref). One `keydown` listener on `window`, capture phase. Order: tool → step → screen → global, newest first inside a scope. A `run` returning `false` lets the next match try and the event go on.
- **Fields**: a shortcut without ⌘/Ctrl never fires while the focus is in an input, textarea, select, contenteditable, or inside a menu, listbox or combobox. ⌘ shortcuts do, except those marked `inFields: false` (undo and redo, which fields keep for their own text).
- **Controls**: Enter, Space, arrows and Escape are left to a focused button, tab, menu item, slider, switch or separator unless the definition says `onControls` (the projects list arrows).
- **Dialogs**: while a dialog, alert dialog, sheet or popover is open (`[role=dialog|alertdialog][data-state=open]`), only tool-scope shortcuts and those marked `inDialog` (⌘K, ⌘?, ⌘B) run. Esc then belongs to the dialog.
- **Fallback**: a definition marked `fallback` runs only when no more specific shortcut takes the key (Esc leaves focus mode only when Esc has nothing to select). The conflict test ignores fallbacks.
- **Commands without keys** (`keys: []`) are registered the same way and appear in the palette only (Read drawing, Add to library, Hide fronts).

### Key map as data
`keymap.ts` holds every key by scope (`global`, `project`, `projects`, `drawing`, `design`, `design3d`, `render`, `build`, `build3d`, `tool`); components take their keys from it, so the test sees what the app binds. `keymap.test.ts` checks: no duplicate key in any combination that can be active together (global + each screen; global + project + each step with its 3D tools; tool scopes over everything), no macOS reserved key (⌘H, ⌘⌥H, ⌘Q, ⌘W, ⌘M, ⌘Tab, ⌘Space, ⌘`, ⌃⌘F, ⌃⌘Q, ⌘⌥Esc), and no WebKit text-editing key (⌘A, ⌘C, ⌘V, ⌘X; ⌘←/→/↑/↓ and ⌥←/→ move the caret).

### Final shortcut map
macOS symbols; Ctrl replaces ⌘ elsewhere. Letters only work outside fields.

| Scope | Key | Action |
|---|---|---|
| Global | ⌘K | Search and commands |
| | ⌘? (⇧⌘/) | Keyboard shortcuts |
| | ⌘B | Sidebar |
| | ⌘N | New project |
| | ⌘O | Open… |
| | ⌘, | Settings |
| | ⇧⌘P | Projects |
| | ⇧⌘L | Library |
| Project | ⌘1 / ⌘2 / ⌘3 / ⌘4 | Drawing / Design / Render / Build |
| | ⌘S / ⇧⌘S | Save / Save as… (Download in the browser) |
| | ⌘E | Export menu |
| | ⌘\ / ⌥⌘\ | Side panel / second panel (preview, gallery) |
| | ⇧⌘F | Focus mode (Esc also leaves it when nothing else uses Esc) |
| Projects list | ↑ / ↓, ↵ | Move, open |
| | N | New project |
| | / | Search (the palette) |
| Drawing | R | Read the drawing / read again |
| | ⌘↵ | Apply to the project (review) |
| Design | I / F / B | Interior / Fronts / Back |
| | 2 / 3 / 0 | 2D only / 3D only / both |
| | P | Preview: 3D or parts |
| | Esc / ↵ | Parent / first child |
| | ← / → | Previous / next at the same level |
| | ⌫ (Delete) | Delete |
| | ⌘D | Duplicate the cabinet |
| | S / G | Shelf / glass shelf (selected niche) |
| | D | Door, hinged left (selected niche) |
| | W | One drawer (selected niche) |
| | R | Hanging rail (selected niche) |
| | V / H | Divide across / divide in height (selected niche) |
| | K | Back panel (selected niche) |
| | E | Equal column widths |
| | ⌘Z / ⇧⌘Z | Undo / redo |
| Design 3D | O / X / Y | Open fronts / exploded / dimensions |
| | . | Fit |
| | ⌥1 – ⌥4 | Front / side / top / ¾ camera |
| Render | ⌘↵ | Render |
| | Esc | Stop (keeps the image) |
| | 1 – 4 | Draft / Standard / High / Best |
| | R / L / C | Room / Light / Camera tab |
| | [ / ] | Previous / next room |
| | , / . | Previous / next light |
| | V | Next camera view |
| | F | Fast preview or path traced |
| | O | Fronts: closed → open → custom (open-fronts control) |
| Build | 2 / 3 / S | 2D / 3D / Sheets |
| | ⌥1 – ⌥4 | Parts / Checks / Similar / Source |
| Build 3D | O / X / Y / . | Open fronts / exploded / dimensions / fit |
| Tool | Esc | Cancel the drag |
| | ← / → | Previous / next render (render viewer) |

Changes from the plan's proposal, after checking the real actions:
- Tab / ⇧Tab for siblings became ← / →: Tab must keep moving the focus (WCAG 2.1.1); arrows are free outside controls.
- Render tabs R / L / C instead of T / G / C (mnemonic; no clash inside Render). Camera presets: V (view) cycles them; Q dropped.
- F in Render toggles fast preview and path tracing (the engine choice); the render still starts with ⌘↵.
- The quick-add letters act on the selected niche (a compartment without parts of its own) and do nothing elsewhere, so Enter / arrows first, then a letter. The pickers planned behind ⇧D, ⇧W, A, C, M, L and = (door types, drawer counts, the add menu, cut-outs, colours, handles, exact size) need the elevation's add popover or the side panel's pages to open from the keyboard; they stay on the pointer for now and have no key, rather than a dead one.
- Y shows the 3D dimensions; the 2D ruler keeps its own toggle.
- `/` in Build had no parts filter field to focus; dropped. Render's ← / → for the gallery live in the render viewer (tool scope).
- O in Render cycles the open-fronts control (Closed, Open, Custom: Custom starts with every front open); it does not clash with Design's O (open fronts in the 3D preview), another step.
- ⌘D duplicates the cabinet of the selection (the engine has no element duplicate).
- `/` on the projects list opens the palette (it lists every project) instead of adding a second search field.
- Hide fronts is a palette command without a key (H divides in height).
- ⌘S / ⇧⌘S, ⌘E, ⌘\ and ⇧⌘F are project-screen shortcuts, not global: they have no meaning elsewhere and ⌘? would list dead keys.

### ⌘? dialog
shadcn `Dialog` (max 640 px, 70 vh scroll) with a filter `Input`, then one block per scope in the stack (Global, the screen's name, the step's name, the tool) and inside it one list per group; each row is the label and its key caps (`Kbd`, shadcn). It lists what is registered and enabled (`when`) at the time it opens, ignoring the dialog's own suspension. Opened by ⌘?, from the palette and from the `?` icon button in the top bar.

### Steps
`ProjectsView` project gets `step?: Step` and the `intake` view goes (old links open the Drawing step). ProjectScreen keeps `step` state, saved per project (`session.steps[projectId]`, 50 most recent). Default for a project seen for the first time: Design (the re-scoped core). Switching step flushes the autosave first (as leaving for intake did).
- **Drawing**: with a stored source drawing, the source viewer and a top-bar "Read again" (R); otherwise, or while reading again, the intake screen embedded in the step (its top-bar actions go into the project's top bar through a `frame` render prop). Reading again starts from the stored source file. Applying a proposal saves the design, reloads the project and opens Design; "New project" opens the new project on Design.
- **Design**: EditorWorkspace without its Done button. **Render**: PresentWorkspace without its Close button. **Build**: the former default screen.

### Shell and top bar
- The sidebar is a shadcn `Sheet` on the left (288 px) holding the same sidebar content; ⌘B or the brand button in the top bar opens it; choosing an item closes it. No icon rail. shadcn's own ⌘B listener is removed (the registry owns ⌘B). Its open state is not saved: an overlay reopened at launch would cover the work.
- Content column without gutters; the top bar is 56 px (48 px on short windows), Card background, one thin bottom border and no shadow: its elegance comes from spacing and alignment, not decoration; screens sit edge to edge with 1 px borders. List pages (Projects, Library, Settings, Profile) keep their cards inside a 12 px padded scroll area.
- Top bar: 20 px side padding (ghost icons sit optically on it), 12–16 px between groups. Left, a 36 px menu button (sidebar, ⌘B) then the breadcrumb (last crumb is the `h1`, 18 px semibold, the Heading role) and the status pill; centre, the step tabs (`ToggleGroup` on a 40 px muted track, 36 px items with 14 px side padding, a tooltip with the hint and the key); right, file menu, export, then shortcuts and search as a pair. Actions in the bar take the 36 px button size. (First drafted at 40 px; raised after review: 40 px read as cramped.)
- macOS: `titleBarStyle: "Overlay"`, `hiddenTitle: true`, `trafficLightPosition` {x 20, y 21}, centred on the 56 px bar (a little low on short windows, where the bar is 48 px); the bar has `data-tauri-drag-region` (empty areas drag; controls do not) and an 84 px left inset only while the window is not fullscreen in the Tauri shell on macOS (`platform.titleBarInset`). Window geometry restore is unchanged (outer size and position); verified to compile; the drag area and the inset need a look in the real window.

### Panels
`WorkPanels` (a thin wrapper over shadcn Resizable) reads and writes `session.panes[layoutId]` (react-resizable-panels v4 `Layout`, a map of panel id to percentage) through `defaultLayout` and `onLayoutChanged`. A collapsed panel is stored at size 0, so collapse survives a restart without a separate flag. Panels: Build `build` (canvas | inspector 30 %, 340–720 px), Design `design` / `design-compact` (side | elevation | preview), Render `render` (side | viewport+gallery). ⌘\ collapses or expands the side panel of the step (inspector in Build); ⌥⌘\ the preview (Design) or the gallery (Render). Focus mode hides the top bar and collapses the panels without saving that state; a floating "Leave focus mode" pill stays top right.

### Session version 2
Adds `steps: Record<projectId, Step>` and `panes: Record<layoutId, Record<panelId, number>>`; both `.catch({})`. Version 1 documents migrate: fields kept, the saved project's step becomes Design when its inspector tab was `design`, Build otherwise.

### Licences
No new dependency. `components/ui/kbd.tsx` is shadcn's (MIT) source; its generated import of an npm package `cn` was replaced with the project's `@/lib/utils`.

## Risks / Trade-offs
- Arrow keys outside fields now select siblings in Design: a user who tabbed to a button keeps the arrows for that control (controls rule).
- The overlay title bar cannot be checked headless; if it misbehaves, removing three keys in `tauri.conf.json` gives the standard bar back and the inset turns itself off.
- Embedding intake in the project screen ties its lifetime to the step: leaving Drawing cancels a reading in progress (as leaving the intake screen did).
