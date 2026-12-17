//! The clipboard's text, for Paste in the right-click menu: read here because WebKit puts a "Paste" bubble of its own in
//! front of the user when a page reads the clipboard. Writing goes through the page.

use tauri_plugin_clipboard_manager::ClipboardExt;

/// The text on the clipboard; empty when it holds something else.
#[tauri::command]
pub async fn clipboard_text(app: tauri::AppHandle) -> String {
    app.clipboard().read_text().unwrap_or_default()
}
