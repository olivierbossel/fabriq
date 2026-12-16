//! The keys of a workspace: those of its AI services and the passwords of its SMB shares, encrypted with the workspace's
//! password (Argon2id, then XChaCha20-Poly1305). They go from this computer's credential store into the encrypted text
//! and back; neither they nor the stored password reach the interface.
//!
//! Each key is sealed with the place it is for (the service's kind and address, the server and share). Opening writes it
//! only for that same place, so someone who can write in the folder but does not know the password cannot have a key
//! sent elsewhere by changing an address in the settings.
//!
//! Errors: `no_password:` (none stored, none given), `wrong_password:`, `invalid:`.
use crate::folders::shares::{self, SmbShare};
use crate::folders::Folders;
use crate::{secrets, workspaces};
use argon2::{Algorithm, Argon2, Params, Version};
use chacha20poly1305::aead::{Aead, KeyInit, Payload};
use chacha20poly1305::{XChaCha20Poly1305, XNonce};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

/// Argon2id costs: 64 MiB, 3 passes (about 0.1 s on a recent computer).
const MEMORY_KIB: u32 = 64 * 1024;
const PASSES: u32 = 3;

#[derive(Serialize, Deserialize, Clone)]
struct Envelope {
    v: u8,
    m: u32,
    t: u32,
    salt: String,
    nonce: String,
    data: String,
}

#[derive(Serialize, Deserialize, Clone, PartialEq, Debug)]
struct ServiceKey {
    id: String,
    endpoint: String,
    key: String,
}

#[derive(Serialize, Deserialize, Clone, PartialEq, Debug)]
struct SharePassword {
    server: String,
    share: String,
    username: String,
    password: String,
}

#[derive(Serialize, Deserialize, Clone, PartialEq, Debug, Default)]
struct Secrets {
    services: Vec<ServiceKey>,
    shares: Vec<SharePassword>,
}

/// An AI service of the workspace, with the address its key is for.
#[derive(Deserialize, Clone)]
pub struct Service {
    id: String,
    endpoint: String,
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn unhex(s: &str) -> Result<Vec<u8>, String> {
    let bad = || "invalid: damaged keys".to_string();
    if !s.len().is_multiple_of(2) || !s.is_ascii() {
        return Err(bad());
    }
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).map_err(|_| bad())).collect()
}

fn random<const N: usize>() -> Result<[u8; N], String> {
    let mut b = [0u8; N];
    getrandom::fill(&mut b).map_err(|e| format!("failed: {e}"))?;
    Ok(b)
}

fn cipher(password: &str, salt: &[u8], m: u32, t: u32) -> Result<XChaCha20Poly1305, String> {
    let fail = |e: argon2::Error| format!("invalid: {e}");
    let mut key = [0u8; 32];
    Argon2::new(Algorithm::Argon2id, Version::V0x13, Params::new(m, t, 1, Some(32)).map_err(fail)?)
        .hash_password_into(password.as_bytes(), salt, &mut key)
        .map_err(fail)?;
    Ok(XChaCha20Poly1305::new((&key).into()))
}

fn seal(workspace: &str, password: &str, plain: &Secrets) -> Result<String, String> {
    let (salt, nonce) = (random::<16>()?, random::<24>()?);
    let text = serde_json::to_vec(plain).map_err(|e| e.to_string())?;
    let data = cipher(password, &salt, MEMORY_KIB, PASSES)?
        .encrypt(XNonce::from_slice(&nonce), Payload { msg: &text, aad: workspace.as_bytes() })
        .map_err(|_| "failed: the keys could not be encrypted")?;
    let env = Envelope { v: 1, m: MEMORY_KIB, t: PASSES, salt: hex(&salt), nonce: hex(&nonce), data: hex(&data) };
    serde_json::to_string(&env).map_err(|e| e.to_string())
}

fn open(workspace: &str, password: &str, sealed: &str) -> Result<Secrets, String> {
    let env: Envelope = serde_json::from_str(sealed).map_err(|_| "invalid: damaged keys")?;
    // The file comes from a shared folder: its costs are bounded, so it cannot exhaust this computer.
    if env.v != 1 || env.m > 256 * 1024 || env.t > 10 {
        return Err("invalid: keys written by a newer version of Fabriq".into());
    }
    let (salt, nonce, data) = (unhex(&env.salt)?, unhex(&env.nonce)?, unhex(&env.data)?);
    if nonce.len() != 24 {
        return Err("invalid: damaged keys".into());
    }
    let text = cipher(password, &salt, env.m, env.t)?
        .decrypt(XNonce::from_slice(&nonce), Payload { msg: &data, aad: workspace.as_bytes() })
        .map_err(|_| "wrong_password: the password does not open the keys")?;
    serde_json::from_slice(&text).map_err(|_| "invalid: damaged keys".into())
}

/// Puts the keys of this computer over those already sealed: one this computer does not have stays. What is for a service
/// or share that is not in the workspace any more is left out.
fn merged(old: Secrets, own: Secrets, services: &[Service], shares: &[SmbShare]) -> Secrets {
    let mut all = own;
    for k in old.services {
        if !all.services.iter().any(|o| o.id == k.id) {
            all.services.push(k);
        }
    }
    for p in old.shares {
        if !all.shares.iter().any(|o| same(o, &p.server, &p.share, &p.username)) {
            all.shares.push(p);
        }
    }
    all.services.retain(|k| services.iter().any(|s| s.id == k.id && s.endpoint == k.endpoint));
    all.shares.retain(|p| shares.iter().any(|s| s.is(&p.server, &p.share, &p.username)));
    all.services.sort_by(|a, b| a.id.cmp(&b.id));
    all
}

fn same(p: &SharePassword, server: &str, share: &str, username: &str) -> bool {
    p.server.eq_ignore_ascii_case(server) && p.share.eq_ignore_ascii_case(share) && p.username == username
}

/* Commands -------------------------------------------------------------------------------------------- */

/// Whether this computer has the workspace's password.
#[tauri::command(async)]
pub fn workspace_password_status(app: AppHandle) -> Result<bool, String> {
    secrets::read_workspace(&workspaces::active(&app)?.id).map(|p| p.is_some())
}

/// The keys of this computer and those already in the folder (`sealed`), encrypted. `password`: a new one for the
/// workspace, which is then kept here. None when there is no key at all and no password is being set.
#[tauri::command(async)]
pub fn workspace_secrets_seal(app: AppHandle, sealed: Option<String>, services: Vec<Service>, shares: Vec<SmbShare>, password: Option<String>) -> Result<Option<String>, String> {
    let id = workspaces::active(&app)?.id;
    let stored = secrets::read_workspace(&id)?;
    if password.as_deref() == Some("") {
        return Err("invalid: the password is empty".into());
    }
    let old = match &sealed {
        Some(s) => open(&id, stored.as_deref().ok_or("no_password: the workspace's password is not on this computer")?, s)?,
        None => Secrets::default(),
    };
    let mut own = Secrets::default();
    for s in &services {
        if let Some(key) = secrets::read(&workspaces::secret_id(&app, &s.id)?)? {
            own.services.push(ServiceKey { id: s.id.clone(), endpoint: s.endpoint.clone(), key });
        }
    }
    let here = shares::visible(&app)?;
    for s in shares.iter().filter(|s| !s.username.is_empty()) {
        let Some(mine) = here.iter().find(|h| h.is(&s.server, &s.share, &s.username)) else { continue };
        if let Some(password) = secrets::read_share(&mine.id)? {
            own.shares.push(SharePassword { server: s.server.clone(), share: s.share.clone(), username: s.username.clone(), password });
        }
    }
    let plain = merged(old, own, &services, &shares);
    if plain == Secrets::default() && password.is_none() && sealed.is_none() {
        return Ok(None);
    }
    let with = password.as_deref().or(stored.as_deref()).ok_or("no_password: the workspace has no password")?;
    let out = seal(&id, with, &plain)?;
    if let Some(p) = &password {
        secrets::set_workspace(&id, p)?;
    }
    Ok(Some(out))
}

/// Puts the workspace's keys in this computer's credential store. `password`: the one just typed, kept when it is right.
#[tauri::command(async)]
pub fn workspace_secrets_open(app: AppHandle, folders: State<'_, Folders>, sealed: String, services: Vec<Service>, shares: Vec<SmbShare>, password: Option<String>) -> Result<(), String> {
    let id = workspaces::active(&app)?.id;
    let typed = password.is_some();
    let password = match password {
        Some(p) => p,
        None => secrets::read_workspace(&id)?.ok_or("no_password: the workspace's password is not on this computer")?,
    };
    let plain = open(&id, &password, &sealed)?;
    if typed {
        secrets::set_workspace(&id, &password)?;
    }
    for k in plain.services {
        if services.iter().any(|s| s.id == k.id && s.endpoint == k.endpoint) {
            secrets::set(&workspaces::secret_id(&app, &k.id)?, &k.key)?;
        }
    }
    let here = shares::visible(&app)?;
    for p in plain.shares {
        if !shares.iter().any(|s| s.is(&p.server, &p.share, &p.username)) {
            continue;
        }
        for mine in here.iter().filter(|h| h.is(&p.server, &p.share, &p.username)) {
            if secrets::read_share(&mine.id)?.as_ref() != Some(&p.password) {
                secrets::set_share(&mine.id, &p.password)?;
                folders.forget_connection(&mine.id);
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn plain() -> Secrets {
        Secrets {
            services: vec![ServiceKey { id: "p1".into(), endpoint: "anthropic|".into(), key: "sk-é".into() }],
            shares: vec![SharePassword { server: "nas".into(), share: "Decors".into(), username: "anna".into(), password: " s p ".into() }],
        }
    }

    #[test]
    fn round_trip_and_wrong_password() {
        let sealed = seal("prof", "bois", &plain()).unwrap();
        assert!(!sealed.contains("sk-") && !sealed.contains("anna"));
        assert_eq!(open("prof", "bois", &sealed).unwrap(), plain());
        assert!(open("prof", "Bois", &sealed).unwrap_err().starts_with("wrong_password:"));
        assert!(open("other", "bois", &sealed).unwrap_err().starts_with("wrong_password:"), "bound to its workspace");
        assert_ne!(seal("prof", "bois", &plain()).unwrap(), sealed, "new salt and nonce each time");
    }

    #[test]
    fn damaged_or_costly_text_is_refused() {
        let sealed = seal("prof", "bois", &plain()).unwrap();
        let mut env: Envelope = serde_json::from_str(&sealed).unwrap();
        env.m = 4 * 1024 * 1024;
        assert!(open("prof", "bois", &serde_json::to_string(&env).unwrap()).unwrap_err().starts_with("invalid:"));
        for bad in ["", "{}", "null", r#"{"v":1,"m":8,"t":1,"salt":"0","nonce":"zz","data":""}"#, r#"{"v":1,"m":8,"t":1,"salt":"é0","nonce":"","data":""}"#] {
            assert!(open("prof", "bois", bad).unwrap_err().starts_with("invalid:"), "{bad}");
        }
    }

    #[test]
    fn a_key_missing_here_stays_and_one_for_another_place_goes() {
        let service = |id: &str, endpoint: &str| Service { id: id.into(), endpoint: endpoint.into() };
        let key = |id: &str, endpoint: &str, key: &str| ServiceKey { id: id.into(), endpoint: endpoint.into(), key: key.into() };
        let share = SmbShare { id: "s".into(), server: "NAS".into(), share: "decors".into(), username: "anna".into(), workspace: None };
        let old = Secrets { services: vec![key("p1", "a|", "old"), key("p2", "b|", "kept"), key("p3", "c|", "gone")], ..plain() };
        let own = Secrets { services: vec![key("p1", "a|", "new")], shares: vec![] };
        let m = merged(old, own, &[service("p1", "a|"), service("p2", "b|"), service("p3", "c|elsewhere")], &[share]);
        assert_eq!(m.services, vec![key("p1", "a|", "new"), key("p2", "b|", "kept")]);
        assert_eq!(m.shares, plain().shares);
        assert!(merged(plain(), Secrets::default(), &[], &[]) == Secrets::default());
    }
}
