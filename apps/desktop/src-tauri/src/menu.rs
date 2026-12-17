//! The app menu (macOS): Tauri's default menu, with a View › panel group for the overlay and File › Close (⌘W).
//!
//! Keys pressed while the mtextur webview has the focus never reach the main webview's JavaScript, so the overlay's keys
//! are also menu items there: Close panel (Esc) and its tabs (no Library while the library is out of the interface, `LIBRARY_UI` in
//! `features.ts`: add `("library", "CmdOrCtrl+Shift+L")` and its name back with it). They are enabled only while the mtextur webview is
//! shown, and send `overlay-command` to `main`. A child WKWebView passes ⌘ keys on to the menu (wry), and an Esc the
//! page does not handle reaches the menu through wry's parent view; File › Close (⌘W) closes the overlay when it is
//! open, else the open project (the Projects tab then opens), and is the sure way out of the mtextur tab.
//!
//! Windows and Linux keep no menu (Tauri sets none there): the overlay's keys work in the main webview only.
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, Runtime};

/// The overlay's tabs, with their menu ids and accelerators (the same keys as the front end's key map).
pub const TABS: [(&str, &str); 5] = [
    ("projects", "CmdOrCtrl+Shift+H"),
    ("textures", "CmdOrCtrl+Shift+T"),
    ("mtextur", "CmdOrCtrl+Alt+T"),
    ("profile", "CmdOrCtrl+Shift+U"),
    ("settings", "CmdOrCtrl+Comma"),
];
pub const CLOSE_PANEL: &str = "overlay.close";
pub const CLOSE: &str = "file.close";
/// File › Convert a drawing… (⇧⌘O): always enabled, sent to the front end.
pub const CONVERT: &str = "file.convert";
/// File › Open a workspace…: always enabled, sent to the front end.
pub const WORKSPACE: &str = "file.workspace";
/// Fabriq › Quit (⌘Q): ours, since the system's own item ends the app without asking about unsaved changes.
pub const QUIT: &str = "app.quit";
/// Edit › Undo and Redo (⌘Z, ⇧⌘Z): ours, since the system's only know the text of fields. Sent to the front end.
pub const UNDO: &str = "edit.undo";
pub const REDO: &str = "edit.redo";
const TAB_PREFIX: &str = "overlay.tab.";

/// What the front end sends to `main` from the menu.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "action", rename_all = "camelCase")]
pub enum OverlayCommand {
    Close,
    CloseProject,
    Convert,
    Workspace,
    Undo,
    Redo,
    Tab { tab: String },
}

/// The overlay as the front end last told it: open, and closable (a project is open).
#[derive(Default)]
pub struct OverlayState {
    state: Mutex<(bool, bool)>,
    #[cfg(target_os = "macos")]
    items: Mutex<Option<Items<tauri::Wry>>>,
}

#[cfg(target_os = "macos")]
struct Items<R: Runtime> {
    close_panel: tauri::menu::MenuItem<R>,
    close: tauri::menu::MenuItem<R>,
    convert: tauri::menu::MenuItem<R>,
    workspace: tauri::menu::MenuItem<R>,
    quit: tauri::menu::MenuItem<R>,
    undo: tauri::menu::MenuItem<R>,
    redo: tauri::menu::MenuItem<R>,
    tabs: Vec<tauri::menu::MenuItem<R>>,
}

/// Menu labels in the app's language, sent by the front end.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MenuLabels {
    pub close_panel: String,
    pub close: String,
    /// File › Convert a drawing… (absent from older front ends).
    #[serde(default)]
    pub convert: Option<String>,
    /// File › Open a workspace…
    #[serde(default)]
    pub workspace: Option<String>,
    /// Fabriq › Quit.
    #[serde(default)]
    pub quit: Option<String>,
    /// Edit › Undo and Redo.
    #[serde(default)]
    pub undo: Option<String>,
    #[serde(default)]
    pub redo: Option<String>,
    /// In the order of `TABS`.
    pub tabs: Vec<String>,
}

/// What a menu item does: a command for the front end, closing the window, or nothing (`None`).
#[derive(Debug, PartialEq, Eq)]
pub enum MenuAction {
    Command(OverlayCommandKind),
    CloseWindow,
    Quit,
}

#[derive(Debug, PartialEq, Eq)]
pub enum OverlayCommandKind {
    Close,
    CloseProject,
    Convert,
    Workspace,
    Undo,
    Redo,
    Tab(&'static str),
}

/// The action of a menu item, given the overlay's state (open, closable).
pub fn action(id: &str, open: bool, dismissible: bool) -> Option<MenuAction> {
    if id == CONVERT {
        return Some(MenuAction::Command(OverlayCommandKind::Convert));
    }
    if id == WORKSPACE {
        return Some(MenuAction::Command(OverlayCommandKind::Workspace));
    }
    if id == UNDO {
        return Some(MenuAction::Command(OverlayCommandKind::Undo));
    }
    if id == REDO {
        return Some(MenuAction::Command(OverlayCommandKind::Redo));
    }
    if id == QUIT {
        return Some(MenuAction::Quit);
    }
    if id == CLOSE_PANEL {
        return (open && dismissible).then_some(MenuAction::Command(OverlayCommandKind::Close));
    }
    if id == CLOSE {
        return match (open, dismissible) {
            (true, true) => Some(MenuAction::Command(OverlayCommandKind::Close)),
            (true, false) => None,
            (false, true) => Some(MenuAction::Command(OverlayCommandKind::CloseProject)),
            (false, false) => Some(MenuAction::CloseWindow),
        };
    }
    let tab = id.strip_prefix(TAB_PREFIX)?;
    TABS.iter().find(|(t, _)| *t == tab).map(|(t, _)| MenuAction::Command(OverlayCommandKind::Tab(t)))
}

/// The menu, built once at start (macOS).
#[cfg(target_os = "macos")]
pub fn build(app: &AppHandle<tauri::Wry>) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu};
    let pkg = app.package_info();
    // The icon given here, so the dev build (no bundle, hence no app icon for macOS) shows it too.
    let about = AboutMetadata {
        name: Some(pkg.name.clone()),
        version: Some(pkg.version.to_string()),
        icon: Some(tauri::include_image!("icons/icon.png")),
        ..Default::default()
    };
    let close_panel = MenuItem::with_id(app, CLOSE_PANEL, "Close panel", false, Some("Escape"))?;
    let close = MenuItem::with_id(app, CLOSE, "Close", true, Some("CmdOrCtrl+W"))?;
    let convert = MenuItem::with_id(app, CONVERT, "Convert a drawing…", true, Some("CmdOrCtrl+Shift+O"))?;
    let workspace = MenuItem::with_id(app, WORKSPACE, "Open a workspace…", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, QUIT, format!("Quit {}", pkg.name), true, Some("CmdOrCtrl+Q"))?;
    let undo = MenuItem::with_id(app, UNDO, "Undo", true, Some("CmdOrCtrl+Z"))?;
    let redo = MenuItem::with_id(app, REDO, "Redo", true, Some("CmdOrCtrl+Shift+Z"))?;
    let names = ["Projects", "Textures", "mtextur", "Company profile", "Settings"];
    let tabs = TABS
        .iter()
        .zip(names)
        .map(|((id, keys), name)| MenuItem::with_id(app, format!("{TAB_PREFIX}{id}"), name, false, Some(*keys)))
        .collect::<tauri::Result<Vec<_>>>()?;
    let mut view: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> = Vec::new();
    let fullscreen = PredefinedMenuItem::fullscreen(app, None)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    view.push(&fullscreen);
    view.push(&sep1);
    view.push(&close_panel);
    view.push(&sep2);
    for t in &tabs {
        view.push(t);
    }
    let menu = Menu::with_items(
        app,
        &[
            &Submenu::with_items(
                app,
                pkg.name.clone(),
                true,
                &[
                    // Named after the app: left to macOS, these items take the binary's name ("desktop" in dev).
                    &PredefinedMenuItem::about(app, Some(&format!("About {}", pkg.name)), Some(about))?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::services(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::hide(app, Some(&format!("Hide {}", pkg.name)))?,
                    &PredefinedMenuItem::hide_others(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &quit,
                ],
            )?,
            &Submenu::with_items(app, "File", true, &[&convert, &PredefinedMenuItem::separator(app)?, &workspace, &PredefinedMenuItem::separator(app)?, &close])?,
            &Submenu::with_items(
                app,
                "Edit",
                true,
                &[
                    &undo,
                    &redo,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::cut(app, None)?,
                    &PredefinedMenuItem::copy(app, None)?,
                    &PredefinedMenuItem::paste(app, None)?,
                    &PredefinedMenuItem::select_all(app, None)?,
                ],
            )?,
            &Submenu::with_items(app, "View", true, &view)?,
            &Submenu::with_items(
                app,
                "Window",
                true,
                &[&PredefinedMenuItem::minimize(app, None)?, &PredefinedMenuItem::maximize(app, None)?],
            )?,
        ],
    )?;
    if let Some(state) = app.try_state::<OverlayState>()
        && let Ok(mut items) = state.items.lock()
    {
        *items = Some(Items { close_panel, close, convert, workspace, quit, undo, redo, tabs });
    }
    Ok(menu)
}

/// A menu item was chosen (or its key pressed).
pub fn on_event<R: Runtime>(app: &AppHandle<R>, id: &str) {
    let (open, dismissible) = app.try_state::<OverlayState>().and_then(|s| s.state.lock().ok().map(|g| *g)).unwrap_or((false, false));
    match action(id, open, dismissible) {
        Some(MenuAction::Command(OverlayCommandKind::Close)) => {
            let _ = app.emit_to(crate::window_session::MAIN, "overlay-command", OverlayCommand::Close);
        }
        Some(MenuAction::Command(OverlayCommandKind::CloseProject)) => {
            let _ = app.emit_to(crate::window_session::MAIN, "overlay-command", OverlayCommand::CloseProject);
        }
        Some(MenuAction::Command(OverlayCommandKind::Convert)) => {
            let _ = app.emit_to(crate::window_session::MAIN, "overlay-command", OverlayCommand::Convert);
        }
        Some(MenuAction::Command(OverlayCommandKind::Workspace)) => {
            let _ = app.emit_to(crate::window_session::MAIN, "overlay-command", OverlayCommand::Workspace);
        }
        Some(MenuAction::Command(kind @ (OverlayCommandKind::Undo | OverlayCommandKind::Redo))) => {
            let undo = kind == OverlayCommandKind::Undo;
            // While the mtextur page is shown, it is the text of its search field, as the system's own item does.
            if app.try_state::<crate::texture_browser::TextureBrowser>().is_some_and(|s| s.shown()) {
                return edit_text(undo);
            }
            let _ = app.emit_to(crate::window_session::MAIN, "overlay-command", if undo { OverlayCommand::Undo } else { OverlayCommand::Redo });
        }
        Some(MenuAction::Command(OverlayCommandKind::Tab(tab))) => {
            let _ = app.emit_to(crate::window_session::MAIN, "overlay-command", OverlayCommand::Tab { tab: tab.into() });
        }
        Some(MenuAction::CloseWindow) => {
            if let Some(w) = app.get_window(crate::window_session::MAIN) {
                let _ = w.close();
            }
        }
        Some(MenuAction::Quit) => {
            if crate::close_guard::may_close(app) {
                app.exit(0);
            }
        }
        None => {}
    }
}

/// Sends the system's undo or redo to what has the focus.
fn edit_text(undo: bool) {
    #[cfg(target_os = "macos")]
    {
        use objc2::runtime::{AnyObject, Bool};
        use objc2::{class, msg_send, sel};
        let nil: *const AnyObject = std::ptr::null();
        // Menu events come on the main thread, where AppKit must be called.
        unsafe {
            let ns_app: *const AnyObject = msg_send![class!(NSApplication), sharedApplication];
            let _: Bool = msg_send![ns_app, sendAction: if undo { sel!(undo:) } else { sel!(redo:) }, to: nil, from: nil];
        }
    }
    #[cfg(not(target_os = "macos"))]
    let _ = undo;
}

/// Enables the overlay items while the mtextur webview is shown (Close panel only when the overlay can close).
pub fn refresh<R: Runtime>(app: &AppHandle<R>) {
    #[cfg(target_os = "macos")]
    {
        let shown = app.try_state::<crate::texture_browser::TextureBrowser>().is_some_and(|s| s.shown());
        let Some(state) = app.try_state::<OverlayState>() else { return };
        let (open, dismissible) = state.state.lock().map(|g| *g).unwrap_or((false, false));
        if let Ok(items) = state.items.lock()
            && let Some(items) = items.as_ref()
        {
            let _ = items.close_panel.set_enabled(shown && open && dismissible);
            for t in &items.tabs {
                let _ = t.set_enabled(shown);
            }
        }
    }
    #[cfg(not(target_os = "macos"))]
    let _ = app;
}

/// The front end's overlay state, and the menu labels in the app's language.
#[tauri::command]
pub fn overlay_state<R: Runtime>(app: AppHandle<R>, open: bool, dismissible: bool, labels: Option<MenuLabels>) -> Result<(), String> {
    if let Some(state) = app.try_state::<OverlayState>()
        && let Ok(mut s) = state.state.lock()
    {
        *s = (open, dismissible);
    }
    #[cfg(target_os = "macos")]
    if let (Some(labels), Some(state)) = (labels, app.try_state::<OverlayState>())
        && let Ok(items) = state.items.lock()
        && let Some(items) = items.as_ref()
    {
        let _ = items.close_panel.set_text(&labels.close_panel);
        let _ = items.close.set_text(&labels.close);
        if let Some(convert) = &labels.convert {
            let _ = items.convert.set_text(convert);
        }
        if let Some(workspace) = &labels.workspace {
            let _ = items.workspace.set_text(workspace);
        }
        if let Some(quit) = &labels.quit {
            let _ = items.quit.set_text(quit);
        }
        if let Some(undo) = &labels.undo {
            let _ = items.undo.set_text(undo);
        }
        if let Some(redo) = &labels.redo {
            let _ = items.redo.set_text(redo);
        }
        for (item, text) in items.tabs.iter().zip(&labels.tabs) {
            let _ = item.set_text(text);
        }
    }
    #[cfg(not(target_os = "macos"))]
    let _ = labels;
    refresh(&app);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn close_panel_only_when_the_overlay_can_close() {
        assert_eq!(action(CLOSE_PANEL, true, true), Some(MenuAction::Command(OverlayCommandKind::Close)));
        assert_eq!(action(CLOSE_PANEL, true, false), None);
        assert_eq!(action(CLOSE_PANEL, false, true), None);
    }

    #[test]
    fn close_closes_the_overlay_first_then_the_project() {
        assert_eq!(action(CLOSE, true, true), Some(MenuAction::Command(OverlayCommandKind::Close)));
        assert_eq!(action(CLOSE, false, true), Some(MenuAction::Command(OverlayCommandKind::CloseProject)));
        // No project: the Projects tab cannot be closed; with neither, the window closes.
        assert_eq!(action(CLOSE, true, false), None);
        assert_eq!(action(CLOSE, false, false), Some(MenuAction::CloseWindow));
        assert_eq!(serde_json::to_value(OverlayCommand::CloseProject).unwrap(), serde_json::json!({ "action": "closeProject" }));
    }

    #[test]
    fn a_workspace_can_be_opened_from_anywhere() {
        for (open, dismissible) in [(true, true), (true, false), (false, false)] {
            assert_eq!(action(WORKSPACE, open, dismissible), Some(MenuAction::Command(OverlayCommandKind::Workspace)));
        }
        assert_eq!(serde_json::to_value(OverlayCommand::Workspace).unwrap(), serde_json::json!({ "action": "workspace" }));
    }

    #[test]
    fn tab_items_name_their_tab() {
        assert_eq!(action("overlay.tab.textures", true, true), Some(MenuAction::Command(OverlayCommandKind::Tab("textures"))));
        assert_eq!(action("overlay.tab.library", true, true), None);
        assert_eq!(action("overlay.tab.mtextur", false, false), Some(MenuAction::Command(OverlayCommandKind::Tab("mtextur"))));
        assert_eq!(action("overlay.tab.nowhere", true, true), None);
        assert_eq!(action("something.else", true, true), None);
    }

    #[test]
    fn quit_is_asked_for_in_every_state() {
        for (open, dismissible) in [(true, true), (true, false), (false, true), (false, false)] {
            assert_eq!(action(QUIT, open, dismissible), Some(MenuAction::Quit));
        }
    }

    #[test]
    fn undo_and_redo_are_sent_to_the_page() {
        assert_eq!(action(UNDO, false, true), Some(MenuAction::Command(OverlayCommandKind::Undo)));
        assert_eq!(action(REDO, true, true), Some(MenuAction::Command(OverlayCommandKind::Redo)));
        assert_eq!(serde_json::to_value(OverlayCommand::Undo).unwrap(), serde_json::json!({ "action": "undo" }));
        assert_eq!(serde_json::to_value(OverlayCommand::Redo).unwrap(), serde_json::json!({ "action": "redo" }));
    }

    #[test]
    fn convert_is_always_sent() {
        assert_eq!(action(CONVERT, false, false), Some(MenuAction::Command(OverlayCommandKind::Convert)));
        assert_eq!(action(CONVERT, true, true), Some(MenuAction::Command(OverlayCommandKind::Convert)));
        assert_eq!(serde_json::to_value(OverlayCommand::Convert).unwrap(), serde_json::json!({ "action": "convert" }));
    }

    #[test]
    fn command_payload() {
        assert_eq!(serde_json::to_value(OverlayCommand::Close).unwrap(), serde_json::json!({ "action": "close" }));
        assert_eq!(serde_json::to_value(OverlayCommand::Tab { tab: "library".into() }).unwrap(), serde_json::json!({ "action": "tab", "tab": "library" }));
    }
}
