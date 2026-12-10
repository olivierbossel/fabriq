//! "Watch Downloads for textures" (off by default): new texture files in the user's Downloads folder are offered to
//! the main window's import dialog, as the mtextur window's downloads are. The folder is listed every few seconds (no
//! file-system events crate): a file is offered once its size stopped changing between two looks, so half-written
//! downloads (and the browsers' `.crdownload`, `.download`, `.part` files) are skipped.
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, Runtime};

use crate::texture_browser::{DOWNLOAD_EXTENSIONS, MAX_DOWNLOAD, TextureDownloaded};
use crate::textures::TextureImports;

const EVERY: Duration = Duration::from_secs(3);

#[derive(Default)]
pub struct DownloadsWatch {
    running: Mutex<Option<Arc<AtomicBool>>>,
}

/// Texture files of a folder with their sizes.
pub fn listing(dir: &Path) -> HashMap<PathBuf, u64> {
    let Ok(entries) = std::fs::read_dir(dir) else { return HashMap::new() };
    entries
        .flatten()
        .filter_map(|e| {
            let meta = e.metadata().ok()?;
            let path = e.path();
            let ext = path.extension()?.to_str()?.to_ascii_lowercase();
            (meta.is_file() && DOWNLOAD_EXTENSIONS.contains(&ext.as_str()) && meta.len() <= MAX_DOWNLOAD).then_some((path, meta.len()))
        })
        .collect()
}

/// Files to offer now: in this listing and the previous one with the same size, not empty, not offered before.
pub fn ready(previous: &HashMap<PathBuf, u64>, now: &HashMap<PathBuf, u64>, offered: &HashSet<PathBuf>) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = now
        .iter()
        .filter(|(p, n)| **n > 0 && previous.get(*p) == Some(*n) && !offered.contains(*p))
        .map(|(p, _)| p.clone())
        .collect();
    out.sort();
    out
}

/// Starts or stops watching.
#[tauri::command]
pub fn downloads_watch_set<R: Runtime>(app: AppHandle<R>, state: tauri::State<'_, DownloadsWatch>, enabled: bool) -> Result<(), String> {
    let mut running = state.running.lock().map_err(|e| e.to_string())?;
    if let Some(flag) = running.take() {
        flag.store(false, Ordering::Relaxed);
    }
    if !enabled {
        return Ok(());
    }
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let flag = Arc::new(AtomicBool::new(true));
    *running = Some(flag.clone());
    std::thread::spawn(move || {
        // What is there when watching starts is not new.
        let mut offered: HashSet<PathBuf> = listing(&dir).into_keys().collect();
        let mut previous = HashMap::new();
        while flag.load(Ordering::Relaxed) {
            std::thread::sleep(EVERY);
            let now = listing(&dir);
            for path in ready(&previous, &now, &offered) {
                offered.insert(path.clone());
                if let Some(imports) = app.try_state::<TextureImports>() {
                    imports.allow(&path);
                }
                let file_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("texture").to_owned();
                let _ = app.emit_to(
                    "main",
                    "texture-downloaded",
                    TextureDownloaded { path: path.to_string_lossy().into_owned(), page_url: String::new(), file_name, temporary: false },
                );
            }
            previous = now;
        }
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn m(entries: &[(&str, u64)]) -> HashMap<PathBuf, u64> {
        entries.iter().map(|(p, n)| (PathBuf::from(p), *n)).collect()
    }

    #[test]
    fn offers_files_once_their_size_settles() {
        let offered = HashSet::from([PathBuf::from("/d/old.zip")]);
        let first = m(&[("/d/old.zip", 10), ("/d/oak.zip", 100)]);
        assert!(ready(&HashMap::new(), &first, &offered).is_empty());
        let growing = m(&[("/d/old.zip", 10), ("/d/oak.zip", 200)]);
        assert!(ready(&first, &growing, &offered).is_empty());
        let settled = m(&[("/d/old.zip", 10), ("/d/oak.zip", 200), ("/d/empty.png", 0)]);
        assert_eq!(ready(&growing, &settled, &offered), vec![PathBuf::from("/d/oak.zip")]);
        let again = m(&[("/d/empty.png", 0)]);
        assert!(ready(&settled, &again, &offered).is_empty());
    }

    #[test]
    fn lists_texture_files_only() {
        let dir = std::env::temp_dir().join(format!("timbr-watch-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        for name in ["oak.zip", "walnut.JPG", "setup.dmg", "oak.zip.crdownload", "model.glb"] {
            std::fs::write(dir.join(name), b"xx").unwrap();
        }
        let mut names: Vec<String> = listing(&dir).keys().map(|p| p.file_name().unwrap().to_string_lossy().into_owned()).collect();
        names.sort();
        assert_eq!(names, vec!["model.glb", "oak.zip", "walnut.JPG"]);
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
