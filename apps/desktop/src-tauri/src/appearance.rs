//! The native window background follows the interface theme, so the window never shows white before the webview
//! paints (and around it while resizing) in dark mode.
//!
//! The theme preference lives in the webview's local storage; the frontend mirrors it to `appearance.json` in the app
//! config directory (`{ "theme": "light" | "dark" | "system" }`), which is read here before the window is shown.
//! System follows the operating system's appearance (on macOS the effective appearance of the app).
use tauri::window::Color;
use tauri::{AppHandle, Manager, Runtime, Theme, WebviewWindow};

/// Name of the settings document the frontend writes (`settings_write`).
pub const SETTINGS: &str = "appearance";

/// The `--background` token of each theme (DESIGN.md): the ground between the panels.
const LIGHT: Color = Color(0xf0, 0xf0, 0xee, 0xff);
const DARK: Color = Color(0x0f, 0x12, 0x11, 0xff);

/// The theme shown for a saved preference: `light` and `dark` as saved, anything else (system, missing, invalid)
/// follows the system.
pub fn resolve(preference: Option<&str>, system: Theme) -> Theme {
    match preference {
        Some("light") => Theme::Light,
        Some("dark") => Theme::Dark,
        _ => system,
    }
}

pub fn background(theme: Theme) -> Color {
    if theme == Theme::Dark { DARK } else { LIGHT }
}

/// The saved preference from a settings document.
pub fn preference(json: &str) -> Option<String> {
    serde_json::from_str::<serde_json::Value>(json).ok()?.get("theme")?.as_str().map(str::to_owned)
}

fn saved<R: Runtime>(app: &AppHandle<R>) -> Option<String> {
    let path = app.path().app_config_dir().ok()?.join(format!("{SETTINGS}.json"));
    preference(&std::fs::read_to_string(path).ok()?)
}

/// Gives the window the background of the saved theme. Best effort: a failure leaves the default background.
pub fn apply<R: Runtime>(window: &WebviewWindow<R>) {
    let pref = saved(window.app_handle());
    let theme = resolve(pref.as_deref(), window.theme().unwrap_or(Theme::Light));
    let _ = window.set_background_color(Some(background(theme)));
    if cfg!(debug_assertions) {
        eprintln!("[appearance] window background {:?} (preference {})", theme, pref.as_deref().unwrap_or("system"));
    }
}

/// Applies the theme again to the main window (the preference was saved, or the system appearance changed).
pub fn refresh<R: Runtime>(app: &AppHandle<R>) {
    if let Some(w) = app.get_webview_window(crate::window_session::MAIN) {
        apply(&w);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saved_light_and_dark_win_over_the_system() {
        assert_eq!(resolve(Some("light"), Theme::Dark), Theme::Light);
        assert_eq!(resolve(Some("dark"), Theme::Light), Theme::Dark);
    }

    #[test]
    fn system_missing_or_invalid_follow_the_system() {
        for p in [Some("system"), None, Some("sepia")] {
            assert_eq!(resolve(p, Theme::Dark), Theme::Dark);
            assert_eq!(resolve(p, Theme::Light), Theme::Light);
        }
    }

    #[test]
    fn reads_the_preference_from_the_settings_document() {
        assert_eq!(preference(r#"{ "theme": "dark" }"#).as_deref(), Some("dark"));
        assert_eq!(preference(r#"{}"#), None);
        assert_eq!(preference("not json"), None);
    }

    #[test]
    fn backgrounds_are_the_design_tokens() {
        assert_eq!(background(Theme::Dark), Color(0x0f, 0x12, 0x11, 0xff));
        assert_eq!(background(Theme::Light), Color(0xf0, 0xf0, 0xee, 0xff));
    }
}
