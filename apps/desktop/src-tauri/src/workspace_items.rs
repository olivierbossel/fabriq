//! What a workspace shares, as items the interface sends to the workspace's folder and takes from it: a project with its
//! quotes and the names of its files, a texture, a past job, a calibration run, the company profile, and the settings
//! and keys (kept elsewhere, only followed here).
//!
//! `sync_items` says which changed: triggers count every change, so nothing is missed when the app stops half way. An
//! item is sent when its count is not the one it was last sent or received with.
use crate::storage::{active_slot, err, with, Storage, Store};
use rusqlite::{params, params_from_iter, types::Value as Sql, OptionalExtension, Transaction};
use serde::Serialize;
use serde_json::{json, Map, Value};
use std::path::PathBuf;
use tauri::{AppHandle, State};

/// Migration 10. Every item there before it counts as changed once.
pub const MIGRATION: &str = "
  CREATE TABLE sync_items (
    kind TEXT NOT NULL,
    id TEXT NOT NULL,
    changes INTEGER NOT NULL DEFAULT 0,
    synced INTEGER NOT NULL DEFAULT 0,
    number INTEGER NOT NULL DEFAULT 0,
    base TEXT,
    PRIMARY KEY (kind, id)
  );
  INSERT INTO sync_items (kind, id, changes) SELECT 'project', id, 1 FROM projects;
  INSERT INTO sync_items (kind, id, changes) SELECT 'texture', id, 1 FROM textures;
  INSERT INTO sync_items (kind, id, changes) SELECT 'job', id, 1 FROM library_jobs;
  INSERT INTO sync_items (kind, id, changes) SELECT 'calibration', id, 1 FROM calibration_runs;
  INSERT INTO sync_items (kind, id, changes) SELECT 'profile', 'main', 1 WHERE EXISTS (SELECT 1 FROM profile_versions);

  CREATE TRIGGER sync_projects_i AFTER INSERT ON projects BEGIN
    INSERT OR IGNORE INTO sync_items (kind, id) VALUES ('project', NEW.id);
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'project' AND id = NEW.id; END;
  CREATE TRIGGER sync_projects_u AFTER UPDATE ON projects
    WHEN OLD.name IS NOT NEW.name OR OLD.customer IS NOT NEW.customer OR OLD.notes IS NOT NEW.notes OR OLD.design IS NOT NEW.design
      OR OLD.scene IS NOT NEW.scene OR OLD.thumbnail IS NOT NEW.thumbnail BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'project' AND id = NEW.id; END;
  CREATE TRIGGER sync_projects_d AFTER DELETE ON projects BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'project' AND id = OLD.id; END;
  CREATE TRIGGER sync_assets_i AFTER INSERT ON project_assets BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'project' AND id = NEW.project_id; END;
  CREATE TRIGGER sync_assets_u AFTER UPDATE ON project_assets BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'project' AND id = NEW.project_id; END;
  CREATE TRIGGER sync_assets_d AFTER DELETE ON project_assets BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'project' AND id = OLD.project_id; END;
  CREATE TRIGGER sync_quotes_i AFTER INSERT ON quotes BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'project' AND id = NEW.project_id; END;

  CREATE TRIGGER sync_textures_i AFTER INSERT ON textures BEGIN
    INSERT OR IGNORE INTO sync_items (kind, id) VALUES ('texture', NEW.id);
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'texture' AND id = NEW.id; END;
  CREATE TRIGGER sync_textures_u AFTER UPDATE ON textures WHEN OLD.texture IS NOT NEW.texture OR OLD.thumbnail IS NOT NEW.thumbnail BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'texture' AND id = NEW.id; END;
  CREATE TRIGGER sync_textures_d AFTER DELETE ON textures BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'texture' AND id = OLD.id; END;

  CREATE TRIGGER sync_jobs_i AFTER INSERT ON library_jobs BEGIN
    INSERT OR IGNORE INTO sync_items (kind, id) VALUES ('job', NEW.id);
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'job' AND id = NEW.id; END;
  CREATE TRIGGER sync_jobs_u AFTER UPDATE ON library_jobs BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'job' AND id = NEW.id; END;
  CREATE TRIGGER sync_jobs_d AFTER DELETE ON library_jobs BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'job' AND id = OLD.id; END;
  CREATE TRIGGER sync_job_files_i AFTER INSERT ON library_files BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'job' AND id = NEW.job_id; END;
  CREATE TRIGGER sync_job_files_u AFTER UPDATE ON library_files BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'job' AND id = NEW.job_id; END;
  CREATE TRIGGER sync_job_files_d AFTER DELETE ON library_files BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'job' AND id = OLD.job_id; END;

  CREATE TRIGGER sync_calibration_i AFTER INSERT ON calibration_runs BEGIN
    INSERT OR IGNORE INTO sync_items (kind, id) VALUES ('calibration', NEW.id);
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'calibration' AND id = NEW.id; END;
  CREATE TRIGGER sync_calibration_d AFTER DELETE ON calibration_runs BEGIN
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'calibration' AND id = OLD.id; END;

  CREATE TRIGGER sync_profile_i AFTER INSERT ON profile_versions BEGIN
    INSERT OR IGNORE INTO sync_items (kind, id) VALUES ('profile', 'main');
    UPDATE sync_items SET changes = changes + 1 WHERE kind = 'profile'; END;";

/// The rows of an item: a table, the column that names the item, and the columns that travel.
struct Rows {
    table: &'static str,
    key: &'static str,
    cols: &'static [&'static str],
}

/// The item's own row first, then what belongs to it.
fn tables(kind: &str) -> Result<&'static [Rows], String> {
    Ok(match kind {
        "project" => &[
            Rows { table: "projects", key: "id", cols: &["name", "customer", "notes", "design", "created_at", "updated_at", "thumbnail", "scene", "profile_link"] },
            Rows { table: "project_assets", key: "project_id", cols: &["sha256", "name", "media_type", "size", "role", "added_at", "meuble_id"] },
            Rows { table: "quotes", key: "project_id", cols: &["id", "number", "created_at", "market", "currency", "channel", "gross", "engine_version", "profile_id", "profile_version", "quote"] },
        ],
        "texture" => &[
            Rows { table: "textures", key: "id", cols: &["name", "texture", "thumbnail", "created_at", "updated_at"] },
            Rows { table: "texture_maps", key: "texture_id", cols: &["sha256"] },
        ],
        "job" => &[
            Rows {
                table: "library_jobs",
                key: "id",
                cols: &[
                    "title", "customer", "job_date", "status", "design", "engine", "actual_price", "actual_cost", "currency", "notes", "tags", "extraction", "source_project_id",
                    "source_quote_id", "created_at", "updated_at",
                ],
            },
            Rows { table: "library_files", key: "job_id", cols: &["id", "name", "media_type", "size", "sha256", "kind", "text", "created_at"] },
        ],
        "calibration" => &[Rows { table: "calibration_runs", key: "id", cols: &["created_at", "profile_source", "profile_version", "engine_version", "job_count", "run"] }],
        _ => return Err(format!("invalid: unknown kind {kind}")),
    })
}

/// Kept outside the database: only their changes are counted here.
fn outside(kind: &str) -> bool {
    matches!(kind, "settings" | "keys")
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    pub kind: String,
    pub id: String,
    /// The count of its changes, to send back with what was read.
    pub changes: i64,
    pub changed: bool,
    /// Its number in the folder when it was last sent or received; 0: never.
    pub number: i64,
    /// Deleted here.
    pub gone: bool,
    /// A project with unsaved changes: the rest is said of it as last saved.
    pub draft: bool,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Content {
    pub data: Value,
    /// The SHA-256 of the files it needs.
    pub files: Vec<String>,
    pub changes: i64,
}

fn to_json(v: Sql) -> Value {
    match v {
        Sql::Null | Sql::Blob(_) => Value::Null,
        Sql::Integer(i) => json!(i),
        Sql::Real(f) => json!(f),
        Sql::Text(s) => json!(s),
    }
}

fn to_sql(v: &Value) -> Result<Sql, String> {
    Ok(match v {
        Value::Null => Sql::Null,
        Value::String(s) => Sql::Text(s.clone()),
        Value::Number(n) => n.as_i64().map(Sql::Integer).or(n.as_f64().map(Sql::Real)).ok_or("invalid: a number")?,
        _ => return Err("invalid: a value of an item".into()),
    })
}

fn is_sha(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}

fn insert(tx: &Transaction, r: &Rows, id: &str, row: &Map<String, Value>) -> Result<(), String> {
    // A column this version does not know is left out; one the other version did not have keeps its default.
    let cols: Vec<&str> = r.cols.iter().copied().filter(|c| row.contains_key(*c)).collect();
    let mut values = vec![Sql::Text(id.to_string())];
    for c in &cols {
        values.push(to_sql(&row[*c])?);
    }
    let names = cols.join(", ");
    let marks = (0..values.len()).map(|_| "?").collect::<Vec<_>>().join(", ");
    let own = r.key == "id";
    let sql = if own {
        let set = cols.iter().map(|c| format!("{c} = excluded.{c}")).collect::<Vec<_>>().join(", ");
        format!("INSERT INTO {} ({}, {names}) VALUES ({marks}) ON CONFLICT({}) DO UPDATE SET {set}", r.table, r.key, r.key)
    } else {
        // A document of the library is there once, whatever the job.
        format!("INSERT OR IGNORE INTO {} ({}, {names}) VALUES ({marks})", r.table, r.key)
    };
    tx.execute(&sql, params_from_iter(values)).map_err(|e| format!("invalid: {}: {e}", r.table)).map(|_| ())
}

/// Puts the rows of an item in place of those it has, except in the tables `but`.
pub(crate) fn put_rows(tx: &Transaction, kind: &str, id: &str, data: &Value, but: &[&str]) -> Result<(), String> {
    for r in tables(kind)?.iter().filter(|r| !but.contains(&r.table)) {
        if r.key != "id" {
            tx.execute(&format!("DELETE FROM {} WHERE {} = ?1", r.table, r.key), [id]).map_err(err)?;
        }
        let rows = data.get(r.table).and_then(Value::as_array).ok_or_else(|| format!("invalid: no {}", r.table))?;
        if r.key == "id" && rows.len() != 1 {
            return Err("invalid: an item has one row".into());
        }
        for row in rows {
            let row = row.as_object().ok_or("invalid: a row")?;
            insert(tx, r, id, row)?;
        }
    }
    Ok(())
}

impl Store {
    /// The items of the workspace and where each stands with the folder; projects outside the workspace are not of it.
    pub fn sync_items(&self) -> Result<Vec<Item>, String> {
        let mut st = self
            .conn
            .prepare(
                "SELECT s.kind, s.id, COALESCE(v.changes, s.changes), COALESCE(v.changes, s.changes) <> s.synced, s.number,
                   CASE kind WHEN 'project' THEN NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = s.id)
                             WHEN 'texture' THEN NOT EXISTS (SELECT 1 FROM textures p WHERE p.id = s.id)
                             WHEN 'job' THEN NOT EXISTS (SELECT 1 FROM library_jobs p WHERE p.id = s.id)
                             WHEN 'calibration' THEN NOT EXISTS (SELECT 1 FROM calibration_runs p WHERE p.id = s.id)
                             ELSE 0 END,
                   v.changes IS NOT NULL
                 FROM sync_items s LEFT JOIN project_saved v ON s.kind = 'project' AND v.project_id = s.id
                 WHERE NOT (s.kind = 'project' AND EXISTS (SELECT 1 FROM projects p WHERE p.id = s.id AND p.file_path IS NOT NULL)) ORDER BY s.kind, s.id",
            )
            .map_err(err)?;
        let rows = st
            .query_map([], |r| Ok(Item { kind: r.get(0)?, id: r.get(1)?, changes: r.get(2)?, changed: r.get(3)?, number: r.get(4)?, gone: r.get(5)?, draft: r.get(6)? }))
            .map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    pub(crate) fn changes_of(&self, kind: &str, id: &str) -> Result<i64, String> {
        self.conn.query_row("SELECT changes FROM sync_items WHERE kind = ?1 AND id = ?2", [kind, id], |r| r.get(0)).optional().map_err(err).map(|c| c.unwrap_or(0))
    }

    /// An item as it travels; None when it is not here. A project is read as last saved, or (`draft`) as it is now.
    pub fn sync_read(&self, kind: &str, id: &str, draft: bool) -> Result<Option<Content>, String> {
        let changes = self.changes_of(kind, id)?;
        if kind == "profile" {
            let Some(p) = self.current_profile()? else { return Ok(None) };
            return Ok(Some(Content { data: json!({ "profile": p.profile_json }), files: vec![], changes }));
        }
        let Some(mut data) = self.item_rows(kind, id)? else { return Ok(None) };
        let mut changes = changes;
        if let Some((n, saved)) = if draft || kind != "project" { None } else { self.saved_copy(id)? } {
            data.extend(saved);
            changes = n;
        }
        let files = files_of(kind, &data);
        Ok(Some(Content { data: Value::Object(data), files, changes }))
    }

    /// The rows of an item by table; None when it is not here.
    pub(crate) fn item_rows(&self, kind: &str, id: &str) -> Result<Option<Map<String, Value>>, String> {
        let mut data = Map::new();
        for r in tables(kind)? {
            let order = if r.key == "id" { "rowid" } else { r.cols[0] };
            let mut st = self.conn.prepare(&format!("SELECT {} FROM {} WHERE {} = ?1 ORDER BY {order}", r.cols.join(", "), r.table, r.key)).map_err(err)?;
            let rows = st
                .query_map([id], |row| r.cols.iter().enumerate().map(|(i, c)| Ok((c.to_string(), to_json(row.get::<_, Sql>(i)?)))).collect::<rusqlite::Result<Map<String, Value>>>())
                .map_err(err)?;
            let rows: Vec<Map<String, Value>> = rows.collect::<Result<_, _>>().map_err(err)?;
            if r.key == "id" && rows.is_empty() {
                return Ok(None);
            }
            data.insert(r.table.into(), json!(rows));
        }
        Ok(Some(data))
    }

    /// Puts an item of the folder here (None: it was deleted there), as its version `number`. `busy:` when it was
    /// changed here since `changes` was read. `base`: kept to find later what changed here.
    pub fn sync_write(&mut self, kind: &str, id: &str, data: Option<&Value>, number: i64, changes: i64, base: Option<&str>) -> Result<(), String> {
        if self.changes_of(kind, id)? != changes {
            return Err("busy: it was changed here in the meantime".into());
        }
        if id.is_empty() || id.len() > 100 || !id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-') {
            return Err("invalid: the id of an item".into());
        }
        let mut before = vec![];
        if !outside(kind) && kind != "profile" {
            for draft in [false, true] {
                before.extend(self.sync_read(kind, id, draft)?.map(|c| c.files).unwrap_or_default());
            }
        }
        let tx = self.conn.transaction().map_err(err)?;
        tx.execute("INSERT OR IGNORE INTO sync_items (kind, id) VALUES (?1, ?2)", [kind, id]).map_err(err)?;
        if kind == "profile" {
            let json = data.and_then(|d| d.get("profile")).and_then(Value::as_str).ok_or("invalid: no profile")?;
            let slot = active_slot(&tx)?;
            Store::insert_version(&tx, &slot, json, "")?;
        } else if !outside(kind) {
            match data {
                None => {
                    tx.execute(&format!("DELETE FROM {} WHERE id = ?1", tables(kind)?[0].table), [id]).map_err(err)?;
                }
                Some(d) => {
                    let mut rows = d.as_object().into_iter().flat_map(|t| t.values()).filter_map(Value::as_array).flatten();
                    if rows.any(|r| r.get("sha256").is_some_and(|s| !s.as_str().is_some_and(is_sha))) {
                        return Err("invalid: a file is named by its SHA-256".into());
                    }
                    put_rows(&tx, kind, id, d, &[])?;
                }
            }
            if kind == "project" {
                tx.execute("DELETE FROM project_saved WHERE project_id = ?1", [id]).map_err(err)?;
            }
            // Someone else's workspace is not a new one: no sample is added to it.
            tx.execute("INSERT OR IGNORE INTO meta (key, value) VALUES ('seeded', 'workspace')", []).map_err(err)?;
        }
        tx.execute("UPDATE sync_items SET synced = changes, number = ?3, base = ?4 WHERE kind = ?1 AND id = ?2", params![kind, id, number, base]).map_err(err)?;
        tx.commit().map_err(err)?;
        for sha in before {
            self.drop_file_if_unused(&sha)?;
        }
        Ok(())
    }

    /// The item is in the folder as `number`, as it was when its changes counted `changes`.
    pub fn sync_mark(&mut self, kind: &str, id: &str, number: i64, changes: i64, base: Option<&str>) -> Result<(), String> {
        self.conn
            .execute("UPDATE sync_items SET number = ?3, synced = ?4, base = ?5 WHERE kind = ?1 AND id = ?2", params![kind, id, number, changes, base])
            .map_err(err)
            .map(|_| ())
    }

    /// Something kept outside the database changed (settings, keys).
    pub fn sync_touch(&mut self, kind: &str) -> Result<(), String> {
        if !outside(kind) {
            return Err(format!("invalid: {kind} counts its own changes"));
        }
        self.conn
            .execute("INSERT INTO sync_items (kind, id, changes) VALUES (?1, 'main', 1) ON CONFLICT (kind, id) DO UPDATE SET changes = changes + 1", [kind])
            .map_err(err)
            .map(|_| ())
    }

    pub fn sync_base(&self, kind: &str, id: &str) -> Result<Option<String>, String> {
        self.conn.query_row("SELECT base FROM sync_items WHERE kind = ?1 AND id = ?2", [kind, id], |r| r.get(0)).optional().map_err(err).map(Option::flatten)
    }

    /* Files ------------------------------------------------------------------------------------------ */

    /// Where the bytes of a file belong: one place per table that names it.
    fn file_places(&self, sha: &str) -> Result<Vec<PathBuf>, String> {
        if !is_sha(sha) {
            return Err("invalid: a file is named by its SHA-256".into());
        }
        let mut out = Vec::new();
        for (table, dir) in [("project_assets", self.assets_dir.clone()), ("texture_maps", self.files_dir.join("textures")), ("library_files", self.files_dir.clone())] {
            let used: bool = self.conn.query_row(&format!("SELECT EXISTS (SELECT 1 FROM {table} WHERE sha256 = ?1)"), [sha], |r| r.get(0)).map_err(err)?;
            // A project's file is also kept for the project as last saved.
            let saved = table == "project_assets"
                && self.conn.query_row("SELECT EXISTS (SELECT 1 FROM project_saved WHERE instr(data, ?1) > 0)", [sha], |r| r.get(0)).map_err(err)?;
            if used || saved {
                out.push(dir.join(sha));
            }
        }
        Ok(out)
    }

    fn drop_file_if_unused(&self, sha: &str) -> Result<(), String> {
        let places = self.file_places(sha)?;
        for dir in [self.assets_dir.clone(), self.files_dir.join("textures"), self.files_dir.clone()] {
            let p = dir.join(sha);
            if !places.contains(&p) {
                let _ = std::fs::remove_file(p);
            }
        }
        Ok(())
    }

    /// The files that are named but not here yet.
    pub fn sync_missing_files(&self) -> Result<Vec<String>, String> {
        let mut st = self
            .conn
            .prepare("SELECT sha256 FROM project_assets
                      UNION SELECT json_extract(a.value, '$.sha256') FROM project_saved, json_each(data, '$.project_assets') a UNION SELECT sha256 FROM texture_maps UNION SELECT sha256 FROM library_files")
            .map_err(err)?;
        let all: Vec<String> = st.query_map([], |r| r.get(0)).map_err(err)?.collect::<Result<_, _>>().map_err(err)?;
        let mut out = Vec::new();
        for sha in all {
            if self.file_places(&sha)?.iter().any(|p| !p.is_file()) {
                out.push(sha);
            }
        }
        Ok(out)
    }

    pub fn sync_read_file(&self, sha: &str) -> Result<Vec<u8>, String> {
        let here = self.file_places(sha)?.into_iter().find(|p| p.is_file()).ok_or_else(|| format!("not_found: no file {sha}"))?;
        std::fs::read(here).map_err(|e| format!("failed: {e}"))
    }

    pub fn sync_write_file(&mut self, sha: &str, bytes: &[u8]) -> Result<(), String> {
        if crate::library::sha256_hex(bytes) != sha {
            return Err("damaged: the file is incomplete".into());
        }
        for path in self.file_places(sha)? {
            if path.is_file() {
                continue;
            }
            std::fs::create_dir_all(path.parent().expect("a directory above")).map_err(err)?;
            let tmp = path.with_extension("part");
            std::fs::write(&tmp, bytes).map_err(err)?;
            std::fs::rename(&tmp, &path).map_err(err)?;
        }
        Ok(())
    }
}

fn files_of(kind: &str, data: &Map<String, Value>) -> Vec<String> {
    let table = match kind {
        "project" => "project_assets",
        "texture" => "texture_maps",
        "job" => "library_files",
        _ => return vec![],
    };
    let rows = data.get(table).and_then(Value::as_array).into_iter().flatten();
    rows.filter_map(|r| r.get("sha256").and_then(Value::as_str).map(str::to_string)).collect()
}

/* Commands -------------------------------------------------------------------------------------------- */

#[tauri::command(async)]
pub fn workspace_items(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<Item>, String> {
    with(&app, &state, |s| s.sync_items())
}

#[tauri::command(async)]
pub fn workspace_item_read(app: AppHandle, state: State<'_, Storage>, kind: String, id: String, draft: bool) -> Result<Option<Content>, String> {
    with(&app, &state, |s| s.sync_read(&kind, &id, draft))
}

#[tauri::command(async)]
#[allow(clippy::too_many_arguments)]
pub fn workspace_item_write(app: AppHandle, state: State<'_, Storage>, kind: String, id: String, data: Option<Value>, number: i64, changes: i64, base: Option<String>) -> Result<(), String> {
    with(&app, &state, |s| s.sync_write(&kind, &id, data.as_ref(), number, changes, base.as_deref()))
}

#[tauri::command(async)]
pub fn workspace_item_mark(app: AppHandle, state: State<'_, Storage>, kind: String, id: String, number: i64, changes: i64, base: Option<String>) -> Result<(), String> {
    with(&app, &state, |s| s.sync_mark(&kind, &id, number, changes, base.as_deref()))
}

#[tauri::command(async)]
pub fn workspace_item_touch(app: AppHandle, state: State<'_, Storage>, kind: String) -> Result<(), String> {
    with(&app, &state, |s| s.sync_touch(&kind))
}

#[tauri::command(async)]
pub fn workspace_item_base(app: AppHandle, state: State<'_, Storage>, kind: String, id: String) -> Result<Option<String>, String> {
    with(&app, &state, |s| s.sync_base(&kind, &id))
}

#[tauri::command(async)]
pub fn workspace_files_missing(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<String>, String> {
    with(&app, &state, |s| s.sync_missing_files())
}

#[tauri::command(async)]
pub fn workspace_file_read(app: AppHandle, state: State<'_, Storage>, sha256: String) -> Result<tauri::ipc::Response, String> {
    with(&app, &state, |s| s.sync_read_file(&sha256)).map(tauri::ipc::Response::new)
}

#[tauri::command(async)]
pub fn workspace_file_write(app: AppHandle, state: State<'_, Storage>, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("invalid: expected the file as binary data".into());
    };
    let sha = request.headers().get("x-sha256").and_then(|v| v.to_str().ok()).ok_or("invalid: missing x-sha256")?.to_string();
    with(&app, &state, |s| s.sync_write_file(&sha, bytes))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::{FileLink, ProjectInput, ProjectPatch};

    fn project(s: &mut Store, name: &str) -> String {
        s.create_project(&ProjectInput { name: name.into(), customer: "Muller".into(), notes: String::new(), design_json: "{\"a\":1}".into(), file: None }).unwrap().id
    }
    fn item(s: &Store, kind: &str, id: &str) -> Item {
        s.sync_items().unwrap().into_iter().find(|i| i.kind == kind && i.id == id).unwrap()
    }

    #[test]
    fn a_project_goes_from_one_computer_to_another_with_its_files() {
        let (mut a, mut b) = (Store::open_in_memory().unwrap(), Store::open_in_memory().unwrap());
        let id = project(&mut a, "Kitchen");
        let asset = a.add_asset(&id, "plan.pdf", "application/pdf", "source", b"%PDF", None).unwrap();
        a.save_project(&id).unwrap();
        let c = a.sync_read("project", &id, false).unwrap().unwrap();
        assert_eq!(c.files, vec![asset.sha256.clone()]);
        assert!(item(&a, "project", &id).changed);
        a.sync_mark("project", &id, 1, c.changes, None).unwrap();
        assert!(!item(&a, "project", &id).changed);

        b.sync_write("project", &id, Some(&c.data), 1, 0, None).unwrap();
        assert_eq!(b.get_project(&id).unwrap(), a.get_project(&id).unwrap());
        assert!(!item(&b, "project", &id).changed, "received is not changed");
        assert_eq!(b.sync_missing_files().unwrap(), vec![asset.sha256.clone()]);
        assert!(b.sync_write_file(&asset.sha256, b"half").unwrap_err().starts_with("damaged:"));
        b.sync_write_file(&asset.sha256, &a.sync_read_file(&asset.sha256).unwrap()).unwrap();
        assert_eq!(b.read_asset(&id, &asset.sha256).unwrap(), b"%PDF");
        assert!(b.sync_missing_files().unwrap().is_empty());
        assert_eq!(b.sync_read("project", &id, false).unwrap().unwrap().data, c.data);
        let sample = ProjectInput { name: "Sample".into(), customer: String::new(), notes: String::new(), design_json: "{}".into(), file: None };
        assert!(b.seed(&sample).unwrap().is_none(), "an opened workspace gets no sample");
    }

    #[test]
    fn only_real_changes_count_and_a_raced_one_is_kept() {
        let mut s = Store::open_in_memory().unwrap();
        let id = project(&mut s, "Kitchen");
        let c = s.sync_read("project", &id, false).unwrap().unwrap();
        s.sync_mark("project", &id, 1, c.changes, None).unwrap();
        s.update_project(&id, &ProjectPatch { name: Some("Kitchen".into()), ..Default::default() }).unwrap();
        assert!(!item(&s, "project", &id).changed, "the same name");
        let read = s.sync_read("project", &id, false).unwrap().unwrap().changes;
        s.update_project(&id, &ProjectPatch { name: Some("Bath".into()), ..Default::default() }).unwrap();
        assert!(s.sync_write("project", &id, Some(&c.data), 2, read, None).unwrap_err().starts_with("busy:"));
        s.sync_mark("project", &id, 2, read, None).unwrap();
        assert!(item(&s, "project", &id).changed, "changed while it was sent");
    }

    #[test]
    fn a_project_outside_the_workspace_is_not_sent_until_it_is_added() {
        let mut s = Store::open_in_memory().unwrap();
        let link = |path: &str| FileLink { path: path.into(), modified: Some("1".into()), created_at: "2026-01-02T03:04:05.678Z".into(), origin_json: Some(r#"{"id":"p","workspace":"w"}"#.into()) };
        let input = |name: &str, path: &str| ProjectInput { name: name.into(), customer: String::new(), notes: String::new(), design_json: "{}".into(), file: Some(link(path)) };
        let p = s.create_project(&input("Kitchen", "/usb/k.timbr")).unwrap();
        assert_eq!((p.file_path.as_deref(), p.created_at.as_str()), (Some("/usb/k.timbr"), "2026-01-02T03:04:05.678Z"));
        assert!(p.origin_json.is_some());
        s.update_project(&p.id, &ProjectPatch { design_json: Some("{\"a\":2}".into()), ..Default::default() }).unwrap();
        s.save_project(&p.id).unwrap();
        assert!(s.sync_items().unwrap().iter().all(|i| i.id != p.id));
        // The same file read again in another project takes the place of this one.
        let again = s.create_project(&input("Kitchen", "/usb/k.timbr")).unwrap();
        assert!(s.get_project(&p.id).unwrap().is_none());
        let i = item(&s, "project", &p.id);
        assert!(i.gone && i.number == 0, "nothing the folder ever knew of");

        let added = s.project_to_workspace(&again.id, false).unwrap();
        assert_eq!((added.file_path, added.origin_json, added.created_at.as_str()), (None, None, "2026-01-02T03:04:05.678Z"));
        assert!(item(&s, "project", &again.id).changed);
        assert_ne!(s.project_to_workspace(&again.id, true).unwrap().created_at, "2026-01-02T03:04:05.678Z");
    }

    #[test]
    fn a_deletion_travels_and_frees_the_files() {
        let mut s = Store::open_in_memory().unwrap();
        let id = project(&mut s, "Kitchen");
        let sha = s.add_asset(&id, "a.png", "image/png", "render", b"png", None).unwrap().sha256;
        s.save_project(&id).unwrap();
        let path = s.assets_dir.join(&sha);
        assert!(path.is_file());
        let n = s.sync_read("project", &id, false).unwrap().unwrap().changes;
        s.sync_write("project", &id, None, 2, n, None).unwrap();
        assert!(s.get_project(&id).unwrap().is_none() && !path.exists());
        let i = item(&s, "project", &id);
        assert!(i.gone && !i.changed);
        let other = project(&mut s, "Bath");
        s.delete_project(&other).unwrap();
        let i = item(&s, "project", &other);
        assert!(i.gone && i.changed);
    }

    #[test]
    fn quotes_and_the_profile_travel_unchanged() {
        let (mut a, mut b) = (Store::open_in_memory().unwrap(), Store::open_in_memory().unwrap());
        a.seed_profile(r#"{"id":"w","name":"Atelier","boards":[]}"#, "").unwrap();
        b.seed_profile(r#"{"id":"w","name":"Sample","boards":[]}"#, "").unwrap();
        let c = a.sync_read("profile", "main", false).unwrap().unwrap();
        let n = item(&b, "profile", "main").changes;
        b.sync_write("profile", "main", Some(&c.data), 4, n, Some("base")).unwrap();
        assert_eq!(b.current_profile().unwrap().unwrap().summary.name, "Atelier");
        assert_eq!(b.sync_base("profile", "main").unwrap().as_deref(), Some("base"));
        assert!(!item(&b, "profile", "main").changed);

        let id = project(&mut a, "Kitchen");
        let quote = format!(r#"{{"createdAt":"2026-01-01","engineVersion":"{}","profileId":"w","profileVersion":1,"market":{{"code":"CH","currency":"CHF"}},"channel":"pro",  "price":null}}"#, crate::storage::FIXTURE_ENGINE_VERSION);
        let q = a.create_quote(&id, &quote).unwrap();
        let c = a.sync_read("project", &id, false).unwrap().unwrap();
        for number in 1..3 {
            let n = b.changes_of("project", &id).unwrap();
            b.sync_write("project", &id, Some(&c.data), number, n, None).unwrap();
        }
        assert_eq!(b.get_quote(&q.id).unwrap().unwrap().quote_json, quote);
    }

    #[test]
    fn settings_are_followed_and_bad_items_refused() {
        let mut s = Store::open_in_memory().unwrap();
        s.sync_touch("settings").unwrap();
        assert!(item(&s, "settings", "main").changed);
        assert!(s.sync_touch("project").is_err());
        assert!(s.sync_write("project", "../x", Some(&json!({})), 1, 0, None).is_err());
        assert!(s.sync_write("project", "x", Some(&json!({ "projects": [] })), 1, 0, None).is_err());
        let bad = json!({ "projects": [{ "name": "x", "design": "{}", "created_at": "", "updated_at": "" }], "project_assets": [{ "sha256": "../../etc" }], "quotes": [] });
        assert!(s.sync_write("project", "x", Some(&bad), 1, 0, None).is_err());
        assert!(s.get_project("x").unwrap().is_none(), "nothing half written");
    }
}
