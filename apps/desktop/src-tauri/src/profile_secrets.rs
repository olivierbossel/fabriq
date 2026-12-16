//! The keys inside a shared profile: the AI services' keys and the passwords of its SMB texture folders, encrypted
//! with the profile's password (Argon2id, then XChaCha20-Poly1305). They go from this computer's credential store into
//! the encrypted text and back; neither they nor the stored password reach the interface.
//!
//! Each key is sealed with the place it is for (the service's kind and address, the share). Opening writes it only for
//! that same place, so someone who can write in the shared folder but does not know the password cannot have a key
//! sent elsewhere by changing an address in the profile.
//!
//! Errors: `no_password:` (none stored, none given), `wrong_password:`, `invalid:`.
use crate::folders::{self, Folder, Folders, Location};
use crate::secrets;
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
    folder: Folder,
    password: String,
}

#[derive(Serialize, Deserialize, Clone, PartialEq, Debug, Default)]
struct Secrets {
    services: Vec<ServiceKey>,
    shares: Vec<SharePassword>,
}

/// An AI service of the profile, with the address its key is for.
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

fn seal(profile: &str, password: &str, plain: &Secrets) -> Result<String, String> {
    let (salt, nonce) = (random::<16>()?, random::<24>()?);
    let text = serde_json::to_vec(plain).map_err(|e| e.to_string())?;
    let data = cipher(password, &salt, MEMORY_KIB, PASSES)?
        .encrypt(XNonce::from_slice(&nonce), Payload { msg: &text, aad: profile.as_bytes() })
        .map_err(|_| "failed: the keys could not be encrypted")?;
    let env = Envelope { v: 1, m: MEMORY_KIB, t: PASSES, salt: hex(&salt), nonce: hex(&nonce), data: hex(&data) };
    serde_json::to_string(&env).map_err(|e| e.to_string())
}

fn open(profile: &str, password: &str, sealed: &str) -> Result<Secrets, String> {
    let env: Envelope = serde_json::from_str(sealed).map_err(|_| "invalid: damaged keys")?;
    // The file comes from a shared folder: its costs are bounded, so it cannot exhaust this computer.
    if env.v != 1 || env.m > 256 * 1024 || env.t > 10 {
        return Err("invalid: keys written by a newer version of Timbr".into());
    }
    let (salt, nonce, data) = (unhex(&env.salt)?, unhex(&env.nonce)?, unhex(&env.data)?);
    if nonce.len() != 24 {
        return Err("invalid: damaged keys".into());
    }
    let text = cipher(password, &salt, env.m, env.t)?
        .decrypt(XNonce::from_slice(&nonce), Payload { msg: &data, aad: profile.as_bytes() })
        .map_err(|_| "wrong_password: the password does not open the keys")?;
    serde_json::from_slice(&text).map_err(|_| "invalid: damaged keys".into())
}

#[tauri::command(async)]
pub fn profile_password_status(id: String) -> Result<bool, String> {
    secrets::read_profile(&id).map(|p| p.is_some())
}

#[tauri::command(async)]
pub fn profile_password_set(id: String, password: String) -> Result<(), String> {
    if password.is_empty() {
        return Err("invalid: the password is empty".into());
    }
    secrets::set_profile(&id, &password)
}

/// The profile's keys of this computer, encrypted with its stored password; None when it has none.
#[tauri::command(async)]
pub fn profile_secrets_seal(app: AppHandle, id: String, services: Vec<Service>, folders: Vec<String>) -> Result<Option<String>, String> {
    let mut plain = Secrets::default();
    for s in services {
        if let Some(key) = secrets::read(&s.id)? {
            plain.services.push(ServiceKey { id: s.id, endpoint: s.endpoint, key });
        }
    }
    for f in folders {
        let Ok(folder) = folders::find(&app, &f) else { continue };
        let (Location::Smb { .. }, Some(share)) = (&folder.location, &folder.connection) else { continue };
        if let Some(password) = secrets::read_share(share)? {
            plain.shares.push(SharePassword { folder: folder.plain(), password });
        }
    }
    if plain.services.is_empty() && plain.shares.is_empty() {
        return Ok(None);
    }
    let password = secrets::read_profile(&id)?.ok_or("no_password: the profile has no password")?;
    seal(&id, &password, &plain).map(Some)
}

/// Decrypts the keys of a profile and keeps those that are for the places it names. `password` is the one just
/// typed, kept on this computer when it is right. Returns the services that got their key.
#[tauri::command(async)]
pub fn profile_secrets_open(
    app: AppHandle,
    folders: State<'_, Folders>,
    id: String,
    sealed: String,
    services: Vec<Service>,
    shares: Vec<Folder>,
    password: Option<String>,
) -> Result<Vec<String>, String> {
    let typed = password.is_some();
    let password = match password {
        Some(p) => p,
        None => secrets::read_profile(&id)?.ok_or("no_password: the profile has no password on this computer")?,
    };
    let plain = open(&id, &password, &sealed)?;
    if typed {
        secrets::set_profile(&id, &password)?;
    }
    let mut written = Vec::new();
    for k in plain.services {
        if services.iter().any(|s| s.id == k.id && s.endpoint == k.endpoint) {
            secrets::secret_set(k.id.clone(), k.key)?;
            written.push(k.id);
        }
    }
    for s in plain.shares {
        if shares.iter().any(|f| f.id == s.folder.id && f.location.same_place(&s.folder.location)) {
            folders::adopt(&app, &folders, s.folder, Some(&s.password))?;
        }
    }
    Ok(written)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn plain() -> Secrets {
        Secrets {
            services: vec![ServiceKey { id: "p1".into(), endpoint: "anthropic|".into(), key: "sk-é".into() }],
            shares: vec![SharePassword {
                folder: Folder { id: "f1".into(), location: Location::Smb { server: "nas".into(), share: "Decors".into(), path: "".into(), username: "anna".into() }, connection: None },
                password: " s p ".into(),
            }],
        }
    }

    #[test]
    fn round_trip_and_wrong_password() {
        let sealed = seal("prof", "bois", &plain()).unwrap();
        assert!(!sealed.contains("sk-") && !sealed.contains("anna"));
        assert_eq!(open("prof", "bois", &sealed).unwrap(), plain());
        assert!(open("prof", "Bois", &sealed).unwrap_err().starts_with("wrong_password:"));
        assert!(open("other", "bois", &sealed).unwrap_err().starts_with("wrong_password:"), "bound to its profile");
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
}
