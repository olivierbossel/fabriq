//! Non-secret settings as JSON documents: those of the open workspace beside its data, the others in the app config
//! directory.
use std::fs;
use tauri::{AppHandle, Manager};

/// The settings a workspace has of its own; the rest is about this computer.
const OF_WORKSPACE: &[&str] = &["ai", "texture-folders", "session", "workspace"];

fn path(app: &AppHandle, name: &str) -> Result<std::path::PathBuf, String> {
    if name.is_empty() || !name.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '_') {
        return Err("invalid settings name".into());
    }
    let dir = if OF_WORKSPACE.contains(&name) { crate::workspaces::settings_dir(app)? } else { app.path().app_config_dir().map_err(|e| e.to_string())? };
    Ok(dir.join(format!("{name}.json")))
}

/// The stored document, or null when none was saved yet.
#[tauri::command]
pub fn settings_read(app: AppHandle, name: String) -> Result<Option<String>, String> {
    let p = path(&app, &name)?;
    match fs::read_to_string(&p) {
        Ok(s) => Ok(Some(s)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Writes atomically: a temporary file renamed over the old one.
#[tauri::command]
pub fn settings_write(app: AppHandle, name: String, json: String) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(&json).map_err(|e| format!("not JSON: {e}"))?;
    let p = path(&app, &name)?;
    if let Some(dir) = p.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let tmp = p.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &p).map_err(|e| e.to_string())?;
    if name == crate::appearance::SETTINGS {
        crate::appearance::refresh(&app);
    }
    Ok(())
}
