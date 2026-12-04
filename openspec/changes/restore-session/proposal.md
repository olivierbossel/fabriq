# Proposal

## Why

Every launch starts from scratch: the window opens at its default size in the middle of the main screen, on whichever macOS desktop (Space) is active, on the projects list. A workshop that keeps timbr on its own desktop beside the CAD software, sized to a second screen and open on the project being quoted, has to put all of it back by hand every morning. The user asked: "when relaunching the app, relaunch it in the same space it was previously", meaning macOS Spaces, and the rest of the session should come back with it.

## What Changes

- **Place in the app**: the section, the open project or stored quote, the project's inspector tab (Parts, Design, Checks, Quotes), the canvas view (2D/3D), the Company profile section and the Settings tab are saved as they change (a small versioned JSON document through the platform layer: a settings file on the desktop, `localStorage` in the browser preview) and restored at launch. A project or quote that no longer exists falls back to the projects list without an error. Drawing intake reopens as its project (the scan is not kept).
- **Window geometry**: size, position, display and maximised/fullscreen state are saved on close and quit and restored at launch (`tauri-plugin-window-state`), kept inside the visible area of a display when the screen layout changed, never below the 960 × 600 minimum.
- **macOS desktop (Space)**: the window is created hidden, moved to the Space it was on when the app was last used, then shown, so it never jumps. Space ids change after a restart, so the Space is also identified by its persistent uuid and by its display and position among that display's desktops; when none of them matches, the window stays on the current desktop. A fullscreen window is restored as fullscreen instead. This uses private macOS window-server functions, resolved at run time and guarded: when they are missing or return nothing the app silently does nothing.
- **Settings › General**: "Reopen on the same desktop" (macOS only, on by default).

## Non-goals

- Multiple windows, tabs or several open projects.
- Unsaved state beyond what is already autosaved (the design editor's undo history, an unsubmitted dialog, the scanned drawing during intake, scroll positions, selection in the drawing).
- Spaces on Windows or Linux virtual desktops.
- A Mac App Store build (the private Space functions rule it out; the feature can be compiled out if that is ever wanted).

## Capabilities

### New Capabilities
- `session-restore`: the app reopens where it was left: place in the app, window geometry and (macOS) desktop.

### Modified Capabilities
None.

## Impact

- `apps/desktop/src`: `lib/session.ts` (zod schema, parsing with per-field defaults, fallback when a project or quote is gone), a session context in `App.tsx`, `ProjectScreen` (tab, 2D/3D), `ProfileScreen` (section), `SettingsScreen` (tab, the new setting), `lib/window-settings.ts`; translations en, fr, de, it; vitest. New frontend dependency: `zod` (MIT; already used by the engine).
- `apps/desktop/src-tauri`: `tauri-plugin-window-state` (MIT/Apache-2.0), `window_session.rs` (launch sequence, geometry clamp, Space record and choice), `spaces.rs` (macOS private functions via `dlsym`), `objc2` (MIT) for the NSWindow number, `libc` (MIT/Apache-2.0) for `dlsym`/`sysctl`; `"visible": false` on the main window; cargo tests; a standalone example that proves the move on a real window.
- `docs/ROADMAP.md`: a `restore-session` row, Done.
