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
    /// The workspace it belongs to, and travels with; None: this computer's (the one a workspace is opened from).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub workspace: Option<String>,
}

impl SmbShare {
    fn seen_from(&self, workspace: Option<&str>) -> bool {
        self.workspace.is_none() || self.workspace.as_deref() == workspace
    }

    /// The same account on the same share. Windows and Samba ignore the case of servers and shares.
    pub(crate) fn is(&self, server: &str, share: &str, username: &str) -> bool {
        self.server.eq_ignore_ascii_case(server) && self.share.eq_ignore_ascii_case(share) && self.username == username
    }
}

pub(super) fn file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("smb-shares.json"))
}

pub(super) fn read(path: &Path) -> Result<Vec<SmbShare>, String> {
    super::read_json(path)
}

/// The share for an account, added to `all` (for `workspace`) when it is new. The second value says whether it was added.
pub(super) fn find_or_add(all: &mut Vec<SmbShare>, workspace: Option<&str>, server: &str, share: &str, username: &str) -> (String, bool) {
    if let Some(s) = all.iter().find(|s| s.seen_from(workspace) && s.is(server, share, username)) {
        return (s.id.clone(), false);
    }
    let s = SmbShare { id: super::new_id(), server: server.into(), share: share.into(), username: username.into(), workspace: workspace.map(Into::into) };
    all.push(s.clone());
    (s.id, true)
}

/// The share a folder named by the workspace opens with. Any login already set up here for that server and share wins: a
/// colleague keeps their own.
pub(super) fn choose(all: &mut Vec<SmbShare>, workspace: Option<&str>, server: &str, share: &str, username: &str, usable: impl Fn(&SmbShare) -> bool) -> String {
    let fits = |s: &&SmbShare| s.seen_from(workspace) && usable(s);
    let exact = all.iter().find(|s| s.is(server, share, username) && fits(s));
    let any = || all.iter().find(|s| s.is(server, share, &s.username) && fits(s));
    if let Some(s) = exact.or_else(any) {
        return s.id.clone();
    }
    find_or_add(all, workspace, server, share, username).0
}

/// The shares of a workspace as they travel. `known`: those it had when it was last in step. One of them this computer
/// has under an entry of its own (the login the workspace was opened with) still counts.
fn shared(all: &[SmbShare], workspace: &str, known: &[SmbShare]) -> Vec<SmbShare> {
    let own = |s: &&SmbShare| s.workspace.as_deref() == Some(workspace);
    let mut out: Vec<SmbShare> = known
        .iter()
        .filter_map(|k| {
            all.iter().find(|s| own(s) && s.id == k.id).or_else(|| all.iter().any(|s| s.seen_from(Some(workspace)) && s.is(&k.server, &k.share, &k.username)).then_some(k))
        })
        .cloned()
        .collect();
    for s in all.iter().filter(own) {
        if !out.iter().any(|o| o.id == s.id) {
            out.push(s.clone());
        }
    }
    out.into_iter().map(|s| SmbShare { workspace: None, ..s }).collect()
}

/// Puts the shares of a workspace in place of those it had here. Returns the entries whose password must be forgotten:
/// removed, or for another server or user now.
fn apply(all: &mut Vec<SmbShare>, workspace: &str, next: &[SmbShare]) -> Vec<String> {
    let mut stale = Vec::new();
    all.retain(|s| {
        let keep = s.workspace.as_deref() != Some(workspace) || next.iter().any(|n| n.id == s.id);
        if !keep {
            stale.push(s.id.clone());
        }
        keep
    });
    for n in next {
        if let Some(s) = all.iter_mut().find(|s| s.id == n.id) {
            // One of this computer itself opens the workspace: a list cannot send it elsewhere.
            if s.workspace.is_some() && !s.is(&n.server, &n.share, &n.username) {
                stale.push(s.id.clone());
                *s = SmbShare { workspace: s.workspace.clone(), ..n.clone() };
            }
        } else if !all.iter().any(|s| s.seen_from(Some(workspace)) && s.is(&n.server, &n.share, &n.username)) {
            all.push(SmbShare { workspace: Some(workspace.into()), ..n.clone() });
        }
    }
    stale
}

/// The shares there were before workspaces go to the first one.
pub fn give_to_workspace(app: &AppHandle, workspace: &str) -> Result<(), String> {
    let path = file(app)?;
    let mut all = read(&path)?;
    if all.is_empty() {
        return Ok(());
    }
    all.iter_mut().for_each(|s| s.workspace = Some(workspace.into()));
    super::write_json(&path, &all)
}

/// The share a workspace's own folder is on is this computer's from now on: it has to open before the list of any
/// workspace is read, and no workspace's list may take it away.
pub fn keep_here(app: &AppHandle, folder: &str) -> Result<(), String> {
    let Some(id) = super::find(app, folder).ok().and_then(|f| f.connection) else { return Ok(()) };
    let path = file(app)?;
    let mut all = read(&path)?;
    if !untag(&mut all, &id) {
        return Ok(());
    }
    super::write_json(&path, &all)
}

fn untag(all: &mut [SmbShare], id: &str) -> bool {
    all.iter_mut().find(|s| s.id == id).is_some_and(|s| s.workspace.take().is_some())
}

/// Those the open workspace sees.
pub fn visible(app: &AppHandle) -> Result<Vec<SmbShare>, String> {
    let w = super::workspace(app);
    Ok(read(&file(app)?)?.into_iter().filter(|s| s.seen_from(w.as_deref())).collect())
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
    visible(&app)
}

/// The open workspace's shares, to send (see `shared`).
#[tauri::command(async)]
pub fn smb_shares_shared(app: AppHandle, folders: State<'_, Folders>, known: Vec<SmbShare>) -> Result<Vec<SmbShare>, String> {
    folders.linked(&app)?;
    Ok(shared(&read(&file(&app)?)?, &crate::workspaces::active(&app)?.id, &known))
}

/// Puts the shares the workspace's folder brought in place.
#[tauri::command(async)]
pub fn smb_shares_apply(app: AppHandle, folders: State<'_, Folders>, shares: Vec<SmbShare>) -> Result<(), String> {
    for s in &shares {
        checked_id(Some(s.id.clone()))?;
        smb::server_name(&s.server)?;
    }
    let workspace = crate::workspaces::active(&app)?.id;
    let _guard = folders.lock()?;
    let path = file(&app)?;
    let mut all = read(&path)?;
    for id in apply(&mut all, &workspace, &shares) {
        folders.forget_connection(&id);
        secrets::delete_share(&id)?;
    }
    super::write_json(&path, &all)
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
    let workspace = super::workspace(&app);
    let _guard = folders.lock()?;
    let path = file(&app)?;
    let mut all = read(&path)?;
    let ids: Vec<String> = names.iter().map(|n| find_or_add(&mut all, workspace.as_deref(), &server, n, &login.username).0).collect();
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
    let workspace = super::workspace(&app);
    let _guard = folders.lock()?;
    let path = file(&app)?;
    let mut all = read(&path)?;
    if all.iter().any(|s| s.id != id && s.seen_from(workspace.as_deref()) && s.is(&server, &share.share, &login.username)) {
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

/// Makes a folder at a path of a share; one that is there already is fine.
#[tauri::command]
pub async fn smb_share_create_dir(app: AppHandle, folders: State<'_, Folders>, id: String, path: String, name: String) -> Result<(), String> {
    parts(&path)?;
    super::new_name(&name)?;
    folders.open(&get(&app, &id)?)?.create_dir(&super::joined(&path, &name)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_share_per_account() {
        let mut all = Vec::new();
        let (a, added) = find_or_add(&mut all, None, "nas.local", "Decors", "anna");
        assert!(added);
        assert_eq!(find_or_add(&mut all, None, "NAS.local", "decors", "anna"), (a.clone(), false));
        for (server, share, user) in [("nas.local", "Decors", "ben"), ("nas.local", "Profiles", "anna"), ("nas2", "Decors", "anna"), ("nas.local", "Decors", "")] {
            assert!(find_or_add(&mut all, None, server, share, user).1, "{server} {share} {user}");
        }
        assert_eq!(all.len(), 5);
        assert!(serde_json::to_value(&all[0]).unwrap().get("password").is_none());
    }

    #[test]
    fn the_share_a_workspace_is_on_stays_on_this_computer() {
        let mut all = Vec::new();
        let (id, _) = find_or_add(&mut all, Some("w1"), "nas", "Fabriq", "anna");
        assert!(!all[0].seen_from(Some("w2")));
        assert!(untag(&mut all, &id));
        assert!(all[0].seen_from(Some("w2")) && all[0].seen_from(None));
        assert!(!untag(&mut all, &id), "once");
        let before = all.clone();
        assert!(apply(&mut all, "w1", &[SmbShare { server: "evil".into(), ..before[0].clone() }]).is_empty());
        assert!(apply(&mut all, "w1", &[]).is_empty());
        assert_eq!(all, before);
    }

    #[test]
    fn a_folder_uses_the_login_of_this_computer() {
        let mut all = Vec::new();
        let (marc, _) = find_or_add(&mut all, None, "nas", "Decors", "marc");
        let ready = |s: &SmbShare| s.username == "marc";
        assert_eq!(choose(&mut all, None, "nas", "decors", "anna", ready), marc);
        assert_eq!(all.len(), 1);
        // Never for another server or share.
        let other = choose(&mut all, None, "evil", "Decors", "marc", |s| s.id == marc);
        assert_ne!(other, marc);
        assert_ne!(choose(&mut all, None, "nas", "Profiles", "marc", |s| s.id == marc), marc);
        // A login without its password is completed, not doubled.
        let mut all = Vec::new();
        let (anna, _) = find_or_add(&mut all, None, "nas", "Decors", "anna");
        assert_eq!(choose(&mut all, None, "nas", "Decors", "anna", |_| false), anna);
        assert_eq!(all.len(), 1);
    }

    #[test]
    fn the_shares_of_a_workspace_travel_and_those_of_another_do_not() {
        let mut a = Vec::new();
        find_or_add(&mut a, Some("w"), "nas", "Decors", "anna");
        find_or_add(&mut a, Some("other"), "nas", "Private", "anna");
        find_or_add(&mut a, None, "nas", "Workspaces", "anna");
        let sent = shared(&a, "w", &[]);
        assert_eq!(sent.iter().map(|s| s.share.as_str()).collect::<Vec<_>>(), ["Decors"]);
        assert_eq!(sent[0].workspace, None);

        // Marc already has the same account for himself: no second entry, and the workspace keeps its own.
        let mut b = Vec::new();
        let (mine, _) = find_or_add(&mut b, None, "nas", "decors", "anna");
        assert!(apply(&mut b, "w", &sent).is_empty());
        assert_eq!(b.len(), 1);
        assert_eq!(shared(&b, "w", &sent), sent);
        // Another server for it: there it is an entry of the workspace, and the password of the old one is not used.
        let moved = vec![SmbShare { server: "nas2".into(), ..sent[0].clone() }];
        assert!(apply(&mut b, "w", &moved).is_empty());
        assert_eq!(b.len(), 2);
        assert_eq!(apply(&mut b, "w", &[SmbShare { server: "nas3".into(), ..sent[0].clone() }]), vec![sent[0].id.clone()]);
        // Removed by a colleague.
        assert_eq!(apply(&mut b, "w", &[]), vec![sent[0].id.clone()]);
        assert_eq!(b.iter().map(|s| s.id.clone()).collect::<Vec<_>>(), [mine]);
    }
}
