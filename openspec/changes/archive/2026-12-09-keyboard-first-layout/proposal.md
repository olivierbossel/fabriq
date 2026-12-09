## Why

The work panels (elevation, 3D, parts, renders) are the product, but the shell takes about 100 px of height and 280–330 px of width around them: a floating sidebar, a 64 px top bar, 12 px gutters and a fixed inspector. Navigation is by mouse only, apart from a handful of shortcuts scattered over raw `keydown` listeners that nobody can discover. Workshop staff spend long sessions on one project; they should get the whole window for the work and reach every view, step and tool by keyboard and by name.

## What Changes

- **Shortcut registry** (`src/lib/shortcuts/`): one capture-phase listener, scopes stacked global → screen → step → tool, key parsing and matching (`mod` is ⌘ on macOS, Ctrl elsewhere; by `key` and `code`), display formatting, single letters ignored in fields, screen shortcuts suspended while a dialog is open. The key map is data (`keymap.ts`), tested for conflicts in every combination of scopes and against macOS and WebKit reserved keys. Every existing raw listener moves to it.
- **⌘? Keyboard shortcuts** dialog listing only the shortcuts active now, by scope and group, with key caps and a filter; also in the palette and behind a `?` button in the top bar.
- **Command palette** reads the registry: every active shortcut is a command with its key (Steps, View, Tools, File, Go to), plus commands without keys (Read drawing, Add to library).
- **Project steps** replace the Edit and Present toggles: Drawing ⌘1 (the source drawing and drawing intake, now inside the project), Design ⌘2 (the editor workspace), Render ⌘3 (Present mode), Build ⌘4 (canvas and inspector). The step is saved per project.
- **Full-screen shell**: the sidebar is hidden and opens over the work with ⌘B; no outer gutters; a 56 px top bar with the breadcrumb, the step tabs in the centre and file, export, `?` and search on the right; on macOS the window title bar is overlaid and the top bar is the drag region.
- **Resizable, collapsible panels that keep their size**: Build inspector, Design side and preview panes, Render side pane; ⌘\ toggles the side panel, ⌥⌘\ the second panel; sizes saved in the session.
- **Focus mode** (⇧⌘F) hides the top bar and every side panel.
- **Shortcut map per step** for views, selection, adding, editing, 3D, render and build tools (design.md), shown in tooltips.
- Session document version 2 (steps per project, pane layouts), migrated from version 1.
- i18n in English, French, German and Italian (`shortcuts.*.ts`); DESIGN.md Layout, Project screen and a new Keyboard section.

## Non-goals

- User-defined key bindings.
- A menu bar mirroring the commands (the native macOS menu stays Tauri's default).
- Keyboard drawing in the elevation (moving boards by arrow keys); arrows choose siblings.
- Changing what the editor, Present mode or intake can do; only how they are reached.

## Capabilities

### New Capabilities
- `keyboard-shortcuts`: the registry, scopes, the ⌘? dialog, palette commands from shortcuts, and the shortcut map of every screen and step.

### Modified Capabilities
- `app-shell`: main navigation (sidebar hidden, overlay on ⌘B, 56 px top bar, no gutters) and the project preview (steps instead of Edit; resizable inspector).
- `session-restore`: steps per project and pane layouts are restored; version 1 documents migrate.
- `drawing-intake`: intake starts from the Drawing step of the project instead of a separate screen.
- `design-editor`: the editor is the Design step; keyboard selection and adding.
- `scene-rendering`: Present mode is the Render step.

## Impact

- `apps/desktop/src`: App.tsx, components/shell (TopBar, AppSidebar, CommandPalette, new StepTabs, ShortcutsDialog), lib/shortcuts (new), lib/session.ts, lib/nav.ts, screens (ProjectScreen, ProjectsSection, IntakeScreen), editor (EditorWorkspace, ElevationEditor, SidePanel), Preview3D, PresentWorkspace, ExportMenu, ProjectFileMenu, PartsList, i18n.
- `components/ui/kbd.tsx` (shadcn) added; `components/ui/sidebar.tsx` loses its own ⌘B listener.
- `src-tauri/tauri.conf.json` (overlay title bar) and the default capability (`core:window:allow-start-dragging`).
- No engine, storage or file-format change.
