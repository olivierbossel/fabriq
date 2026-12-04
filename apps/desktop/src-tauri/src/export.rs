//! Exported files: a company profile as JSON into the user's Downloads folder (`export_text`), and documents
//! (cut lists, quote PDFs) wherever the user chooses in the system save dialog (`export_save`).
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

/// Keeps letters, digits, `.`, `-` and `_`; everything else becomes `-`. Never empty, never hidden.
fn safe_name(name: &str) -> String {
    let cleaned: String = name.chars().map(|c| if c.is_alphanumeric() || matches!(c, '.' | '-' | '_') { c } else { '-' }).collect();
    let trimmed = cleaned.trim_start_matches('.');
    if trimmed.is_empty() { "export".into() } else { trimmed.into() }
}

/// Writes `contents` into `dir` under `name`, adding " (2)", " (3)"… before the extension instead of overwriting.
pub fn write_unique(dir: &Path, name: &str, contents: &str) -> Result<PathBuf, String> {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let name = safe_name(name);
    let (stem, ext) = match name.rfind('.') {
        Some(i) if i > 0 => (&name[..i], &name[i..]),
        _ => (name.as_str(), ""),
    };
    for n in 1..10_000 {
        let candidate = if n == 1 { dir.join(&name) } else { dir.join(format!("{stem} ({n}){ext}")) };
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&candidate) {
            Ok(mut f) => {
                use std::io::Write;
                f.write_all(contents.as_bytes()).map_err(|e| e.to_string())?;
                return Ok(candidate);
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("no free file name".into())
}

/// Saves a text file into the Downloads folder and returns its path.
#[tauri::command(async)]
pub fn export_text(app: AppHandle, name: String, contents: String) -> Result<String, String> {
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    write_unique(&dir, &name, &contents).map(|p| p.display().to_string())
}

/// Decodes `%XX` escapes (headers carry the file name URI-encoded, as header values must be ASCII).
pub(crate) fn percent_decode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Some(v) = std::str::from_utf8(&bytes[i + 1..i + 3]).ok().and_then(|h| u8::from_str_radix(h, 16).ok()) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Asks where to save in the system save dialog, then writes the bytes sent as the raw request body there.
/// Headers: `x-file-name` (suggested name), `x-filter-name` and `x-filter-ext` (one file type), URI-encoded.
/// Returns the path written, or `None` when the dialog was cancelled. The dialog is opened from Rust so that the
/// webview needs no dialog or file-system permission: nothing is written without the user's choice.
#[tauri::command(async)]
pub fn export_save(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected the file as binary data".into());
    };
    let header = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok()).map(percent_decode).unwrap_or_default();
    let name = safe_name(&header("x-file-name"));
    let ext = header("x-filter-ext");
    let mut dialog = app.dialog().file().set_file_name(&name);
    if let Ok(dir) = app.path().download_dir() {
        dialog = dialog.set_directory(dir);
    }
    if !ext.is_empty() {
        let label = header("x-filter-name");
        dialog = dialog.add_filter(if label.is_empty() { ext.clone() } else { label }, &[ext.as_str()]);
    }
    let Some(path) = dialog.blocking_save_file() else { return Ok(None) };
    let path = path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    Ok(Some(path.display().to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn header_values_are_decoded() {
        assert_eq!(percent_decode("liste-de-d%C3%A9bit%20v2.csv"), "liste-de-débit v2.csv");
        assert_eq!(percent_decode("100%"), "100%");
        assert_eq!(percent_decode("%zz"), "%zz");
        assert_eq!(percent_decode("%é%"), "%é%");
    }

    #[test]
    fn names_are_sanitised() {
        assert_eq!(safe_name("profile atelier/demo v2.json"), "profile-atelier-demo-v2.json");
        assert_eq!(safe_name("../../etc"), "-..-etc");
        assert_eq!(safe_name(".hidden"), "hidden");
        assert_eq!(safe_name(""), "export");
    }

    #[test]
    fn existing_files_are_not_overwritten() {
        let dir = std::env::temp_dir().join(format!("timbr-export-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let a = write_unique(&dir, "p.json", "1").unwrap();
        let b = write_unique(&dir, "p.json", "2").unwrap();
        assert_eq!(a.file_name().unwrap(), "p.json");
        assert_eq!(b.file_name().unwrap(), "p (2).json");
        assert_eq!(std::fs::read_to_string(&a).unwrap(), "1");
        assert_eq!(std::fs::read_to_string(&b).unwrap(), "2");
        assert!(b.starts_with(&dir));
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
