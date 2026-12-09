# Tasks

## 1. Shortcut registry

- [x] 1.1 `lib/shortcuts/registry.ts`: key parsing, matching by key and code (exact before loose), display formatting, field and control rules, conflict and reserved-key checks
- [x] 1.2 `lib/shortcuts/keymap.ts`: the key map by scope; `ShortcutsProvider` and `useShortcuts` (one capture listener, scope order, dialog suspension, fallbacks)
- [x] 1.3 `Kbd` (shadcn) and a `Keys` component for formatted key caps
- [x] 1.4 Tests: parsing, matching (letters, digits with ⌥, symbols on Swiss layouts, aliases), formatting, scope order, field suppression, dialog suspension, no conflicts in any scope combination, no reserved keys
- [x] 1.5 Commit: `feat(desktop): keyboard shortcut registry and key map`

## 2. Existing shortcuts, palette and ⌘? dialog

- [x] 2.1 Move ⌘K, ⌘O, ⌘S, ⇧⌘S, undo/redo, Esc/Delete, Esc during a drag and ⌘B to the registry; remove shadcn's sidebar listener; `keys()` replaced by the registry's formatting
- [x] 2.2 Global shortcuts: ⌘?, ⌘N, ⌘,, ⇧⌘P, ⇧⌘L
- [x] 2.3 ⌘? dialog (active shortcuts by scope and group, filter, key caps); palette commands from the registry (Steps, View, Tools, File, Go to)
- [x] 2.4 i18n `shortcuts.*.ts` (en, fr, de, it)
- [x] 2.5 Commit: `feat(desktop): shortcuts dialog and palette commands from the registry`

## 3. Project steps

- [x] 3.1 `step` replaces `editing` / `presenting`; Drawing (source or embedded intake, read again from the stored file), Design, Render, Build; autosave flushed on step change
- [x] 3.2 `ProjectsView` loses `intake`; apply and new project open the Design step; Read drawing and Add to library in the File menu and the palette
- [x] 3.3 Session version 2: steps per project, pane layouts; migration from version 1; tests
- [x] 3.4 Commit: `feat(desktop): project steps Drawing, Design, Render and Build`

## 4. Shell and top bar

- [x] 4.1 Sidebar as an overlay Sheet (⌘B, menu button), no icon rail, closes on navigation
- [x] 4.2 56 px top bar (48 px on short windows): menu, breadcrumb, status, step tabs with keys in tooltips, file, export, `?`, search; no gutters, edge-to-edge panels
- [x] 4.3 macOS overlay title bar, drag region and traffic-light inset; drag permission
- [x] 4.4 Commit: `feat(desktop): full-screen shell with a 56 px top bar and step tabs`

## 5. Panels and focus mode

- [x] 5.1 `WorkPanels`: resizable, collapsible panels saved in the session (Build inspector, Design side and preview, Render side)
- [x] 5.2 ⌘\ and ⌥⌘\; focus mode ⇧⌘F with its exit pill
- [x] 5.3 Commit: `feat(desktop): resizable panels that keep their size, and focus mode`

## 6. Shortcut map per step

- [x] 6.1 Design: tabs, panes, preview, selection moves, add by key (selected niche), equalise, duplicate, 3D tools (pickers stay on the pointer: see design.md)
- [x] 6.2 Render: render, stop, quality, tabs, rooms, light, camera view, engine, open fronts, gallery
- [x] 6.3 Build: views, inspector tabs, 3D tools; Drawing: read, apply; projects list
- [x] 6.4 Keys in every tooltip of a button with a shortcut
- [x] 6.5 Commit: `feat(desktop): shortcut map for every step`

## 7. Documentation and archive

- [ ] 7.1 DESIGN.md: Layout, Project screen, Editor workspace and a Keyboard section; finish review fixes
- [ ] 7.2 Typecheck, tests, cargo test, `openspec validate --all --strict`, desktop build; keyboard walkthrough and screenshots
- [ ] 7.3 Commit: `docs(desktop): keyboard-first layout in DESIGN.md`
- [ ] 7.4 Archive the change, ROADMAP row Done; commit `chore(openspec): archive keyboard-first-layout`
