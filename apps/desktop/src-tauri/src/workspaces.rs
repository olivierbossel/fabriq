//! The workspaces of this computer. Each has a local copy of its data (database, files, settings) that the app works on,
//! and usually a connected folder (`folders/`) the interface keeps it in step with. One is open, or none: the interface
//! then shows its start screen.
//!
//! `workspaces.json` in the config folder holds the list. The data that was there before workspaces stays where it was,
//! as the first workspace; the others are in `workspaces/<id>/`.
use crate::storage::{err, Storage};
use serde::{Deserialize, Deserializer, Serialize};
use std::path::{Path, PathBuf};
use std::sync::RwLock;
use tauri::{AppHandle, Manager, State};

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    pub id: String,
    pub name: String,
    /// Its data is where it was before workspaces.
    #[serde(default)]
    pub first: bool,
    /// The connected folder it is kept in; None: on this computer only.
    #[serde(default)]
    pub folder: Option<String>,
    /// What its folder holds was read once.
    #[serde(default)]
    pub ready: bool,
    /// ms since the epoch.
    #[serde(default)]
    pub opened_at: i64,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Default)]
pub struct Workspaces {
    pub active: Option<String>,
    pub list: Vec<Workspace>,
}

static CURRENT: RwLock<Option<Workspaces>> = RwLock::new(None);

fn file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(err)?.join("workspaces.json"))
}

/// The list as it is stored, or the data from before workspaces as the first one.
fn read(path: &Path, database: &Path) -> Result<Workspaces, String> {
    match std::fs::read_to_string(path) {
        Ok(s) => serde_json::from_str(&s).map_err(|e| format!("failed: {}: {e}", path.display())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            if !database.is_file() {
                return Ok(Workspaces::default());
            }
            let name = crate::storage::Store::open(database)?.current_profile()?.map(|p| p.summary.name).unwrap_or_default();
            let w = Workspace { id: crate::folders::new_id(), name, first: true, folder: None, ready: true, opened_at: now() };
            let all = Workspaces { active: Some(w.id.clone()), list: vec![w] };
            write(path, &all)?;
            Ok(all)
        }
        Err(e) => Err(format!("failed: {e}")),
    }
}

fn write(path: &Path, all: &Workspaces) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(err)?;
    }
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, serde_json::to_string_pretty(all).map_err(err)?).map_err(err)?;
    std::fs::rename(&tmp, path).map_err(err)
}

fn now() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64)
}

fn all(app: &AppHandle) -> Result<Workspaces, String> {
    if let Some(w) = CURRENT.read().map_err(err)?.as_ref() {
        return Ok(w.clone());
    }
    let mut guard = CURRENT.write().map_err(err)?;
    if guard.is_none() {
        let path = file(app)?;
        let new = !path.is_file();
        let w = read(&path, &app.path().app_data_dir().map_err(err)?.join("timbr.db"))?;
        if let Some(id) = w.active.as_ref().filter(|_| new) {
            crate::folders::shares::give_to_workspace(app, id)?;
        }
        *guard = Some(w);
    }
    Ok(guard.clone().expect("read above"))
}

fn change<T>(app: &AppHandle, f: impl FnOnce(&mut Workspaces) -> Result<T, String>) -> Result<T, String> {
    let mut next = all(app)?;
    let mut guard = CURRENT.write().map_err(err)?;
    let r = f(&mut next)?;
    write(&file(app)?, &next)?;
    *guard = Some(next);
    Ok(r)
}

/// The open workspace. `no_workspace:` when there is none.
pub fn active(app: &AppHandle) -> Result<Workspace, String> {
    let w = all(app)?;
    w.list.into_iter().find(|x| Some(&x.id) == w.active.as_ref()).ok_or_else(|| "no_workspace: no workspace is open".into())
}

fn dir_of(app: &AppHandle, w: &Workspace) -> Result<PathBuf, String> {
    let data = app.path().app_data_dir().map_err(err)?;
    Ok(if w.first { data } else { data.join("workspaces").join(&w.id) })
}

/// Where the open workspace's database and files are.
pub fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    dir_of(app, &active(app)?)
}

/// Where its settings are.
pub fn settings_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let w = active(app)?;
    if w.first { app.path().app_config_dir().map_err(err) } else { dir_of(app, &w) }
}

/// The name of one of its secrets in the credential store: no two workspaces share a key, even for a service with the
/// same id. The first one keeps the names from before workspaces.
pub fn secret_id(app: &AppHandle, id: &str) -> Result<String, String> {
    let w = active(app)?;
    Ok(if w.first { id.to_string() } else { format!("{}/{id}", w.id) })
}

fn is_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.bytes().all(|b| b.is_ascii_alphanumeric())
}

fn name_of(name: &str) -> Result<String, String> {
    let n: String = name.trim().chars().take(120).collect();
    if n.is_empty() { Err("invalid: the workspace needs a name".into()) } else { Ok(n) }
}

fn given<'de, D: Deserializer<'de>>(d: D) -> Result<Option<Option<String>>, D::Error> {
    Option::<String>::deserialize(d).map(Some)
}

#[derive(Deserialize, Debug, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct Patch {
    name: Option<String>,
    /// Absent: kept; null: on this computer only.
    #[serde(default, deserialize_with = "given")]
    folder: Option<Option<String>>,
    ready: Option<bool>,
}

/* Commands -------------------------------------------------------------------------------------------- */

#[tauri::command(async)]
pub fn workspace_state(app: AppHandle) -> Result<Workspaces, String> {
    all(&app)
}

/// Adds a workspace, not yet open. `id`: the one its folder has; one already here only gets the folder and name.
#[tauri::command(async)]
pub fn workspace_add(app: AppHandle, id: Option<String>, name: String, folder: Option<String>) -> Result<Workspace, String> {
    let name = name_of(&name)?;
    let id = id.unwrap_or_else(crate::folders::new_id);
    if !is_id(&id) {
        return Err("invalid: the id of a workspace".into());
    }
    if let Some(f) = &folder {
        crate::folders::shares::keep_here(&app, f)?;
    }
    change(&app, |all| {
        if let Some(w) = all.list.iter_mut().find(|w| w.id == id) {
            w.name = name;
            w.folder = folder;
            return Ok(w.clone());
        }
        let w = Workspace { id, name, first: false, ready: folder.is_none(), folder, opened_at: now() };
        all.list.push(w.clone());
        Ok(w)
    })
}

#[tauri::command(async)]
pub fn workspace_update(app: AppHandle, id: String, patch: Patch) -> Result<Workspace, String> {
    let name = patch.name.as_deref().map(name_of).transpose()?;
    if let Some(Some(f)) = &patch.folder {
        crate::folders::shares::keep_here(&app, f)?;
    }
    change(&app, |all| {
        let w = all.list.iter_mut().find(|w| w.id == id).ok_or("not_found: this workspace is not on this computer")?;
        if let Some(n) = name {
            w.name = n;
        }
        if let Some(f) = patch.folder {
            w.folder = f;
        }
        if let Some(r) = patch.ready {
            w.ready = r;
        }
        Ok(w.clone())
    })
}

/// Opens a workspace, or none. The interface loads again after this.
#[tauri::command(async)]
pub fn workspace_activate(app: AppHandle, storage: State<'_, Storage>, id: Option<String>) -> Result<(), String> {
    storage.close(|| {
        change(&app, |all| {
            if let Some(id) = &id {
                let w = all.list.iter_mut().find(|w| w.id == *id).ok_or("not_found: this workspace is not on this computer")?;
                w.opened_at = now();
            }
            all.active = id;
            Ok(())
        })
    })
}

/// Takes a workspace off this computer with its local copy; its folder is not touched. Not the open one, nor one that
/// is nowhere else.
#[tauri::command(async)]
pub fn workspace_remove(app: AppHandle, id: String) -> Result<(), String> {
    let state = all(&app)?;
    let w = state.list.iter().find(|w| w.id == id).ok_or("not_found: this workspace is not on this computer")?.clone();
    if state.active.as_ref() == Some(&id) {
        return Err("in_use: this workspace is open".into());
    }
    if w.folder.is_none() || w.first {
        return Err("invalid: this workspace is only on this computer".into());
    }
    let dir = dir_of(&app, &w)?;
    for s in service_ids(&dir) {
        crate::secrets::forget(&format!("{id}/{s}"))?;
    }
    crate::secrets::delete_workspace(&id)?;
    if dir.exists() {
        std::fs::remove_dir_all(&dir).map_err(err)?;
    }
    change(&app, |all| {
        all.list.retain(|w| w.id != id);
        Ok(())
    })
}

/// The AI services whose keys may be in the credential store.
fn service_ids(dir: &Path) -> Vec<String> {
    let text = std::fs::read_to_string(dir.join("ai.json")).unwrap_or_default();
    let v: serde_json::Value = serde_json::from_str(&text).unwrap_or_default();
    v.get("providers").and_then(|p| p.as_array()).into_iter().flatten().filter_map(|p| p.get("id")?.as_str().map(str::to_string)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::folders::tests::tempdir;

    #[test]
    fn data_from_before_becomes_the_first_workspace_where_it_is() {
        let dir = tempdir();
        let (list, db) = (dir.join("workspaces.json"), dir.join("timbr.db"));
        assert_eq!(read(&list, &db).unwrap(), Workspaces::default(), "a new computer: the start screen");
        assert!(!list.exists());
        crate::storage::Store::open(&db).unwrap().seed_profile(r#"{"id":"w","name":"Atelier Muller"}"#, "").unwrap();
        let w = read(&list, &db).unwrap();
        assert_eq!(w.active.as_ref(), Some(&w.list[0].id));
        assert_eq!((w.list[0].name.as_str(), w.list[0].first, w.list[0].folder.as_ref()), ("Atelier Muller", true, None));
        assert_eq!(read(&list, &db).unwrap(), w, "once");
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn a_patch_tells_kept_from_removed() {
        let p: Patch = serde_json::from_str(r#"{"folder":null}"#).unwrap();
        assert_eq!(p.folder, Some(None));
        let p: Patch = serde_json::from_str(r#"{"name":"x"}"#).unwrap();
        assert_eq!(p.folder, None);
    }
}
