//! `.timbr` project files: reading and writing them on disk, the Open and Save dialogs, the recent files, and the files
//! the operating system asks the app to open (double-click, Open With, drop on the window or the dock icon).
//!
//! The format itself (manifest, design, assets) is read and written by the interface (`@timbr/project-file`). The shell
//! checks the structure of every file it reads or writes: a zip archive within the size limits whose `manifest.json`
//! names the timbr format in a version this app knows. Corrupt and newer files are refused before the interface sees
//! them, and nothing but a project file is ever written.
//!
//! Errors start with a code the interface translates: `invalid:`, `newer:<version>:`, `too_large:`, `not_found:`,
//! `not_allowed:`.
use crate::storage::{err, with, Project, ProjectAsset, RecentFile, Storage};
use serde_json::Value;
use std::collections::HashSet;
use std::io::{Cursor, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};

pub const FORMAT: &str = "timbr.project";
pub const FORMAT_VERSION: u64 = 1;
pub const EXTENSION: &str = "timbr";
pub const MAX_FILE_BYTES: u64 = 512 * 1024 * 1024;
pub const MAX_TOTAL_BYTES: u64 = 1024 * 1024 * 1024;
pub const MAX_ENTRIES: usize = 10_000;
pub const MAX_MANIFEST_BYTES: u64 = 1024 * 1024;
/// Event sent to the interface when the system asks to open a file (its path is the payload).
pub const OPEN_EVENT: &str = "project-file-open";

/// Files the interface may write: chosen in a dialog or opened in this session (stored project files are allowed too).
/// Files the system asked to open before the interface was listening wait in `pending`.
#[derive(Default)]
pub struct ProjectFiles {
    allowed: Mutex<HashSet<PathBuf>>,
    pending: Mutex<Vec<String>>,
}

impl ProjectFiles {
    fn allow(&self, path: &Path) {
        if let Ok(mut a) = self.allowed.lock() {
            a.insert(path.to_path_buf());
        }
    }
    fn is_allowed(&self, path: &Path) -> bool {
        self.allowed.lock().map(|a| a.contains(path)).unwrap_or(false)
    }
}

pub fn has_extension(path: &Path) -> bool {
    path.extension().and_then(|e| e.to_str()).is_some_and(|e| e.eq_ignore_ascii_case(EXTENSION))
}

fn check_extension(path: &Path) -> Result<(), String> {
    if has_extension(path) { Ok(()) } else { Err(format!("not_allowed: {} is not a .{EXTENSION} file", path.display())) }
}

/// Checks that the bytes are a timbr project this version can read: a zip archive within the limits, with a manifest
/// naming the format and a version not newer than this app's.
pub fn check_archive(bytes: &[u8]) -> Result<(), String> {
    if bytes.len() as u64 > MAX_FILE_BYTES {
        return Err("too_large: the file is larger than 512 MB".into());
    }
    let damaged = |_| "invalid: the file is not a zip archive or is damaged".to_string();
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).map_err(damaged)?;
    if zip.len() > MAX_ENTRIES {
        return Err(format!("too_large: the file has more than {MAX_ENTRIES} entries"));
    }
    let mut total: u64 = 0;
    for i in 0..zip.len() {
        total = total.saturating_add(zip.by_index_raw(i).map_err(damaged)?.size());
    }
    if total > MAX_TOTAL_BYTES {
        return Err("too_large: the file holds more than 1 GB".into());
    }
    let manifest = zip.by_name("manifest.json").map_err(|_| "invalid: not a Fabriq project (no manifest.json)".to_string())?;
    if manifest.size() > MAX_MANIFEST_BYTES {
        return Err("too_large: manifest.json is larger than 1 MB".into());
    }
    let mut text = String::new();
    manifest.take(MAX_MANIFEST_BYTES + 1).read_to_string(&mut text).map_err(|_| "invalid: manifest.json is damaged".to_string())?;
    let m: Value = serde_json::from_str(&text).map_err(|_| "invalid: manifest.json is not JSON".to_string())?;
    if m.get("format").and_then(Value::as_str) != Some(FORMAT) {
        return Err("invalid: not a Fabriq project (manifest.json has no timbr format id)".into());
    }
    let version = m.get("formatVersion").and_then(Value::as_u64).filter(|v| *v > 0).ok_or("invalid: manifest.json has no format version")?;
    if version > FORMAT_VERSION {
        return Err(format!(
            "newer:{version}: the file was saved by a newer version of Fabriq (format {version}, this version reads {FORMAT_VERSION})"
        ));
    }
    Ok(())
}

/// Reads a project file, refusing other files, files over the size limit and files that fail the structure check.
pub fn read_file(path: &Path) -> Result<Vec<u8>, String> {
    check_extension(path)?;
    let meta = std::fs::metadata(path).map_err(|e| match e.kind() {
        std::io::ErrorKind::NotFound => format!("not_found: {} is not there", path.display()),
        _ => e.to_string(),
    })?;
    if meta.len() > MAX_FILE_BYTES {
        return Err("too_large: the file is larger than 512 MB".into());
    }
    let mut bytes = Vec::with_capacity(meta.len() as usize);
    std::fs::File::open(path).and_then(|f| f.take(MAX_FILE_BYTES + 1).read_to_end(&mut bytes)).map_err(err)?;
    check_archive(&bytes)?;
    Ok(bytes)
}

/// The file's modification time in milliseconds since the epoch; None when the file is not there.
pub fn modified(path: &Path) -> Option<String> {
    let t = std::fs::metadata(path).ok()?.modified().ok()?;
    Some(t.duration_since(std::time::UNIX_EPOCH).ok()?.as_millis().to_string())
}

/// Writes a project file atomically: the bytes go to a temporary file in the same folder, which is flushed to disk and
/// then renamed over the old file. An interrupted save leaves the old file as it was. Returns the new modification time.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> Result<String, String> {
    check_extension(path)?;
    check_archive(bytes)?;
    let dir = path.parent().filter(|d| !d.as_os_str().is_empty()).ok_or("not_allowed: the file needs a folder")?;
    let name = path.file_name().and_then(|n| n.to_str()).ok_or("not_allowed: the file needs a name")?;
    let tmp = dir.join(format!(".{name}.{}.tmp", std::process::id()));
    let result = (|| {
        let mut f = std::fs::File::create(&tmp)?;
        f.write_all(bytes)?;
        f.sync_all()?;
        drop(f);
        std::fs::rename(&tmp, path)
    })();
    if let Err(e) = result {
        let _ = std::fs::remove_file(&tmp);
        return Err(e.to_string());
    }
    modified(path).ok_or_else(|| "the saved file cannot be read back".into())
}

/// Paths among `args` (launch arguments, dropped files) that are project files.
pub fn project_paths<I: IntoIterator<Item = PathBuf>>(args: I) -> Vec<PathBuf> {
    args.into_iter().filter(|p| has_extension(p) && p.is_file()).collect()
}

/// Asks the interface to open files the system gave the app: they are allowed for writing, queued for an interface that
/// is not listening yet, and announced to one that is.
pub fn request_open(app: &AppHandle, paths: Vec<PathBuf>) {
    let Some(files) = app.try_state::<ProjectFiles>() else { return };
    for p in paths {
        files.allow(&p);
        let s = p.display().to_string();
        if let Ok(mut q) = files.pending.lock() {
            q.push(s.clone());
        }
        let _ = app.emit(OPEN_EVENT, s);
    }
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

fn may_write(app: &AppHandle, state: &State<Storage>, files: &ProjectFiles, path: &Path) -> Result<(), String> {
    check_extension(path)?;
    if files.is_allowed(path) || with(app, state, |s| s.find_project_by_file(&path.display().to_string()))?.is_some() {
        Ok(())
    } else {
        Err(format!("not_allowed: {} was not chosen in a dialog", path.display()))
    }
}

/* Commands ---------------------------------------------------------------------------------------- */

/// The Open dialog for project files; None when cancelled.
#[tauri::command(async)]
pub fn project_file_pick_open(app: AppHandle, files: State<'_, ProjectFiles>) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let Some(p) = app.dialog().file().add_filter("Fabriq", &[EXTENSION]).blocking_pick_file() else { return Ok(None) };
    let p = p.into_path().map_err(err)?;
    files.allow(&p);
    Ok(Some(p.display().to_string()))
}

/// The Save dialog for a project file, suggesting `name` in the Documents folder (or next to `near`); None when cancelled.
#[tauri::command(async)]
pub fn project_file_pick_save(app: AppHandle, files: State<'_, ProjectFiles>, name: String, near: Option<String>) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let mut dialog = app.dialog().file().add_filter("Fabriq", &[EXTENSION]).set_file_name(&name);
    let dir = near.as_deref().and_then(|n| Path::new(n).parent().map(Path::to_path_buf)).filter(|d| d.is_dir()).or_else(|| app.path().document_dir().ok());
    if let Some(dir) = dir {
        dialog = dialog.set_directory(dir);
    }
    let Some(p) = dialog.blocking_save_file() else { return Ok(None) };
    let mut p = p.into_path().map_err(err)?;
    if !has_extension(&p) {
        p.set_extension(EXTENSION);
    }
    files.allow(&p);
    Ok(Some(p.display().to_string()))
}

/// The bytes of a project file, checked. Reading also allows saving back to it.
#[tauri::command(async)]
pub fn project_file_read(files: State<'_, ProjectFiles>, path: String) -> Result<tauri::ipc::Response, String> {
    let p = PathBuf::from(&path);
    let bytes = read_file(&p)?;
    files.allow(&p);
    Ok(tauri::ipc::Response::new(bytes))
}

/// Writes a project file sent as the raw request body to the path in the `x-path` header (URI-encoded). Only a path
/// chosen in a dialog, opened, or linked to a stored project is written. Returns the file's new modification time.
#[tauri::command(async)]
pub fn project_file_write(app: AppHandle, state: State<'_, Storage>, files: State<'_, ProjectFiles>, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected the file as binary data".into());
    };
    let path = request.headers().get("x-path").and_then(|v| v.to_str().ok()).map(crate::export::percent_decode).unwrap_or_default();
    let p = PathBuf::from(path);
    may_write(&app, &state, &files, &p)?;
    write_atomic(&p, bytes)
}

/// The file's modification time (ms since the epoch), or None when it is not there.
#[tauri::command(async)]
pub fn project_file_stat(path: String) -> Option<String> {
    modified(Path::new(&path))
}

/// Files the system asked to open that the interface has not taken yet (taking them empties the queue).
#[tauri::command]
pub fn project_file_pending(files: State<'_, ProjectFiles>) -> Vec<String> {
    files.pending.lock().map(|mut q| std::mem::take(&mut *q)).unwrap_or_default()
}

/// Links a project to a file it was saved to or opened from (allowed paths only), or unlinks it.
#[tauri::command(async)]
pub fn project_link_file(app: AppHandle, state: State<'_, Storage>, files: State<'_, ProjectFiles>, id: String, path: Option<String>, modified: Option<String>) -> Result<Project, String> {
    if let Some(p) = &path {
        may_write(&app, &state, &files, Path::new(p))?;
    }
    with(&app, &state, |s| s.link_project_file(&id, path.as_deref(), modified.as_deref()))
}

#[tauri::command(async)]
pub fn project_find_by_file(app: AppHandle, state: State<'_, Storage>, path: String) -> Result<Option<Project>, String> {
    with(&app, &state, |s| s.find_project_by_file(&path))
}

#[tauri::command(async)]
pub fn recent_files_list(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<RecentFile>, String> {
    with(&app, &state, |s| s.list_recent_files())
}

#[tauri::command(async)]
pub fn recent_file_add(app: AppHandle, state: State<'_, Storage>, path: String, name: String) -> Result<(), String> {
    check_extension(Path::new(&path))?;
    with(&app, &state, |s| s.add_recent_file(&path, &name))
}

#[tauri::command(async)]
pub fn recent_file_remove(app: AppHandle, state: State<'_, Storage>, path: String) -> Result<(), String> {
    with(&app, &state, |s| s.remove_recent_file(&path))
}

/// Keeps an asset for a project. The bytes are the raw request body; headers `x-project-id`, `x-file-name`,
/// `x-media-type`, `x-role` and, for a meuble's drawing, `x-meuble-id` (URI-encoded).
#[tauri::command(async)]
pub fn project_asset_add(app: AppHandle, state: State<'_, Storage>, request: tauri::ipc::Request<'_>) -> Result<ProjectAsset, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected the asset as binary data".into());
    };
    let header = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok()).map(crate::export::percent_decode).unwrap_or_default();
    let (project, name, media, role) = (header("x-project-id"), header("x-file-name"), header("x-media-type"), header("x-role"));
    let meuble = header("x-meuble-id");
    with(&app, &state, |s| s.add_asset(&project, &name, &media, &role, bytes, Some(meuble.as_str())))
}

/// Links an asset to a meuble (or to the whole project with no meuble id).
#[tauri::command(async)]
pub fn project_asset_set_meuble(app: AppHandle, state: State<'_, Storage>, project_id: String, sha256: String, meuble_id: Option<String>) -> Result<bool, String> {
    with(&app, &state, |s| s.set_asset_meuble(&project_id, &sha256, meuble_id.as_deref()))
}

#[tauri::command(async)]
pub fn project_asset_list(app: AppHandle, state: State<'_, Storage>, project_id: String) -> Result<Vec<ProjectAsset>, String> {
    with(&app, &state, |s| s.list_assets(&project_id))
}

#[tauri::command(async)]
pub fn project_asset_read(app: AppHandle, state: State<'_, Storage>, project_id: String, sha256: String) -> Result<tauri::ipc::Response, String> {
    with(&app, &state, |s| s.read_asset(&project_id, &sha256)).map(tauri::ipc::Response::new)
}

#[tauri::command(async)]
pub fn project_asset_remove(app: AppHandle, state: State<'_, Storage>, project_id: String, sha256: String) -> Result<bool, String> {
    with(&app, &state, |s| s.remove_asset(&project_id, &sha256))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::{ProjectInput, Store};

    /// A project archive as the interface writes it (the parts the shell looks at).
    fn archive(manifest: &str, extra: &[(&str, &[u8])]) -> Vec<u8> {
        let mut out = Cursor::new(Vec::new());
        {
            let mut z = zip::ZipWriter::new(&mut out);
            let opts = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);
            z.start_file("manifest.json", opts).unwrap();
            z.write_all(manifest.as_bytes()).unwrap();
            for (name, bytes) in extra {
                z.start_file(*name, opts).unwrap();
                z.write_all(bytes).unwrap();
            }
            z.finish().unwrap();
        }
        out.into_inner()
    }

    fn project(name: &str) -> Vec<u8> {
        archive(&format!(r#"{{"format":"timbr.project","formatVersion":1,"name":"{name}"}}"#), &[("design.json", b"{}")])
    }

    fn temp_dir(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("timbr-files-{tag}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn project_archives_pass_the_check() {
        assert!(check_archive(&project("Kitchen")).is_ok());
    }

    #[test]
    fn files_written_by_the_interface_pass_the_check() {
        // Written by @timbr/project-file (fflate): deflated JSON, a stored asset, the renders/ folder entry.
        let bytes = include_bytes!("../tests/fixtures/written-by-ts.timbr");
        assert!(check_archive(bytes).is_ok());
        let dir = temp_dir("ts");
        let path = dir.join("Fixture.timbr");
        write_atomic(&path, bytes).unwrap();
        assert_eq!(read_file(&path).unwrap(), bytes);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn corrupt_files_are_refused() {
        assert!(check_archive(b"not a zip at all").unwrap_err().starts_with("invalid:"));
        let p = project("Kitchen");
        assert!(check_archive(&p[..p.len() / 2]).unwrap_err().starts_with("invalid:"), "truncated");
        assert!(check_archive(&archive("{nope", &[])).unwrap_err().starts_with("invalid:"));
        assert!(check_archive(&archive(r#"{"format":"other","formatVersion":1}"#, &[])).unwrap_err().starts_with("invalid:"));
        assert!(check_archive(&archive(r#"{"format":"timbr.project"}"#, &[])).unwrap_err().starts_with("invalid:"));
        // A zip without a manifest.
        let mut out = Cursor::new(Vec::new());
        {
            let mut z = zip::ZipWriter::new(&mut out);
            z.start_file("design.json", zip::write::SimpleFileOptions::default()).unwrap();
            z.write_all(b"{}").unwrap();
            z.finish().unwrap();
        }
        assert!(check_archive(&out.into_inner()).unwrap_err().contains("no manifest"));
    }

    #[test]
    fn newer_files_are_refused_with_their_version() {
        let e = check_archive(&archive(r#"{"format":"timbr.project","formatVersion":2}"#, &[])).unwrap_err();
        assert!(e.starts_with("newer:2:"), "{e}");
        assert!(e.contains("newer version of Fabriq"));
    }

    #[test]
    fn oversized_manifest_is_refused() {
        let big = format!(r#"{{"format":"timbr.project","formatVersion":1,"pad":"{}"}}"#, " ".repeat(MAX_MANIFEST_BYTES as usize));
        assert!(check_archive(&archive(&big, &[])).unwrap_err().starts_with("too_large:"));
    }

    #[test]
    fn write_then_read_round_trips() {
        let dir = temp_dir("rw");
        let path = dir.join("Kitchen.timbr");
        let bytes = project("Kitchen");
        let mtime = write_atomic(&path, &bytes).unwrap();
        assert_eq!(read_file(&path).unwrap(), bytes);
        assert_eq!(modified(&path), Some(mtime));
        assert!(modified(&dir.join("gone.timbr")).is_none());
        assert!(read_file(&dir.join("gone.timbr")).unwrap_err().starts_with("not_found:"));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn atomic_write_replaces_or_keeps_the_old_file() {
        let dir = temp_dir("atomic");
        let path = dir.join("Kitchen.timbr");
        write_atomic(&path, &project("v1")).unwrap();
        write_atomic(&path, &project("v2")).unwrap();
        assert_eq!(read_file(&path).unwrap(), project("v2"));
        // Bytes that are not a project are never written: the old file stays.
        assert!(write_atomic(&path, b"half a file").is_err());
        assert_eq!(read_file(&path).unwrap(), project("v2"));
        // No temporary file is left behind.
        let names: Vec<_> = std::fs::read_dir(&dir).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
        assert_eq!(names, ["Kitchen.timbr"]);
        // A folder that cannot be written: the error is reported, nothing is left.
        assert!(write_atomic(&dir.join("missing-folder").join("x.timbr"), &project("v3")).is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn only_project_files_are_read_or_written() {
        let dir = temp_dir("ext");
        assert!(write_atomic(&dir.join("notes.txt"), &project("x")).unwrap_err().starts_with("not_allowed:"));
        std::fs::write(dir.join("notes.txt"), project("x")).unwrap();
        assert!(read_file(&dir.join("notes.txt")).unwrap_err().starts_with("not_allowed:"));
        std::fs::write(dir.join("bad.timbr"), b"garbage").unwrap();
        assert!(read_file(&dir.join("bad.timbr")).unwrap_err().starts_with("invalid:"));
        assert_eq!(project_paths([dir.join("bad.timbr"), dir.join("notes.txt"), dir.join("none.timbr")]), [dir.join("bad.timbr")]);
        assert!(has_extension(Path::new("/a/B.TIMBR")));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn allowed_paths() {
        let f = ProjectFiles::default();
        let p = Path::new("/tmp/a.timbr");
        assert!(!f.is_allowed(p));
        f.allow(p);
        assert!(f.is_allowed(p));
    }

    const DESIGN: &str = r#"{"schemaVersion":2,"cabinets":[]}"#;
    fn input(name: &str) -> ProjectInput {
        ProjectInput { name: name.into(), customer: "".into(), notes: "".into(), design_json: DESIGN.into() }
    }

    #[test]
    fn projects_link_to_one_file_each() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("A")).unwrap();
        let b = s.create_project(&input("B")).unwrap();
        assert_eq!((a.file_path.clone(), a.thumbnail.clone(), a.modified.clone()), (None, None, None));
        let a = s.link_project_file(&a.id, Some("/x/K.timbr"), Some("123")).unwrap();
        assert_eq!((a.file_path.as_deref(), a.modified.as_deref()), (Some("/x/K.timbr"), Some("123")));
        assert_eq!(s.find_project_by_file("/x/K.timbr").unwrap().unwrap().id, a.id);
        // Linking the same file to another project moves the link.
        s.link_project_file(&b.id, Some("/x/K.timbr"), Some("456")).unwrap();
        assert_eq!(s.find_project_by_file("/x/K.timbr").unwrap().unwrap().id, b.id);
        assert!(s.get_project(&a.id).unwrap().unwrap().file_path.is_none());
        let listed = s.list_projects().unwrap();
        let lb = listed.iter().find(|p| p.id == b.id).unwrap();
        assert!(lb.file_missing, "/x/K.timbr is not there");
        assert!(!listed.iter().find(|p| p.id == a.id).unwrap().file_missing);
        // Unlinking.
        assert!(s.link_project_file(&b.id, None, Some("1")).unwrap().modified.is_none());
    }

    #[test]
    fn thumbnails_are_checked_and_kept() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("A")).unwrap();
        let patch = |t: &str| crate::storage::ProjectPatch { thumbnail: Some(t.into()), ..Default::default() };
        assert!(s.update_project(&a.id, &patch("javascript:alert(1)")).is_err());
        let a = s.update_project(&a.id, &patch("data:image/png;base64,AAAA")).unwrap();
        assert_eq!(a.thumbnail.as_deref(), Some("data:image/png;base64,AAAA"));
        let a = s.update_project(&a.id, &crate::storage::ProjectPatch { name: Some("B".into()), ..Default::default() }).unwrap();
        assert_eq!(a.thumbnail.as_deref(), Some("data:image/png;base64,AAAA"), "kept when not patched");
        assert_eq!(s.list_projects().unwrap()[0].thumbnail.as_deref(), Some("data:image/png;base64,AAAA"));
    }

    #[test]
    fn assets_are_stored_once_and_removed_with_the_last_project() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_project(&input("A")).unwrap();
        let drawing = b"%PDF-1.4 drawing".to_vec();
        let x = s.add_asset(&a.id, "plan.pdf", "application/pdf", "source", &drawing, None).unwrap();
        assert_eq!((x.name.as_str(), x.media_type.as_str(), x.size, x.role.as_str()), ("plan.pdf", "application/pdf", drawing.len() as i64, "source"));
        // The same bytes again: one asset.
        s.add_asset(&a.id, "again.pdf", "application/pdf", "source", &drawing, None).unwrap();
        assert_eq!(s.list_assets(&a.id).unwrap().len(), 1);
        assert_eq!(s.read_asset(&a.id, &x.sha256).unwrap(), drawing);
        assert!(s.add_asset(&a.id, "x", "application/pdf", "nope", &drawing, None).is_err());
        assert!(s.add_asset("nope", "x", "application/pdf", "source", &drawing, None).is_err());

        let b = s.duplicate_project(&a.id, "A (copy)").unwrap();
        assert!(b.file_path.is_none());
        assert_eq!(s.list_assets(&b.id).unwrap(), s.list_assets(&a.id).unwrap());
        assert!(s.read_asset(&b.id, "0".repeat(64).as_str()).is_err());

        let on_disk = s.assets_dir.join(&x.sha256);
        s.delete_project(&a.id).unwrap();
        assert!(on_disk.exists(), "the copy still uses the drawing");
        assert_eq!(s.read_asset(&b.id, &x.sha256).unwrap(), drawing);
        s.delete_project(&b.id).unwrap();
        assert!(!on_disk.exists(), "removed with the last project using it");
    }

    #[test]
    fn recent_files_keep_the_last_ten() {
        let mut s = Store::open_in_memory().unwrap();
        for i in 0..12 {
            s.add_recent_file(&format!("/r/{i}.timbr"), &format!("{i}")).unwrap();
        }
        s.add_recent_file("/r/3.timbr", "three").unwrap();
        let list = s.list_recent_files().unwrap();
        assert_eq!(list.len(), 10);
        assert_eq!((list[0].path.as_str(), list[0].name.as_str()), ("/r/3.timbr", "three"));
        assert!(list[0].missing);
        assert!(!list.iter().any(|r| r.path == "/r/0.timbr" || r.path == "/r/1.timbr"));
        s.remove_recent_file("/r/3.timbr").unwrap();
        assert_eq!(s.list_recent_files().unwrap().len(), 9);
    }
}
