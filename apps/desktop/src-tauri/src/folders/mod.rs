//! Folders the user connected: a folder of this computer or an SMB share (Samba, a NAS, Windows), read and written the
//! same way. Texture folders and the profiles folder both go through here.
//!
//! The interface never gives a path: it names a folder by its id and a path inside it (`/` between names). The
//! registry (`folders.json` in the config folder, written only here) says where each id is. A folder of this computer
//! enters it only through the system's dialog; an SMB share after a successful login. Passwords are in the OS
//! credential store (`secrets.rs`) and never go back to the interface.
//!
//! Nothing here deletes or replaces a file of a connected folder: files are only read, or created under a free name.
//!
//! Errors start with a code the interface translates: `offline:`, `auth:`, `denied:`, `not_found:`, `exists:`,
//! `too_large:`, `invalid:`, `full:`, `failed:`.
pub mod local;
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
#[serde(rename_all = "camelCase")]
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

/// Names never listed: hidden files, macOS metadata, NAS thumbnails and recycle bins.
pub fn hidden(name: &str) -> bool {
    name.starts_with('.') || name.starts_with("~$") || matches!(name, "@eaDir" | "#recycle" | "$RECYCLE.BIN" | "System Volume Information" | "Thumbs.db" | "__MACOSX")
}

/* Registry -------------------------------------------------------------------------------------------- */

/// The connected folders and the open SMB connections.
#[derive(Default)]
pub struct Folders {
    connections: Mutex<HashMap<String, Arc<smb::Share>>>,
    /// Held while the registry file is read and rewritten.
    registry: Mutex<()>,
}

fn registry_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("folders.json"))
}

fn read_registry(path: &std::path::Path) -> Result<Vec<Folder>, String> {
    match std::fs::read_to_string(path) {
        Ok(s) => serde_json::from_str(&s).map_err(|e| format!("failed: folders.json: {e}")),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Vec::new()),
        Err(e) => Err(format!("failed: {e}")),
    }
}

fn write_registry(path: &std::path::Path, folders: &[Folder]) -> Result<(), String> {
    let write = || -> std::io::Result<()> {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let tmp = path.with_extension("json.tmp");
        std::fs::write(&tmp, serde_json::to_string_pretty(folders)?)?;
        std::fs::rename(&tmp, path)
    };
    write().map_err(|e| format!("failed: {e}"))
}

fn new_id() -> String {
    let mut bytes = [0u8; 8];
    getrandom::fill(&mut bytes).expect("the system's random source");
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

pub(crate) fn find(app: &AppHandle, id: &str) -> Result<Folder, String> {
    read_registry(&registry_path(app)?)?.into_iter().find(|f| f.id == id).ok_or_else(|| "not_found: this folder is not connected on this computer".into())
}

/// Adds or replaces a folder in the registry.
fn register(app: &AppHandle, folders: &Folders, folder: &Folder) -> Result<(), String> {
    let _guard = folders.registry.lock().map_err(|_| "failed: the folder list is unavailable")?;
    let path = registry_path(app)?;
    let mut all = read_registry(&path)?;
    all.retain(|f| f.id != folder.id);
    all.push(folder.clone());
    write_registry(&path, &all)
}

impl Folders {
    fn forget_connection(&self, id: &str) {
        if let Ok(mut c) = self.connections.lock() {
            c.remove(id);
        }
    }

    fn share(&self, id: &str, server: &str, share: &str, username: &str) -> Result<Arc<smb::Share>, String> {
        let mut open = self.connections.lock().map_err(|_| "failed: connections are unavailable")?;
        if let Some(s) = open.get(id) {
            return Ok(s.clone());
        }
        let password = if username.is_empty() { String::new() } else { crate::secrets::read_folder(id)?.ok_or("auth: no password is stored for this share")? };
        let s = Arc::new(smb::Share::new(Login { server: server.into(), username: username.into(), password }, share));
        open.insert(id.into(), s.clone());
        Ok(s)
    }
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
    match find(app, id)?.location {
        Location::Local { path: root } => blocking(move || local::list(&root, &path)).await,
        Location::Smb { server, share, path: base, username } => app.state::<Folders>().share(id, &server, &share, &username)?.list(&joined(&base, &path)).await,
    }
}

pub(crate) async fn read(app: &AppHandle, id: &str, path: &str, limit: u64) -> Result<Vec<u8>, String> {
    parts(path)?;
    let path = path.to_string();
    match find(app, id)?.location {
        Location::Local { path: root } => blocking(move || local::read(&root, &path, limit)).await,
        Location::Smb { server, share, path: base, username } => app.state::<Folders>().share(id, &server, &share, &username)?.read(&joined(&base, &path), limit).await,
    }
}

pub(crate) async fn create_new(app: &AppHandle, id: &str, path: &str, bytes: Vec<u8>) -> Result<(), String> {
    parts(path)?;
    if bytes.len() > MAX_WRITE {
        return Err("too_large: the file is larger than 256 MB".into());
    }
    let path = path.to_string();
    match find(app, id)?.location {
        Location::Local { path: root } => blocking(move || local::create_new(&root, &path, &bytes)).await,
        Location::Smb { server, share, path: base, username } => app.state::<Folders>().share(id, &server, &share, &username)?.create_new(&joined(&base, &path), &bytes).await,
    }
}

/// Creates a folder; one that is there already is fine.
pub(crate) async fn create_dir(app: &AppHandle, id: &str, path: &str) -> Result<(), String> {
    parts(path)?;
    let path = path.to_string();
    match find(app, id)?.location {
        Location::Local { path: root } => blocking(move || local::create_dir(&root, &path)).await,
        Location::Smb { server, share, path: base, username } => app.state::<Folders>().share(id, &server, &share, &username)?.create_dir(&joined(&base, &path)).await,
    }
}

/* Commands -------------------------------------------------------------------------------------------- */

/// The connected folders of this computer.
#[tauri::command(async)]
pub fn folder_locations(app: AppHandle) -> Result<Vec<Folder>, String> {
    read_registry(&registry_path(&app)?)
}

/// The system's folder dialog; the chosen folder is connected (under `id` when given, to relocate one). None when cancelled.
#[tauri::command(async)]
pub fn folder_pick_local(app: AppHandle, folders: State<'_, Folders>, id: Option<String>) -> Result<Option<Folder>, String> {
    use tauri_plugin_dialog::DialogExt;
    let Some(p) = app.dialog().file().blocking_pick_folder() else { return Ok(None) };
    let path = p.into_path().map_err(|e| e.to_string())?;
    let folder = Folder { id: checked_id(id)?, location: Location::Local { path } };
    folders.forget_connection(&folder.id);
    register(&app, &folders, &folder)?;
    Ok(Some(folder))
}

fn checked_id(id: Option<String>) -> Result<String, String> {
    match id {
        None => Ok(new_id()),
        Some(id) if !id.is_empty() && id.len() <= 64 && id.bytes().all(|b| b.is_ascii_alphanumeric()) => Ok(id),
        Some(_) => Err("invalid: folder id".into()),
    }
}

/// The disk shares of a server, by name. Also how a login is tried.
#[tauri::command]
pub async fn folder_smb_shares(login: Login) -> Result<Vec<String>, String> {
    smb::shares(&login).await
}

/// The folders at a path of a share, to choose one before connecting it.
#[tauri::command]
pub async fn folder_smb_browse(login: Login, share: String, path: String) -> Result<Vec<String>, String> {
    parts(&path)?;
    let entries = smb::Share::new(login, &share).list(&path).await?;
    Ok(entries.into_iter().filter(|e| e.dir).map(|e| e.name).collect())
}

/// Connects a folder of an SMB share once it can be listed, and keeps its password.
#[tauri::command]
pub async fn folder_add_smb(app: AppHandle, folders: State<'_, Folders>, login: Login, share: String, path: String, id: Option<String>) -> Result<Folder, String> {
    parts(&path)?;
    let id = checked_id(id)?;
    smb::Share::new(login.clone(), &share).list(&path).await?;
    let folder = Folder { id, location: Location::Smb { server: smb::server_name(&login.server)?, share, path, username: login.username.clone() } };
    // The old password goes first, so it can never be sent to a server it was not given for.
    folders.forget_connection(&folder.id);
    crate::secrets::delete_folder(&folder.id)?;
    register(&app, &folders, &folder)?;
    if !login.username.is_empty() {
        crate::secrets::set_folder(&folder.id, &login.password)?;
    }
    Ok(folder)
}

/// Disconnects a folder from this computer. Its files are not touched.
#[tauri::command(async)]
pub fn folder_remove(app: AppHandle, folders: State<'_, Folders>, id: String) -> Result<(), String> {
    folders.forget_connection(&id);
    {
        let _guard = folders.registry.lock().map_err(|_| "failed: the folder list is unavailable")?;
        let path = registry_path(&app)?;
        let mut all = read_registry(&path)?;
        all.retain(|f| f.id != id);
        write_registry(&path, &all)?;
    }
    crate::secrets::delete_folder(&id)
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

/// Creates a file (the raw body) at `x-path` in the folder `x-id`, with the folders it is in. Refused with `exists:`
/// when there is one: nothing is ever replaced.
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
    let names = parts(&path)?;
    for n in 1..names.len() {
        create_dir(&app, &id, &names[..n].join("/")).await?;
    }
    create_new(&app, &id, &path, bytes.clone()).await
}

/// Connects an SMB folder named by a shared profile, under its id. A password kept for that id at another place is
/// dropped first: it was not given for this one.
#[tauri::command(async)]
pub fn folder_adopt(app: AppHandle, folders: State<'_, Folders>, folder: Folder) -> Result<(), String> {
    adopt(&app, &folders, folder, None)
}

pub(crate) fn adopt(app: &AppHandle, folders: &Folders, folder: Folder, password: Option<&str>) -> Result<(), String> {
    checked_id(Some(folder.id.clone()))?;
    let Location::Smb { server, path, .. } = &folder.location else {
        return Err("invalid: a folder of this computer is chosen in its dialog".into());
    };
    smb::server_name(server)?;
    parts(path)?;
    let known = find(app, &folder.id).ok();
    if known.as_ref() != Some(&folder) {
        folders.forget_connection(&folder.id);
        crate::secrets::delete_folder(&folder.id)?;
        register(app, folders, &folder)?;
    }
    if let Some(p) = password {
        folders.forget_connection(&folder.id);
        crate::secrets::set_folder(&folder.id, p)?;
    }
    Ok(())
}

#[tauri::command]
pub async fn folder_read(app: AppHandle, id: String, path: String) -> Result<tauri::ipc::Response, String> {
    read(&app, &id, &path, MAX_READ).await.map(tauri::ipc::Response::new)
}

#[cfg(test)]
mod tests {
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
        assert_eq!(read_registry(&path).unwrap(), vec![]);
        let all = vec![
            Folder { id: "a1".into(), location: Location::Local { path: "/tmp/x".into() } },
            Folder { id: "b2".into(), location: Location::Smb { server: "nas".into(), share: "Decors".into(), path: "Egger".into(), username: "anna".into() } },
        ];
        write_registry(&path, &all).unwrap();
        assert_eq!(read_registry(&path).unwrap(), all);
        let v: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(v[1]["kind"], "smb");
        assert!(v[1].get("password").is_none());
        std::fs::remove_dir_all(dir).unwrap();
    }

    pub(crate) fn tempdir() -> PathBuf {
        let dir = std::env::temp_dir().join(format!("timbr-folders-{}-{}", std::process::id(), new_id()));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }
}
