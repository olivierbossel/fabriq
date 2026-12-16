//! Texture folders: what is in the connected folders (`folders/`) that can be a texture, and thumbnails of it.
//!
//! A scan lists files only (path, size, date); nothing is read until a thumbnail is asked for or a texture is picked.
//! The last scan and the thumbnails are kept in `texture-folders.db` in the cache folder: it can be deleted at any time,
//! and it is what shows while a share is offline.
use crate::folders::{self, Entry};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::Mutex;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};

/// What an import can use; the interface groups them into textures.
const EXTENSIONS: &[&str] = &["jpg", "jpeg", "png", "webp", "tif", "tiff", "zip", "glb", "json", "txt", "xml"];
const MAX_FILES: usize = 200_000;
const MAX_DEPTH: usize = 16;
const MAX_THUMBNAIL: usize = 256 * 1024;

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct IndexedFile {
    pub path: String,
    pub size: u64,
    pub modified: i64,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Index {
    /// ms since the epoch.
    pub scanned_at: i64,
    pub files: Vec<IndexedFile>,
    /// The folder holds more than is listed.
    pub truncated: bool,
}

pub struct Cache {
    conn: Connection,
}

fn err<E: std::fmt::Display>(e: E) -> String {
    format!("failed: {e}")
}

impl Cache {
    fn init(conn: Connection) -> Result<Cache, String> {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS scans (folder TEXT PRIMARY KEY, scanned_at INTEGER NOT NULL, truncated INTEGER NOT NULL, files TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS thumbs (folder TEXT NOT NULL, key TEXT NOT NULL, image TEXT NOT NULL, PRIMARY KEY (folder, key)) WITHOUT ROWID;",
        )
        .map_err(err)?;
        Ok(Cache { conn })
    }

    /// Opens the cache; a damaged one is started again.
    pub fn open(path: &Path) -> Result<Cache, String> {
        let open = || Connection::open(path).map_err(err).and_then(Cache::init);
        open().or_else(|_| {
            let _ = std::fs::remove_file(path);
            open()
        })
    }

    pub fn index(&self, folder: &str) -> Result<Option<Index>, String> {
        let row: Option<(i64, bool, String)> = self
            .conn
            .query_row("SELECT scanned_at, truncated, files FROM scans WHERE folder = ?1", [folder], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
            .optional()
            .map_err(err)?;
        Ok(row.and_then(|(scanned_at, truncated, files)| Some(Index { scanned_at, truncated, files: serde_json::from_str(&files).ok()? })))
    }

    pub fn put_index(&self, folder: &str, i: &Index) -> Result<(), String> {
        let files = serde_json::to_string(&i.files).map_err(err)?;
        self.conn
            .execute("INSERT OR REPLACE INTO scans (folder, scanned_at, truncated, files) VALUES (?1, ?2, ?3, ?4)", params![folder, i.scanned_at, i.truncated, files])
            .map_err(err)?;
        Ok(())
    }

    pub fn thumbs(&self, folder: &str, keys: &[String]) -> Result<HashMap<String, String>, String> {
        let mut st = self.conn.prepare_cached("SELECT image FROM thumbs WHERE folder = ?1 AND key = ?2").map_err(err)?;
        let mut out = HashMap::new();
        for k in keys {
            if let Some(image) = st.query_row([folder, k], |r| r.get(0)).optional().map_err(err)? {
                out.insert(k.clone(), image);
            }
        }
        Ok(out)
    }

    pub fn put_thumb(&self, folder: &str, key: &str, image: &str) -> Result<(), String> {
        if image.len() > MAX_THUMBNAIL || !image.starts_with("data:image/") {
            return Err("invalid: not a thumbnail".into());
        }
        self.conn.execute("INSERT OR REPLACE INTO thumbs (folder, key, image) VALUES (?1, ?2, ?3)", [folder, key, image]).map_err(err)?;
        Ok(())
    }

    pub fn forget(&self, folder: &str) -> Result<(), String> {
        self.conn.execute("DELETE FROM scans WHERE folder = ?1", [folder]).map_err(err)?;
        self.conn.execute("DELETE FROM thumbs WHERE folder = ?1", [folder]).map_err(err)?;
        Ok(())
    }
}

fn wanted(e: &Entry) -> bool {
    Path::new(&e.name).extension().and_then(|x| x.to_str()).is_some_and(|x| EXTENSIONS.contains(&x.to_ascii_lowercase().as_str()))
}

/// Walks a folder breadth first. A subfolder that cannot be read is skipped; the top one, or a lost connection, fails.
pub async fn walk<F, Fut>(list: F, mut progress: impl FnMut(usize)) -> Result<(Vec<IndexedFile>, bool), String>
where
    F: Fn(String) -> Fut,
    Fut: std::future::Future<Output = Result<Vec<Entry>, String>>,
{
    let mut files = Vec::new();
    let mut queue = std::collections::VecDeque::from([(String::new(), 0usize)]);
    let mut truncated = false;
    while let Some((dir, depth)) = queue.pop_front() {
        let entries = match list(dir.clone()).await {
            Ok(e) => e,
            Err(e) if dir.is_empty() || e.starts_with("offline:") || e.starts_with("auth:") => return Err(e),
            Err(_) => continue,
        };
        for e in entries {
            let path = if dir.is_empty() { e.name.clone() } else { format!("{dir}/{}", e.name) };
            if e.dir {
                if depth < MAX_DEPTH { queue.push_back((path, depth + 1)) } else { truncated = true }
            } else if wanted(&e) {
                if files.len() >= MAX_FILES {
                    return Ok((files, true));
                }
                files.push(IndexedFile { path, size: e.size, modified: e.modified });
            }
        }
        progress(files.len());
    }
    files.sort_by(|a, b| a.path.cmp(&b.path));
    Ok((files, truncated))
}

#[derive(Default)]
pub struct TextureFolders {
    cache: Mutex<Option<Cache>>,
    scanning: Mutex<HashSet<String>>,
}

impl TextureFolders {
    fn with<T>(&self, app: &AppHandle, f: impl FnOnce(&Cache) -> Result<T, String>) -> Result<T, String> {
        let mut guard = self.cache.lock().map_err(|_| "failed: the cache is unavailable")?;
        if guard.is_none() {
            let dir = app.path().app_cache_dir().map_err(err)?;
            std::fs::create_dir_all(&dir).map_err(err)?;
            *guard = Some(Cache::open(&dir.join("texture-folders.db"))?);
        }
        f(guard.as_ref().expect("opened above"))
    }
}

/// The last scan of a folder, if any.
#[tauri::command(async)]
pub fn texture_folder_index(app: AppHandle, state: State<'_, TextureFolders>, id: String) -> Result<Option<Index>, String> {
    state.with(&app, |c| c.index(&id))
}

/// Scans a folder, reporting the number of files found so far. `busy:` while the same folder is being scanned.
#[tauri::command]
pub async fn texture_folder_scan(app: AppHandle, state: State<'_, TextureFolders>, id: String, channel: Channel<usize>) -> Result<Index, String> {
    if !state.scanning.lock().map_err(err)?.insert(id.clone()) {
        return Err("busy: this folder is being scanned".into());
    }
    let found = walk(|dir| { let (app, id) = (app.clone(), id.clone()); async move { folders::list(&app, &id, &dir).await } }, |n| { let _ = channel.send(n); }).await;
    if let Ok(mut s) = state.scanning.lock() {
        s.remove(&id);
    }
    let (files, truncated) = found?;
    let scanned_at = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64);
    let index = Index { scanned_at, files, truncated };
    state.with(&app, |c| c.put_index(&id, &index))?;
    Ok(index)
}

#[tauri::command(async)]
pub fn texture_folder_thumbs(app: AppHandle, state: State<'_, TextureFolders>, id: String, keys: Vec<String>) -> Result<HashMap<String, String>, String> {
    state.with(&app, |c| c.thumbs(&id, &keys))
}

#[tauri::command(async)]
pub fn texture_folder_thumb_put(app: AppHandle, state: State<'_, TextureFolders>, id: String, key: String, image: String) -> Result<(), String> {
    state.with(&app, |c| c.put_thumb(&id, &key, &image))
}

/// Drops what is remembered of a folder (it was disconnected or moved).
#[tauri::command(async)]
pub fn texture_folder_forget(app: AppHandle, state: State<'_, TextureFolders>, id: String) -> Result<(), String> {
    state.with(&app, |c| c.forget(&id))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(name: &str, dir: bool) -> Entry {
        Entry { name: name.into(), dir, size: 5, modified: 7 }
    }

    #[test]
    fn walks_subfolders_and_keeps_texture_files() {
        let list = |dir: String| async move {
            match dir.as_str() {
                "" => Ok(vec![entry("Egger", true), entry("privé", true), entry("notes.docx", false), entry("a.JPG", false)]),
                "Egger" => Ok(vec![entry("H1180.zip", false)]),
                _ => Err("denied: no".to_string()),
            }
        };
        let (files, truncated) = tauri::async_runtime::block_on(walk(list, |_| {})).unwrap();
        assert_eq!(files.iter().map(|f| f.path.as_str()).collect::<Vec<_>>(), ["Egger/H1180.zip", "a.JPG"]);
        assert!(!truncated);
        let gone = |dir: String| async move { if dir.is_empty() { Ok(vec![entry("x", true)]) } else { Err("offline: lost".to_string()) } };
        assert!(tauri::async_runtime::block_on(walk(gone, |_| {})).unwrap_err().starts_with("offline:"));
    }

    #[test]
    fn cache_keeps_scans_and_thumbs_per_folder() {
        let c = Cache::init(Connection::open_in_memory().unwrap()).unwrap();
        let i = Index { scanned_at: 3, files: vec![IndexedFile { path: "a.jpg".into(), size: 1, modified: 2 }], truncated: false };
        c.put_index("f", &i).unwrap();
        c.put_thumb("f", "k", "data:image/jpeg;base64,AA").unwrap();
        assert!(c.put_thumb("f", "k", "javascript:").is_err());
        assert_eq!(c.index("f").unwrap(), Some(i));
        assert_eq!(c.thumbs("f", &["k".into(), "none".into()]).unwrap().len(), 1);
        assert!(c.thumbs("g", &["k".into()]).unwrap().is_empty());
        c.forget("f").unwrap();
        assert_eq!(c.index("f").unwrap(), None);
    }
}
