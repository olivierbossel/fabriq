//! Local storage of projects and quotes in one SQLite file (`timbr.db`, one per workspace: `workspaces.rs`).
//!
//! Designs and quotes travel as JSON text. A quote's JSON is stored exactly as received and never
//! changed: a trigger refuses every update, and quotes are only removed together with their project.
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, State};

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
    // 2: versioned company profile (immutable versions, one draft)
    "CREATE TABLE profile_versions (
       version INTEGER PRIMARY KEY,
       profile_id TEXT NOT NULL,
       name TEXT NOT NULL,
       published_at TEXT NOT NULL,
       note TEXT NOT NULL DEFAULT '',
       profile TEXT NOT NULL
     );
     CREATE TRIGGER profile_versions_immutable BEFORE UPDATE ON profile_versions
     BEGIN SELECT RAISE(ABORT, 'published profile versions cannot be changed'); END;
     CREATE TRIGGER profile_versions_kept BEFORE DELETE ON profile_versions
     BEGIN SELECT RAISE(ABORT, 'published profile versions cannot be deleted'); END;
     CREATE TABLE profile_draft (
       id INTEGER PRIMARY KEY CHECK (id = 1),
       based_on INTEGER NOT NULL,
       updated_at TEXT NOT NULL,
       profile TEXT NOT NULL
     );",
    // 3: library of past jobs, their documents (files on disk, by SHA-256) and embedding vectors
    "CREATE TABLE library_jobs (
       id TEXT PRIMARY KEY,
       title TEXT NOT NULL,
       customer TEXT NOT NULL DEFAULT '',
       job_date TEXT NOT NULL DEFAULT '',
       status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewed')),
       design TEXT,
       engine TEXT,
       actual_price REAL,
       actual_cost REAL,
       currency TEXT NOT NULL DEFAULT '',
       notes TEXT NOT NULL DEFAULT '',
       tags TEXT NOT NULL DEFAULT '[]',
       extraction TEXT,
       source_project_id TEXT,
       source_quote_id TEXT,
       created_at TEXT NOT NULL,
       updated_at TEXT NOT NULL
     );
     CREATE TABLE library_files (
       id TEXT PRIMARY KEY,
       job_id TEXT NOT NULL REFERENCES library_jobs(id) ON DELETE CASCADE,
       name TEXT NOT NULL,
       media_type TEXT NOT NULL,
       size INTEGER NOT NULL,
       sha256 TEXT NOT NULL UNIQUE,
       kind TEXT NOT NULL CHECK (kind IN ('quote', 'drawing', 'price_list', 'model', 'other')),
       text TEXT,
       created_at TEXT NOT NULL
     );
     CREATE INDEX library_files_job ON library_files(job_id);
     CREATE TABLE library_embeddings (
       job_id TEXT NOT NULL REFERENCES library_jobs(id) ON DELETE CASCADE,
       model TEXT NOT NULL,
       dims INTEGER NOT NULL,
       vector BLOB NOT NULL,
       text_hash TEXT NOT NULL,
       PRIMARY KEY (job_id, model)
     );",
    // 4: calibration runs (immutable; the user may delete them)
    "CREATE TABLE calibration_runs (
       id TEXT PRIMARY KEY,
       created_at TEXT NOT NULL,
       profile_source TEXT NOT NULL CHECK (profile_source IN ('published', 'draft')),
       profile_version INTEGER NOT NULL,
       engine_version TEXT NOT NULL,
       job_count INTEGER NOT NULL,
       run TEXT NOT NULL
     );
     CREATE TRIGGER calibration_runs_immutable BEFORE UPDATE ON calibration_runs
     BEGIN SELECT RAISE(ABORT, 'calibration runs cannot be changed'); END;",
    // 5: project files (.timbr): the file a project is saved to, its thumbnail and the file's modification time as last
    // read or written; the project's assets (bytes on disk by SHA-256); the recent files
    "ALTER TABLE projects ADD COLUMN file_path TEXT;
     ALTER TABLE projects ADD COLUMN thumbnail TEXT;
     ALTER TABLE projects ADD COLUMN modified TEXT;
     CREATE UNIQUE INDEX projects_file_path ON projects(file_path) WHERE file_path IS NOT NULL;
     CREATE TABLE project_assets (
       project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
       sha256 TEXT NOT NULL,
       name TEXT NOT NULL,
       media_type TEXT NOT NULL,
       size INTEGER NOT NULL,
       role TEXT NOT NULL CHECK (role IN ('source', 'texture', 'render', 'other')),
       added_at TEXT NOT NULL,
       PRIMARY KEY (project_id, sha256)
     );
     CREATE INDEX project_assets_sha ON project_assets(sha256);
     CREATE TABLE recent_files (path TEXT PRIMARY KEY, name TEXT NOT NULL, opened_at TEXT NOT NULL);",
    // 6: the presentation scene of a project (room, light, camera, render settings and the records of its renders), as
    // JSON; NULL until Present mode is first used
    "ALTER TABLE projects ADD COLUMN scene TEXT;",
    // 7: texture library: the texture records (JSON written and validated by the interface), their thumbnails, and the
    // map files each one uses (bytes on disk by SHA-256, shared between textures)
    "CREATE TABLE textures (
       id TEXT PRIMARY KEY,
       name TEXT NOT NULL,
       texture TEXT NOT NULL,
       thumbnail TEXT,
       created_at TEXT NOT NULL,
       updated_at TEXT NOT NULL
     );
     CREATE TABLE texture_maps (
       texture_id TEXT NOT NULL REFERENCES textures(id) ON DELETE CASCADE,
       sha256 TEXT NOT NULL,
       PRIMARY KEY (texture_id, sha256)
     );
     CREATE INDEX texture_maps_sha ON texture_maps(sha256);",
    // 8: the meuble a project asset belongs to (a source drawing per meuble); NULL for assets of the whole project and
    // for every asset stored before projects had several meubles
    "ALTER TABLE project_assets ADD COLUMN meuble_id TEXT;",
    // 9: several profiles on a computer (`profiles.rs`). Every version and the draft kept so far become those of the
    // first one. Versions keep one numbering over all profiles, since quotes and calibration runs name them by it. A
    // project remembers the profile it was made with (JSON: id, name, version).
    "CREATE TABLE profiles (
       id TEXT PRIMARY KEY,
       name TEXT NOT NULL,
       created_at TEXT NOT NULL,
       active INTEGER NOT NULL DEFAULT 0,
       removed INTEGER NOT NULL DEFAULT 0,
       settings TEXT NOT NULL DEFAULT '{}',
       shared TEXT
     );
     CREATE UNIQUE INDEX profiles_active ON profiles(active) WHERE active = 1;
     INSERT INTO profiles (id, name, created_at, active) VALUES (
       lower(hex(randomblob(8))), COALESCE((SELECT name FROM profile_versions ORDER BY version DESC LIMIT 1), ''), strftime('%Y-%m-%dT%H:%M:%fZ','now'), 1);
     DROP TRIGGER profile_versions_immutable;
     ALTER TABLE profile_versions ADD COLUMN slot TEXT NOT NULL DEFAULT '';
     UPDATE profile_versions SET slot = (SELECT id FROM profiles);
     CREATE TRIGGER profile_versions_immutable BEFORE UPDATE ON profile_versions
     BEGIN SELECT RAISE(ABORT, 'published profile versions cannot be changed'); END;
     CREATE INDEX profile_versions_slot ON profile_versions(slot, version);
     ALTER TABLE profile_draft RENAME TO profile_draft_single;
     CREATE TABLE profile_draft (
       slot TEXT PRIMARY KEY REFERENCES profiles(id),
       based_on INTEGER NOT NULL,
       updated_at TEXT NOT NULL,
       profile TEXT NOT NULL
     );
     INSERT INTO profile_draft SELECT (SELECT id FROM profiles), based_on, updated_at, profile FROM profile_draft_single;
     DROP TABLE profile_draft_single;
     ALTER TABLE projects ADD COLUMN profile_link TEXT;",
    // 10: what is shared with the workspace's folder, and what changed since (`workspace_items.rs`)
    crate::workspace_items::MIGRATION,
    // 11: a project as last saved, while it has unsaved changes (`project_saved.rs`)
    crate::project_saved::MIGRATION,
    // 12: a project with a file of its own is outside the workspace. Until now any project could have one beside its
    // place in the workspace: that is where it stays, and the file is left as it is. `origin`: the project of a
    // workspace the file was saved from (JSON: id, workspace).
    "UPDATE projects SET file_path = NULL, modified = NULL;
     ALTER TABLE projects ADD COLUMN origin TEXT;",
];

#[cfg(test)]
static NEXT_TEST_DIR: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);

pub(crate) const NOW: &str = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
pub(crate) const NEW_ID: &str = "lower(hex(randomblob(16)))";

pub(crate) fn err<E: std::fmt::Display>(e: E) -> String {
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
    /// The `.timbr` file the project is saved to, when it is outside the workspace.
    pub file_path: Option<String>,
    /// The project of a workspace that file was saved from (JSON: id, workspace).
    pub origin_json: Option<String>,
    /// PNG data URL of the front elevation.
    pub thumbnail: Option<String>,
    /// The file's modification time (ms since the epoch) as last read or written.
    pub modified: Option<String>,
    /// The presentation scene as JSON; None until Present mode is first used.
    pub scene_json: Option<String>,
    /// The profile the project was made with (JSON: id, name, version); None for projects from before profiles.
    pub profile_link_json: Option<String>,
    /// It has changes since it was last saved.
    pub unsaved: bool,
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
    pub file_path: Option<String>,
    pub thumbnail: Option<String>,
    /// The project has a file and it is not there (moved or deleted).
    pub file_missing: bool,
    /// It has changes since it was last saved.
    pub unsaved: bool,
}

/// An asset of a project (a source drawing for now), stored once per SHA-256.
#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectAsset {
    pub sha256: String,
    pub name: String,
    pub media_type: String,
    pub size: i64,
    pub role: String,
    pub added_at: String,
    /// The meuble a source drawing belongs to; None for the whole project.
    pub meuble_id: Option<String>,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RecentFile {
    pub path: String,
    pub name: String,
    pub opened_at: String,
    /// The file is not there any more.
    pub missing: bool,
}

pub const ASSET_ROLES: &[&str] = &["source", "texture", "render", "other"];
/// Entries kept in the recent files list.
pub const RECENT_FILES: i64 = 10;

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ProjectInput {
    pub name: String,
    #[serde(default)]
    pub customer: String,
    #[serde(default)]
    pub notes: String,
    pub design_json: String,
    /// The file of a project outside the workspace.
    #[serde(default)]
    pub file: Option<FileLink>,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FileLink {
    pub path: String,
    pub modified: Option<String>,
    /// When the project was created, as its file says: it tells later which project a file is.
    pub created_at: String,
    pub origin_json: Option<String>,
}

#[derive(Deserialize, Debug, Clone, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectPatch {
    pub name: Option<String>,
    pub customer: Option<String>,
    pub notes: Option<String>,
    pub design_json: Option<String>,
    /// A new thumbnail (PNG data URL); the stored one is kept when absent.
    pub thumbnail: Option<String>,
    /// A new presentation scene (JSON); the stored one is kept when absent.
    pub scene_json: Option<String>,
    /// The profile the project is made with (JSON); the stored one is kept when absent.
    pub profile_link_json: Option<String>,
    /// All of it is a change to save, also the customer and the notes, which are otherwise saved at once.
    #[serde(default)]
    pub draft: bool,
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

/// A thumbnail is a PNG data URL, at most 2 MB.
/// A meuble id as the interface makes them: short, no path separator.
fn check_meuble_id(m: &str) -> Result<(), String> {
    if m.len() > 64 || m.contains('/') || m.contains('\\') {
        return Err(format!("invalid meuble id {m}"));
    }
    Ok(())
}

fn check_thumbnail(t: &str) -> Result<String, String> {
    if !t.starts_with("data:image/png;base64,") || t.len() > 2 * 1024 * 1024 {
        return Err("a thumbnail must be a PNG data URL of at most 2 MB".into());
    }
    Ok(t.to_string())
}

pub(crate) fn check_json(json: &str, what: &str) -> Result<Value, String> {
    serde_json::from_str::<Value>(json).map_err(|e| format!("{what} is not JSON: {e}"))
}

/// The summary columns a quote must carry, read from its JSON.
/// created_at, market, currency, channel, gross, engine_version, profile_id, profile_version.
type QuoteColumns = (String, String, String, String, Option<f64>, String, String, i64);

fn quote_columns(q: &Value) -> Result<QuoteColumns, String> {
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
    pub(crate) conn: Connection,
    /// Where library documents are written (`<app data>/library`), one file per SHA-256.
    pub(crate) files_dir: PathBuf,
    /// Where project assets are written (`<app data>/assets`), one file per SHA-256.
    pub(crate) assets_dir: PathBuf,
}

impl Store {
    pub fn open(path: &Path) -> Result<Store, String> {
        crate::library::register_vector_functions();
        let conn = Connection::open(path).map_err(err)?;
        conn.pragma_update(None, "journal_mode", "WAL").map_err(err)?;
        let dir = path.parent().map(Path::to_path_buf).unwrap_or_default();
        Store::init(conn, dir.join("library"), dir.join("assets"))
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Store, String> {
        crate::library::register_vector_functions();
        let dir = std::env::temp_dir().join(format!("timbr-library-{}-{}", std::process::id(), NEXT_TEST_DIR.fetch_add(1, std::sync::atomic::Ordering::SeqCst)));
        Store::init(Connection::open_in_memory().map_err(err)?, dir.join("library"), dir.join("assets"))
    }

    fn init(conn: Connection, files_dir: PathBuf, assets_dir: PathBuf) -> Result<Store, String> {
        conn.pragma_update(None, "foreign_keys", "ON").map_err(err)?;
        let mut store = Store { conn, files_dir, assets_dir };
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
                "the database was written by a newer version of Fabriq (schema {current}, this version knows {known})"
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
                        (SELECT COUNT(*) FROM quotes q WHERE q.project_id = p.id), p.file_path, p.thumbnail,
                        EXISTS (SELECT 1 FROM project_saved v WHERE v.project_id = p.id)
                 FROM projects p ORDER BY p.updated_at DESC, p.rowid DESC",
            )
            .map_err(err)?;
        let rows = st
            .query_map([], |r| {
                let file_path: Option<String> = r.get(6)?;
                Ok(ProjectSummary {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    customer: r.get(2)?,
                    created_at: r.get(3)?,
                    updated_at: r.get(4)?,
                    quote_count: r.get(5)?,
                    file_missing: file_path.as_deref().is_some_and(|p| !Path::new(p).is_file()),
                    file_path,
                    thumbnail: r.get(7)?,
                    unsaved: r.get(8)?,
                })
            })
            .map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    fn project_where(&self, clause: &str, value: &str) -> Result<Option<Project>, String> {
        self.conn
            .query_row(
                &format!(
                    "SELECT id, name, customer, notes, design, created_at, updated_at, file_path, thumbnail, modified, scene, profile_link,
                            EXISTS (SELECT 1 FROM project_saved v WHERE v.project_id = projects.id), origin FROM projects WHERE {clause} = ?1"
                ),
                [value],
                |r| {
                    Ok(Project {
                        id: r.get(0)?,
                        name: r.get(1)?,
                        customer: r.get(2)?,
                        notes: r.get(3)?,
                        design_json: r.get(4)?,
                        created_at: r.get(5)?,
                        updated_at: r.get(6)?,
                        file_path: r.get(7)?,
                        thumbnail: r.get(8)?,
                        modified: r.get(9)?,
                        scene_json: r.get(10)?,
                        profile_link_json: r.get(11)?,
                        unsaved: r.get(12)?,
                        origin_json: r.get(13)?,
                    })
                },
            )
            .optional()
            .map_err(err)
    }

    pub fn get_project(&self, id: &str) -> Result<Option<Project>, String> {
        self.project_where("id", id)
    }

    /// The project saved to this file, if one is.
    pub fn find_project_by_file(&self, path: &str) -> Result<Option<Project>, String> {
        self.project_where("file_path", path)
    }

    pub(crate) fn require_project(&self, id: &str) -> Result<Project, String> {
        self.get_project(id)?.ok_or_else(|| format!("no project {id}"))
    }

    pub fn create_project(&mut self, input: &ProjectInput) -> Result<Project, String> {
        let name = check_name(&input.name)?;
        check_json(&input.design_json, "design")?;
        let file = input.file.as_ref();
        if let Some(f) = file {
            self.drop_file_of(&f.path, None)?;
        }
        let id: String = self
            .conn
            .query_row(
                &format!(
                    "INSERT INTO projects (id, name, customer, notes, design, created_at, updated_at, file_path, modified, origin)
                     VALUES ({NEW_ID}, ?1, ?2, ?3, ?4, COALESCE(?5, {NOW}), {NOW}, ?6, ?7, ?8) RETURNING id"
                ),
                params![name, input.customer.trim(), input.notes, input.design_json, file.map(|f| &f.created_at), file.map(|f| &f.path), file.and_then(|f| f.modified.as_ref()), file.and_then(|f| f.origin_json.as_ref())],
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
        if let Some(t) = &patch.thumbnail {
            p.thumbnail = Some(check_thumbnail(t)?);
        }
        if let Some(sc) = &patch.scene_json {
            check_json(sc, "scene")?;
            p.scene_json = Some(sc.clone());
        }
        if let Some(l) = &patch.profile_link_json {
            check_json(l, "profile link")?;
            p.profile_link_json = Some(l.clone());
        }
        // The profile a project was opened with is not a change of the project: the list keeps its order.
        let changed = ProjectPatch { profile_link_json: None, ..patch.clone() } != ProjectPatch::default() || patch.profile_link_json.is_none();
        let updated = if changed { NOW } else { "updated_at" };
        let draft = patch.draft || patch.design_json.is_some() || patch.scene_json.is_some();
        if draft {
            self.keep_saved(id)?;
        }
        self.conn
            .execute(
                &format!(
                    "UPDATE projects SET name = ?2, customer = ?3, notes = ?4, design = ?5, thumbnail = ?6, scene = ?7, profile_link = ?8, updated_at = {updated} WHERE id = ?1"
                ),
                params![id, p.name, p.customer, p.notes, p.design_json, p.thumbnail, p.scene_json, p.profile_link_json],
            )
            .map_err(err)?;
        if !patch.draft && (patch.name.is_some() || patch.customer.is_some() || patch.notes.is_some()) {
            self.save_details(id, patch)?;
        }
        if draft {
            self.settle_saved(id)?;
        }
        self.require_project(id)
    }

    /// Links the project to a file (or unlinks it with `None`), with the file's modification time.
    /// A file has one project: another one that had it was a copy of what the file was, and goes.
    pub fn link_project_file(&mut self, id: &str, path: Option<&str>, modified: Option<&str>) -> Result<Project, String> {
        self.require_project(id)?;
        if let Some(path) = path {
            self.drop_file_of(path, Some(id))?;
        }
        self.conn.execute("UPDATE projects SET file_path = ?2, modified = ?3 WHERE id = ?1", params![id, path, path.and(modified)]).map_err(err)?;
        self.require_project(id)
    }

    fn drop_file_of(&mut self, path: &str, but: Option<&str>) -> Result<(), String> {
        match self.find_project_by_file(path)? {
            Some(p) if Some(p.id.as_str()) != but => self.delete_project(&p.id).map(|_| ()),
            _ => Ok(()),
        }
    }

    /// A project outside the workspace becomes one of it; its file stays where it is, as a copy. `as_new`: it is not
    /// the project the file was made from any more, and is dated from now.
    pub fn project_to_workspace(&mut self, id: &str, as_new: bool) -> Result<Project, String> {
        self.require_project(id)?;
        let created = if as_new { NOW } else { "created_at" };
        self.conn.execute(&format!("UPDATE projects SET file_path = NULL, modified = NULL, origin = NULL, created_at = {created} WHERE id = ?1"), [id]).map_err(err)?;
        self.require_project(id)
    }

    /// Removes the project, its quotes and its assets (bytes no other project uses). Returns false when there was no
    /// such project. A project file is never touched.
    pub fn delete_project(&mut self, id: &str) -> Result<bool, String> {
        let mut hashes: Vec<String> = self.list_assets(id)?.into_iter().map(|a| a.sha256).collect();
        hashes.extend(self.sync_read("project", id, false)?.map(|c| c.files).unwrap_or_default());
        let removed = self.conn.execute("DELETE FROM projects WHERE id = ?1", [id]).map_err(err)? > 0;
        for h in hashes {
            self.drop_asset_bytes_if_unused(&h)?;
        }
        Ok(removed)
    }

    /// Copies customer, notes, design, thumbnail and assets under a new name; the copy starts without quotes and
    /// without a file.
    pub fn duplicate_project(&mut self, id: &str, name: &str) -> Result<Project, String> {
        let name = check_name(name)?;
        let tx = self.conn.transaction().map_err(err)?;
        let new_id: Option<String> = tx
            .query_row(
                &format!(
                    "INSERT INTO projects (id, name, customer, notes, design, thumbnail, scene, profile_link, created_at, updated_at)
                     SELECT {NEW_ID}, ?2, customer, notes, design, thumbnail, scene, profile_link, {NOW}, {NOW} FROM projects WHERE id = ?1
                     RETURNING id"
                ),
                params![id, name],
                |r| r.get(0),
            )
            .optional()
            .map_err(err)?;
        let new_id = new_id.ok_or_else(|| format!("no project {id}"))?;
        tx.execute(
            "INSERT INTO project_assets (project_id, sha256, name, media_type, size, role, added_at, meuble_id)
             SELECT ?2, sha256, name, media_type, size, role, added_at, meuble_id FROM project_assets WHERE project_id = ?1 ORDER BY added_at, rowid",
            params![id, new_id],
        )
        .map_err(err)?;
        tx.commit().map_err(err)?;
        self.require_project(&new_id)
    }

    /* Assets ----------------------------------------------------------------------------------------- */

    /// Keeps an asset for a project: the bytes once per SHA-256 under `<app data>/assets`, a row per project. Adding
    /// the same bytes again to the same project keeps the first row (and gives it the meuble when it had none).
    pub fn add_asset(&mut self, project_id: &str, name: &str, media_type: &str, role: &str, bytes: &[u8], meuble_id: Option<&str>) -> Result<ProjectAsset, String> {
        let meuble_id = meuble_id.map(str::trim).filter(|m| !m.is_empty());
        if let Some(m) = meuble_id {
            check_meuble_id(m)?;
        }
        if !ASSET_ROLES.contains(&role) {
            return Err(format!("unknown asset role {role}"));
        }
        let name = name.trim();
        if media_type.trim().is_empty() {
            return Err("an asset needs a media type".into());
        }
        self.require_project(project_id)?;
        let hash = crate::library::sha256_hex(bytes);
        std::fs::create_dir_all(&self.assets_dir).map_err(err)?;
        let path = self.assets_dir.join(&hash);
        if !path.exists() {
            // Written under a temporary name first, so a crash never leaves a partial file under the hash.
            let tmp = self.assets_dir.join(format!("{hash}.part"));
            std::fs::write(&tmp, bytes).map_err(err)?;
            std::fs::rename(&tmp, &path).map_err(err)?;
        }
        self.keep_saved(project_id)?;
        self.conn
            .execute(
                &format!(
                    "INSERT OR IGNORE INTO project_assets (project_id, sha256, name, media_type, size, role, added_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, {NOW})"
                ),
                params![project_id, hash, name, media_type.trim(), bytes.len() as i64, role],
            )
            .map_err(err)?;
        if let Some(m) = meuble_id {
            self.conn
                .execute(
                    "UPDATE project_assets SET meuble_id = ?3 WHERE project_id = ?1 AND sha256 = ?2 AND meuble_id IS NULL",
                    params![project_id, hash, m],
                )
                .map_err(err)?;
        }
        self.settle_saved(project_id)?;
        self.list_assets(project_id)?
            .into_iter()
            .find(|a| a.sha256 == hash)
            .ok_or_else(|| "the asset was not stored".to_string())
    }

    /// The project's assets, oldest first.
    pub fn list_assets(&self, project_id: &str) -> Result<Vec<ProjectAsset>, String> {
        let mut st = self
            .conn
            .prepare(
                "SELECT sha256, name, media_type, size, role, added_at, meuble_id FROM project_assets WHERE project_id = ?1
                 ORDER BY added_at, rowid",
            )
            .map_err(err)?;
        let rows = st
            .query_map([project_id], |r| {
                Ok(ProjectAsset { sha256: r.get(0)?, name: r.get(1)?, media_type: r.get(2)?, size: r.get(3)?, role: r.get(4)?, added_at: r.get(5)?, meuble_id: r.get(6)? })
            })
            .map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    /// Links one of the project's assets to a meuble, or to the whole project with None. False when there is no such asset.
    pub fn set_asset_meuble(&mut self, project_id: &str, sha256: &str, meuble_id: Option<&str>) -> Result<bool, String> {
        let meuble_id = meuble_id.map(str::trim).filter(|m| !m.is_empty());
        if let Some(m) = meuble_id {
            check_meuble_id(m)?;
        }
        self.keep_saved(project_id)?;
        let n = self
            .conn
            .execute("UPDATE project_assets SET meuble_id = ?3 WHERE project_id = ?1 AND sha256 = ?2", params![project_id, sha256, meuble_id])
            .map_err(err)?;
        self.settle_saved(project_id)?;
        Ok(n > 0)
    }

    /// The bytes of one of the project's assets.
    pub fn read_asset(&self, project_id: &str, sha256: &str) -> Result<Vec<u8>, String> {
        let known: Option<i64> = self
            .conn
            .query_row("SELECT 1 FROM project_assets WHERE project_id = ?1 AND sha256 = ?2", params![project_id, sha256], |r| r.get(0))
            .optional()
            .map_err(err)?;
        if known.is_none() {
            return Err(format!("no asset {sha256} in project {project_id}"));
        }
        std::fs::read(self.assets_dir.join(sha256)).map_err(|e| format!("the asset's file cannot be read: {e}"))
    }

    /// Removes the project's asset; its bytes go when no other project uses them.
    pub fn remove_asset(&mut self, project_id: &str, sha256: &str) -> Result<bool, String> {
        self.keep_saved(project_id)?;
        let n = self
            .conn
            .execute("DELETE FROM project_assets WHERE project_id = ?1 AND sha256 = ?2", params![project_id, sha256])
            .map_err(err)?;
        self.settle_saved(project_id)?;
        self.drop_asset_bytes_if_unused(sha256)?;
        Ok(n > 0)
    }

    pub(crate) fn drop_asset_bytes_if_unused(&self, sha256: &str) -> Result<(), String> {
        let used: i64 = self
            .conn
            .query_row("SELECT (SELECT COUNT(*) FROM project_assets WHERE sha256 = ?1) + (SELECT COUNT(*) FROM project_saved WHERE instr(data, ?1) > 0)", [sha256], |r| r.get(0))
            .map_err(err)?;
        if used == 0 {
            let _ = std::fs::remove_file(self.assets_dir.join(sha256));
        }
        Ok(())
    }

    /* Recent files ----------------------------------------------------------------------------------- */

    /// Puts the file first in the recent files, keeping the last `RECENT_FILES`.
    pub fn add_recent_file(&mut self, path: &str, name: &str) -> Result<(), String> {
        // Removed and inserted again, so that the newest has the highest rowid (timestamps can tie).
        let tx = self.conn.transaction().map_err(err)?;
        tx.execute("DELETE FROM recent_files WHERE path = ?1", [path]).map_err(err)?;
        tx.execute(&format!("INSERT INTO recent_files (path, name, opened_at) VALUES (?1, ?2, {NOW})"), params![path, name.trim()])
            .map_err(err)?;
        tx.execute("DELETE FROM recent_files WHERE path NOT IN (SELECT path FROM recent_files ORDER BY rowid DESC LIMIT ?1)", [RECENT_FILES])
            .map_err(err)?;
        tx.commit().map_err(err)
    }

    pub fn list_recent_files(&self) -> Result<Vec<RecentFile>, String> {
        let mut st = self
            .conn
            .prepare("SELECT path, name, opened_at FROM recent_files ORDER BY rowid DESC")
            .map_err(err)?;
        let rows = st
            .query_map([], |r| {
                let path: String = r.get(0)?;
                Ok(RecentFile { missing: !Path::new(&path).is_file(), path, name: r.get(1)?, opened_at: r.get(2)? })
            })
            .map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    pub fn remove_recent_file(&mut self, path: &str) -> Result<(), String> {
        self.conn.execute("DELETE FROM recent_files WHERE path = ?1", [path]).map_err(err)?;
        Ok(())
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

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProfileVersionSummary {
    pub version: i64,
    pub profile_id: String,
    pub name: String,
    pub published_at: String,
    pub note: String,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProfileVersion {
    #[serde(flatten)]
    pub summary: ProfileVersionSummary,
    pub profile_json: String,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProfileDraft {
    pub based_on: i64,
    pub updated_at: String,
    pub profile_json: String,
}

/// The profile's id and name; the rest of the schema is the engine's to check.
fn profile_identity(json: &str) -> Result<(Value, String, String), String> {
    let v = check_json(json, "profile")?;
    if !v.is_object() {
        return Err("profile is not an object".into());
    }
    let s = |k: &str| v.get(k).and_then(Value::as_str).map(str::to_string).ok_or_else(|| format!("not a profile: missing /{k}"));
    let (id, name) = (s("id")?, s("name")?);
    Ok((v, id, name))
}

/// The profile in use.
pub(crate) fn active_slot(conn: &Connection) -> Result<String, String> {
    conn.query_row("SELECT id FROM profiles WHERE active = 1", [], |r| r.get(0)).map_err(err)
}

const VERSION_COLS: &str = "version, profile_id, name, published_at, note";

fn version_summary(r: &rusqlite::Row) -> rusqlite::Result<ProfileVersionSummary> {
    Ok(ProfileVersionSummary { version: r.get(0)?, profile_id: r.get(1)?, name: r.get(2)?, published_at: r.get(3)?, note: r.get(4)? })
}

impl Store {
    /// The next version of a profile (`slot`), numbered over all of them.
    pub(crate) fn insert_version(tx: &rusqlite::Transaction, slot: &str, json: &str, note: &str) -> Result<i64, String> {
        let (mut v, id, name) = profile_identity(json)?;
        let version: i64 = tx
            .query_row("SELECT COALESCE(MAX(version), 0) + 1 FROM profile_versions", [], |r| r.get(0))
            .map_err(err)?;
        // The stored profile carries its own number, so the quotes priced with it state the same version.
        v["version"] = Value::from(version);
        tx.execute(
            &format!("INSERT INTO profile_versions (version, profile_id, name, published_at, note, profile, slot) VALUES (?1, ?2, ?3, {NOW}, ?4, ?5, ?6)"),
            params![version, id, name, note.trim(), v.to_string(), slot],
        )
        .map_err(err)?;
        Ok(version)
    }

    /// Stores the profile as version 1 when no version exists yet.
    pub fn seed_profile(&mut self, json: &str, note: &str) -> Result<Option<ProfileVersion>, String> {
        let tx = self.conn.transaction_with_behavior(TransactionBehavior::Immediate).map_err(err)?;
        let slot = active_slot(&tx)?;
        let count: i64 = tx.query_row("SELECT COUNT(*) FROM profile_versions", [], |r| r.get(0)).map_err(err)?;
        if count > 0 {
            return Ok(None);
        }
        let version = Store::insert_version(&tx, &slot, json, note)?;
        tx.execute("UPDATE profiles SET name = (SELECT name FROM profile_versions WHERE version = ?1) WHERE id = ?2 AND name = ''", params![version, slot]).map_err(err)?;
        tx.commit().map_err(err)?;
        self.get_profile_version(version)
    }

    /// The latest published version of the profile in use.
    pub fn current_profile(&self) -> Result<Option<ProfileVersion>, String> {
        self.latest_profile(&active_slot(&self.conn)?)
    }

    /// The latest version of a profile of this computer.
    pub fn latest_profile(&self, slot: &str) -> Result<Option<ProfileVersion>, String> {
        let latest: Option<i64> = self.conn.query_row("SELECT MAX(version) FROM profile_versions WHERE slot = ?1", [slot], |r| r.get(0)).map_err(err)?;
        match latest {
            Some(v) => self.get_profile_version(v),
            None => Ok(None),
        }
    }

    /// Published versions of the profile in use, newest first.
    pub fn list_profile_versions(&self) -> Result<Vec<ProfileVersionSummary>, String> {
        let mut st = self.conn.prepare(&format!("SELECT {VERSION_COLS} FROM profile_versions WHERE slot = ?1 ORDER BY version DESC")).map_err(err)?;
        let rows = st.query_map([active_slot(&self.conn)?], version_summary).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    pub fn get_profile_version(&self, version: i64) -> Result<Option<ProfileVersion>, String> {
        self.conn
            .query_row(&format!("SELECT {VERSION_COLS}, profile FROM profile_versions WHERE version = ?1"), [version], |r| {
                Ok(ProfileVersion { summary: version_summary(r)?, profile_json: r.get(5)? })
            })
            .optional()
            .map_err(err)
    }

    pub fn get_profile_draft(&self) -> Result<Option<ProfileDraft>, String> {
        self.profile_draft_of(&active_slot(&self.conn)?)
    }

    pub fn profile_draft_of(&self, slot: &str) -> Result<Option<ProfileDraft>, String> {
        self.conn
            .query_row("SELECT based_on, updated_at, profile FROM profile_draft WHERE slot = ?1", [slot], |r| {
                Ok(ProfileDraft { based_on: r.get(0)?, updated_at: r.get(1)?, profile_json: r.get(2)? })
            })
            .optional()
            .map_err(err)
    }

    /// Creates or replaces the draft. It may be invalid for the engine; it must be a JSON object.
    pub fn save_profile_draft(&mut self, json: &str, based_on: i64) -> Result<ProfileDraft, String> {
        let v = check_json(json, "profile")?;
        if !v.is_object() {
            return Err("profile is not an object".into());
        }
        self.conn
            .execute(
                &format!(
                    "INSERT INTO profile_draft (slot, based_on, updated_at, profile) VALUES (?3, ?1, {NOW}, ?2)
                     ON CONFLICT(slot) DO UPDATE SET based_on = excluded.based_on, updated_at = excluded.updated_at, profile = excluded.profile"
                ),
                params![based_on, json, active_slot(&self.conn)?],
            )
            .map_err(err)?;
        self.get_profile_draft()?.ok_or_else(|| "draft not stored".into())
    }

    pub fn discard_profile_draft(&mut self) -> Result<(), String> {
        self.conn.execute("DELETE FROM profile_draft WHERE slot = ?1", [active_slot(&self.conn)?]).map_err(err).map(|_| ())
    }

    /// Stores the profile as the next version and removes the draft, in one transaction.
    pub fn publish_profile(&mut self, json: &str, note: &str) -> Result<ProfileVersion, String> {
        let tx = self.conn.transaction_with_behavior(TransactionBehavior::Immediate).map_err(err)?;
        let slot = active_slot(&tx)?;
        let version = Store::insert_version(&tx, &slot, json, note)?;
        tx.execute("DELETE FROM profile_draft WHERE slot = ?1", [&slot]).map_err(err)?;
        tx.commit().map_err(err)?;
        self.get_profile_version(version)?.ok_or_else(|| "version not stored".into())
    }
}

/// The store, opened on first use so that an error reaches the interface instead of stopping the app.
#[derive(Default)]
pub struct Storage(Mutex<Option<Store>>);

impl Storage {
    /// Closes the database, then changes which workspace is open: nothing is read from the old one afterwards.
    pub(crate) fn close<T>(&self, then: impl FnOnce() -> Result<T, String>) -> Result<T, String> {
        let mut guard = self.0.lock().map_err(|_| "storage is unavailable".to_string())?;
        *guard = None;
        then()
    }
}

pub(crate) fn with<T>(app: &AppHandle, state: &State<Storage>, f: impl FnOnce(&mut Store) -> Result<T, String>) -> Result<T, String> {
    let mut guard = state.0.lock().map_err(|_| "storage is unavailable".to_string())?;
    if guard.is_none() {
        let dir = crate::workspaces::data_dir(app)?;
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
pub fn project_create(app: AppHandle, state: State<'_, Storage>, files: State<'_, crate::project_files::ProjectFiles>, input: ProjectInput) -> Result<Project, String> {
    if let Some(f) = &input.file {
        crate::project_files::may_write(&app, &state, &files, Path::new(&f.path))?;
    }
    with(&app, &state, |s| s.create_project(&input))
}

#[tauri::command(async)]
pub fn project_update(app: AppHandle, state: State<'_, Storage>, id: String, patch: ProjectPatch) -> Result<Project, String> {
    with(&app, &state, |s| s.update_project(&id, &patch))
}

#[tauri::command(async)]
pub fn project_to_workspace(app: AppHandle, state: State<'_, Storage>, id: String, as_new: bool) -> Result<Project, String> {
    with(&app, &state, |s| s.project_to_workspace(&id, as_new))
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

#[tauri::command(async)]
pub fn profile_seed(app: AppHandle, state: State<'_, Storage>, profile_json: String, note: String) -> Result<Option<ProfileVersion>, String> {
    with(&app, &state, |s| s.seed_profile(&profile_json, &note))
}

#[tauri::command(async)]
pub fn profile_current(app: AppHandle, state: State<'_, Storage>) -> Result<Option<ProfileVersion>, String> {
    with(&app, &state, |s| s.current_profile())
}

#[tauri::command(async)]
pub fn profile_versions(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<ProfileVersionSummary>, String> {
    with(&app, &state, |s| s.list_profile_versions())
}

#[tauri::command(async)]
pub fn profile_version_get(app: AppHandle, state: State<'_, Storage>, version: i64) -> Result<Option<ProfileVersion>, String> {
    with(&app, &state, |s| s.get_profile_version(version))
}

#[tauri::command(async)]
pub fn profile_draft_get(app: AppHandle, state: State<'_, Storage>) -> Result<Option<ProfileDraft>, String> {
    with(&app, &state, |s| s.get_profile_draft())
}

#[tauri::command(async)]
pub fn profile_draft_save(app: AppHandle, state: State<'_, Storage>, profile_json: String, based_on: i64) -> Result<ProfileDraft, String> {
    with(&app, &state, |s| s.save_profile_draft(&profile_json, based_on))
}

#[tauri::command(async)]
pub fn profile_draft_discard(app: AppHandle, state: State<'_, Storage>) -> Result<(), String> {
    with(&app, &state, |s| s.discard_profile_draft())
}

#[tauri::command(async)]
pub fn profile_publish(app: AppHandle, state: State<'_, Storage>, profile_json: String, note: String) -> Result<ProfileVersion, String> {
    with(&app, &state, |s| s.publish_profile(&profile_json, &note))
}

/// Engine version written into test fixtures. The store keeps the version as an opaque label and never interprets
/// it, so fixtures use a fixed label that does not follow (and never needs bumping with) the engine's real version.
#[cfg(test)]
pub(crate) const FIXTURE_ENGINE_VERSION: &str = "fixture-engine";

#[cfg(test)]
mod tests {
    use super::*;

    const DESIGN: &str = r#"{"schemaVersion":1,"cabinets":[{"id":"c1","width":800,"height":720,"depth":560,"columns":[{"sections":[{"kind":"open","shelves":1}]}]}]}"#;

    fn input(name: &str) -> ProjectInput {
        ProjectInput { name: name.into(), customer: "Muller".into(), notes: "".into(), design_json: DESIGN.into(), file: None }
    }

    /// A quote as the engine serialises it (fields trimmed to those the store reads, plus some payload).
    fn quote(created: &str, gross: Option<f64>) -> String {
        let price = match gross {
            Some(g) => format!(r#"{{"net":925.07,"vat":74.93,"gross":{g},"vatRate":0.081}}"#),
            None => "null".into(),
        };
        format!(
            r#"{{"createdAt":"{created}","engineVersion":"{FIXTURE_ENGINE_VERSION}","profileId":"sample-ch","profileVersion":3,"market":{{"code":"CH","currency":"CHF","vatRate":0.081}},"channel":"pro","coefficient":1.8,"design":{DESIGN},"parts":[{{"id":"P01","length":1812.5}}],"price":{price},"requiresReview":{}}}"#,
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
        assert_eq!((q1.engine_version.as_str(), q1.profile_id.as_str(), q1.profile_version), (FIXTURE_ENGINE_VERSION, "sample-ch", 3));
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
    fn scene_is_stored_kept_and_duplicated() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("Wall unit")).unwrap();
        assert_eq!(a.scene_json, None);
        let scene = r#"{"schemaVersion":1,"room":{"preset":"kitchen"}}"#;
        let a = s.update_project(&a.id, &ProjectPatch { scene_json: Some(scene.into()), ..Default::default() }).unwrap();
        assert_eq!(a.scene_json.as_deref(), Some(scene));
        // Another change keeps the scene.
        let a = s.update_project(&a.id, &ProjectPatch { name: Some("Wall".into()), ..Default::default() }).unwrap();
        assert_eq!(a.scene_json.as_deref(), Some(scene));
        assert!(s.update_project(&a.id, &ProjectPatch { scene_json: Some("{".into()), ..Default::default() }).is_err());
        let c = s.duplicate_project(&a.id, "Copy").unwrap();
        assert_eq!(c.scene_json.as_deref(), Some(scene));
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

    const PROFILE: &str = r#"{"id":"atelier-demo","name":"Atelier Demo","version":1,"boards":[{"id":"W1000-19","sheetPrice":78}]}"#;

    #[test]
    fn profile_seeded_once_as_version_1() {
        let mut s = Store::open_in_memory().unwrap();
        assert!(s.current_profile().unwrap().is_none());
        let v1 = s.seed_profile(PROFILE, "Sample").unwrap().unwrap();
        assert_eq!((v1.summary.version, v1.summary.profile_id.as_str(), v1.summary.name.as_str(), v1.summary.note.as_str()), (1, "atelier-demo", "Atelier Demo", "Sample"));
        assert!(v1.summary.published_at.ends_with('Z'));
        assert!(s.seed_profile(PROFILE, "Sample").unwrap().is_none());
        assert_eq!(s.list_profile_versions().unwrap().len(), 1);
    }

    #[test]
    fn publishing_numbers_versions_and_removes_the_draft() {
        let mut s = Store::open_in_memory().unwrap();
        s.seed_profile(PROFILE, "").unwrap();
        let edited = PROFILE.replace("78", "82");
        let d = s.save_profile_draft(&edited, 1).unwrap();
        assert_eq!((d.based_on, d.profile_json.as_str()), (1, edited.as_str()));
        let again = s.save_profile_draft(&edited.replace("82", "83"), 1).unwrap();
        assert!(again.profile_json.contains("83"), "the draft is replaced");
        let v2 = s.publish_profile(&again.profile_json, "  New sheet prices ").unwrap();
        assert_eq!((v2.summary.version, v2.summary.note.as_str()), (2, "New sheet prices"));
        let stored: Value = serde_json::from_str(&v2.profile_json).unwrap();
        assert_eq!(stored["version"], 2, "the stored profile carries its version");
        assert_eq!(stored["boards"][0]["sheetPrice"], 83);
        assert!(s.get_profile_draft().unwrap().is_none());
        assert_eq!(s.current_profile().unwrap().unwrap().summary.version, 2);
        assert_eq!(s.list_profile_versions().unwrap().iter().map(|v| v.version).collect::<Vec<_>>(), [2, 1]);
        let v1: Value = serde_json::from_str(&s.get_profile_version(1).unwrap().unwrap().profile_json).unwrap();
        assert_eq!(v1["boards"][0]["sheetPrice"], 78, "version 1 is unchanged");
    }

    #[test]
    fn profile_versions_cannot_be_changed_or_deleted() {
        let mut s = Store::open_in_memory().unwrap();
        s.seed_profile(PROFILE, "").unwrap();
        assert!(s.conn.execute("UPDATE profile_versions SET note = 'x'", []).unwrap_err().to_string().contains("cannot be changed"));
        assert!(s.conn.execute("DELETE FROM profile_versions", []).unwrap_err().to_string().contains("cannot be deleted"));
        assert_eq!(s.current_profile().unwrap().unwrap().summary.note, "");
    }

    #[test]
    fn profile_input_is_checked() {
        let mut s = Store::open_in_memory().unwrap();
        assert!(s.seed_profile("[]", "").is_err());
        assert!(s.seed_profile(r#"{"id":"a"}"#, "").unwrap_err().contains("/name"));
        assert!(s.save_profile_draft("not json", 1).is_err());
        assert!(s.publish_profile(r#"{"name":"x"}"#, "").unwrap_err().contains("/id"));
        assert!(s.list_profile_versions().unwrap().is_empty());
        // A draft may be invalid for the engine; it only has to be an object.
        assert!(s.save_profile_draft(r#"{"id":"a","boards":[{"sheetPrice":null}]}"#, 0).is_ok());
        s.discard_profile_draft().unwrap();
        assert!(s.get_profile_draft().unwrap().is_none());
    }

    #[test]
    fn version_8_profiles_are_kept() {
        let path = std::env::temp_dir().join(format!("timbr-test-v8-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&path);
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch("CREATE TABLE schema_version (version INTEGER NOT NULL); INSERT INTO schema_version VALUES (8);").unwrap();
            for m in &MIGRATIONS[..8] {
                conn.execute_batch(m).unwrap();
            }
            for (v, name) in [(1, "Sample"), (2, "Menuiserie Roth")] {
                conn.execute("INSERT INTO profile_versions VALUES (?1, 'roth', ?2, 't', '', ?3)", params![v, name, PROFILE]).unwrap();
            }
            conn.execute("INSERT INTO profile_draft VALUES (1, 2, 't', '{\"id\":\"roth\"}')", []).unwrap();
            conn.execute("INSERT INTO projects (id, name, design, created_at, updated_at, file_path, modified) VALUES ('p', 'Kept', '{}', 't', 't', '/docs/Kept.timbr', '1')", []).unwrap();
        }
        let mut s = Store::open(&path).unwrap();
        assert_eq!(s.current_profile().unwrap().unwrap().summary.version, 2);
        assert_eq!(s.list_profile_versions().unwrap().len(), 2);
        assert_eq!(s.get_profile_draft().unwrap().unwrap().based_on, 2);
        assert!(s.conn.execute("UPDATE profile_versions SET note = 'x'", []).is_err(), "versions are still immutable");
        assert_eq!(s.publish_profile(PROFILE, "").unwrap().summary.version, 3);
        let p = s.get_project("p").unwrap().unwrap();
        assert_eq!((p.profile_link_json, p.file_path, p.modified), (None, None, None), "a project with a file of its own is one of the workspace");
        assert!(s.sync_items().unwrap().iter().any(|i| i.id == "p" && i.changed));
        let link = r#"{"id":"a","name":"Roth","version":3}"#;
        let before = s.get_project("p").unwrap().unwrap().updated_at;
        let p = s.update_project("p", &ProjectPatch { profile_link_json: Some(link.into()), ..Default::default() }).unwrap();
        assert_eq!(p.updated_at, before, "opening a project with a profile is not a change of it");
        assert_eq!(s.duplicate_project("p", "Copy").unwrap().profile_link_json.as_deref(), Some(link));
        drop(s);
        for ext in ["", "-wal", "-shm"] {
            let _ = std::fs::remove_file(format!("{}{ext}", path.display()));
        }
    }

    #[test]
    fn version_1_database_gets_the_profile_tables() {
        let path = std::env::temp_dir().join(format!("timbr-test-v1-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&path);
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch("CREATE TABLE schema_version (version INTEGER NOT NULL); INSERT INTO schema_version VALUES (1);").unwrap();
            conn.execute_batch(MIGRATIONS[0]).unwrap();
            conn.execute("INSERT INTO projects VALUES ('p', 'Kept', '', '', '{}', 't', 't')", []).unwrap();
        }
        let mut s = Store::open(&path).unwrap();
        assert_eq!(s.schema_version().unwrap(), MIGRATIONS.len() as i64);
        assert_eq!(s.list_projects().unwrap()[0].name, "Kept");
        // Migration 5: projects from before project files have no file and no assets.
        let kept = s.get_project("p").unwrap().unwrap();
        assert_eq!((kept.file_path, kept.thumbnail, kept.modified), (None, None, None));
        assert!(!s.list_projects().unwrap()[0].file_missing);
        assert!(s.list_assets("p").unwrap().is_empty());
        assert!(s.seed_profile(PROFILE, "").unwrap().is_some());
        // Migration 3: the library is there too.
        assert!(s.list_jobs().unwrap().is_empty());
        drop(s);
        for ext in ["", "-wal", "-shm"] {
            let _ = std::fs::remove_file(format!("{}{ext}", path.display()));
        }
    }

    #[test]
    fn version_6_database_gets_the_texture_library() {
        let path = std::env::temp_dir().join(format!("timbr-test-v6-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&path);
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch("CREATE TABLE schema_version (version INTEGER NOT NULL); INSERT INTO schema_version VALUES (6);").unwrap();
            for m in &MIGRATIONS[..6] {
                conn.execute_batch(m).unwrap();
            }
            conn.execute("INSERT INTO projects (id, name, design, created_at, updated_at) VALUES ('p', 'Kept', '{}', 't', 't')", []).unwrap();
        }
        let s = Store::open(&path).unwrap();
        assert_eq!(s.schema_version().unwrap(), MIGRATIONS.len() as i64);
        assert_eq!(s.list_projects().unwrap()[0].name, "Kept");
        assert!(s.texture_list().unwrap().is_empty());
        drop(s);
        for ext in ["", "-wal", "-shm"] {
            let _ = std::fs::remove_file(format!("{}{ext}", path.display()));
        }
    }

    #[test]
    fn version_7_database_keeps_its_assets_without_a_meuble() {
        let path = std::env::temp_dir().join(format!("timbr-test-v7-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&path);
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch("CREATE TABLE schema_version (version INTEGER NOT NULL); INSERT INTO schema_version VALUES (7);").unwrap();
            for m in &MIGRATIONS[..7] {
                conn.execute_batch(m).unwrap();
            }
            conn.execute("INSERT INTO projects (id, name, design, created_at, updated_at) VALUES ('p', 'Kept', '{\"schemaVersion\":2}', 't', 't')", []).unwrap();
            conn.execute(
                "INSERT INTO project_assets (project_id, sha256, name, media_type, size, role, added_at) VALUES ('p', 'abc', 'plan.pdf', 'application/pdf', 3, 'source', 't')",
                [],
            )
            .unwrap();
        }
        let mut s = Store::open(&path).unwrap();
        assert_eq!(s.schema_version().unwrap(), MIGRATIONS.len() as i64);
        let assets = s.list_assets("p").unwrap();
        assert_eq!(assets.len(), 1);
        assert_eq!(assets[0].meuble_id, None, "an old asset belongs to the whole project");
        // The design is kept as stored: the interface migrates it when it reads it.
        assert_eq!(s.get_project("p").unwrap().unwrap().design_json, r#"{"schemaVersion":2}"#);
        assert!(s.set_asset_meuble("p", "abc", Some("m_1")).unwrap());
        assert_eq!(s.list_assets("p").unwrap()[0].meuble_id.as_deref(), Some("m_1"));
        assert!(!s.set_asset_meuble("p", "nope", Some("m_1")).unwrap());
        assert!(s.set_asset_meuble("p", "abc", Some("a/b")).is_err());
        assert!(s.set_asset_meuble("p", "abc", None).unwrap());
        assert_eq!(s.list_assets("p").unwrap()[0].meuble_id, None);
        drop(s);
        for ext in ["", "-wal", "-shm"] {
            let _ = std::fs::remove_file(format!("{}{ext}", path.display()));
        }
    }

    #[test]
    fn assets_keep_their_meuble_and_get_one_when_they_had_none() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("A")).unwrap();
        let x = s.add_asset(&a.id, "w.png", "image/png", "source", b"png-1", Some("m_ab12cd34")).unwrap();
        assert_eq!(x.meuble_id.as_deref(), Some("m_ab12cd34"));
        let y = s.add_asset(&a.id, "k.png", "image/png", "source", b"png-2", None).unwrap();
        assert_eq!(y.meuble_id, None);
        // The same bytes again for a meuble: the row gets it; a second meuble does not take it over.
        assert_eq!(s.add_asset(&a.id, "k.png", "image/png", "source", b"png-2", Some("m_k")).unwrap().meuble_id.as_deref(), Some("m_k"));
        assert_eq!(s.add_asset(&a.id, "k.png", "image/png", "source", b"png-2", Some("m_z")).unwrap().meuble_id.as_deref(), Some("m_k"));
        assert!(s.add_asset(&a.id, "bad.png", "image/png", "source", b"png-3", Some("a/b")).is_err());
        // A copy of the project keeps the links.
        let b = s.duplicate_project(&a.id, "B").unwrap();
        assert_eq!(s.list_assets(&b.id).unwrap(), s.list_assets(&a.id).unwrap());
    }
}
