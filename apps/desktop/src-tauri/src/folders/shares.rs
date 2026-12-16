//! The SMB shares of this computer (Settings › SMB shares): a server, one of its shares and a login, entered once. The
//! folders of the app (textures, profiles) name a share and a path on it, so a login changed here is changed for all of
//! them. `smb-shares.json` in the config folder holds the list; passwords are in the OS credential store.
use super::{checked_id, forget_folders, parts, smb, Folders, Location, Login};
use crate::secrets;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager, State};

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct SmbShare {
    pub id: String,
    pub server: String,
    pub share: String,
    /// Empty: a guest.
    pub username: String,
}

impl SmbShare {
    /// The same account on the same share. Windows and Samba ignore the case of servers and shares.
    fn is(&self, server: &str, share: &str, username: &str) -> bool {
        self.server.eq_ignore_ascii_case(server) && self.share.eq_ignore_ascii_case(share) && self.username == username
    }
}

pub(super) fn file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("smb-shares.json"))
}

pub(super) fn read(path: &Path) -> Result<Vec<SmbShare>, String> {
    super::read_json(path)
}

/// The share for an account, added to `all` when it is new. The second value says whether it was added.
pub(super) fn find_or_add(all: &mut Vec<SmbShare>, server: &str, share: &str, username: &str) -> (String, bool) {
    if let Some(s) = all.iter().find(|s| s.is(server, share, username)) {
        return (s.id.clone(), false);
    }
    let s = SmbShare { id: super::new_id(), server: server.into(), share: share.into(), username: username.into() };
    all.push(s.clone());
    (s.id, true)
}

/// The share a folder named by a shared profile opens with. Any login already set up here for that server and share wins:
/// a colleague keeps their own. `given`: the profile brings the password of `username`.
pub(super) fn choose(all: &mut Vec<SmbShare>, server: &str, share: &str, username: &str, given: bool, usable: impl Fn(&SmbShare) -> bool) -> String {
    let exact = all.iter().find(|s| s.is(server, share, username) && (given || usable(s)));
    let any = || all.iter().find(|s| s.is(server, share, &s.username) && usable(s));
    if let Some(s) = exact.or_else(any) {
        return s.id.clone();
    }
    find_or_add(all, server, share, username).0
}

/// Whether a share can be opened without asking for its login.
pub(super) fn usable(s: &SmbShare) -> bool {
    s.username.is_empty() || matches!(secrets::read_share(&s.id), Ok(Some(_)))
}

pub(super) fn get(app: &AppHandle, id: &str) -> Result<SmbShare, String> {
    read(&file(app)?)?.into_iter().find(|s| s.id == id).ok_or_else(|| "not_found: this share is not set up on this computer".into())
}

/* Commands -------------------------------------------------------------------------------------------- */

#[tauri::command(async)]
pub fn smb_shares(app: AppHandle, folders: State<'_, Folders>) -> Result<Vec<SmbShare>, String> {
    folders.linked(&app)?;
    read(&file(&app)?)
}

/// The disk shares a server lists for a login, to choose from. Also how a login is tried.
#[tauri::command]
pub async fn smb_server_shares(login: Login) -> Result<Vec<String>, String> {
    smb::shares(&login).await
}

/// Keeps shares of a server once each can be listed. One already kept for the same account takes the new password.
#[tauri::command]
pub async fn smb_share_add(app: AppHandle, folders: State<'_, Folders>, login: Login, names: Vec<String>) -> Result<Vec<SmbShare>, String> {
    let server = smb::server_name(&login.server)?;
    for name in &names {
        smb::Share::new(login.clone(), name).list("").await?;
    }
    folders.linked(&app)?;
    let _guard = folders.lock()?;
    let path = file(&app)?;
    let mut all = read(&path)?;
    let ids: Vec<String> = names.iter().map(|n| find_or_add(&mut all, &server, n, &login.username).0).collect();
    if !login.username.is_empty() {
        for id in &ids {
            secrets::set_share(id, &login.password)?;
        }
    }
    super::write_json(&path, &all)?;
    ids.iter().for_each(|id| folders.forget_connection(id));
    Ok(all.into_iter().filter(|s| ids.contains(&s.id)).collect())
}

/// Gives a share another server or login, once it opens with it; the folders on it follow.
#[tauri::command]
pub async fn smb_share_update(app: AppHandle, folders: State<'_, Folders>, id: String, login: Login) -> Result<SmbShare, String> {
    let share = get(&app, &id)?;
    let server = smb::server_name(&login.server)?;
    smb::Share::new(login.clone(), &share.share).list("").await?;
    let _guard = folders.lock()?;
    let path = file(&app)?;
    let mut all = read(&path)?;
    if all.iter().any(|s| s.id != id && s.is(&server, &share.share, &login.username)) {
        return Err("exists: this share is already in the list with this login".into());
    }
    let s = all.iter_mut().find(|s| s.id == id).ok_or("not_found: this share is not set up on this computer")?;
    s.server = server;
    s.username = login.username.clone();
    let updated = s.clone();
    // The old password goes first, so it can never be sent to a server it was not given for.
    folders.forget_connection(&id);
    secrets::delete_share(&id)?;
    super::write_json(&path, &all)?;
    if !login.username.is_empty() {
        secrets::set_share(&id, &login.password)?;
    }
    Ok(updated)
}

/// Forgets a share, its password and the folders on it. Files on the server are not touched.
#[tauri::command(async)]
pub fn smb_share_remove(app: AppHandle, folders: State<'_, Folders>, id: String) -> Result<(), String> {
    checked_id(Some(id.clone()))?;
    let _guard = folders.lock()?;
    folders.forget_connection(&id);
    secrets::delete_share(&id)?;
    forget_folders(&app, |f| matches!(&f.location, Location::Smb { .. }) && f.connection.as_deref() == Some(&id))?;
    let path = file(&app)?;
    let mut all = read(&path)?;
    all.retain(|s| s.id != id);
    super::write_json(&path, &all)
}

/// The folders at a path of a share. At its root, also how a share is checked.
#[tauri::command]
pub async fn smb_share_browse(app: AppHandle, folders: State<'_, Folders>, id: String, path: String) -> Result<Vec<String>, String> {
    parts(&path)?;
    let entries = folders.open(&get(&app, &id)?)?.list(&path).await?;
    Ok(entries.into_iter().filter(|e| e.dir).map(|e| e.name).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_share_per_account() {
        let mut all = Vec::new();
        let (a, added) = find_or_add(&mut all, "nas.local", "Decors", "anna");
        assert!(added);
        assert_eq!(find_or_add(&mut all, "NAS.local", "decors", "anna"), (a.clone(), false));
        for (server, share, user) in [("nas.local", "Decors", "ben"), ("nas.local", "Profiles", "anna"), ("nas2", "Decors", "anna"), ("nas.local", "Decors", "")] {
            assert!(find_or_add(&mut all, server, share, user).1, "{server} {share} {user}");
        }
        assert_eq!(all.len(), 5);
        assert!(serde_json::to_value(&all[0]).unwrap().get("password").is_none());
    }

    #[test]
    fn a_shared_profile_uses_the_login_of_this_computer() {
        let mut all = Vec::new();
        let (marc, _) = find_or_add(&mut all, "nas", "Decors", "marc");
        let ready = |s: &SmbShare| s.username == "marc";
        assert_eq!(choose(&mut all, "nas", "decors", "anna", false, ready), marc);
        assert_eq!(choose(&mut all, "nas", "decors", "anna", true, ready), marc, "also when Anna's password comes with it");
        assert_eq!(all.len(), 1);
        // Never for another server or share.
        let other = choose(&mut all, "evil", "Decors", "marc", false, |s| s.id == marc);
        assert_ne!(other, marc);
        assert_ne!(choose(&mut all, "nas", "Profiles", "marc", false, |s| s.id == marc), marc);
        // A login without its password is completed, not doubled.
        let mut all = Vec::new();
        let (anna, _) = find_or_add(&mut all, "nas", "Decors", "anna");
        assert_eq!(choose(&mut all, "nas", "Decors", "anna", false, |_| false), anna);
        assert_eq!(choose(&mut all, "nas", "Decors", "anna", true, |_| false), anna);
        assert_eq!(all.len(), 1);
    }
}
