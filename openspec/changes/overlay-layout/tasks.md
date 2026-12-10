## 1. mtextur child webview and the overlay menu (Rust)

- [x] 1.1 tauri `unstable`; `texture_browser.rs`: child webview of the main window (open at a box, bounds, hide, close), same allowlist, downloads and data store; the separate window removed (tests)
- [x] 1.2 `capabilities/default.json` targets the `main` webview; test that `texture-browser` gets no capability
- [x] 1.3 `menu.rs` (macOS): default menu with View › Close panel (Esc) and the six tab items, enabled while mtextur is shown, and File › Close (⌘W) closing the overlay first; `overlay_state` command with translated labels (tests)
- [x] 1.4 Commit: `feat(desktop): mtextur in a child webview of the main window, overlay menu items`

## 2. Project-first layout with one tabbed overlay (front end)

- [x] 2.1 `lib/nav.ts`: project + overlay model with the former calls as wrappers; `lib/session.ts` v3 with v2 and v1 migration and `restoreProject` (tests)
- [x] 2.2 Shortcut store: `overlay` scope, topmost-dialog rule, the project's keys asleep under the overlay; keymap `overlay` keys, ⇧⌘U, no ⌘B; conflict combinations (tests)
- [x] 2.3 `Overlay.tsx`: tabs with keys in tooltips, actions slot, close, not dismissible without a project, drag strip, motion, tabs kept mounted, focus to the page
- [x] 2.4 `ProjectHost.tsx` in the main window; Projects, Library, Textures, Profile and Settings in tabs (`TopBar` in a tab: actions in the header, back link); sidebar, `LibraryTabs` and `sections.ts` removed
- [x] 2.5 Top bar: project name opens Projects; welcome canvas; palette and ⌘? for the overlay
- [x] 2.6 `MtexturTab`: box and bounds, show/hide with occlusion, inline terms, off state, preview; `overlay-command` from the menu
- [x] 2.7 en/fr/de/it
- [x] 2.8 Commit: `feat(desktop): project-first layout with one tabbed overlay`

## 3. Docs and verification

- [ ] 3.1 DESIGN.md (shell, overlay, welcome, keyboard), ROADMAP row 33
- [ ] 3.2 Headless checks and screenshots (light/dark, EN/FR, 1280/960, every tab, welcome), finish review and fixes
- [ ] 3.3 Commit: `docs(desktop): overlay layout in DESIGN.md and the roadmap`
