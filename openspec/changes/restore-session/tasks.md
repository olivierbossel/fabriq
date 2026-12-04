# Tasks

## 1. Window geometry and macOS desktop

- [x] 1.1 `tauri-plugin-window-state` (size, position, maximised, fullscreen), main window created hidden, `open_main_window` restores geometry, keeps it on a connected display (`fit`, cargo tests), then shows it and applies maximised/fullscreen
- [x] 1.2 `spaces.rs`: private window-server functions through `dlsym` (guarded), Space list with display and per-display position, window's Spaces, move, boot time; `record_for` and `choose` (uuid, id within one boot, display + position), cargo tests
- [x] 1.3 Record the desktop on focus, move, close, quit and every 3 s (written only when changed); also checkpoint the geometry, so `tauri dev` restarts and crashes keep a recent state; on launch move the hidden window before showing it; `window.json` `sameDesktop` switch read by Rust
- [x] 1.4 Verify for real: `examples/spaces_probe.rs` moves a hidden NSWindow to another desktop; the dev app relaunches on its recorded desktop (log, state files, yabai's view)
- [x] 1.5 Commit: `feat(desktop): reopen the window on the same macOS desktop, size and place`

## 2. Place in the app and the setting

- [ ] 2.1 `lib/session.ts`: versioned zod schema with per-field defaults, projects view from the session, fallback to the list when the project or quote is gone; vitest
- [ ] 2.2 Session context in `App.tsx` (loaded before the first screen, saved debounced through the platform layer); section, projects view, inspector tab, 2D/3D, profile section, Settings tab
- [ ] 2.3 Settings › General: "Reopen on the same desktop" (macOS only), saved to `window.json`; translations en, fr, de, it
- [ ] 2.4 Verify in the browser preview (navigate, reload, state restored; deleted project falls back), screenshots light/dark, en/fr, 960/1280
- [ ] 2.5 Commit: `feat(desktop): reopen the app where it was left`
