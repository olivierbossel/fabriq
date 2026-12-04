//! Local storage of projects and quotes in one SQLite file (`timbr.db` in the app data directory).
//!
//! Designs and quotes travel as JSON text. A quote's JSON is stored exactly as received and never
//! changed: a trigger refuses every update, and quotes are only removed together with their project.
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::Path;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

/// Ordered schema migrations; the database records how many were applied.
const MIGRATIONS: &[&str] = &[
    // 1: projects, quotes, meta
    "CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
     CREATE TABLE projects (
       id TEXT PRIMARY KEY,
       name TEXT NOT NULL,
       customer TEXT NOT NULL DEFAULT '',
       notes TEXT NOT NULL DEFAULT '',
       design TEXT NOT NULL,
       created_at TEXT NOT NULL,
       updated_at TEXT NOT NULL
     );
     CREATE TABLE quotes (
       id TEXT PRIMARY KEY,
       project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
       number INTEGER NOT NULL,
       created_at TEXT NOT NULL,
       market TEXT NOT NULL,
       currency TEXT NOT NULL,
       channel TEXT NOT NULL,
       gross REAL,
       engine_version TEXT NOT NULL,
       profile_id TEXT NOT NULL,
       profile_version INTEGER NOT NULL,
       quote TEXT NOT NULL,
       UNIQUE (project_id, number)
     );
     CREATE INDEX quotes_project ON quotes(project_id);
     CREATE TRIGGER quotes_immutable BEFORE UPDATE ON quotes
     BEGIN SELECT RAISE(ABORT, 'stored quotes cannot be changed'); END;",
];

const NOW: &str = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const NEW_ID: &str = "lower(hex(randomblob(16)))";

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub customer: String,
    pub notes: String,
    pub design_json: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSummary {
    pub id: String,
    pub name: String,
    pub customer: String,
    pub created_at: String,
    pub updated_at: String,
    pub quote_count: i64,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ProjectInput {
    pub name: String,
    #[serde(default)]
    pub customer: String,
    #[serde(default)]
    pub notes: String,
    pub design_json: String,
}

#[derive(Deserialize, Debug, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProjectPatch {
    pub name: Option<String>,
    pub customer: Option<String>,
    pub notes: Option<String>,
    pub design_json: Option<String>,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct QuoteSummary {
    pub id: String,
    pub project_id: String,
    pub number: i64,
    pub created_at: String,
    pub market: String,
    pub currency: String,
    pub channel: String,
    /// Total including VAT; None when the quote has no price.
    pub gross: Option<f64>,
    pub engine_version: String,
    pub profile_id: String,
    pub profile_version: i64,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct StoredQuote {
    #[serde(flatten)]
    pub summary: QuoteSummary,
    /// The quote snapshot, exactly as it was stored.
    pub quote_json: String,
}

fn check_name(name: &str) -> Result<String, String> {
    let n = name.trim();
    if n.is_empty() {
        return Err("a project needs a name".into());
    }
    Ok(n.to_string())
}

fn check_json(json: &str, what: &str) -> Result<Value, String> {
    serde_json::from_str::<Value>(json).map_err(|e| format!("{what} is not JSON: {e}"))
}

/// The summary columns a quote must carry, read from its JSON.
fn quote_columns(q: &Value) -> Result<(String, String, String, String, Option<f64>, String, String, i64), String> {
    let s = |ptr: &str| {
        q.pointer(ptr)
            .and_then(Value::as_str)
            .map(str::to_string)
            .ok_or_else(|| format!("not a quote: missing {ptr}"))
    };
    let gross = match q.get("price") {
        None => return Err("not a quote: missing /price".into()),
        Some(Value::Null) => None,
        Some(p) => Some(p.get("gross").and_then(Value::as_f64).ok_or("not a quote: missing /price/gross")?),
    };
    let profile_version = q
        .get("profileVersion")
        .and_then(|v| v.as_i64().or_else(|| v.as_f64().filter(|f| f.fract() == 0.0).map(|f| f as i64)))
        .ok_or("not a quote: missing /profileVersion")?;
    Ok((
        s("/createdAt")?,
        s("/market/code")?,
        s("/market/currency")?,
        s("/channel")?,
        gross,
        s("/engineVersion")?,
        s("/profileId")?,
        profile_version,
    ))
}

const QUOTE_COLS: &str =
    "id, project_id, number, created_at, market, currency, channel, gross, engine_version, profile_id, profile_version";

fn quote_summary(r: &rusqlite::Row) -> rusqlite::Result<QuoteSummary> {
    Ok(QuoteSummary {
        id: r.get(0)?,
        project_id: r.get(1)?,
        number: r.get(2)?,
        created_at: r.get(3)?,
        market: r.get(4)?,
        currency: r.get(5)?,
        channel: r.get(6)?,
        gross: r.get(7)?,
        engine_version: r.get(8)?,
        profile_id: r.get(9)?,
        profile_version: r.get(10)?,
    })
}

pub struct Store {
    conn: Connection,
}

impl Store {
    pub fn open(path: &Path) -> Result<Store, String> {
        let conn = Connection::open(path).map_err(err)?;
        conn.pragma_update(None, "journal_mode", "WAL").map_err(err)?;
        Store::init(conn)
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Store, String> {
        Store::init(Connection::open_in_memory().map_err(err)?)
    }

    fn init(conn: Connection) -> Result<Store, String> {
        conn.pragma_update(None, "foreign_keys", "ON").map_err(err)?;
        let mut store = Store { conn };
        store.migrate()?;
        Ok(store)
    }

    pub fn schema_version(&self) -> Result<i64, String> {
        self.conn
            .query_row("SELECT version FROM schema_version", [], |r| r.get(0))
            .optional()
            .map(|v| v.unwrap_or(0))
            .map_err(err)
    }

    /// Applies pending migrations in one transaction. A newer database is refused, untouched.
    fn migrate(&mut self) -> Result<(), String> {
        self.conn
            .execute_batch("CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)")
            .map_err(err)?;
        let current = self.schema_version()?;
        let known = MIGRATIONS.len() as i64;
        if current > known {
            return Err(format!(
                "the database was written by a newer version of timbr (schema {current}, this version knows {known})"
            ));
        }
        if current == known {
            return Ok(());
        }
        let tx = self.conn.transaction().map_err(err)?;
        for m in &MIGRATIONS[current as usize..] {
            tx.execute_batch(m).map_err(err)?;
        }
        tx.execute("DELETE FROM schema_version", []).map_err(err)?;
        tx.execute("INSERT INTO schema_version (version) VALUES (?1)", [known]).map_err(err)?;
        tx.commit().map_err(err)
    }

    pub fn list_projects(&self) -> Result<Vec<ProjectSummary>, String> {
        let mut st = self
            .conn
            .prepare(
                "SELECT p.id, p.name, p.customer, p.created_at, p.updated_at,
                        (SELECT COUNT(*) FROM quotes q WHERE q.project_id = p.id)
                 FROM projects p ORDER BY p.updated_at DESC, p.rowid DESC",
            )
            .map_err(err)?;
        let rows = st
            .query_map([], |r| {
                Ok(ProjectSummary {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    customer: r.get(2)?,
                    created_at: r.get(3)?,
                    updated_at: r.get(4)?,
                    quote_count: r.get(5)?,
                })
            })
            .map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    pub fn get_project(&self, id: &str) -> Result<Option<Project>, String> {
        self.conn
            .query_row(
                "SELECT id, name, customer, notes, design, created_at, updated_at FROM projects WHERE id = ?1",
                [id],
                |r| {
                    Ok(Project {
                        id: r.get(0)?,
                        name: r.get(1)?,
                        customer: r.get(2)?,
                        notes: r.get(3)?,
                        design_json: r.get(4)?,
                        created_at: r.get(5)?,
                        updated_at: r.get(6)?,
                    })
                },
            )
            .optional()
            .map_err(err)
    }

    fn require_project(&self, id: &str) -> Result<Project, String> {
        self.get_project(id)?.ok_or_else(|| format!("no project {id}"))
    }

    pub fn create_project(&mut self, input: &ProjectInput) -> Result<Project, String> {
        let name = check_name(&input.name)?;
        check_json(&input.design_json, "design")?;
        let id: String = self
            .conn
            .query_row(
                &format!(
                    "INSERT INTO projects (id, name, customer, notes, design, created_at, updated_at)
                     VALUES ({NEW_ID}, ?1, ?2, ?3, ?4, {NOW}, {NOW}) RETURNING id"
                ),
                params![name, input.customer.trim(), input.notes, input.design_json],
                |r| r.get(0),
            )
            .map_err(err)?;
        self.require_project(&id)
    }

    pub fn update_project(&mut self, id: &str, patch: &ProjectPatch) -> Result<Project, String> {
        let mut p = self.require_project(id)?;
        if let Some(n) = &patch.name {
            p.name = check_name(n)?;
        }
        if let Some(c) = &patch.customer {
            p.customer = c.trim().to_string();
        }
        if let Some(n) = &patch.notes {
            p.notes = n.clone();
        }
        if let Some(d) = &patch.design_json {
            check_json(d, "design")?;
            p.design_json = d.clone();
        }
        self.conn
            .execute(
                &format!(
                    "UPDATE projects SET name = ?2, customer = ?3, notes = ?4, design = ?5, updated_at = {NOW} WHERE id = ?1"
                ),
                params![id, p.name, p.customer, p.notes, p.design_json],
            )
            .map_err(err)?;
        self.require_project(id)
    }

    /// Removes the project and its quotes. Returns false when there was no such project.
    pub fn delete_project(&mut self, id: &str) -> Result<bool, String> {
        Ok(self.conn.execute("DELETE FROM projects WHERE id = ?1", [id]).map_err(err)? > 0)
    }

    /// Copies customer, notes and design under a new name; the copy starts without quotes.
    pub fn duplicate_project(&mut self, id: &str, name: &str) -> Result<Project, String> {
        let name = check_name(name)?;
        let new_id: Option<String> = self
            .conn
            .query_row(
                &format!(
                    "INSERT INTO projects (id, name, customer, notes, design, created_at, updated_at)
                     SELECT {NEW_ID}, ?2, customer, notes, design, {NOW}, {NOW} FROM projects WHERE id = ?1
                     RETURNING id"
                ),
                params![id, name],
                |r| r.get(0),
            )
            .optional()
            .map_err(err)?;
        self.require_project(&new_id.ok_or_else(|| format!("no project {id}"))?)
    }

    /// Adds the project only if the store was never seeded, then marks it seeded.
    pub fn seed(&mut self, input: &ProjectInput) -> Result<Option<Project>, String> {
        let seeded: Option<String> = self
            .conn
            .query_row("SELECT value FROM meta WHERE key = 'seeded'", [], |r| r.get(0))
            .optional()
            .map_err(err)?;
        if seeded.is_some() {
            return Ok(None);
        }
        let p = self.create_project(input)?;
        self.conn
            .execute("INSERT INTO meta (key, value) VALUES ('seeded', ?1)", [&p.created_at])
            .map_err(err)?;
        Ok(Some(p))
    }

    /// Stores the quote JSON unchanged with the next number of its project.
    pub fn create_quote(&mut self, project_id: &str, quote_json: &str) -> Result<QuoteSummary, String> {
        let q = check_json(quote_json, "quote")?;
        let (created_at, market, currency, channel, gross, engine_version, profile_id, profile_version) = quote_columns(&q)?;
        let tx = self.conn.transaction_with_behavior(TransactionBehavior::Immediate).map_err(err)?;
        let exists: Option<i64> = tx
            .query_row("SELECT 1 FROM projects WHERE id = ?1", [project_id], |r| r.get(0))
            .optional()
            .map_err(err)?;
        if exists.is_none() {
            return Err(format!("no project {project_id}"));
        }
        let id: String = tx
            .query_row(
                &format!(
                    "INSERT INTO quotes (id, project_id, number, created_at, market, currency, channel, gross,
                                         engine_version, profile_id, profile_version, quote)
                     VALUES ({NEW_ID}, ?1, (SELECT COALESCE(MAX(number), 0) + 1 FROM quotes WHERE project_id = ?1),
                             ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
                     RETURNING id"
                ),
                params![project_id, created_at, market, currency, channel, gross, engine_version, profile_id, profile_version, quote_json],
                |r| r.get(0),
            )
            .map_err(err)?;
        tx.commit().map_err(err)?;
        Ok(self.get_quote(&id)?.ok_or("quote not stored")?.summary)
    }

    /// The project's quotes, newest first.
    pub fn list_quotes(&self, project_id: &str) -> Result<Vec<QuoteSummary>, String> {
        let mut st = self
            .conn
            .prepare(&format!("SELECT {QUOTE_COLS} FROM quotes WHERE project_id = ?1 ORDER BY number DESC"))
            .map_err(err)?;
        let rows = st.query_map([project_id], quote_summary).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    pub fn get_quote(&self, id: &str) -> Result<Option<StoredQuote>, String> {
        self.conn
            .query_row(&format!("SELECT {QUOTE_COLS}, quote FROM quotes WHERE id = ?1"), [id], |r| {
                Ok(StoredQuote { summary: quote_summary(r)?, quote_json: r.get(11)? })
            })
            .optional()
            .map_err(err)
    }
}

/// The store, opened on first use so that an error reaches the interface instead of stopping the app.
#[derive(Default)]
pub struct Storage(Mutex<Option<Store>>);

fn with<T>(app: &AppHandle, state: &State<Storage>, f: impl FnOnce(&mut Store) -> Result<T, String>) -> Result<T, String> {
    let mut guard = state.0.lock().map_err(|_| "storage is unavailable".to_string())?;
    if guard.is_none() {
        let dir = app.path().app_data_dir().map_err(err)?;
        std::fs::create_dir_all(&dir).map_err(err)?;
        *guard = Some(Store::open(&dir.join("timbr.db"))?);
    }
    f(guard.as_mut().expect("store opened above"))
}

#[tauri::command(async)]
pub fn project_list(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<ProjectSummary>, String> {
    with(&app, &state, |s| s.list_projects())
}

#[tauri::command(async)]
pub fn project_get(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<Option<Project>, String> {
    with(&app, &state, |s| s.get_project(&id))
}

#[tauri::command(async)]
pub fn project_create(app: AppHandle, state: State<'_, Storage>, input: ProjectInput) -> Result<Project, String> {
    with(&app, &state, |s| s.create_project(&input))
}

#[tauri::command(async)]
pub fn project_update(app: AppHandle, state: State<'_, Storage>, id: String, patch: ProjectPatch) -> Result<Project, String> {
    with(&app, &state, |s| s.update_project(&id, &patch))
}

#[tauri::command(async)]
pub fn project_delete(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<bool, String> {
    with(&app, &state, |s| s.delete_project(&id))
}

#[tauri::command(async)]
pub fn project_duplicate(app: AppHandle, state: State<'_, Storage>, id: String, name: String) -> Result<Project, String> {
    with(&app, &state, |s| s.duplicate_project(&id, &name))
}

#[tauri::command(async)]
pub fn project_seed(app: AppHandle, state: State<'_, Storage>, input: ProjectInput) -> Result<Option<Project>, String> {
    with(&app, &state, |s| s.seed(&input))
}

#[tauri::command(async)]
pub fn quote_list(app: AppHandle, state: State<'_, Storage>, project_id: String) -> Result<Vec<QuoteSummary>, String> {
    with(&app, &state, |s| s.list_quotes(&project_id))
}

#[tauri::command(async)]
pub fn quote_get(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<Option<StoredQuote>, String> {
    with(&app, &state, |s| s.get_quote(&id))
}

#[tauri::command(async)]
pub fn quote_create(app: AppHandle, state: State<'_, Storage>, project_id: String, quote_json: String) -> Result<QuoteSummary, String> {
    with(&app, &state, |s| s.create_quote(&project_id, &quote_json))
}

#[cfg(test)]
mod tests {
    use super::*;

    const DESIGN: &str = r#"{"schemaVersion":1,"cabinets":[{"id":"c1","width":800,"height":720,"depth":560,"columns":[{"sections":[{"kind":"open","shelves":1}]}]}]}"#;

    fn input(name: &str) -> ProjectInput {
        ProjectInput { name: name.into(), customer: "Muller".into(), notes: "".into(), design_json: DESIGN.into() }
    }

    /// A quote as the engine serialises it (fields trimmed to those the store reads, plus some payload).
    fn quote(created: &str, gross: Option<f64>) -> String {
        let price = match gross {
            Some(g) => format!(r#"{{"net":925.07,"vat":74.93,"gross":{g},"vatRate":0.081}}"#),
            None => "null".into(),
        };
        format!(
            r#"{{"createdAt":"{created}","engineVersion":"0.1.0","profileId":"sample-ch","profileVersion":3,"market":{{"code":"CH","currency":"CHF","vatRate":0.081}},"channel":"pro","coefficient":1.8,"design":{DESIGN},"parts":[{{"id":"P01","length":1812.5}}],"price":{price},"requiresReview":{}}}"#,
            gross.is_none()
        )
    }

    #[test]
    fn new_database_gets_every_migration() {
        let path = std::env::temp_dir().join(format!("timbr-test-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&path);
        {
            let s = Store::open(&path).unwrap();
            assert_eq!(s.schema_version().unwrap(), MIGRATIONS.len() as i64);
        }
        assert!(path.exists());
        // Reopening applies nothing twice.
        let s = Store::open(&path).unwrap();
        assert_eq!(s.schema_version().unwrap(), MIGRATIONS.len() as i64);
        drop(s);
        for ext in ["", "-wal", "-shm"] {
            let _ = std::fs::remove_file(format!("{}{ext}", path.display()));
        }
    }

    #[test]
    fn newer_database_is_refused_untouched() {
        let mut s = Store::open_in_memory().unwrap();
        s.conn.execute("UPDATE schema_version SET version = 99", []).unwrap();
        assert!(s.migrate().unwrap_err().contains("newer version"));
        assert_eq!(s.schema_version().unwrap(), 99);
    }

    #[test]
    fn project_create_get_update_list() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("  Kitchen Muller ")).unwrap();
        assert_eq!(a.name, "Kitchen Muller");
        assert_eq!(a.design_json, DESIGN);
        assert_eq!(a.id.len(), 32);
        assert!(a.created_at.ends_with('Z'));
        let b = s.create_project(&input("Wardrobe")).unwrap();
        let list = s.list_projects().unwrap();
        assert_eq!(list.iter().map(|p| p.name.as_str()).collect::<Vec<_>>(), ["Wardrobe", "Kitchen Muller"]);

        std::thread::sleep(std::time::Duration::from_millis(3));
        let a2 = s
            .update_project(&a.id, &ProjectPatch { name: Some("Kitchen Müller".into()), notes: Some("2nd floor".into()), ..Default::default() })
            .unwrap();
        assert_eq!((a2.name.as_str(), a2.customer.as_str(), a2.notes.as_str()), ("Kitchen Müller", "Muller", "2nd floor"));
        assert_eq!(s.list_projects().unwrap()[0].id, a.id, "the changed project comes first");
        assert_eq!(s.get_project(&b.id).unwrap().unwrap().name, "Wardrobe");
        assert!(s.get_project("nope").unwrap().is_none());
    }

    #[test]
    fn project_input_is_checked() {
        let mut s = Store::open_in_memory().unwrap();
        assert!(s.create_project(&input("  ")).is_err());
        assert!(s.create_project(&ProjectInput { design_json: "{".into(), ..input("A") }).is_err());
        let a = s.create_project(&input("A")).unwrap();
        assert!(s.update_project(&a.id, &ProjectPatch { name: Some("".into()), ..Default::default() }).is_err());
        assert!(s.update_project("nope", &ProjectPatch::default()).is_err());
    }

    #[test]
    fn quotes_are_numbered_per_project_and_listed_newest_first() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("A")).unwrap();
        let b = s.create_project(&input("B")).unwrap();
        let q1 = s.create_quote(&a.id, &quote("2026-12-04T10:00:00.000Z", Some(1000.0))).unwrap();
        let q2 = s.create_quote(&a.id, &quote("2026-12-04T11:00:00.000Z", Some(1100.0))).unwrap();
        let qb = s.create_quote(&b.id, &quote("2026-12-04T12:00:00.000Z", None)).unwrap();
        assert_eq!((q1.number, q2.number, qb.number), (1, 2, 1));
        assert_eq!(q2.gross, Some(1100.0));
        assert_eq!(qb.gross, None);
        assert_eq!((q1.market.as_str(), q1.currency.as_str(), q1.channel.as_str()), ("CH", "CHF", "pro"));
        assert_eq!((q1.engine_version.as_str(), q1.profile_id.as_str(), q1.profile_version), ("0.1.0", "sample-ch", 3));
        assert_eq!(q1.created_at, "2026-12-04T10:00:00.000Z");
        let list = s.list_quotes(&a.id).unwrap();
        assert_eq!(list.iter().map(|q| q.number).collect::<Vec<_>>(), [2, 1]);
        assert_eq!(s.list_projects().unwrap().iter().find(|p| p.id == a.id).unwrap().quote_count, 2);
    }

    #[test]
    fn quote_json_is_returned_unchanged() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("A")).unwrap();
        // Key order and spacing that a JSON round trip would change.
        let json = quote("2026-12-04T10:00:00.000Z", Some(1000.0)).replace(",\"channel\"", ", \"channel\"");
        let q = s.create_quote(&a.id, &json).unwrap();
        assert_eq!(s.get_quote(&q.id).unwrap().unwrap().quote_json, json);
    }

    #[test]
    fn stored_quotes_cannot_be_updated() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("A")).unwrap();
        let q = s.create_quote(&a.id, &quote("2026-12-04T10:00:00.000Z", Some(1000.0))).unwrap();
        let e = s.conn.execute("UPDATE quotes SET gross = 1 WHERE id = ?1", [&q.id]).unwrap_err();
        assert!(e.to_string().contains("cannot be changed"));
        assert_eq!(s.get_quote(&q.id).unwrap().unwrap().summary.gross, Some(1000.0));
    }

    #[test]
    fn quote_is_checked() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("A")).unwrap();
        assert!(s.create_quote(&a.id, "{}").unwrap_err().contains("missing"));
        assert!(s.create_quote(&a.id, "not json").is_err());
        assert!(s.create_quote("nope", &quote("2026-12-04T10:00:00.000Z", None)).unwrap_err().contains("no project"));
    }

    #[test]
    fn duplicate_copies_the_project_without_quotes() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&ProjectInput { notes: "oak".into(), ..input("Wall unit") }).unwrap();
        s.create_quote(&a.id, &quote("2026-12-04T10:00:00.000Z", Some(1.0))).unwrap();
        s.create_quote(&a.id, &quote("2026-12-04T10:00:01.000Z", Some(1.0))).unwrap();
        let c = s.duplicate_project(&a.id, "Wall unit (copy)").unwrap();
        assert_ne!(c.id, a.id);
        assert_eq!((c.name.as_str(), c.customer.as_str(), c.notes.as_str(), c.design_json.as_str()), ("Wall unit (copy)", "Muller", "oak", DESIGN));
        assert!(s.list_quotes(&c.id).unwrap().is_empty());
        assert_eq!(s.create_quote(&c.id, &quote("2026-12-04T10:00:02.000Z", Some(1.0))).unwrap().number, 1);
        assert!(s.duplicate_project("nope", "x").is_err());
    }

    #[test]
    fn delete_removes_the_project_and_its_quotes() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("A")).unwrap();
        let b = s.create_project(&input("B")).unwrap();
        let q = s.create_quote(&a.id, &quote("2026-12-04T10:00:00.000Z", Some(1.0))).unwrap();
        s.create_quote(&b.id, &quote("2026-12-04T10:00:00.000Z", Some(1.0))).unwrap();
        assert!(s.delete_project(&a.id).unwrap());
        assert!(!s.delete_project(&a.id).unwrap());
        assert!(s.get_quote(&q.id).unwrap().is_none());
        assert_eq!(s.list_projects().unwrap().len(), 1);
        assert_eq!(s.list_quotes(&b.id).unwrap().len(), 1);
    }

    #[test]
    fn seed_only_once() {
        let mut s = Store::open_in_memory().unwrap();
        let p = s.seed(&input("Sample")).unwrap().unwrap();
        assert!(s.seed(&input("Sample")).unwrap().is_none());
        s.delete_project(&p.id).unwrap();
        assert!(s.seed(&input("Sample")).unwrap().is_none(), "an emptied store is not seeded again");
        assert!(s.list_projects().unwrap().is_empty());
    }
}
