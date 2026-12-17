//! The main window reopens as it was left: geometry through `tauri-plugin-window-state`, kept on a connected
//! display, and on macOS on the same desktop (Space, see `spaces.rs`).
//!
//! The window is created hidden (`"visible": false` in tauri.conf.json); `open_main_window` gives it its size and
//! place, moves it to its desktop, and only then shows it, so it never appears somewhere else first.
use tauri::{App, AppHandle, Manager, PhysicalPosition, PhysicalSize, Runtime, WebviewWindow};
use tauri_plugin_window_state::{StateFlags, WindowExt};

pub const MAIN: &str = "main";
/// What the window-state plugin saves. Visibility is ours (the window starts hidden); decorations never change.
pub const SAVED: StateFlags = StateFlags::SIZE.union(StateFlags::POSITION).union(StateFlags::MAXIMIZED).union(StateFlags::FULLSCREEN);
/// The window's minimum size in logical pixels (tauri.conf.json).
const MIN: (f64, f64) = (960.0, 600.0);

pub fn plugin<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri_plugin_window_state::Builder::new().with_state_flags(SAVED).skip_initial_state(MAIN).build()
}

/// A rectangle in physical pixels.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub w: u32,
    pub h: u32,
}

impl Rect {
    fn overlap(&self, o: &Rect) -> u64 {
        let w = (self.x + self.w as i32).min(o.x + o.w as i32) - self.x.max(o.x);
        let h = (self.y + self.h as i32).min(o.y + o.h as i32) - self.y.max(o.y);
        if w <= 0 || h <= 0 { 0 } else { w as u64 * h as u64 }
    }
}

/// Where a window must go to lie inside the work area it overlaps most: moved in, and shrunk when larger (never
/// below `min`, given per area since displays have their own scale). `None` when it already fits or overlaps none.
pub fn fit(window: Rect, areas: &[(Rect, (u32, u32))]) -> Option<Rect> {
    let (area, min) = areas.iter().filter(|(a, _)| window.overlap(a) > 0).max_by_key(|(a, _)| window.overlap(a))?;
    let w = window.w.min(area.w).max(min.0);
    let h = window.h.min(area.h).max(min.1);
    let clamp = |v: i32, lo: i32, size: u32, room: u32| if size >= room { lo } else { v.clamp(lo, lo + (room - size) as i32) };
    let fitted = Rect { x: clamp(window.x, area.x, w, area.w), y: clamp(window.y, area.y, h, area.h), w, h };
    (fitted != window).then_some(fitted)
}

/// Keeps the window fully on the display it overlaps most (a display was removed or rearranged).
fn keep_visible<R: Runtime>(window: &WebviewWindow<R>) -> tauri::Result<()> {
    let (pos, outer, inner) = (window.outer_position()?, window.outer_size()?, window.inner_size()?);
    let current = Rect { x: pos.x, y: pos.y, w: outer.width, h: outer.height };
    let areas: Vec<_> = window
        .available_monitors()?
        .iter()
        .map(|m| {
            let a = m.work_area();
            let s = m.scale_factor();
            let chrome = outer.height.saturating_sub(inner.height);
            (
                Rect { x: a.position.x, y: a.position.y, w: a.size.width, h: a.size.height },
                ((MIN.0 * s) as u32, (MIN.1 * s) as u32 + chrome),
            )
        })
        .collect();
    if let Some(r) = fit(current, &areas) {
        if (r.w, r.h) != (current.w, current.h) {
            let chrome = (outer.width - inner.width, outer.height - inner.height);
            window.set_size(PhysicalSize::new(r.w.saturating_sub(chrome.0), r.h.saturating_sub(chrome.1)))?;
        }
        window.set_position(PhysicalPosition::new(r.x, r.y))?;
    }
    Ok(())
}

/// Takes the close, minimise and zoom buttons off the window: on macOS the app's header is the title bar, with the logo
/// in their place. ⌘W, ⌘M, full screen and the Window menu still work, and so does a double click on the header.
/// Main thread only.
#[cfg(target_os = "macos")]
fn hide_window_buttons(ns_window: tauri::Result<*mut std::ffi::c_void>) {
    let Ok(ptr) = ns_window else { return };
    if ptr.is_null() {
        return;
    }
    // NSWindowCloseButton, NSWindowMiniaturizeButton, NSWindowZoomButton.
    for kind in 0usize..3 {
        // SAFETY: Tauri hands out a live NSWindow pointer; a button the window lacks comes back as None.
        unsafe {
            let w = &*(ptr as *const objc2::runtime::AnyObject);
            let button: Option<&objc2::runtime::AnyObject> = objc2::msg_send![w, standardWindowButton: kind];
            if let Some(b) = button {
                let _: () = objc2::msg_send![b, setHidden: true];
            }
        }
    }
}

/// Restores the main window and shows it. Every step is best effort: the window is shown whatever fails.
///
/// Debug builds show the window without focusing it, so the app is not activated: a `tauri dev` relaunch leaves the
/// developer on the desktop they are on. Release builds focus the window as usual.
pub fn open_main_window(app: &App) {
    let Some(window) = app.get_webview_window(MAIN) else { return };
    crate::appearance::apply(&window);
    #[cfg(target_os = "macos")]
    hide_window_buttons(window.ns_window());
    let _ = window.restore_state(StateFlags::SIZE | StateFlags::POSITION);
    let _ = keep_visible(&window);
    #[cfg(target_os = "macos")]
    desktop::restore(app.handle(), &window);
    let _ = window.show();
    // Maximised and fullscreen are applied to the visible window (a fullscreen window gets a Space of its own).
    let _ = window.restore_state(StateFlags::MAXIMIZED | StateFlags::FULLSCREEN);
    if cfg!(debug_assertions) {
        eprintln!("[window-session] debug build: window shown without focus (the app is not activated)");
    } else {
        let _ = window.set_focus();
    }
    watch(app.handle().clone());
}

/// How often the window is checked while the app runs. A quit saves everything, but `tauri dev` restarts (and a
/// crash) kill the process: this keeps the saved state at most a few seconds old. It also catches Space changes the
/// app is not told about (a window dragged to another desktop in Mission Control or by a window manager).
const POLL: std::time::Duration = std::time::Duration::from_secs(3);

/// Geometry as last saved, to write the window-state file only when it changed.
/// x, y, width, height, maximised, fullscreen.
type Geometry = (i32, i32, u32, u32, bool, bool);
static LAST_GEOMETRY: std::sync::Mutex<Option<Geometry>> = std::sync::Mutex::new(None);

fn checkpoint<R: Runtime>(app: &AppHandle<R>) {
    use tauri_plugin_window_state::AppHandleExt;
    if let Some(w) = app.get_webview_window(MAIN) {
        let geometry = (|| {
            let (p, s) = (w.outer_position().ok()?, w.outer_size().ok()?);
            Some((p.x, p.y, s.width, s.height, w.is_maximized().ok()?, w.is_fullscreen().ok()?))
        })();
        let visible = w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(true);
        if let (Some(g), true, Ok(mut last)) = (geometry, visible, LAST_GEOMETRY.lock())
            && *last != Some(g)
            && app.save_window_state(SAVED).is_ok()
        {
            *last = Some(g);
        }
    }
    #[cfg(target_os = "macos")]
    desktop::record(app);
}

/// Checks the window every few seconds, on the main thread.
fn watch<R: Runtime>(app: AppHandle<R>) {
    std::thread::spawn(move || loop {
        std::thread::sleep(POLL);
        let handle = app.clone();
        if app.run_on_main_thread(move || checkpoint(&handle)).is_err() {
            break;
        }
    });
}

/// Window and app events worth recording the desktop for; a system appearance change re-themes the background.
pub fn on_window_event<R: Runtime>(window: &tauri::Window<R>, event: &tauri::WindowEvent) {
    if window.label() == MAIN && matches!(event, tauri::WindowEvent::ThemeChanged(_)) {
        crate::appearance::refresh(window.app_handle());
    }
    #[cfg(target_os = "macos")]
    if window.label() == MAIN {
        use tauri::WindowEvent::*;
        // macOS may lay its buttons out again, for example on leaving full screen.
        if matches!(event, Resized(_)) {
            hide_window_buttons(window.ns_window());
        }
        if matches!(event, Focused(_) | Moved(_) | CloseRequested { .. }) {
            desktop::record(window.app_handle());
        }
    }
    if window.label() == MAIN
        && let tauri::WindowEvent::CloseRequested { api, .. } = event
        && !crate::close_guard::may_close(window.app_handle())
    {
        api.prevent_close();
    }
}

pub fn on_exit<R: Runtime>(app: &AppHandle<R>) {
    #[cfg(target_os = "macos")]
    desktop::record(app);
    #[cfg(not(target_os = "macos"))]
    let _ = app;
}

#[cfg(target_os = "macos")]
mod desktop {
    use super::MAIN;
    use crate::spaces::{self, Recorded};
    use std::sync::Mutex;
    use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

    const RECORD_FILE: &str = "window-space.json";
    /// Written by Settings (frontend): `{ "sameDesktop": bool }`, absent means on.
    const SETTINGS_FILE: &str = "window.json";

    /// The window's server number and the last record written.
    #[derive(Default)]
    struct State {
        window: Option<i64>,
        last: Option<Recorded>,
    }
    static STATE: Mutex<State> = Mutex::new(State { window: None, last: None });

    fn file<R: Runtime>(app: &AppHandle<R>, name: &str) -> Option<std::path::PathBuf> {
        Some(app.path().app_config_dir().ok()?.join(name))
    }

    fn read_record<R: Runtime>(app: &AppHandle<R>) -> Option<Recorded> {
        serde_json::from_str(&std::fs::read_to_string(file(app, RECORD_FILE)?).ok()?).ok()
    }

    fn enabled<R: Runtime>(app: &AppHandle<R>) -> bool {
        let Some(raw) = file(app, SETTINGS_FILE).and_then(|p| std::fs::read_to_string(p).ok()) else { return true };
        serde_json::from_str::<serde_json::Value>(&raw)
            .ok()
            .and_then(|v| v.get("sameDesktop")?.as_bool())
            .unwrap_or(true)
    }

    fn number<R: Runtime>(window: &WebviewWindow<R>) -> Option<i64> {
        spaces::window_number(window.ns_window().ok()?)
    }

    /// Moves the hidden window to its recorded desktop (not when it was fullscreen: it gets a Space of its own).
    pub fn restore<R: Runtime>(app: &AppHandle<R>, window: &WebviewWindow<R>) {
        let wid = number(window);
        let recorded = read_record(app);
        if let Ok(mut s) = STATE.lock() {
            s.window = wid;
            s.last = recorded.clone();
        }
        let (Some(wid), Some(recorded)) = (wid, recorded) else { return };
        if recorded.fullscreen || !enabled(app) {
            return;
        }
        let boot = spaces::boot_time();
        let all = spaces::spaces();
        match spaces::choose(&recorded, &all, boot) {
            Some(target) => {
                let moved = spaces::move_window(wid, target);
                log(&format!("restore: window {wid} to Space {target} (recorded {}/{}#{}): {}", recorded.space_id, recorded.display, recorded.index, if moved { "moved" } else { "not moved" }));
            }
            None => log(&format!("restore: no matching Space for {}/{}#{} among {} Spaces, staying", recorded.space_id, recorded.display, recorded.index, all.len())),
        }
    }

    /// Records the desktop the main window is on, when it changed. Main thread.
    pub fn record<R: Runtime>(app: &AppHandle<R>) {
        let Ok(mut s) = STATE.lock() else { return };
        if s.window.is_none() {
            s.window = app.get_webview_window(MAIN).and_then(|w| number(&w));
        }
        let Some(wid) = s.window else { return };
        let Some(next) = spaces::record_for(&spaces::window_spaces(wid), &spaces::spaces(), s.last.as_ref(), spaces::boot_time()) else { return };
        if s.last.as_ref() == Some(&next) {
            return;
        }
        let Some(path) = file(app, RECORD_FILE) else { return };
        let Ok(json) = serde_json::to_string_pretty(&next) else { return };
        let _ = path.parent().map(std::fs::create_dir_all);
        let tmp = path.with_extension("json.tmp");
        if std::fs::write(&tmp, json).is_ok() && std::fs::rename(&tmp, &path).is_ok() {
            log(&format!("recorded Space {} ({}#{}, fullscreen {})", next.space_id, next.display, next.index, next.fullscreen));
            s.last = Some(next);
        }
    }

    fn log(line: &str) {
        if cfg!(debug_assertions) {
            eprintln!("[window-session] {line}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const MIN: (u32, u32) = (960, 600);
    fn r(x: i32, y: i32, w: u32, h: u32) -> Rect {
        Rect { x, y, w, h }
    }

    #[test]
    fn leaves_a_window_that_fits() {
        assert_eq!(fit(r(100, 100, 1280, 800), &[(r(0, 25, 1920, 1055), MIN)]), None);
    }

    #[test]
    fn pulls_a_window_back_inside_its_display() {
        // Half off the right edge of the only display left.
        assert_eq!(fit(r(1500, 100, 1280, 800), &[(r(0, 25, 1920, 1055), MIN)]), Some(r(640, 100, 1280, 800)));
        // Above the menu bar.
        assert_eq!(fit(r(10, 0, 1280, 800), &[(r(0, 25, 1920, 1055), MIN)]), Some(r(10, 25, 1280, 800)));
    }

    #[test]
    fn shrinks_to_a_smaller_display_but_not_below_the_minimum() {
        assert_eq!(fit(r(0, 0, 2560, 1600), &[(r(0, 25, 1440, 875), MIN)]), Some(r(0, 25, 1440, 875)));
        assert_eq!(fit(r(0, 0, 2560, 1600), &[(r(0, 0, 800, 500), MIN)]), Some(r(0, 0, 960, 600)));
    }

    #[test]
    fn uses_the_display_it_overlaps_most() {
        let left = (r(-1920, 0, 1920, 1080), MIN);
        let right = (r(0, 0, 1440, 900), MIN);
        // Mostly on the left display, sticking into the right one.
        assert_eq!(fit(r(-1000, 100, 1280, 800), &[left, right]), Some(r(-1280, 100, 1280, 800)));
    }

    #[test]
    fn leaves_placement_to_the_system_when_no_display_overlaps() {
        assert_eq!(fit(r(5000, 100, 1280, 800), &[(r(0, 0, 1920, 1080), MIN)]), None);
    }
}
