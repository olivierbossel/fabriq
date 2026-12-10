//! Files dropped on the window. Tauri's native drag-drop handler takes every file drop before the web view (with
//! `dragDropEnabled`, the default, wry answers the drag itself and never forwards it to WebKit, so HTML5 `drop` events
//! do not fire). The interface listens to Tauri's drag-drop event instead and asks for the bytes here. Only paths that
//! were part of the last drop can be read, and only regular files up to `MAX_BYTES`.

use std::collections::HashSet;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use tauri::State;

/// The largest dropped file read (scans, PDFs, spreadsheets, 3D models).
pub const MAX_BYTES: u64 = 256 * 1024 * 1024;

#[derive(Default)]
pub struct DroppedFiles {
    last: Mutex<HashSet<PathBuf>>,
}

impl DroppedFiles {
    /// Remembers the paths of a drop (the previous drop's are forgotten).
    pub fn remember<I: IntoIterator<Item = PathBuf>>(&self, paths: I) {
        if let Ok(mut last) = self.last.lock() {
            *last = paths.into_iter().collect();
        }
    }

    pub(crate) fn was_dropped(&self, path: &Path) -> bool {
        self.last.lock().map(|l| l.contains(path)).unwrap_or(false)
    }

    /// The bytes of a dropped file; errors start with `not_allowed:`, `not_found:` or `too_large:`.
    pub fn read(&self, path: &Path) -> Result<Vec<u8>, String> {
        if !self.was_dropped(path) {
            return Err(format!("not_allowed: {} was not dropped", path.display()));
        }
        let meta = std::fs::metadata(path).map_err(|e| match e.kind() {
            std::io::ErrorKind::NotFound => format!("not_found: {} is not there", path.display()),
            _ => e.to_string(),
        })?;
        if !meta.is_file() {
            return Err(format!("not_allowed: {} is not a file", path.display()));
        }
        if meta.len() > MAX_BYTES {
            return Err("too_large: the file is larger than 256 MB".into());
        }
        let mut bytes = Vec::with_capacity(meta.len() as usize);
        std::fs::File::open(path).and_then(|f| f.take(MAX_BYTES + 1).read_to_end(&mut bytes)).map_err(|e| e.to_string())?;
        Ok(bytes)
    }
}

/// The bytes of a file from the last drop on the window.
#[tauri::command(async)]
pub fn dropped_file_read(dropped: State<'_, DroppedFiles>, path: String) -> Result<tauri::ipc::Response, String> {
    dropped.read(Path::new(&path)).map(tauri::ipc::Response::new)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp(name: &str, bytes: &[u8]) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("timbr-drop-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let p = dir.join(name);
        std::fs::write(&p, bytes).unwrap();
        p
    }

    #[test]
    fn reads_only_dropped_files() {
        let files = DroppedFiles::default();
        let a = temp("a.png", b"png");
        let b = temp("b.png", b"other");
        files.remember([a.clone()]);
        assert_eq!(files.read(&a).unwrap(), b"png");
        assert!(files.read(&b).unwrap_err().starts_with("not_allowed:"));
        // A new drop replaces the last one.
        files.remember([b.clone()]);
        assert!(files.read(&a).unwrap_err().starts_with("not_allowed:"));
        assert_eq!(files.read(&b).unwrap(), b"other");
    }

    #[test]
    fn refuses_folders_and_missing_files() {
        let files = DroppedFiles::default();
        let dir = std::env::temp_dir();
        let gone = dir.join(format!("timbr-drop-gone-{}.png", std::process::id()));
        files.remember([dir.clone(), gone.clone()]);
        assert!(files.read(&dir).unwrap_err().starts_with("not_allowed:"));
        assert!(files.read(&gone).unwrap_err().starts_with("not_found:"));
    }
}
