## Context

Row 33 of the roadmap. The project becomes the main window; the other screens move into one tabbed overlay (user decision: one overlay with tabs; reopen the last project, else Projects over an empty canvas that Esc cannot dismiss). mtextur, until now a separate `texture-browser` window, becomes a tab of that overlay.

## Decisions

### Navigation model
- `Nav` holds `project: {id, tab?, step?, opened?} | null` for the main area and `overlay: OverlayTab | null` (`projects | library | textures | mtextur | profile | settings`). Sub-state stays: `libraryView` (list, job, price list, calibration), `textureId`, `settingsTab`; the Profile section is kept by the profile screen as before.
- API: `openOverlay(tab)`, `toggleOverlay(tab)` (the key of the tab already shown closes it), `closeOverlay()`, `openProject(id, opts)` (closes the overlay), `closeProject()` (opens Projects). The former calls stay as thin wrappers: `openProjects({kind:"list"})` opens the Projects tab, `openProjects({kind:"project"})` opens the project, `openLibrary({kind:"textures", id})` opens the Textures tab, `go("profile")` the Profile tab.
- `closeOverlay` does nothing while no project is open (the Projects tab is then the only way on).
- Leaving the Textures tab forgets the open texture, so its sheet never stays over another tab.

### Session v3
- `{version: 3, project: {id} | null, overlayTab, inspectorTab, canvasView, profileSection, settingsTab, steps, panes}`. `libraryTab` is folded into `overlayTab` (Textures is a tab now) instead of being kept as the plan listed.
- v2 (and v1 through the v2 migration): `section: "projects"` with a project → `project`; any other section → `project: null` and `overlayTab` from the section (`library` + `libraryTab: "textures"` → `textures`). Fields keep their own fallbacks.
- The overlay is not restored at launch, except Projects when no project is open. `restoreProject` returns null when the project is gone or the store fails.

### Overlay (`components/shell/Overlay.tsx`)
- A Radix Dialog (shadcn `dialog` primitives) so focus trap, nested layers and Esc ordering come from Radix. The content element is the whole window (transparent): a 56 px `data-tauri-drag-region` strip on top keeps the title bar draggable over the dim backdrop, and a click in the margin closes. The panel is inset 24 px (16 px under 1100 px) and starts under the strip; `bg-background`, 14 px corners, border, shadow in light only.
- Header (56 px): the shadcn `Tabs` list styled like the step tabs (40 px muted track, Card pill), each tab's key in its tooltip; a portal slot for the active tab's actions (`OverlayActions`); the close button with "Close" and its keys in its tooltip (Esc; Esc / ⌘W on the mtextur tab). Not dismissible (no project): no close button, Esc and margin clicks do nothing.
- Screens keep their code: `TopBar` and `Screen` read `OverlayTabContext`. Inside a tab, `TopBar` sends its status and actions to the header slot and shows parent crumbs as a back link above the page; the screen title is the tab. This keeps each screen's diff small and the project's top bar unchanged.
- Tabs mount on first visit (`React.lazy` chunks as before) and stay mounted until the overlay closes, hidden when inactive, so search and scroll survive a tab switch.
- Motion: backdrop fade and the panel's 4 px rise with a fade, 160 ms ease-out; `motion-reduce` turns it off.
- Toasts while the overlay is open: bottom centre, which lies over the overlay's bottom; while the mtextur tab is shown its native webview would hide them, so the webview box leaves the toast row free and toasts move 16 px from the bottom into the tab's footer row (the simpler of the plan's two options).

- Projects marks the project open behind the overlay (`aria-current`, a quiet "Open" badge); ↵ with no row in focus opens the first other project. The welcome canvas is only the grid and the wordmark: Projects always covers it.

### Shortcuts
- New scope `overlay` in `SCOPE_ORDER` between tool and step. The store's environment says whether the overlay is open and whether it is the topmost open dialog (the last `[role=dialog]` / `[role=alertdialog]` in the document carries `data-overlay`). While a dialog is open, a shortcut runs if its scope is `tool`, if it is `inDialog`, or if its scope is `overlay` and the overlay is on top.
- While the overlay is open, `active()` leaves out the `screen` and `step` sets of the project behind, so ⌘? and ⌘K list only what applies (the overlay's, the tools' and the global ones).
- `useShortcuts("screen", …)` inside a tab registers in `overlay` scope, only while its tab is the active one (`OverlayTabContext`), with the tab name as context.
- Esc stays with Radix (it closes nested sheets, menus and popovers first). A no-op `overlay.close` entry (run returns false, so the key goes on to Radix) lists Esc in ⌘?.
- Global tab keys are `inDialog`. ⇧⌘U is free (key map test). ⌃⇥ / ⌃⇧⇥ (with ⇧⌘] / ⇧⌘[ aliases, since Ctrl+Tab cannot be bound with `ctrl` off macOS) cycle the tabs.
- `ACTIVE_TOGETHER` gains `global + overlay`, `global + overlay + projects`, `global + overlay + textures` and `global + overlay + tool`.

### mtextur child webview
- Tauri `unstable` feature: `Window::add_child(WebviewBuilder::new("texture-browser", External(url)), position, size)` on the main window. It keeps the navigation allowlist, new-window denial, download handling and the persistent `profile_identifier` (macOS 14+; the data directory elsewhere).
- Commands: `texture_browser_open(locale, x, y, width, height)` creates it at the box or shows it again; `texture_browser_bounds(x, y, width, height)` (logical px, rounded, ignored when not finite or ≤ 0); `texture_browser_show` / `texture_browser_hide` keep login and page across tab switches and overlay closes; `texture_browser_close` destroys it (setting turned off). The separate window, its title and its saved size are gone.
- `capabilities/default.json`: `"webviews": ["main"]` instead of `"windows": ["main"]`, since a window pattern would also match the child webview of the main window. A Rust test reads the file and checks, with Tauri's rule (window label or webview label matching a pattern), that `main` is granted and `texture-browser` is not.
- Front end `MtexturTab`: an empty box whose rect (ResizeObserver, window resize, rAF-throttled) goes to `texture_browser_bounds`; shown while the tab is active and nothing else is on top (`useNativeOcclusion`: a MutationObserver on open dialogs other than the overlay), hidden otherwise. A finished download opens the import dialog, which hides the webview until it closes.
- Terms: before acceptance the tab shows the terms panel inline (checkbox, link, Turn on); when turned off in Settings it shows a line and "Open Settings". The browser preview shows Open mtextur in a new tab and the drop zone.

### Esc while the site has the focus
- Key presses in the child webview never reach React. A macOS menu (`menu.rs`, the default Tauri menu rebuilt with a View › Panel group) holds "Close panel" (Esc) and the six tab items (⇧⌘P, ⇧⌘L, ⇧⌘T, ⌥⌘T, ⇧⌘U, ⌘,), enabled only while the mtextur tab is shown; they emit `overlay-command` (`close` or a tab) to `main`.
- Why it can work: wry's child `WKWebView` returns NO from `performKeyEquivalent:`, so ⌘ keys reach the menu; an Esc the page does not handle travels up the responder chain to wry's parent view, whose `keyDown:` hands it to the main menu's `performKeyEquivalent:`. A page that handles Esc itself (closing its own pop-up) keeps it, which matches Radix's inner-layer-first rule.
- Fallback, always present: the File menu's Close Window item (⌘W) is replaced by "Close", which closes the overlay when it is open and the window otherwise. ⌘W is sure to reach the menu from the child webview, so the tab's close tooltip reads "Esc · ⌘W". Plain Esc in the real app is a manual check (no automated run may drive the real window).

### Not done here
- Windows and Linux get no menu; the mtextur tab there closes with the close button or by clicking the main webview first.
- Licences: no new dependency (`unstable` is a Tauri feature flag).
