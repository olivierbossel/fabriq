//! Library of past jobs: jobs, their documents and embedding vectors, in the same SQLite file as projects.
//!
//! Documents are stored on disk under `<app data>/library/<sha256>`; a file already in the library (same SHA-256)
//! is never stored twice. Vectors are BLOBs of little-endian f32, ranked with sqlite-vec's `vec_distance_cosine`
//! (feature `vec`, default) or with the same cosine computed in Rust.
use crate::storage::{check_json, err, with, Storage, Store, NEW_ID, NOW};
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, State};

/// Registers sqlite-vec for every connection opened afterwards (once per process).
pub fn register_vector_functions() {
    #[cfg(feature = "vec")]
    {
        static ONCE: std::sync::Once = std::sync::Once::new();
        ONCE.call_once(|| unsafe {
            // SAFETY: sqlite3_vec_init has the signature of an SQLite extension entry point; registering it is the
            // documented way to load sqlite-vec when it is compiled in.
            rusqlite::ffi::sqlite3_auto_extension(Some(std::mem::transmute::<*const (), unsafe extern "C" fn(
                *mut rusqlite::ffi::sqlite3,
                *mut *mut std::os::raw::c_char,
                *const rusqlite::ffi::sqlite3_api_routines,
            ) -> std::os::raw::c_int>(sqlite_vec::sqlite3_vec_init as *const ())));
        });
    }
}

const STATUSES: [&str; 2] = ["draft", "reviewed"];
const KINDS: [&str; 5] = ["quote", "drawing", "price_list", "model", "other"];
/// Extracted text kept per document; longer text is cut.
const MAX_TEXT: usize = 200_000;

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LibraryFile {
    pub id: String,
    pub job_id: String,
    pub name: String,
    pub media_type: String,
    pub size: i64,
    pub sha256: String,
    pub kind: String,
    pub has_text: bool,
    pub created_at: String,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Job {
    pub id: String,
    pub title: String,
    pub customer: String,
    pub date: String,
    pub status: String,
    pub design_json: Option<String>,
    pub engine_json: Option<String>,
    pub actual_price: Option<f64>,
    pub actual_cost: Option<f64>,
    pub currency: String,
    pub notes: String,
    pub tags: Vec<String>,
    pub extraction_json: Option<String>,
    pub source_project_id: Option<String>,
    pub source_quote_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub files: Vec<LibraryFile>,
}

/// Every editable field of a job; an update replaces them all.
#[derive(Deserialize, Debug, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct JobInput {
    pub title: String,
    #[serde(default)]
    pub customer: String,
    #[serde(default)]
    pub date: String,
    #[serde(default = "draft")]
    pub status: String,
    pub design_json: Option<String>,
    pub engine_json: Option<String>,
    pub actual_price: Option<f64>,
    pub actual_cost: Option<f64>,
    #[serde(default)]
    pub currency: String,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub tags: Vec<String>,
    pub extraction_json: Option<String>,
    pub source_project_id: Option<String>,
    pub source_quote_id: Option<String>,
}

fn draft() -> String {
    "draft".into()
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Duplicate {
    pub job_id: String,
    pub job_title: String,
    pub file_id: String,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum FileAdded {
    File(LibraryFile),
    Duplicate(Duplicate),
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddingHash {
    pub job_id: String,
    pub text_hash: String,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct VectorHit {
    pub job_id: String,
    /// Cosine distance: 0 = same direction, 1 = unrelated, 2 = opposite.
    pub distance: f64,
}

fn check_input(i: &JobInput) -> Result<String, String> {
    let title = i.title.trim();
    if title.is_empty() {
        return Err("a job needs a title".into());
    }
    if !STATUSES.contains(&i.status.as_str()) {
        return Err(format!("unknown status {}", i.status));
    }
    for (json, what) in [(&i.design_json, "design"), (&i.engine_json, "engine result"), (&i.extraction_json, "extraction")] {
        if let Some(j) = json {
            check_json(j, what)?;
        }
    }
    for v in [i.actual_price, i.actual_cost].into_iter().flatten() {
        if !v.is_finite() || v < 0.0 {
            return Err("prices must be positive numbers".into());
        }
    }
    Ok(title.to_string())
}

fn clean_tags(tags: &[String]) -> String {
    let mut out: Vec<String> = Vec::new();
    for t in tags {
        let t = t.trim().to_lowercase();
        if !t.is_empty() && !out.contains(&t) {
            out.push(t);
        }
    }
    serde_json::to_string(&out).expect("strings serialise")
}

const JOB_COLS: &str = "id, title, customer, job_date, status, design, engine, actual_price, actual_cost, currency, notes, tags,
                        extraction, source_project_id, source_quote_id, created_at, updated_at";
const FILE_COLS: &str = "id, job_id, name, media_type, size, sha256, kind, text IS NOT NULL, created_at";

fn job_row(r: &rusqlite::Row) -> rusqlite::Result<Job> {
    let tags: String = r.get(11)?;
    Ok(Job {
        id: r.get(0)?,
        title: r.get(1)?,
        customer: r.get(2)?,
        date: r.get(3)?,
        status: r.get(4)?,
        design_json: r.get(5)?,
        engine_json: r.get(6)?,
        actual_price: r.get(7)?,
        actual_cost: r.get(8)?,
        currency: r.get(9)?,
        notes: r.get(10)?,
        tags: serde_json::from_str(&tags).unwrap_or_default(),
        extraction_json: r.get(12)?,
        source_project_id: r.get(13)?,
        source_quote_id: r.get(14)?,
        created_at: r.get(15)?,
        updated_at: r.get(16)?,
        files: Vec::new(),
    })
}

fn file_row(r: &rusqlite::Row) -> rusqlite::Result<LibraryFile> {
    Ok(LibraryFile {
        id: r.get(0)?,
        job_id: r.get(1)?,
        name: r.get(2)?,
        media_type: r.get(3)?,
        size: r.get(4)?,
        sha256: r.get(5)?,
        kind: r.get(6)?,
        has_text: r.get(7)?,
        created_at: r.get(8)?,
    })
}

pub fn to_blob(v: &[f32]) -> Vec<u8> {
    v.iter().flat_map(|f| f.to_le_bytes()).collect()
}

#[cfg(any(test, not(feature = "vec")))]
fn from_blob(b: &[u8]) -> Vec<f32> {
    b.as_chunks::<4>().0.iter().map(|c| f32::from_le_bytes([c[0], c[1], c[2], c[3]])).collect()
}

/// Cosine distance computed in Rust (used without the `vec` feature, and to check sqlite-vec in the tests).
#[cfg(any(test, not(feature = "vec")))]
pub fn cosine_distance(a: &[f32], b: &[f32]) -> f64 {
    let (mut dot, mut na, mut nb) = (0f64, 0f64, 0f64);
    for (x, y) in a.iter().zip(b) {
        dot += *x as f64 * *y as f64;
        na += *x as f64 * *x as f64;
        nb += *y as f64 * *y as f64;
    }
    if na == 0.0 || nb == 0.0 {
        1.0
    } else {
        1.0 - dot / (na.sqrt() * nb.sqrt())
    }
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
}

impl Store {
    fn job_files(&self, job_id: &str) -> Result<Vec<LibraryFile>, String> {
        let mut st = self
            .conn
            .prepare(&format!("SELECT {FILE_COLS} FROM library_files WHERE job_id = ?1 ORDER BY created_at, rowid"))
            .map_err(err)?;
        let rows = st.query_map([job_id], file_row).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    fn jobs_where(&self, clause: &str) -> Result<Vec<Job>, String> {
        let mut st = self
            .conn
            .prepare(&format!("SELECT {JOB_COLS} FROM library_jobs {clause}"))
            .map_err(err)?;
        let mut jobs: Vec<Job> = st.query_map([], job_row).map_err(err)?.collect::<Result<_, _>>().map_err(err)?;
        for j in &mut jobs {
            j.files = self.job_files(&j.id)?;
        }
        Ok(jobs)
    }

    /// Every job with its documents, newest job date first (undated last, then by change).
    pub fn list_jobs(&self) -> Result<Vec<Job>, String> {
        self.jobs_where("ORDER BY job_date = '', job_date DESC, updated_at DESC, rowid DESC")
    }

    pub fn get_job(&self, id: &str) -> Result<Option<Job>, String> {
        let job = self
            .conn
            .query_row(&format!("SELECT {JOB_COLS} FROM library_jobs WHERE id = ?1"), [id], job_row)
            .optional()
            .map_err(err)?;
        match job {
            None => Ok(None),
            Some(mut j) => {
                j.files = self.job_files(&j.id)?;
                Ok(Some(j))
            }
        }
    }

    fn require_job(&self, id: &str) -> Result<Job, String> {
        self.get_job(id)?.ok_or_else(|| format!("no job {id}"))
    }

    pub fn create_job(&mut self, i: &JobInput) -> Result<Job, String> {
        let title = check_input(i)?;
        let id: String = self
            .conn
            .query_row(
                &format!(
                    "INSERT INTO library_jobs (id, title, customer, job_date, status, design, engine, actual_price, actual_cost, currency,
                                               notes, tags, extraction, source_project_id, source_quote_id, created_at, updated_at)
                     VALUES ({NEW_ID}, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, {NOW}, {NOW}) RETURNING id"
                ),
                params![
                    title, i.customer.trim(), i.date.trim(), i.status, i.design_json, i.engine_json, i.actual_price, i.actual_cost,
                    i.currency.trim().to_uppercase(), i.notes, clean_tags(&i.tags), i.extraction_json, i.source_project_id, i.source_quote_id
                ],
                |r| r.get(0),
            )
            .map_err(err)?;
        self.require_job(&id)
    }

    pub fn update_job(&mut self, id: &str, i: &JobInput) -> Result<Job, String> {
        let title = check_input(i)?;
        let n = self
            .conn
            .execute(
                &format!(
                    "UPDATE library_jobs SET title = ?2, customer = ?3, job_date = ?4, status = ?5, design = ?6, engine = ?7,
                       actual_price = ?8, actual_cost = ?9, currency = ?10, notes = ?11, tags = ?12, extraction = ?13,
                       source_project_id = ?14, source_quote_id = ?15, updated_at = {NOW}
                     WHERE id = ?1"
                ),
                params![
                    id, title, i.customer.trim(), i.date.trim(), i.status, i.design_json, i.engine_json, i.actual_price, i.actual_cost,
                    i.currency.trim().to_uppercase(), i.notes, clean_tags(&i.tags), i.extraction_json, i.source_project_id, i.source_quote_id
                ],
            )
            .map_err(err)?;
        if n == 0 {
            return Err(format!("no job {id}"));
        }
        self.require_job(id)
    }

    /// Removes the job, its document rows, vectors and stored files. Returns false when there was no such job.
    pub fn delete_job(&mut self, id: &str) -> Result<bool, String> {
        let hashes: Vec<String> = self.job_files(id)?.into_iter().map(|f| f.sha256).collect();
        let n = self.conn.execute("DELETE FROM library_jobs WHERE id = ?1", [id]).map_err(err)?;
        for h in hashes {
            let _ = std::fs::remove_file(self.files_dir.join(&h));
        }
        Ok(n > 0)
    }

    /// Stores a document for a job, unless a file with the same content is already in the library.
    pub fn add_file(&mut self, job_id: &str, name: &str, media_type: &str, kind: &str, bytes: &[u8]) -> Result<FileAdded, String> {
        if !KINDS.contains(&kind) {
            return Err(format!("unknown document kind {kind}"));
        }
        let name = name.trim();
        if name.is_empty() {
            return Err("a document needs a name".into());
        }
        let job = self.require_job(job_id)?;
        let hash = sha256_hex(bytes);
        let existing: Option<(String, String, String)> = self
            .conn
            .query_row(
                "SELECT f.id, j.id, j.title FROM library_files f JOIN library_jobs j ON j.id = f.job_id WHERE f.sha256 = ?1",
                [&hash],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .optional()
            .map_err(err)?;
        if let Some((file_id, job_id, job_title)) = existing {
            return Ok(FileAdded::Duplicate(Duplicate { job_id, job_title, file_id }));
        }
        std::fs::create_dir_all(&self.files_dir).map_err(err)?;
        let path = self.files_dir.join(&hash);
        if !path.exists() {
            // Written under a temporary name first, so a crash never leaves a partial file under the hash.
            let tmp = self.files_dir.join(format!("{hash}.part"));
            std::fs::write(&tmp, bytes).map_err(err)?;
            std::fs::rename(&tmp, &path).map_err(err)?;
        }
        let id: String = self
            .conn
            .query_row(
                &format!(
                    "INSERT INTO library_files (id, job_id, name, media_type, size, sha256, kind, created_at)
                     VALUES ({NEW_ID}, ?1, ?2, ?3, ?4, ?5, ?6, {NOW}) RETURNING id"
                ),
                params![job.id, name, media_type, bytes.len() as i64, hash, kind],
                |r| r.get(0),
            )
            .map_err(err)?;
        self.conn.execute(&format!("UPDATE library_jobs SET updated_at = {NOW} WHERE id = ?1"), [&job.id]).map_err(err)?;
        let file = self
            .conn
            .query_row(&format!("SELECT {FILE_COLS} FROM library_files WHERE id = ?1"), [&id], file_row)
            .map_err(err)?;
        Ok(FileAdded::File(file))
    }

    fn file_hash(&self, id: &str) -> Result<String, String> {
        self.conn
            .query_row("SELECT sha256 FROM library_files WHERE id = ?1", [id], |r| r.get(0))
            .optional()
            .map_err(err)?
            .ok_or_else(|| format!("no document {id}"))
    }

    pub fn read_file(&self, id: &str) -> Result<Vec<u8>, String> {
        let hash = self.file_hash(id)?;
        std::fs::read(self.files_dir.join(hash)).map_err(|e| format!("the document's file cannot be read: {e}"))
    }

    pub fn file_text(&self, id: &str) -> Result<Option<String>, String> {
        self.conn
            .query_row("SELECT text FROM library_files WHERE id = ?1", [id], |r| r.get(0))
            .optional()
            .map_err(err)
            .map(Option::flatten)
    }

    pub fn set_file_text(&mut self, id: &str, text: Option<&str>) -> Result<(), String> {
        let text = text.map(|t| t.chars().take(MAX_TEXT).collect::<String>());
        let n = self.conn.execute("UPDATE library_files SET text = ?2 WHERE id = ?1", params![id, text]).map_err(err)?;
        if n == 0 {
            return Err(format!("no document {id}"));
        }
        Ok(())
    }

    pub fn remove_file(&mut self, id: &str) -> Result<bool, String> {
        let Ok(hash) = self.file_hash(id) else { return Ok(false) };
        self.conn.execute("DELETE FROM library_files WHERE id = ?1", [id]).map_err(err)?;
        let _ = std::fs::remove_file(self.files_dir.join(hash));
        Ok(true)
    }

    pub fn set_embedding(&mut self, job_id: &str, model: &str, vector: &[f32], text_hash: &str) -> Result<(), String> {
        if vector.is_empty() || vector.iter().any(|f| !f.is_finite()) {
            return Err("an embedding must be a non-empty list of numbers".into());
        }
        self.require_job(job_id)?;
        self.conn
            .execute(
                "INSERT INTO library_embeddings (job_id, model, dims, vector, text_hash) VALUES (?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT (job_id, model) DO UPDATE SET dims = excluded.dims, vector = excluded.vector, text_hash = excluded.text_hash",
                params![job_id, model, vector.len() as i64, to_blob(vector), text_hash],
            )
            .map_err(err)?;
        Ok(())
    }

    /// The text hash of every job indexed with `model`.
    pub fn embedding_hashes(&self, model: &str) -> Result<Vec<EmbeddingHash>, String> {
        let mut st = self.conn.prepare("SELECT job_id, text_hash FROM library_embeddings WHERE model = ?1 ORDER BY job_id").map_err(err)?;
        let rows = st.query_map([model], |r| Ok(EmbeddingHash { job_id: r.get(0)?, text_hash: r.get(1)? })).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    /// The `k` jobs whose vectors (for `model`) are closest to `vector`, nearest first.
    pub fn vector_search(&self, model: &str, vector: &[f32], k: usize) -> Result<Vec<VectorHit>, String> {
        #[cfg(feature = "vec")]
        {
            let mut st = self
                .conn
                .prepare(
                    "SELECT job_id, vec_distance_cosine(vector, ?2) AS d FROM library_embeddings
                     WHERE model = ?1 AND dims = ?3 ORDER BY d, job_id LIMIT ?4",
                )
                .map_err(err)?;
            let rows = st
                .query_map(params![model, to_blob(vector), vector.len() as i64, k as i64], |r| {
                    Ok(VectorHit { job_id: r.get(0)?, distance: r.get(1)? })
                })
                .map_err(err)?;
            rows.collect::<Result<_, _>>().map_err(err)
        }
        #[cfg(not(feature = "vec"))]
        {
            let mut st = self
                .conn
                .prepare("SELECT job_id, vector FROM library_embeddings WHERE model = ?1 AND dims = ?2")
                .map_err(err)?;
            let mut hits: Vec<VectorHit> = st
                .query_map(params![model, vector.len() as i64], |r| {
                    let b: Vec<u8> = r.get(1)?;
                    Ok(VectorHit { job_id: r.get(0)?, distance: cosine_distance(&from_blob(&b), vector) })
                })
                .map_err(err)?
                .collect::<Result<_, _>>()
                .map_err(err)?;
            hits.sort_by(|a, b| a.distance.total_cmp(&b.distance).then_with(|| a.job_id.cmp(&b.job_id)));
            hits.truncate(k);
            Ok(hits)
        }
    }

    /// Reviewed jobs with a design and an actual price or actual cost: the set calibration compares the engine with.
    pub fn calibration_set(&self) -> Result<Vec<Job>, String> {
        self.jobs_where(
            "WHERE status = 'reviewed' AND design IS NOT NULL AND (actual_price IS NOT NULL OR actual_cost IS NOT NULL)
             ORDER BY job_date, rowid",
        )
    }
}

/* Commands ---------------------------------------------------------------------------------------- */

#[tauri::command(async)]
pub fn library_list(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<Job>, String> {
    with(&app, &state, |s| s.list_jobs())
}

#[tauri::command(async)]
pub fn library_get(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<Option<Job>, String> {
    with(&app, &state, |s| s.get_job(&id))
}

#[tauri::command(async)]
pub fn library_create(app: AppHandle, state: State<'_, Storage>, input: JobInput) -> Result<Job, String> {
    with(&app, &state, |s| s.create_job(&input))
}

#[tauri::command(async)]
pub fn library_update(app: AppHandle, state: State<'_, Storage>, id: String, input: JobInput) -> Result<Job, String> {
    with(&app, &state, |s| s.update_job(&id, &input))
}

#[tauri::command(async)]
pub fn library_delete(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<bool, String> {
    with(&app, &state, |s| s.delete_job(&id))
}

/// The document's bytes are the raw request body; headers `x-job-id`, `x-file-name`, `x-media-type`, `x-kind`
/// (URI-encoded).
#[tauri::command(async)]
pub fn library_file_add(app: AppHandle, state: State<'_, Storage>, request: tauri::ipc::Request<'_>) -> Result<FileAdded, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected the document as binary data".into());
    };
    let header = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok()).map(crate::export::percent_decode).unwrap_or_default();
    let (job, name, media, kind) = (header("x-job-id"), header("x-file-name"), header("x-media-type"), header("x-kind"));
    with(&app, &state, |s| s.add_file(&job, &name, &media, &kind, bytes))
}

#[tauri::command(async)]
pub fn library_file_read(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<tauri::ipc::Response, String> {
    with(&app, &state, |s| s.read_file(&id)).map(tauri::ipc::Response::new)
}

#[tauri::command(async)]
pub fn library_file_text(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<Option<String>, String> {
    with(&app, &state, |s| s.file_text(&id))
}

#[tauri::command(async)]
pub fn library_file_set_text(app: AppHandle, state: State<'_, Storage>, id: String, text: Option<String>) -> Result<(), String> {
    with(&app, &state, |s| s.set_file_text(&id, text.as_deref()))
}

#[tauri::command(async)]
pub fn library_file_remove(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<bool, String> {
    with(&app, &state, |s| s.remove_file(&id))
}

#[tauri::command(async)]
pub fn library_embedding_set(app: AppHandle, state: State<'_, Storage>, job_id: String, model: String, vector: Vec<f32>, text_hash: String) -> Result<(), String> {
    with(&app, &state, |s| s.set_embedding(&job_id, &model, &vector, &text_hash))
}

#[tauri::command(async)]
pub fn library_embedding_hashes(app: AppHandle, state: State<'_, Storage>, model: String) -> Result<Vec<EmbeddingHash>, String> {
    with(&app, &state, |s| s.embedding_hashes(&model))
}

#[tauri::command(async)]
pub fn library_vector_search(app: AppHandle, state: State<'_, Storage>, model: String, vector: Vec<f32>, k: usize) -> Result<Vec<VectorHit>, String> {
    with(&app, &state, |s| s.vector_search(&model, &vector, k))
}

#[tauri::command(async)]
pub fn library_calibration_set(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<Job>, String> {
    with(&app, &state, |s| s.calibration_set())
}

#[cfg(test)]
mod tests {
    use super::*;

    const DESIGN: &str = r#"{"schemaVersion":1,"cabinets":[{"id":"c1","width":1800,"height":900,"depth":450,"columns":[{"sections":[{"kind":"open"}]}]}]}"#;

    fn job(title: &str) -> JobInput {
        JobInput { title: title.into(), customer: " Muller ".into(), status: "draft".into(), currency: "chf".into(), tags: vec!["Oak".into(), "oak".into(), " sideboard ".into()], ..Default::default() }
    }

    fn added(r: FileAdded) -> LibraryFile {
        match r {
            FileAdded::File(f) => f,
            FileAdded::Duplicate(d) => panic!("unexpected duplicate {d:?}"),
        }
    }

    #[test]
    fn migration_3_adds_the_library_to_an_existing_database() {
        let s = Store::open_in_memory().unwrap();
        assert!(s.schema_version().unwrap() >= 3);
        let tables: i64 = s
            .conn
            .query_row("SELECT COUNT(*) FROM sqlite_master WHERE name IN ('library_jobs','library_files','library_embeddings')", [], |r| r.get(0))
            .unwrap();
        assert_eq!(tables, 3);
    }

    #[test]
    fn jobs_are_created_listed_updated_and_checked() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_job(&job("Sideboard Muller")).unwrap();
        assert_eq!(a.customer, "Muller");
        assert_eq!(a.currency, "CHF");
        assert_eq!(a.tags, vec!["oak", "sideboard"]);
        assert_eq!(a.status, "draft");
        let mut b = job("Wardrobe Rossi");
        b.date = "2025-03-14".into();
        let b = s.create_job(&b).unwrap();
        // Dated jobs first, newest date first.
        assert_eq!(s.list_jobs().unwrap().iter().map(|j| j.title.as_str()).collect::<Vec<_>>(), vec!["Wardrobe Rossi", "Sideboard Muller"]);

        let mut edit = job("Sideboard Muller");
        edit.status = "reviewed".into();
        edit.design_json = Some(DESIGN.into());
        edit.actual_price = Some(3400.0);
        let a2 = s.update_job(&a.id, &edit).unwrap();
        assert_eq!((a2.status.as_str(), a2.actual_price, a2.design_json.as_deref()), ("reviewed", Some(3400.0), Some(DESIGN)));

        assert!(s.create_job(&job("  ")).is_err());
        let mut bad = job("x");
        bad.status = "published".into();
        assert!(s.create_job(&bad).is_err());
        let mut bad = job("x");
        bad.design_json = Some("{".into());
        assert!(s.create_job(&bad).unwrap_err().contains("design is not JSON"));
        let mut bad = job("x");
        bad.actual_price = Some(-1.0);
        assert!(s.create_job(&bad).is_err());
        assert!(s.update_job("nope", &job("x")).is_err());
        // A database CHECK also guards the status.
        assert!(s.conn.execute("UPDATE library_jobs SET status = 'x' WHERE id = ?1", [&b.id]).is_err());
    }

    #[test]
    fn documents_are_stored_once_by_content() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_job(&job("A")).unwrap();
        let b = s.create_job(&job("B")).unwrap();
        let f = added(s.add_file(&a.id, "offerte.pdf", "application/pdf", "quote", b"%PDF-1.7 quote").unwrap());
        assert_eq!(f.sha256, sha256_hex(b"%PDF-1.7 quote"));
        assert_eq!(f.size, 14);
        assert!(!f.has_text);
        assert_eq!(s.read_file(&f.id).unwrap(), b"%PDF-1.7 quote");
        assert!(s.files_dir.join(&f.sha256).exists());

        // Same bytes under another name, for another job: not stored again.
        match s.add_file(&b.id, "copy.pdf", "application/pdf", "quote", b"%PDF-1.7 quote").unwrap() {
            FileAdded::Duplicate(d) => assert_eq!((d.job_id.as_str(), d.job_title.as_str(), d.file_id.as_str()), (a.id.as_str(), "A", f.id.as_str())),
            other => panic!("expected a duplicate, got {other:?}"),
        }
        assert_eq!(s.get_job(&b.id).unwrap().unwrap().files.len(), 0);

        let model = added(s.add_file(&a.id, "cabinet.step", "model/step", "model", b"ISO-10303-21;").unwrap());
        assert_eq!(model.kind, "model");
        assert!(s.add_file(&a.id, "x.bin", "", "nonsense", b"1").is_err());
        assert!(s.add_file("nope", "x.pdf", "", "quote", b"2").is_err());

        s.set_file_text(&f.id, Some("Offerte 2025-114")).unwrap();
        assert_eq!(s.file_text(&f.id).unwrap().as_deref(), Some("Offerte 2025-114"));
        assert!(s.get_job(&a.id).unwrap().unwrap().files[0].has_text);

        assert!(s.remove_file(&model.id).unwrap());
        assert!(!s.files_dir.join(&model.sha256).exists());
        assert_eq!(s.get_job(&a.id).unwrap().unwrap().files.len(), 1);
    }

    #[test]
    fn deleting_a_job_removes_its_documents_and_vectors() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_job(&job("A")).unwrap();
        let f = added(s.add_file(&a.id, "a.png", "image/png", "drawing", b"png bytes").unwrap());
        s.set_embedding(&a.id, "bge-m3", &[1.0, 0.0], "h1").unwrap();
        assert!(s.delete_job(&a.id).unwrap());
        assert!(!s.files_dir.join(&f.sha256).exists());
        assert!(s.read_file(&f.id).is_err());
        assert!(s.embedding_hashes("bge-m3").unwrap().is_empty());
        assert!(!s.delete_job(&a.id).unwrap());
        // The same file can be added again afterwards.
        let b = s.create_job(&job("B")).unwrap();
        added(s.add_file(&b.id, "a.png", "image/png", "drawing", b"png bytes").unwrap());
    }

    #[test]
    fn vectors_are_ranked_by_cosine_distance_per_model() {
        let mut s = Store::open_in_memory().unwrap();
        let ids: Vec<String> = ["east", "north-east", "north", "west"].iter().map(|t| s.create_job(&job(t)).unwrap().id).collect();
        let vectors: [[f32; 2]; 4] = [[1.0, 0.0], [0.7, 0.7], [0.0, 1.0], [-1.0, 0.0]];
        for (id, v) in ids.iter().zip(vectors.iter()) {
            s.set_embedding(id, "m1", v, "h").unwrap();
        }
        // Another model and another size are never mixed in.
        s.set_embedding(&ids[3], "m2", &[1.0, 0.0], "h").unwrap();
        s.set_embedding(&ids[2], "m1", &[0.0, 1.0], "h2").unwrap();

        let hits = s.vector_search("m1", &[1.0, 0.1], 3).unwrap();
        assert_eq!(hits.iter().map(|h| h.job_id.clone()).collect::<Vec<_>>(), vec![ids[0].clone(), ids[1].clone(), ids[2].clone()]);
        for h in &hits {
            let i = ids.iter().position(|x| *x == h.job_id).unwrap();
            assert!((h.distance - cosine_distance(&vectors[i], &[1.0, 0.1])).abs() < 1e-6, "{} vs rust", h.distance);
        }
        assert!(s.vector_search("m1", &[1.0, 0.0, 0.0], 3).unwrap().is_empty());
        assert_eq!(s.vector_search("m2", &[1.0, 0.0], 5).unwrap().len(), 1);

        let hashes = s.embedding_hashes("m1").unwrap();
        assert_eq!(hashes.len(), 4);
        assert!(hashes.iter().any(|h| h.job_id == ids[2] && h.text_hash == "h2"));
        assert!(s.set_embedding(&ids[0], "m1", &[], "h").is_err());
        assert!(s.set_embedding("nope", "m1", &[1.0], "h").is_err());
        assert_eq!(from_blob(&to_blob(&[1.5, -2.0])), vec![1.5, -2.0]);
    }

    #[cfg(feature = "vec")]
    #[test]
    fn sqlite_vec_is_loaded() {
        let s = Store::open_in_memory().unwrap();
        let v: String = s.conn.query_row("SELECT vec_version()", [], |r| r.get(0)).unwrap();
        assert!(v.starts_with('v'));
    }

    #[test]
    fn calibration_set_holds_reviewed_jobs_with_a_design_and_a_price_or_cost() {
        let mut s = Store::open_in_memory().unwrap();
        let mut with_cost = job("reviewed with cost");
        with_cost.status = "reviewed".into();
        with_cost.design_json = Some(DESIGN.into());
        with_cost.actual_cost = Some(1200.0);
        let keep = s.create_job(&with_cost).unwrap();
        let mut no_price = job("reviewed without price");
        no_price.status = "reviewed".into();
        no_price.design_json = Some(DESIGN.into());
        s.create_job(&no_price).unwrap();
        let mut draft = job("draft with price");
        draft.design_json = Some(DESIGN.into());
        draft.actual_price = Some(2000.0);
        s.create_job(&draft).unwrap();
        let set = s.calibration_set().unwrap();
        assert_eq!(set.iter().map(|j| j.id.clone()).collect::<Vec<_>>(), vec![keep.id]);
    }
}
