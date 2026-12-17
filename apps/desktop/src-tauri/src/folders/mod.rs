//! Folders the user connected: a folder of this computer or an SMB share (Samba, a NAS, Windows), read and written the
//! same way. Texture folders and the workspace's folder both go through here.
//!
//! The interface never gives a path: it names a folder by its id and a path inside it (`/` between names). The
//! registry (`folders.json` in the config folder, written only here) says where each id is. A folder of this computer
//! enters it only through the system's dialog; an SMB folder is a path on a share of `shares.rs`, which holds the server
//! and the login. Passwords are in the OS credential store (`secrets.rs`) and never go back to the interface.
//!
//! Nothing here deletes or replaces a file of a connected folder: files are only read, or created under a free name.
//!
//! Errors start with a code the interface translates: `offline:`, `auth:`, `denied:`, `not_found:`, `exists:`,
//! `too_large:`, `invalid:`, `full:`, `failed:`.
pub mod local;
pub mod shares;
pub mod smb;

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager, State};

/// The largest file read in one go (a texture archive).
pub const MAX_READ: u64 = 512 * 1024 * 1024;
/// The largest file created (a texture map).
pub const MAX_WRITE: usize = 256 * 1024 * 1024;

/// Where a folder is.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Location {
    Local { path: PathBuf },
    Smb { server: String, share: String, path: String, username: String },
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct Folder {
    pub id: String,
    #[serde(flatten)]
    pub location: Location,
    /// The share of this computer an SMB folder is on (`shares.rs`): its server and login win over those kept here.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub connection: Option<String>,
}

/// A file or folder inside a connected folder.
#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    pub name: String,
    pub dir: bool,
    pub size: u64,
    /// Last change, ms since the epoch (0: unknown).
    pub modified: i64,
}

/// A login to an SMB server. An empty user name is a guest.
#[derive(Deserialize, Clone)]
pub struct Login {
    pub server: String,
    #[serde(default)]
    pub username: String,
    #[serde(default)]
    pub password: String,
}

/// The names of a path inside a folder; refuses anything that could lead out of it.
pub fn parts(path: &str) -> Result<Vec<&str>, String> {
    if path.is_empty() {
        return Ok(Vec::new());
    }
    let names: Vec<&str> = path.split('/').collect();
    if names.iter().any(|n| n.is_empty() || *n == "." || *n == ".." || n.contains(['\\', '\0'])) {
        return Err(format!("invalid: {path} is not a path inside the folder"));
    }
    Ok(names)
}

/// The name of a folder to make: one name, that Windows takes too (a share is used from both).
pub fn new_name(name: &str) -> Result<(), String> {
    let bad = |c: char| c.is_control() || matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*');
    if name.is_empty() || name.chars().count() > 120 || name.trim() != name || name.ends_with('.') || name.contains(bad) || hidden(name) {
        return Err(format!("invalid: {name} is not the name of a folder"));
    }
    Ok(())
}

/// Names never listed: hidden files, macOS metadata, NAS thumbnails and recycle bins.
pub fn hidden(name: &str) -> bool {
    name.starts_with('.') || name.starts_with("~$") || matches!(name, "@eaDir" | "#recycle" | "$RECYCLE.BIN" | "System Volume Information" | "Thumbs.db" | "__MACOSX")
}

/// What systems leave in a folder by themselves: it does not count as something in it.
pub fn litter(name: &str) -> bool {
    matches!(name, ".DS_Store" | "Thumbs.db" | "desktop.ini") || name.starts_with("._")
}

/* Registry -------------------------------------------------------------------------------------------- */

/// The connected folders and the open SMB connections.
#[derive(Default)]
pub struct Folders {
    connections: Mutex<HashMap<String, Arc<smb::Share>>>,
    /// Held while the registry file or the list of shares is read and rewritten.
    registry: Mutex<()>,
}

fn registry_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("folders.json"))
}

fn read_json<T: serde::de::DeserializeOwned>(path: &std::path::Path) -> Result<Vec<T>, String> {
    match std::fs::read_to_string(path) {
        Ok(s) => serde_json::from_str(&s).map_err(|e| format!("failed: {}: {e}", path.display())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Vec::new()),
        Err(e) => Err(format!("failed: {e}")),
    }
}

fn write_json<T: Serialize>(path: &std::path::Path, all: &[T]) -> Result<(), String> {
    let write = || -> std::io::Result<()> {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let tmp = path.with_extension("json.tmp");
        std::fs::write(&tmp, serde_json::to_string_pretty(all)?)?;
        std::fs::rename(&tmp, path)
    };
    write().map_err(|e| format!("failed: {e}"))
}

/// The open workspace, if any.
fn workspace(app: &AppHandle) -> Option<String> {
    crate::workspaces::active(app).ok().map(|w| w.id)
}

pub(crate) fn new_id() -> String {
    let mut bytes = [0u8; 8];
    getrandom::fill(&mut bytes).expect("the system's random source");
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

/// Puts each SMB folder that has no share yet on one (folders connected before shares were kept). Returns the folders
/// that were changed, with the share each is on.
fn link(folders: &mut [Folder], shares: &mut Vec<shares::SmbShare>, workspace: Option<&str>) -> Vec<(String, String)> {
    let mut moved = Vec::new();
    for f in folders.iter_mut().filter(|f| f.connection.is_none()) {
        if let Location::Smb { server, share, username, .. } = &f.location {
            let (id, _) = shares::find_or_add(shares, workspace, server, share, username);
            moved.push((f.id.clone(), id.clone()));
            f.connection = Some(id);
        }
    }
    moved
}

/// The folder with the server and login of its share. None when its share is gone.
fn resolve(f: Folder, shares: &[shares::SmbShare]) -> Option<Folder> {
    let Location::Smb { path, .. } = &f.location else { return Some(f) };
    let s = shares.iter().find(|s| Some(&s.id) == f.connection.as_ref())?;
    Some(Folder { location: Location::Smb { server: s.server.clone(), share: s.share.clone(), path: path.clone(), username: s.username.clone() }, ..f })
}

pub(crate) fn find(app: &AppHandle, id: &str) -> Result<Folder, String> {
    app.state::<Folders>().linked(app)?.into_iter().find(|f| f.id == id).ok_or_else(|| "not_found: this folder is not connected on this computer".into())
}

/// Adds or replaces a folder in the registry.
fn register(app: &AppHandle, folder: &Folder) -> Result<(), String> {
    let path = registry_path(app)?;
    let mut all: Vec<Folder> = read_json(&path)?;
    all.retain(|f| f.id != folder.id);
    all.push(folder.clone());
    write_json(&path, &all)
}

fn forget_folders(app: &AppHandle, gone: impl Fn(&Folder) -> bool) -> Result<(), String> {
    let path = registry_path(app)?;
    let mut all: Vec<Folder> = read_json(&path)?;
    all.retain(|f| !gone(f));
    write_json(&path, &all)
}

impl Folders {
    fn lock(&self) -> Result<std::sync::MutexGuard<'_, ()>, String> {
        self.registry.lock().map_err(|_| "failed: the folder list is unavailable".into())
    }

    /// The connected folders, each on its share.
    fn linked(&self, app: &AppHandle) -> Result<Vec<Folder>, String> {
        let workspace = workspace(app);
        let _guard = self.lock()?;
        let (path, shares_path) = (registry_path(app)?, shares::file(app)?);
        let mut all: Vec<Folder> = read_json(&path)?;
        let mut shares = shares::read(&shares_path)?;
        let moved = link(&mut all, &mut shares, workspace.as_deref());
        if !moved.is_empty() {
            for (folder, share) in &moved {
                if let Some(p) = crate::secrets::read_folder(folder)? {
                    if crate::secrets::read_share(share)?.is_none() {
                        crate::secrets::set_share(share, &p)?;
                    }
                }
            }
            write_json(&shares_path, &shares)?;
            write_json(&path, &all)?;
            for (folder, _) in &moved {
                crate::secrets::delete_folder(folder)?;
            }
        }
        Ok(all.into_iter().filter_map(|f| resolve(f, &shares)).collect())
    }

    pub(crate) fn forget_connection(&self, share: &str) {
        if let Ok(mut c) = self.connections.lock() {
            c.remove(share);
        }
    }

    /// The connection of a share, kept for all the folders on it.
    fn open(&self, s: &shares::SmbShare) -> Result<Arc<smb::Share>, String> {
        let mut open = self.connections.lock().map_err(|_| "failed: connections are unavailable")?;
        if let Some(c) = open.get(&s.id) {
            return Ok(c.clone());
        }
        let password = if s.username.is_empty() { String::new() } else { crate::secrets::read_share(&s.id)?.ok_or("auth: no password is stored for this share")? };
        let c = Arc::new(smb::Share::new(Login { server: s.server.clone(), username: s.username.clone(), password }, &s.share));
        open.insert(s.id.clone(), c.clone());
        Ok(c)
    }
}

/// A connected folder, ready to be read: its root, or its share and the path on it.
enum Place {
    Local(PathBuf),
    Smb(Arc<smb::Share>, String),
}

fn place(app: &AppHandle, id: &str) -> Result<Place, String> {
    let f = find(app, id)?;
    Ok(match f.location {
        Location::Local { path } => Place::Local(path),
        Location::Smb { server, share, path, username } => {
            let s = shares::SmbShare { id: f.connection.unwrap_or_default(), server, share, username, workspace: None };
            Place::Smb(app.state::<Folders>().open(&s)?, path)
        }
    })
}

/* Operations ------------------------------------------------------------------------------------------ */

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(f).await.map_err(|e| format!("failed: {e}"))?
}

fn joined(base: &str, path: &str) -> String {
    [base, path].into_iter().filter(|p| !p.is_empty()).collect::<Vec<_>>().join("/")
}

pub(crate) async fn list(app: &AppHandle, id: &str, path: &str) -> Result<Vec<Entry>, String> {
    parts(path)?;
    let path = path.to_string();
    match place(app, id)? {
        Place::Local(root) => blocking(move || local::list(&root, &path)).await,
        Place::Smb(share, base) => share.list(&joined(&base, &path)).await,
    }
}

pub(crate) async fn read(app: &AppHandle, id: &str, path: &str, limit: u64) -> Result<Vec<u8>, String> {
    parts(path)?;
    let path = path.to_string();
    match place(app, id)? {
        Place::Local(root) => blocking(move || local::read(&root, &path, limit)).await,
        Place::Smb(share, base) => share.read(&joined(&base, &path), limit).await,
    }
}

pub(crate) async fn create_new(app: &AppHandle, id: &str, path: &str, bytes: Vec<u8>) -> Result<(), String> {
    parts(path)?;
    if bytes.len() > MAX_WRITE {
        return Err("too_large: the file is larger than 256 MB".into());
    }
    let path = path.to_string();
    match place(app, id)? {
        Place::Local(root) => blocking(move || local::create_new(&root, &path, &bytes)).await,
        Place::Smb(share, base) => share.create_new(&joined(&base, &path), &bytes).await,
    }
}

/// Writes a file in one step, over the one that is there.
pub(crate) async fn replace(app: &AppHandle, id: &str, path: &str, bytes: Vec<u8>) -> Result<(), String> {
    parts(path)?;
    let path = path.to_string();
    match place(app, id)? {
        Place::Local(root) => blocking(move || local::replace(&root, &path, &bytes)).await,
        Place::Smb(share, base) => share.replace(&joined(&base, &path), &bytes).await,
    }
}

pub(crate) async fn delete(app: &AppHandle, id: &str, path: &str) -> Result<(), String> {
    if parts(path)?.is_empty() {
        return Err("invalid: an empty path".into());
    }
    let path = path.to_string();
    match place(app, id)? {
        Place::Local(root) => blocking(move || local::delete(&root, &path)).await,
        Place::Smb(share, base) => share.delete(&joined(&base, &path)).await,
    }
}

/// Creates a folder; one that is there already is fine.
pub(crate) async fn create_dir(app: &AppHandle, id: &str, path: &str) -> Result<(), String> {
    parts(path)?;
    let path = path.to_string();
    match place(app, id)? {
        Place::Local(root) => blocking(move || local::create_dir(&root, &path)).await,
        Place::Smb(share, base) => share.create_dir(&joined(&base, &path)).await,
    }
}

/// Creates a folder that is not there yet, with those it is in. `exists:` when it is.
pub(crate) async fn make_dir(app: &AppHandle, id: &str, path: &str) -> Result<(), String> {
    let names = parts(path)?;
    let path = path.to_string();
    for n in 1..names.len() {
        create_dir(app, id, &names[..n].join("/")).await?;
    }
    match place(app, id)? {
        Place::Local(root) => blocking(move || local::make_dir(&root, &path)).await,
        Place::Smb(share, base) => share.make_dir(&joined(&base, &path)).await,
    }
}

/// Renames a file or a folder of the folder; nothing is replaced.
pub(crate) async fn rename(app: &AppHandle, id: &str, from: &str, to: &str) -> Result<(), String> {
    if parts(from)?.is_empty() || parts(to)?.is_empty() {
        return Err("invalid: an empty path".into());
    }
    let (from, to) = (from.to_string(), to.to_string());
    match place(app, id)? {
        Place::Local(root) => blocking(move || local::rename(&root, &from, &to)).await,
        Place::Smb(share, base) => share.rename(&joined(&base, &from), &joined(&base, &to)).await,
    }
}

/// Deletes an empty folder; one that is already gone is fine.
pub(crate) async fn remove_dir(app: &AppHandle, id: &str, path: &str) -> Result<(), String> {
    if parts(path)?.is_empty() {
        return Err("invalid: an empty path".into());
    }
    let path = path.to_string();
    match place(app, id)? {
        Place::Local(root) => blocking(move || local::remove_dir(&root, &path)).await,
        Place::Smb(share, base) => share.remove_dir(&joined(&base, &path)).await,
    }
}

/* Commands -------------------------------------------------------------------------------------------- */

/// The connected folders of this computer.
#[tauri::command(async)]
pub fn folder_locations(app: AppHandle, folders: State<'_, Folders>) -> Result<Vec<Folder>, String> {
    folders.linked(&app)
}

/// The system's folder dialog; the chosen folder is connected (under `id` when given, to relocate one). None when cancelled.
#[tauri::command(async)]
pub fn folder_pick_local(app: AppHandle, folders: State<'_, Folders>, id: Option<String>) -> Result<Option<Folder>, String> {
    use tauri_plugin_dialog::DialogExt;
    let Some(p) = app.dialog().file().blocking_pick_folder() else { return Ok(None) };
    let path = p.into_path().map_err(|e| e.to_string())?;
    let folder = Folder { id: checked_id(id)?, location: Location::Local { path }, connection: None };
    let _guard = folders.lock()?;
    register(&app, &folder)?;
    Ok(Some(folder))
}

fn checked_id(id: Option<String>) -> Result<String, String> {
    match id {
        None => Ok(new_id()),
        Some(id) if !id.is_empty() && id.len() <= 64 && id.bytes().all(|b| b.is_ascii_alphanumeric()) => Ok(id),
        Some(_) => Err("invalid: folder id".into()),
    }
}

/// Connects a folder of a share once it can be listed.
#[tauri::command]
pub async fn folder_add_smb(app: AppHandle, folders: State<'_, Folders>, share: String, path: String, id: Option<String>) -> Result<Folder, String> {
    parts(&path)?;
    let id = checked_id(id)?;
    let s = shares::get(&app, &share)?;
    folders.open(&s)?.list(&path).await?;
    let folder = Folder { id, location: Location::Smb { server: s.server, share: s.share, path, username: s.username }, connection: Some(s.id) };
    let _guard = folders.lock()?;
    register(&app, &folder)?;
    Ok(folder)
}

/// Disconnects a folder from this computer. Its files are not touched, and its share stays.
#[tauri::command(async)]
pub fn folder_remove(app: AppHandle, folders: State<'_, Folders>, id: String) -> Result<(), String> {
    let _guard = folders.lock()?;
    forget_folders(&app, |f| f.id == id)
}

/// The name of the computer's user, to sign the versions of a shared profile with.
#[tauri::command]
pub fn folder_user_name() -> String {
    ["USER", "USERNAME"].into_iter().find_map(|k| std::env::var(k).ok()).unwrap_or_default()
}

#[tauri::command]
pub async fn folder_list(app: AppHandle, id: String, path: String) -> Result<Vec<Entry>, String> {
    list(&app, &id, &path).await
}

/// Writes a file (the raw body) at `x-path` in the folder `x-id`, with the folders it is in. Refused with `exists:` when
/// there is one, unless `x-replace` is given: then it takes its place in one step.
#[tauri::command]
pub async fn folder_create(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("invalid: expected the file as binary data".into());
    };
    let header = |name: &str| -> Result<String, String> {
        let v = request.headers().get(name).and_then(|v| v.to_str().ok()).ok_or_else(|| format!("invalid: missing {name}"))?;
        Ok(crate::export::percent_decode(v))
    };
    let (id, path) = (header("x-id")?, header("x-path")?);
    let over = request.headers().contains_key("x-replace");
    let write = || async { if over { replace(&app, &id, &path, bytes.clone()).await } else { create_new(&app, &id, &path, bytes.clone()).await } };
    match write().await {
        // The folders it is in are made only when they are missing.
        Err(e) if e.starts_with("not_found:") => {
            let names = parts(&path)?;
            for n in 1..names.len() {
                create_dir(&app, &id, &names[..n].join("/")).await?;
            }
            write().await
        }
        r => r,
    }
}

#[tauri::command]
pub async fn folder_delete(app: AppHandle, id: String, path: String) -> Result<(), String> {
    delete(&app, &id, &path).await
}

#[tauri::command]
pub async fn folder_make(app: AppHandle, id: String, path: String) -> Result<(), String> {
    make_dir(&app, &id, &path).await
}

#[tauri::command]
pub async fn folder_rename(app: AppHandle, id: String, from: String, to: String) -> Result<(), String> {
    rename(&app, &id, &from, &to).await
}

#[tauri::command]
pub async fn folder_remove_empty(app: AppHandle, id: String, path: String) -> Result<(), String> {
    remove_dir(&app, &id, &path).await
}

/// Connects an SMB folder named by the workspace, under its id, on this computer's login for that server and share. A new
/// one has no password yet; a password kept for another server or share is never used for it.
#[tauri::command(async)]
pub fn folder_adopt(app: AppHandle, folders: State<'_, Folders>, folder: Folder) -> Result<(), String> {
    checked_id(Some(folder.id.clone()))?;
    let Location::Smb { server, path, share, username } = &folder.location else {
        return Err("invalid: a folder of this computer is chosen in its dialog".into());
    };
    let server = smb::server_name(server)?;
    parts(path)?;
    folders.linked(&app)?;
    let workspace = workspace(&app);
    let _guard = folders.lock()?;
    let shares_path = shares::file(&app)?;
    let mut all = shares::read(&shares_path)?;
    let before = all.len();
    let id = shares::choose(&mut all, workspace.as_deref(), &server, share, username, shares::usable);
    if all.len() != before {
        write_json(&shares_path, &all)?;
    }
    register(&app, &Folder { connection: Some(id), ..folder })
}

/// Moves a connected folder into one of its folders, made when it is missing: a workspace goes in a folder of its own
/// when the one chosen is not empty.
#[tauri::command]
pub async fn folder_enter(app: AppHandle, folders: State<'_, Folders>, id: String, name: String) -> Result<Folder, String> {
    if parts(&name)?.len() != 1 {
        return Err(format!("invalid: {name} is not the name of a folder"));
    }
    create_dir(&app, &id, &name).await?;
    let mut f = find(&app, &id)?;
    match &mut f.location {
        Location::Local { path } => *path = path.join(&name),
        Location::Smb { path, .. } => *path = joined(path, &name),
    }
    let _guard = folders.lock()?;
    register(&app, &f)?;
    Ok(f)
}

#[tauri::command]
pub async fn folder_read(app: AppHandle, id: String, path: String) -> Result<tauri::ipc::Response, String> {
    read(&app, &id, &path, MAX_READ).await.map(tauri::ipc::Response::new)
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    #[test]
    fn paths_stay_inside() {
        assert_eq!(parts("").unwrap(), Vec::<&str>::new());
        assert_eq!(parts("Egger/Holz 2026/H1180.jpg").unwrap().len(), 3);
        for bad in ["..", "a/../b", "/etc", "a//b", "a/", "./a", "a\\b", "a\0b"] {
            assert!(parts(bad).is_err(), "{bad:?}");
        }
    }

    #[test]
    fn registry_round_trip_and_json_shape() {
        let dir = tempdir();
        let path = dir.join("folders.json");
        assert_eq!(read_json::<Folder>(&path).unwrap(), vec![]);
        let all = vec![
            Folder { id: "a1".into(), location: Location::Local { path: "/tmp/x".into() }, connection: None },
            Folder { id: "b2".into(), location: Location::Smb { server: "nas".into(), share: "Decors".into(), path: "Egger".into(), username: "anna".into() }, connection: None },
        ];
        write_json(&path, &all).unwrap();
        assert_eq!(read_json::<Folder>(&path).unwrap(), all);
        let v: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(v[1]["kind"], "smb");
        assert!(v[1].get("password").is_none());
        std::fs::remove_dir_all(dir).unwrap();
    }

    fn smb(id: &str, share: &str, path: &str, username: &str) -> Folder {
        Folder { id: id.into(), location: Location::Smb { server: "nas".into(), share: share.into(), path: path.into(), username: username.into() }, connection: None }
    }

    #[test]
    fn folders_of_before_get_one_share_per_account() {
        let mut all = vec![
            Folder { id: "l".into(), location: Location::Local { path: "/tmp/x".into() }, connection: None },
            smb("a", "Decors", "Egger", "anna"), smb("b", "Decors", "Pfleiderer", "anna"), smb("c", "Decors", "", ""),
        ];
        let mut shares = Vec::new();
        assert_eq!(link(&mut all, &mut shares, None).len(), 3);
        assert_eq!(shares.len(), 2);
        assert_eq!(all[0].connection, None);
        assert_eq!(all[1].connection, all[2].connection);
        assert_ne!(all[1].connection, all[3].connection);
        assert!(link(&mut all, &mut shares, None).is_empty(), "only once");
    }

    #[test]
    fn names_of_new_folders() {
        for good in ["Fabriq", "Atelier Été 2026", "a.b"] {
            assert!(new_name(good).is_ok(), "{good}");
        }
        for bad in ["", " x", "x ", "x.", ".x", "..", "a/b", "a\\b", "a:b", "what?", "Thumbs.db"] {
            assert!(new_name(bad).unwrap_err().starts_with("invalid:"), "{bad}");
        }
    }

    #[test]
    fn a_folder_follows_its_share() {
        let mut all = vec![smb("a", "Decors", "Egger", "anna")];
        let mut shares = Vec::new();
        link(&mut all, &mut shares, None);
        shares[0].server = "nas2".into();
        shares[0].username = "ben".into();
        let f = resolve(all[0].clone(), &shares).unwrap();
        assert_eq!(f.location, Location::Smb { server: "nas2".into(), share: "Decors".into(), path: "Egger".into(), username: "ben".into() });
        assert_eq!(resolve(all[0].clone(), &[]), None, "its share was removed");
    }

    pub(crate) fn tempdir() -> PathBuf {
        let dir = std::env::temp_dir().join(format!("timbr-folders-{}-{}", std::process::id(), new_id()));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }
}
