//! A project is changed in its rows at once, and counts only once it is saved. Before the first change after a save its
//! rows are copied here; while there is such a copy the project has unsaved changes. Saving drops the copy, discarding
//! puts it back, and what the workspace's folder is sent is the copy (`workspace_items.rs`), so a draft never leaves
//! this computer. Undoing everything makes the project saved again by itself.
//!
//! The name, the customer and the notes have a Save of their own in their dialog: they go in the copy too. Quotes are
//! never changed and belong to both.
use crate::storage::{err, with, Project, ProjectPatch, Storage, Store};
use rusqlite::{params, OptionalExtension};
use serde_json::{json, Map, Value};
use std::collections::BTreeSet;
use tauri::{AppHandle, State};

/// Migration 11. `changes`: the count of the project's changes when it was saved (`sync_items`); `data`: its rows by
/// table, as an item of the workspace has them.
pub const MIGRATION: &str = "
  CREATE TABLE project_saved (
    project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
    changes INTEGER NOT NULL,
    data TEXT NOT NULL
  );";

/// The columns that make a difference: not the thumbnail, the dates and the profile it was opened with.
const COMPARED: &[(&str, &[&str])] = &[("projects", &["name", "customer", "notes"]), ("project_assets", &["sha256", "name", "media_type", "role", "meuble_id"])];

/// What a project says, to compare: JSON columns as values, the assets in any order.
fn substance(data: &Map<String, Value>) -> (Value, BTreeSet<String>) {
    let pick = |row: &Value, cols: &[&str]| cols.iter().map(|c| row.get(*c).cloned().unwrap_or(Value::Null)).collect::<Vec<_>>();
    let parsed = |row: &Value, col: &str| row.get(col).and_then(Value::as_str).and_then(|s| serde_json::from_str::<Value>(s).ok()).unwrap_or(Value::Null);
    let own = &data["projects"][0];
    let assets = data["project_assets"].as_array().into_iter().flatten().map(|a| json!(pick(a, COMPARED[1].1)).to_string()).collect();
    (json!([pick(own, COMPARED[0].1), parsed(own, "design"), parsed(own, "scene")]), assets)
}

fn shas(data: &Map<String, Value>) -> Vec<String> {
    let rows = data.get("project_assets").and_then(Value::as_array).into_iter().flatten();
    rows.filter_map(|r| r["sha256"].as_str().map(str::to_string)).collect()
}

impl Store {
    /// The project as last saved, while it has unsaved changes: the count of its changes then, and its rows.
    pub(crate) fn saved_copy(&self, id: &str) -> Result<Option<(i64, Map<String, Value>)>, String> {
        let row: Option<(i64, String)> =
            self.conn.query_row("SELECT changes, data FROM project_saved WHERE project_id = ?1", [id], |r| Ok((r.get(0)?, r.get(1)?))).optional().map_err(err)?;
        row.map(|(n, json)| Ok((n, serde_json::from_str(&json).map_err(|e| format!("the saved project cannot be read: {e}"))?))).transpose()
    }

    /// Before a change: keeps the project as it was saved.
    pub(crate) fn keep_saved(&mut self, id: &str) -> Result<(), String> {
        let known: bool = self.conn.query_row("SELECT EXISTS (SELECT 1 FROM project_saved WHERE project_id = ?1)", [id], |r| r.get(0)).map_err(err)?;
        if known {
            return Ok(());
        }
        let Some(mut rows) = self.item_rows("project", id)? else { return Ok(()) };
        rows.remove("quotes");
        self.conn
            .execute("INSERT INTO project_saved (project_id, changes, data) VALUES (?1, ?2, ?3)", params![id, self.changes_of("project", id)?, Value::Object(rows).to_string()])
            .map_err(err)
            .map(|_| ())
    }

    /// After a change: one that brings the project back to what was saved leaves nothing to save.
    pub(crate) fn settle_saved(&mut self, id: &str) -> Result<(), String> {
        let Some((_, saved)) = self.saved_copy(id)? else { return Ok(()) };
        let Some(now) = self.item_rows("project", id)? else { return Ok(()) };
        if substance(&saved) == substance(&now) {
            self.discard_project(id)?;
        }
        Ok(())
    }

    /// A new name, customer or notes while there are unsaved changes: saved at once, the rest is not.
    pub(crate) fn save_details(&mut self, id: &str, patch: &ProjectPatch) -> Result<(), String> {
        let Some((_, mut saved)) = self.saved_copy(id)? else { return Ok(()) };
        let trimmed = |v: &Option<String>| v.as_ref().map(|s| s.trim().to_string());
        let before = saved.clone();
        for (col, v) in [("name", trimmed(&patch.name)), ("customer", trimmed(&patch.customer)), ("notes", patch.notes.clone())] {
            if let Some(v) = v {
                saved["projects"][0][col] = json!(v);
            }
        }
        if saved == before {
            return Ok(());
        }
        // This change is one to send, the ones after it are not: each needs a count of its own.
        let n = self.changes_of("project", id)?;
        self.conn.execute("UPDATE project_saved SET changes = ?2, data = ?3 WHERE project_id = ?1", params![id, n, Value::Object(saved).to_string()]).map_err(err)?;
        self.count_change(id)
    }

    fn count_change(&self, id: &str) -> Result<(), String> {
        self.conn.execute("UPDATE sync_items SET changes = changes + 1 WHERE kind = 'project' AND id = ?1", [id]).map_err(err).map(|_| ())
    }

    /// The project counts as it is now.
    pub fn save_project(&mut self, id: &str) -> Result<Project, String> {
        if let Some((_, saved)) = self.saved_copy(id)? {
            self.conn.execute("DELETE FROM project_saved WHERE project_id = ?1", [id]).map_err(err)?;
            self.count_change(id)?; // above the count of the copy, so that it is sent
            for sha in shas(&saved) {
                self.drop_asset_bytes_if_unused(&sha)?;
            }
        }
        self.require_project(id)
    }

    /// The project is again as it was last saved.
    pub fn discard_project(&mut self, id: &str) -> Result<Project, String> {
        let Some((changes, saved)) = self.saved_copy(id)? else { return self.require_project(id) };
        let draft = self.item_rows("project", id)?.map(|d| shas(&d)).unwrap_or_default();
        let tx = self.conn.transaction().map_err(err)?;
        crate::workspace_items::put_rows(&tx, "project", id, &Value::Object(saved), &["quotes"])?;
        tx.execute("DELETE FROM project_saved WHERE project_id = ?1", [id]).map_err(err)?;
        // Nothing new to send, unless the saved state was still waiting.
        tx.execute("UPDATE sync_items SET synced = changes WHERE kind = 'project' AND id = ?1 AND synced = ?2", params![id, changes]).map_err(err)?;
        tx.commit().map_err(err)?;
        for sha in draft {
            self.drop_asset_bytes_if_unused(&sha)?;
        }
        self.require_project(id)
    }
}

#[tauri::command(async)]
pub fn project_save(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<Project, String> {
    with(&app, &state, |s| s.save_project(&id))
}

#[tauri::command(async)]
pub fn project_discard(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<Project, String> {
    with(&app, &state, |s| s.discard_project(&id))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::ProjectInput;

    fn project(s: &mut Store) -> String {
        s.create_project(&ProjectInput { name: "Kitchen".into(), customer: String::new(), notes: String::new(), design_json: r#"{"w":1,"h":2}"#.into(), file: None }).unwrap().id
    }
    fn design(s: &mut Store, id: &str, json: &str) -> Project {
        s.update_project(id, &ProjectPatch { design_json: Some(json.into()), ..Default::default() }).unwrap()
    }
    fn changed(s: &Store, id: &str) -> bool {
        s.sync_items().unwrap().into_iter().find(|i| i.id == id).unwrap().changed
    }
    /// The folder has the project as it was last saved.
    fn sent(s: &mut Store, id: &str) -> Value {
        let c = s.sync_read("project", id, false).unwrap().unwrap();
        s.sync_mark("project", id, 1, c.changes, None).unwrap();
        c.data
    }

    #[test]
    fn a_change_waits_for_save_and_is_not_sent_before() {
        let mut s = Store::open_in_memory().unwrap();
        let id = project(&mut s);
        assert!(!s.get_project(&id).unwrap().unwrap().unsaved, "a new project is stored at once");
        sent(&mut s, &id);
        assert!(design(&mut s, &id, r#"{"w":9}"#).unsaved);
        assert!(s.list_projects().unwrap()[0].unsaved);
        assert!(!changed(&s, &id));
        let c = s.sync_read("project", &id, false).unwrap().unwrap();
        assert_eq!(c.data["projects"][0]["design"], r#"{"w":1,"h":2}"#);
        assert_eq!(s.sync_read("project", &id, true).unwrap().unwrap().data["projects"][0]["design"], r#"{"w":9}"#);

        let p = s.save_project(&id).unwrap();
        assert!(!p.unsaved && p.design_json == r#"{"w":9}"# && changed(&s, &id));
        assert_eq!(sent(&mut s, &id)["projects"][0]["design"], r#"{"w":9}"#);
        assert!(!changed(&s, &id));
        s.save_project(&id).unwrap();
        assert!(!changed(&s, &id), "saving again sends nothing");
    }

    #[test]
    fn undone_or_discarded_it_is_as_saved() {
        let mut s = Store::open_in_memory().unwrap();
        let id = project(&mut s);
        sent(&mut s, &id);
        let before = s.get_project(&id).unwrap();
        design(&mut s, &id, r#"{"w":9}"#);
        assert!(!design(&mut s, &id, r#"{"h":2,"w":1}"#).unsaved, "the same design, written in another order");
        assert_eq!(s.get_project(&id).unwrap(), before);
        assert!(!changed(&s, &id));

        design(&mut s, &id, r#"{"w":9}"#);
        s.update_project(&id, &ProjectPatch { scene_json: Some(r#"{"room":1}"#.into()), thumbnail: Some("data:image/png;base64,AA".into()), ..Default::default() }).unwrap();
        assert_eq!(Some(s.discard_project(&id).unwrap()), before);
        assert!(!changed(&s, &id));
        design(&mut s, &id, r#"{"w":10}"#);
        s.save_project(&id).unwrap();
        assert!(changed(&s, &id));
    }

    #[test]
    fn a_file_taken_into_a_project_is_a_change_to_save_with_its_notes() {
        let mut s = Store::open_in_memory().unwrap();
        let id = project(&mut s);
        let before = s.get_project(&id).unwrap();
        let p = s.update_project(&id, &ProjectPatch { notes: Some("From the file".into()), draft: true, ..Default::default() }).unwrap();
        assert!(p.unsaved && p.notes == "From the file");
        assert_eq!(s.sync_read("project", &id, false).unwrap().unwrap().data["projects"][0]["notes"], "");
        assert_eq!(Some(s.discard_project(&id).unwrap()), before);
    }

    #[test]
    fn what_was_saved_but_not_sent_yet_is_still_sent() {
        let mut s = Store::open_in_memory().unwrap();
        let id = project(&mut s);
        design(&mut s, &id, r#"{"w":9}"#);
        assert!(changed(&s, &id), "the new project itself");
        s.discard_project(&id).unwrap();
        assert!(changed(&s, &id));
        design(&mut s, &id, r#"{"w":9}"#);
        sent(&mut s, &id);
        assert!(!changed(&s, &id));
        s.save_project(&id).unwrap();
        assert!(changed(&s, &id));
    }

    #[test]
    fn files_stay_while_the_draft_or_the_saved_project_names_them() {
        let mut s = Store::open_in_memory().unwrap();
        let id = project(&mut s);
        let old = s.add_asset(&id, "a.png", "image/png", "render", b"old", None).unwrap().sha256;
        s.save_project(&id).unwrap();
        let path = |s: &Store, sha: &str| s.assets_dir.join(sha);
        s.remove_asset(&id, &old).unwrap();
        assert!(s.get_project(&id).unwrap().unwrap().unsaved && path(&s, &old).is_file());
        assert_eq!(s.sync_read_file(&old).unwrap(), b"old", "it may still have to be sent");
        let new = s.add_asset(&id, "b.png", "image/png", "render", b"new", None).unwrap().sha256;
        s.discard_project(&id).unwrap();
        assert!(path(&s, &old).is_file() && !path(&s, &new).exists());
        assert_eq!(s.list_assets(&id).unwrap().len(), 1);
        s.remove_asset(&id, &old).unwrap();
        s.save_project(&id).unwrap();
        assert!(!path(&s, &old).exists());
    }

    #[test]
    fn a_name_is_saved_at_once_and_the_draft_is_not() {
        let mut s = Store::open_in_memory().unwrap();
        let id = project(&mut s);
        sent(&mut s, &id);
        design(&mut s, &id, r#"{"w":9}"#);
        let p = s.update_project(&id, &ProjectPatch { name: Some(" Bath ".into()), ..Default::default() }).unwrap();
        assert!(p.unsaved && changed(&s, &id));
        let data = sent(&mut s, &id);
        assert_eq!((data["projects"][0]["name"].as_str(), data["projects"][0]["design"].as_str()), (Some("Bath"), Some(r#"{"w":1,"h":2}"#)));
        assert!(!changed(&s, &id));
        s.save_project(&id).unwrap();
        assert!(changed(&s, &id), "the draft, saved right after");
        // Without a draft the name is all there is.
        sent(&mut s, &id);
        assert!(!s.update_project(&id, &ProjectPatch { name: Some("Hall".into()), ..Default::default() }).unwrap().unsaved);
        assert!(changed(&s, &id));
    }

    #[test]
    fn a_version_from_the_folder_ends_the_draft() {
        let mut s = Store::open_in_memory().unwrap();
        let id = project(&mut s);
        let theirs = sent(&mut s, &id);
        design(&mut s, &id, r#"{"w":9}"#);
        let stale = s.sync_items().unwrap().into_iter().find(|i| i.id == id).unwrap();
        assert!(stale.draft);
        assert!(s.sync_write("project", &id, Some(&theirs), 2, stale.changes, None).unwrap_err().starts_with("busy:"), "only once the draft was read");
        let mine = s.sync_read("project", &id, true).unwrap().unwrap();
        s.sync_write("project", &id, Some(&theirs), 2, mine.changes, None).unwrap();
        let p = s.get_project(&id).unwrap().unwrap();
        assert!(!p.unsaved && !changed(&s, &id) && p.design_json == r#"{"w":1,"h":2}"#);
    }
}
