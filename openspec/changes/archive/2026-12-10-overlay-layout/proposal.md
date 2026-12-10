## Why

The project is the work, but today it is one section among four behind a sidebar sheet (⌘B), and mtextur opens in a window of its own. The user wants the open project to fill the main window, no sidebar, and everything else (projects, library, textures, mtextur, profile, settings) to open over the project in one near-fullscreen panel that Esc closes.

## What Changes

- **Project-first main window.** The main area shows the open project (or a quiet welcome canvas when none is open). The project's top bar keeps its step tabs; its name is a button that opens Projects (⇧⌘P).
- **One overlay with tabs**: Projects, Library, Textures, mtextur, Profile, Settings. A near-fullscreen panel inset 24 px (16 px under 1100 px), below the title bar, with the project dimmed behind. Esc, the close button or a click in the margin closes it; nested sheets and menus close first. ⌃⇥ / ⌃⇧⇥ cycle the tabs. Each tab mounts on first visit and stays mounted while the overlay is open.
- **Launch**: the last project reopens with no overlay; without one, Projects opens over the welcome canvas and cannot be dismissed until a project is open.
- **Shortcuts**: ⇧⌘P Projects, ⇧⌘L Library, ⇧⌘T Textures, ⌥⌘T mtextur, ⇧⌘U Profile (new), ⌘, Settings open their tab, switch to it, or close the overlay when it already shows it; they work while dialogs are open. A new `overlay` scope (between tool and step) runs while the overlay is the topmost dialog; screens shown in a tab register their screen keys in it. **BREAKING**: ⌘B and the sidebar are removed.
- **mtextur as a tab**: the site loads in a child webview of the main window (Tauri `unstable` multi-webview) placed over the tab's box, hidden (not destroyed) when the tab or overlay closes, hidden while another dialog is on top. The capability targets the `main` webview only, so the mtextur webview has no IPC (Rust test). A native View menu gives Esc (Close panel) and the tab keys while the site has the focus; ⌘W also closes the overlay.
- **Terms gate inline**: before the terms are accepted the mtextur tab shows them as a panel; turned off it says so with a button to Settings.
- **Session v3**: `project` (or none) and the last overlay tab; v2 and v1 documents migrate.
- Library › Textures becomes its own tab; the Library's Jobs | Textures switch goes away.

## Non-goals

- No change to the project steps, the editor, Present or the engine.
- No script, no IPC and no DOM reading in the mtextur webview; no automated test touches mtextur.com.
- No native menu on Windows and Linux (Tauri sets none there today); the overlay keys work there through the main webview only.
- Pricing stays out of the interface.

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `app-shell`: main navigation becomes the project plus one tabbed overlay; command palette; profile in use shown in the Profile tab.
- `keyboard-shortcuts`: overlay scope, dialog rule, map without ⌘B and with ⇧⌘U, ⌃⇥; texture and mtextur keys open tabs.
- `texture-browser`: mtextur in a child webview of the main window as an overlay tab; inline terms.
- `session-restore`: session v3 (project or none, last overlay tab).
- `texture-library`: Textures is an overlay tab, not a Library tab.

## Impact

- Front end: `App.tsx`, `lib/{nav,session}.ts`, `lib/shortcuts/*`, `components/shell/{Overlay,TopBar,CommandPalette,ShortcutsDialog}.tsx`, removed `AppSidebar.tsx`, `LibraryTabs.tsx`, `sections.ts`; new `screens/ProjectHost.tsx`, `components/textures/MtexturTab.tsx`; screens shown in tabs; i18n in four languages; DESIGN.md.
- Rust: `Cargo.toml` (tauri `unstable`), `capabilities/default.json` (`webviews: ["main"]`), `texture_browser.rs` (child webview, bounds/show/hide), new `menu.rs` (macOS menu with the overlay items), `lib.rs`.
- No new dependency.
