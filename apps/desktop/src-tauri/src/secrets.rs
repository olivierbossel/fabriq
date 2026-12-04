//! API keys in the OS credential store (macOS Keychain, Windows Credential Manager, Secret Service).
//! Keys are written here and read only by `ai_http`; no command returns a key to the interface.
use std::collections::HashMap;

const SERVICE: &str = "ch.timbr.desktop";

fn entry(provider_id: &str) -> Result<keyring::Entry, String> {
    if provider_id.is_empty() || provider_id.len() > 128 {
        return Err("invalid provider id".into());
    }
    keyring::Entry::new(SERVICE, &format!("provider:{provider_id}")).map_err(|e| e.to_string())
}

/// The stored key for a provider, if any.
pub fn read(provider_id: &str) -> Result<Option<String>, String> {
    match entry(provider_id)?.get_password() {
        Ok(k) => Ok(Some(k)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn secret_set(provider_id: String, key: String) -> Result<(), String> {
    let key = key.trim();
    if key.is_empty() {
        return Err("empty key".into());
    }
    entry(&provider_id)?.set_password(key).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn secret_delete(provider_id: String) -> Result<(), String> {
    match entry(&provider_id)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

/// Whether a key is stored, per provider. Never the key itself.
#[tauri::command]
pub fn secret_status(provider_ids: Vec<String>) -> Result<HashMap<String, bool>, String> {
    provider_ids.into_iter().map(|id| read(&id).map(|k| (id, k.is_some()))).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Touches the real OS credential store: run with `cargo test -- --ignored`.
    #[test]
    #[ignore]
    fn keychain_round_trip() {
        let id = "test-roundtrip";
        secret_set(id.into(), " sk-test ".into()).unwrap();
        assert_eq!(read(id).unwrap().as_deref(), Some("sk-test"));
        assert_eq!(secret_status(vec![id.into()]).unwrap()[id], true);
        secret_delete(id.into()).unwrap();
        assert_eq!(read(id).unwrap(), None);
        secret_delete(id.into()).unwrap();
    }
}
