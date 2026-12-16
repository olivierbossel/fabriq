//! The profiles of this computer. Each has the company profile (its versions and draft are in `storage.rs`), its
//! settings while it is not in use, and what it shares with other computers (`settings` and `shared` are JSON written
//! by the interface). One is in use.
//!
//! Removing one hides it: quotes and calibration runs still name its versions. Adding it again from the shared folder
//! brings it back.
use crate::storage::{err, with, ProfileVersion, Storage, Store, NOW};
use rusqlite::{params, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Deserializer, Serialize};
use tauri::{AppHandle, State};

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Slot {
    pub id: String,
    pub name: String,
    pub created_at: String,
    pub active: bool,
    pub settings_json: String,
    pub shared_json: Option<String>,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NewSlot {
    /// The id of a shared profile; a new one when absent.
    pub id: Option<String>,
    pub name: String,
    pub profile_json: String,
    #[serde(default)]
    pub note: String,
    pub settings_json: String,
    pub shared_json: Option<String>,
}

fn given<'de, D: Deserializer<'de>>(d: D) -> Result<Option<Option<String>>, D::Error> {
    Option::<String>::deserialize(d).map(Some)
}

#[derive(Deserialize, Debug, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct SlotPatch {
    pub name: Option<String>,
    pub settings_json: Option<String>,
    /// Absent: kept; null: no longer shared.
    #[serde(default, deserialize_with = "given")]
    pub shared_json: Option<Option<String>>,
}

pub(crate) fn is_slot_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.bytes().all(|b| b.is_ascii_alphanumeric())
}

fn name_of(name: &str) -> Result<String, String> {
    let n: String = name.trim().chars().take(120).collect();
    if n.is_empty() { Err("invalid: the profile needs a name".into()) } else { Ok(n) }
}

fn json(text: &str) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(text).map(|_| ()).map_err(|e| format!("invalid: not JSON: {e}"))
}

const COLS: &str = "id, name, created_at, active, settings, shared";

fn slot(r: &rusqlite::Row) -> rusqlite::Result<Slot> {
    Ok(Slot { id: r.get(0)?, name: r.get(1)?, created_at: r.get(2)?, active: r.get(3)?, settings_json: r.get(4)?, shared_json: r.get(5)? })
}

impl Store {
    /// The profiles of this computer, in the order they were added.
    pub fn profile_slots(&self) -> Result<Vec<Slot>, String> {
        let mut st = self.conn.prepare(&format!("SELECT {COLS} FROM profiles WHERE removed = 0 ORDER BY created_at, rowid")).map_err(err)?;
        let rows = st.query_map([], slot).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    fn require_slot(&self, id: &str) -> Result<Slot, String> {
        self.conn
            .query_row(&format!("SELECT {COLS} FROM profiles WHERE id = ?1 AND removed = 0"), [id], slot)
            .optional()
            .map_err(err)?
            .ok_or_else(|| format!("not_found: no profile {id}"))
    }

    /// Adds a profile, not yet in use. One removed earlier comes back with the given content.
    pub fn create_profile_slot(&mut self, new: &NewSlot) -> Result<Slot, String> {
        let name = name_of(&new.name)?;
        json(&new.settings_json)?;
        if let Some(s) = &new.shared_json {
            json(s)?;
        }
        if new.id.as_deref().is_some_and(|id| !is_slot_id(id)) {
            return Err("invalid: profile id".into());
        }
        let tx = self.conn.transaction_with_behavior(TransactionBehavior::Immediate).map_err(err)?;
        let id: String = match &new.id {
            Some(id) => id.clone(),
            None => tx.query_row("SELECT lower(hex(randomblob(8)))", [], |r| r.get(0)).map_err(err)?,
        };
        let there: i64 = tx.query_row("SELECT COUNT(*) FROM profiles WHERE id = ?1 AND removed = 0", [&id], |r| r.get(0)).map_err(err)?;
        if there > 0 {
            return Err("exists: this profile is on this computer already".into());
        }
        tx.execute(
            &format!(
                "INSERT INTO profiles (id, name, created_at, settings, shared) VALUES (?1, ?2, {NOW}, ?3, ?4)
                 ON CONFLICT(id) DO UPDATE SET name = excluded.name, created_at = excluded.created_at, removed = 0, settings = excluded.settings, shared = excluded.shared"
            ),
            params![id, name, new.settings_json, new.shared_json],
        )
        .map_err(err)?;
        tx.execute("DELETE FROM profile_draft WHERE slot = ?1", [&id]).map_err(err)?;
        Store::insert_version(&tx, &id, &new.profile_json, &new.note)?;
        tx.commit().map_err(err)?;
        self.require_slot(&id)
    }

    /// Puts a profile in use.
    pub fn activate_profile_slot(&mut self, id: &str) -> Result<Slot, String> {
        self.require_slot(id)?;
        let tx = self.conn.transaction_with_behavior(TransactionBehavior::Immediate).map_err(err)?;
        tx.execute("UPDATE profiles SET active = 0 WHERE active = 1", []).map_err(err)?;
        tx.execute("UPDATE profiles SET active = 1 WHERE id = ?1", [id]).map_err(err)?;
        tx.commit().map_err(err)?;
        self.require_slot(id)
    }

    pub fn update_profile_slot(&mut self, id: &str, patch: &SlotPatch) -> Result<Slot, String> {
        let mut s = self.require_slot(id)?;
        if let Some(n) = &patch.name {
            s.name = name_of(n)?;
        }
        if let Some(v) = &patch.settings_json {
            json(v)?;
            s.settings_json = v.clone();
        }
        if let Some(v) = &patch.shared_json {
            if let Some(v) = v {
                json(v)?;
            }
            s.shared_json = v.clone();
        }
        self.conn
            .execute("UPDATE profiles SET name = ?2, settings = ?3, shared = ?4 WHERE id = ?1", params![id, s.name, s.settings_json, s.shared_json])
            .map_err(err)?;
        Ok(s)
    }

    /// Takes a profile off this computer; the one in use cannot be.
    pub fn remove_profile_slot(&mut self, id: &str) -> Result<(), String> {
        if self.require_slot(id)?.active {
            return Err("in_use: this profile is in use".into());
        }
        self.conn.execute("UPDATE profiles SET removed = 1 WHERE id = ?1", [id]).map_err(err)?;
        self.conn.execute("DELETE FROM profile_draft WHERE slot = ?1", [id]).map_err(err)?;
        Ok(())
    }
}

#[tauri::command(async)]
pub fn profile_slots(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<Slot>, String> {
    with(&app, &state, |s| s.profile_slots())
}

/// The latest version of any profile of this computer.
#[tauri::command(async)]
pub fn profile_slot_profile(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<Option<ProfileVersion>, String> {
    with(&app, &state, |s| s.latest_profile(&id))
}

#[tauri::command(async)]
pub fn profile_slot_create(app: AppHandle, state: State<'_, Storage>, slot: NewSlot) -> Result<Slot, String> {
    with(&app, &state, |s| s.create_profile_slot(&slot))
}

#[tauri::command(async)]
pub fn profile_slot_activate(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<Slot, String> {
    with(&app, &state, |s| s.activate_profile_slot(&id))
}

#[tauri::command(async)]
pub fn profile_slot_update(app: AppHandle, state: State<'_, Storage>, id: String, patch: SlotPatch) -> Result<Slot, String> {
    with(&app, &state, |s| s.update_profile_slot(&id, &patch))
}

#[tauri::command(async)]
pub fn profile_slot_remove(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<(), String> {
    with(&app, &state, |s| s.remove_profile_slot(&id))?;
    crate::secrets::delete_profile(&id)
}

#[cfg(test)]
mod tests {
    use super::*;

    const PROFILE: &str = r#"{"id":"demo","name":"Atelier Demo","version":1,"boards":[{"id":"W","price":78}]}"#;

    fn new(id: Option<&str>, profile: &str) -> NewSlot {
        NewSlot { id: id.map(Into::into), name: " Cuisine ".into(), profile_json: profile.into(), note: "".into(), settings_json: "{}".into(), shared_json: None }
    }

    #[test]
    fn each_profile_has_its_versions_and_draft() {
        let mut s = Store::open_in_memory().unwrap();
        s.seed_profile(PROFILE, "").unwrap();
        let first = s.profile_slots().unwrap()[0].clone();
        assert_eq!((first.name.as_str(), first.active), ("Atelier Demo", true));
        s.save_profile_draft(&PROFILE.replace("78", "80"), 1).unwrap();

        let b = s.create_profile_slot(&new(None, &PROFILE.replace("78", "99"))).unwrap();
        assert_eq!((b.name.as_str(), b.active), ("Cuisine", false));
        assert!(s.current_profile().unwrap().unwrap().profile_json.contains("78"), "adding one does not use it");
        s.activate_profile_slot(&b.id).unwrap();
        let cur = s.current_profile().unwrap().unwrap();
        assert!(cur.profile_json.contains("99"));
        assert_eq!(cur.summary.version, 2, "one numbering over all profiles");
        assert!(s.get_profile_draft().unwrap().is_none());
        s.publish_profile(&PROFILE.replace("78", "100"), "").unwrap();
        assert_eq!(s.list_profile_versions().unwrap().len(), 2);

        s.activate_profile_slot(&first.id).unwrap();
        assert!(s.current_profile().unwrap().unwrap().profile_json.contains("78"));
        assert!(s.get_profile_draft().unwrap().unwrap().profile_json.contains("80"), "its draft waited");
    }

    #[test]
    fn removed_profiles_come_back_by_id() {
        let mut s = Store::open_in_memory().unwrap();
        s.seed_profile(PROFILE, "").unwrap();
        let b = s.create_profile_slot(&new(Some("abc123"), PROFILE)).unwrap();
        assert!(s.create_profile_slot(&new(Some("abc123"), PROFILE)).unwrap_err().starts_with("exists:"));
        assert!(s.create_profile_slot(&new(Some("../x"), PROFILE)).is_err());
        let used = s.profile_slots().unwrap()[0].id.clone();
        assert!(s.remove_profile_slot(&used).unwrap_err().starts_with("in_use:"));
        s.remove_profile_slot(&b.id).unwrap();
        assert_eq!(s.profile_slots().unwrap().len(), 1);
        assert!(s.activate_profile_slot(&b.id).is_err());
        assert!(s.get_profile_version(2).unwrap().is_some(), "its versions stay for the quotes that name them");
        s.create_profile_slot(&new(Some("abc123"), &PROFILE.replace("78", "5"))).unwrap();
        assert!(s.latest_profile("abc123").unwrap().unwrap().profile_json.contains('5'));
    }

    #[test]
    fn patch_keeps_what_is_absent() {
        let mut s = Store::open_in_memory().unwrap();
        s.seed_profile(PROFILE, "").unwrap();
        let id = s.profile_slots().unwrap()[0].id.clone();
        let patch = |t: &str| serde_json::from_str::<SlotPatch>(t).unwrap();
        s.update_profile_slot(&id, &patch(r#"{"sharedJson":"{\"number\":3}","settingsJson":"{\"theme\":\"dark\"}"}"#)).unwrap();
        let a = s.update_profile_slot(&id, &patch(r#"{"name":"Agencement"}"#)).unwrap();
        assert_eq!((a.name.as_str(), a.shared_json.as_deref(), a.settings_json.as_str()), ("Agencement", Some("{\"number\":3}"), "{\"theme\":\"dark\"}"));
        assert_eq!(s.update_profile_slot(&id, &patch(r#"{"sharedJson":null}"#)).unwrap().shared_json, None);
        assert!(s.update_profile_slot(&id, &patch(r#"{"name":"  "}"#)).is_err());
    }
}
