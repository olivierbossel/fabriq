# Design

## Context

The main window opened at the default size, centred, on the active macOS desktop (Space), on the projects list. The user keeps timbr on its own desktop and runs the yabai window manager. macOS has no public API to ask or set which Space a window is on.

## Decisions

### Launch sequence (Rust, `window_session.rs`)
The main window is created hidden (`"visible": false`). In `setup`: restore size and position (`tauri-plugin-window-state`, `skip_initial_state("main")` so the order is ours), keep the window on a display (`fit`), move it to its recorded Space (macOS), `show`, then apply maximised and fullscreen (a fullscreen window makes its own Space, so it is restored with the normal API on the visible window instead of being moved), `set_focus`. Showing a window that is already on its Space means it never appears on the current desktop first. As with any app whose window is on another desktop, activating it switches the screen to that desktop (macOS behaviour).

### Space identity
A Space is listed by `CGSCopyManagedDisplaySpaces` with `ManagedSpaceID` (renumbered after a restart), a `uuid` (persistent; empty for some main desktops), its display (`Display Identifier`) and `type` (0 user desktop, 4 fullscreen). The record (`window-space.json` in the app config directory) keeps id, uuid, display, position among that display's user desktops, fullscreen flag and boot time (`kern.boottime`). `choose` picks: uuid match → id match on the same display when the boot time is unchanged (ids from another boot may now name another desktop) → display + position → nothing (stay). Pure and unit-tested.

### Private functions, fail safe
`_CGSDefaultConnection`, `CGSCopyManagedDisplaySpaces`, `CGSCopySpacesForWindows(cid, 0x7, [wid])`, `CGSMoveWindowsToManagedSpace(cid, [wid], sid)` are resolved with `dlsym(RTLD_DEFAULT, …)` once, not linked: a macOS release that drops one would otherwise stop the app at load time. Missing symbol, null array, wrong CF type, no window number → the function returns nothing and the caller does nothing. The window number comes from `-[NSWindow windowNumber]` via `objc2` on the main thread. These functions are what yabai, Amethyst and similar tools use; they may change with a macOS update (then the feature silently does nothing), and their use would prevent a Mac App Store release. Verified on macOS 26 (Darwin 25.6) with yabai running: yabai reports the restored window on the recorded Space and does not move it back, so no yabai CLI fallback is needed.

### When to record
Space changes raise no event the app sees reliably (yabai or Mission Control moves, desktop switches while the app is in the background), and `tauri dev` restarts and crashes kill the process without a clean quit. So the window is recorded on focus/blur, move, close request and quit, plus every 3 s on the main thread; the files are written only when the value changed (one window-server call and a comparison otherwise). The same poll saves the window-state plugin's file when the geometry changed, so dev restarts keep the size and place too.

### Geometry
`tauri-plugin-window-state` (official, MIT/Apache-2.0) saves size, position, maximised and fullscreen (not visibility: the window must start hidden). Its restore only sets the position when the saved rectangle still touches a display; `fit` then moves the window inside the work area it overlaps most and shrinks it to that area, never below 960 × 600 logical pixels (the configured minimum, which Tauri also enforces). A tiling window manager may resize the window afterwards; that is its job.

### Setting
"Reopen on the same desktop" (Settings › General, macOS only, default on) is stored by the interface as `window.json` (`{ "sameDesktop": bool }`) through `settings_write`; Rust reads it at launch, missing or invalid means on. When off the window is not moved (the desktop is still recorded, so turning it on again works at once).

### Place in the app (frontend, `lib/session.ts`)
One versioned document `session` through `platform.readSettings/writeSettings` (settings file on the desktop, localStorage in the preview): `{ version: 1, section, projects: list | project{id} | quote{id, quoteId}, inspectorTab, canvasView, profileSection, settingsTab }`. Parsed with zod field by field (`.catch(default)`), so one bad field does not lose the rest; another version or non-object → defaults. Saved debounced (300 ms) on change and on `pagehide`. At launch the shell waits for it (a few ms) before the first screen, then checks the project or quote still exists (`fallbackView`); if not, the projects list, without an error. Drawing intake is saved as its project. The inspector tab is restored only at launch (opening a project from the list still starts on Parts); 2D/3D, the profile section and the Settings tab are remembered for the whole session. The AI models section has no tabs.

## Licences
`tauri-plugin-window-state` MIT/Apache-2.0, `objc2` MIT, `core-foundation` MIT/Apache-2.0, `libc` MIT/Apache-2.0 (all already in the dependency tree through Tauri, Rust side only). `zod` MIT (already used by the engine).

## Risks
- A macOS update changes the private functions: guarded, the window then opens on the current desktop.
- Space uuids are not guaranteed by Apple; when empty the id/position fallbacks apply.
- Moving a window into a Space on a display that is asleep or a removed display: `choose` only returns Spaces that are listed now.
