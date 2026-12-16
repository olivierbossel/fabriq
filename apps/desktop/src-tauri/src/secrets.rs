//! API keys in the OS credential store (macOS Keychain, Windows Credential Manager, Secret Service).
//! Keys are written here and read only by `ai_http`; no command returns a key to the interface.
use crate::workspaces::secret_id;
use std::collections::HashMap;
use tauri::AppHandle;

const SERVICE: &str = "ch.timbr.desktop";

fn entry_of(kind: &str, id: &str) -> Result<keyring::Entry, String> {
    if id.is_empty() || id.len() > 128 {
        return Err(format!("invalid {kind} id"));
    }
    keyring::Entry::new(SERVICE, &format!("{kind}:{id}")).map_err(|e| e.to_string())
}

fn entry(provider_id: &str) -> Result<keyring::Entry, String> {
    entry_of("provider", provider_id)
}

fn read_entry(e: &keyring::Entry) -> Result<Option<String>, String> {
    match e.get_password() {
        Ok(k) => Ok(Some(k)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

fn delete_entry(e: &keyring::Entry) -> Result<(), String> {
    match e.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

/// The stored key for a provider (as `workspaces::secret_id` names it), if any.
pub fn read(provider_id: &str) -> Result<Option<String>, String> {
    read_entry(&entry(provider_id)?)
}

/// The password of an SMB share (`folders/shares.rs`). Kept as typed: spaces may be part of it.
pub fn read_share(id: &str) -> Result<Option<String>, String> {
    read_entry(&entry_of("share", id)?)
}

pub fn set_share(id: &str, password: &str) -> Result<(), String> {
    entry_of("share", id)?.set_password(password).map_err(|e| e.to_string())
}

pub fn delete_share(id: &str) -> Result<(), String> {
    delete_entry(&entry_of("share", id)?)
}

/// The password an SMB folder had of its own before shares were kept: moved to its share once, then deleted.
pub fn read_folder(id: &str) -> Result<Option<String>, String> {
    read_entry(&entry_of("folder", id)?)
}

pub fn delete_folder(id: &str) -> Result<(), String> {
    delete_entry(&entry_of("folder", id)?)
}

/// The password of a workspace, which protects the keys in its folder (`workspace_secrets.rs`).
pub fn read_workspace(id: &str) -> Result<Option<String>, String> {
    read_entry(&entry_of("workspace", id)?)
}

pub fn set_workspace(id: &str, password: &str) -> Result<(), String> {
    entry_of("workspace", id)?.set_password(password).map_err(|e| e.to_string())
}

pub fn delete_workspace(id: &str) -> Result<(), String> {
    delete_entry(&entry_of("workspace", id)?)
}

pub fn set(id: &str, key: &str) -> Result<(), String> {
    let key = key.trim();
    if key.is_empty() {
        return Err("empty key".into());
    }
    entry(id)?.set_password(key).map_err(|e| e.to_string())
}

pub fn forget(id: &str) -> Result<(), String> {
    delete_entry(&entry(id)?)
}

/* The interface names a service by its id in the open workspace. */

#[tauri::command]
pub fn secret_set(app: AppHandle, provider_id: String, key: String) -> Result<(), String> {
    set(&secret_id(&app, &provider_id)?, &key)
}

#[tauri::command]
pub fn secret_delete(app: AppHandle, provider_id: String) -> Result<(), String> {
    forget(&secret_id(&app, &provider_id)?)
}

/// Whether a key is stored, per provider. Never the key itself.
#[tauri::command]
pub fn secret_status(app: AppHandle, provider_ids: Vec<String>) -> Result<HashMap<String, bool>, String> {
    provider_ids.into_iter().map(|id| read(&secret_id(&app, &id)?).map(|k| (id, k.is_some()))).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Touches the real OS credential store: run with `cargo test -- --ignored`.
    #[test]
    #[ignore]
    fn keychain_round_trip() {
        let id = "test-roundtrip";
        set(id, " sk-test ").unwrap();
        assert_eq!(read(id).unwrap().as_deref(), Some("sk-test"));
        forget(id).unwrap();
        assert_eq!(read(id).unwrap(), None);
        forget(id).unwrap();
    }
}
