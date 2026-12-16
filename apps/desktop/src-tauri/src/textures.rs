//! The texture library: wood and material textures the user keeps for board finishes.
//!
//! A texture is a record (JSON) written by the interface, which validates it with its zod schema; the store keeps it
//! as received with its name and a thumbnail. The record names its maps (albedo, normal, roughness, ...) by SHA-256:
//! the bytes of each map are stored once under `<app data>/library/textures/<sha256>` and shared by every texture that
//! uses them. The shell checks what it can check without the schema: the texture id, the name, that every map a record
//! names is there, sizes, and which boards of the company profile still use a texture before it is deleted.
//!
//! Textures are imported from files the user dropped, chose, or downloaded: a zip archive is listed and read one entry
//! at a time within `ArchiveLimits`, and only files with a known image, model or text extension are ever returned.
//!
//! Errors start with a code the interface translates: `invalid:`, `too_large:`, `not_found:`, `not_allowed:`,
//! `missing_map:`, `in_use:`.
use crate::dropped_files::DroppedFiles;
use crate::storage::{check_json, err, with, Storage, Store, NOW};
use rusqlite::{params, OptionalExtension};
use serde::Serialize;
use serde_json::Value;
use std::collections::HashSet;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

/// The largest map file kept, and the largest single file read for an import.
pub const MAX_MAP_BYTES: u64 = 256 * 1024 * 1024;
/// The largest thumbnail (a data URL).
pub const MAX_THUMBNAIL_BYTES: usize = 2 * 1024 * 1024;
/// The longest texture name, in characters.
pub const MAX_NAME_CHARS: usize = 200;
/// The map roles a texture record may name.
pub const MAP_ROLES: &[&str] = &["albedo", "normal", "roughness", "ao", "height", "metalness"];
/// Extensions (lowercase) of the archive entries an import may read.
pub const ENTRY_EXTENSIONS: &[&str] = &["jpg", "jpeg", "png", "webp", "tif", "tiff", "glb", "gltf", "bin", "json", "txt", "xml", "mtl"];
/// Extensions (lowercase) of the single files an import may read (non-zip downloads and drops).
pub const FILE_EXTENSIONS: &[&str] = &["jpg", "jpeg", "png", "webp", "tif", "tiff", "glb", "gltf"];
const THUMBNAIL_PREFIXES: &[&str] = &["data:image/png;base64,", "data:image/jpeg;base64,", "data:image/webp;base64,"];

/// A stored texture: its record as JSON, exactly as the interface wrote it.
#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TextureRow {
    pub id: String,
    pub texture_json: String,
    /// Data URL (PNG, JPEG or WebP) of the texture's preview.
    pub thumbnail: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

/// A file inside an import archive, by its path in the archive and its uncompressed size (as the archive states it).
#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveEntry {
    pub name: String,
    pub size: u64,
}

/// Limits on an import archive. Every function that reads an archive takes them, so that tests can use small ones.
#[derive(Debug, Clone, Copy)]
pub struct ArchiveLimits {
    /// The archive file itself.
    pub file: u64,
    /// Entries in the archive (all of them, listed or not).
    pub entries: usize,
    /// All entries uncompressed, as the archive states their sizes.
    pub total: u64,
    /// One entry uncompressed, checked on the bytes actually read.
    pub entry: u64,
}

impl ArchiveLimits {
    pub const DEFAULT: ArchiveLimits =
        ArchiveLimits { file: 512 * 1024 * 1024, entries: 2000, total: 1024 * 1024 * 1024, entry: MAX_MAP_BYTES };
}

/// Lowercase hexadecimal SHA-256, the name of a map file.
fn is_sha256(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

/// A texture id: `tex_` and 12 lowercase hexadecimal digits.
fn is_texture_id(s: &str) -> bool {
    s.strip_prefix("tex_").is_some_and(|h| h.len() == 12 && h.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)))
}

fn check_thumbnail(t: &str) -> Result<(), String> {
    if !THUMBNAIL_PREFIXES.iter().any(|p| t.starts_with(p)) {
        return Err("invalid: a thumbnail must be a PNG, JPEG or WebP data URL".into());
    }
    if t.len() > MAX_THUMBNAIL_BYTES {
        return Err("too_large: the thumbnail is larger than 2 MB".into());
    }
    Ok(())
}

/// The id, the name and the map hashes of a texture record.
fn texture_identity(v: &Value) -> Result<(String, String, Vec<String>), String> {
    let id = v.get("id").and_then(Value::as_str).filter(|id| is_texture_id(id)).ok_or("invalid: a texture id is tex_ and 12 hexadecimal digits")?;
    let name = v.get("name").and_then(Value::as_str).map(str::trim).unwrap_or_default();
    if name.is_empty() {
        return Err("invalid: a texture needs a name".into());
    }
    if name.chars().count() > MAX_NAME_CHARS {
        return Err(format!("invalid: a texture name has at most {MAX_NAME_CHARS} characters"));
    }
    let maps = v.get("maps").and_then(Value::as_object).ok_or("invalid: a texture needs maps")?;
    if maps.get("albedo").is_none_or(Value::is_null) {
        return Err("invalid: a texture needs an albedo map".into());
    }
    let mut hashes = Vec::new();
    for role in MAP_ROLES {
        let Some(map) = maps.get(*role).filter(|m| !m.is_null()) else { continue };
        let sha = map.get("sha256").and_then(Value::as_str).filter(|s| is_sha256(s)).ok_or_else(|| format!("invalid: the {role} map has no SHA-256"))?;
        if !hashes.iter().any(|h| h == sha) {
            hashes.push(sha.to_string());
        }
    }
    Ok((id.to_string(), name.to_string(), hashes))
}

/// The names of the profile's boards whose finish uses the texture, each once, in profile order.
pub fn boards_using_texture(profile: &Value, id: &str) -> Vec<String> {
    let mut names: Vec<String> = Vec::new();
    for board in profile.get("boards").and_then(Value::as_array).into_iter().flatten() {
        if board.pointer("/finish/textureId").and_then(Value::as_str) != Some(id) {
            continue;
        }
        let name = board.get("name").and_then(Value::as_str).or_else(|| board.get("id").and_then(Value::as_str)).unwrap_or("?");
        if !names.iter().any(|n| n == name) {
            names.push(name.to_string());
        }
    }
    names
}

const TEXTURE_COLS: &str = "id, texture, thumbnail, created_at, updated_at";

fn texture_row(r: &rusqlite::Row) -> rusqlite::Result<TextureRow> {
    Ok(TextureRow { id: r.get(0)?, texture_json: r.get(1)?, thumbnail: r.get(2)?, created_at: r.get(3)?, updated_at: r.get(4)? })
}

impl Store {
    /// Where map files are kept, one per SHA-256.
    fn textures_dir(&self) -> PathBuf {
        self.files_dir.join("textures")
    }

    /// Every texture, newest first.
    pub fn texture_list(&self) -> Result<Vec<TextureRow>, String> {
        let mut st = self.conn.prepare(&format!("SELECT {TEXTURE_COLS} FROM textures ORDER BY created_at DESC, rowid DESC")).map_err(err)?;
        let rows = st.query_map([], texture_row).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    pub fn texture_get(&self, id: &str) -> Result<Option<TextureRow>, String> {
        self.conn
            .query_row(&format!("SELECT {TEXTURE_COLS} FROM textures WHERE id = ?1"), [id], texture_row)
            .optional()
            .map_err(err)
    }

    /// Keeps the bytes of a map once per SHA-256 and returns the hash. Adding the same bytes again writes nothing.
    pub fn texture_map_add(&mut self, bytes: &[u8]) -> Result<String, String> {
        if bytes.is_empty() {
            return Err("invalid: the map is empty".into());
        }
        if bytes.len() as u64 > MAX_MAP_BYTES {
            return Err("too_large: the map is larger than 256 MB".into());
        }
        let hash = crate::library::sha256_hex(bytes);
        let dir = self.textures_dir();
        std::fs::create_dir_all(&dir).map_err(err)?;
        let path = dir.join(&hash);
        if !path.exists() {
            // Written under a temporary name first, so a crash never leaves a partial file under the hash.
            let tmp = dir.join(format!("{hash}.part"));
            std::fs::write(&tmp, bytes).map_err(err)?;
            std::fs::rename(&tmp, &path).map_err(err)?;
        }
        Ok(hash)
    }

    /// Creates or replaces a texture. Every map the record names must have been added first. An update keeps the
    /// creation time, and the stored thumbnail when none is given.
    pub fn texture_put(&mut self, texture_json: &str, thumbnail: Option<&str>) -> Result<TextureRow, String> {
        let v = check_json(texture_json, "texture").map_err(|e| format!("invalid: {e}"))?;
        let (id, name, hashes) = texture_identity(&v)?;
        if let Some(t) = thumbnail {
            check_thumbnail(t)?;
        }
        let dir = self.textures_dir();
        if let Some(missing) = hashes.iter().find(|h| !dir.join(h).is_file()) {
            return Err(format!("missing_map: {missing}"));
        }
        let tx = self.conn.transaction().map_err(err)?;
        tx.execute(
            &format!(
                "INSERT INTO textures (id, name, texture, thumbnail, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, {NOW}, {NOW})
                 ON CONFLICT(id) DO UPDATE SET name = excluded.name, texture = excluded.texture,
                   thumbnail = COALESCE(excluded.thumbnail, textures.thumbnail), updated_at = excluded.updated_at"
            ),
            params![id, name, texture_json, thumbnail],
        )
        .map_err(err)?;
        tx.execute("DELETE FROM texture_maps WHERE texture_id = ?1", [&id]).map_err(err)?;
        for h in &hashes {
            tx.execute("INSERT INTO texture_maps (texture_id, sha256) VALUES (?1, ?2)", params![id, h]).map_err(err)?;
        }
        tx.commit().map_err(err)?;
        self.texture_get(&id)?.ok_or_else(|| "the texture was not stored".into())
    }

    /// The names of the boards of the published profile and of the draft that use the texture.
    fn texture_users(&self) -> Result<Vec<Value>, String> {
        let mut profiles = Vec::new();
        // Every profile of this computer, not only the one in use.
        for slot in self.profile_slots()? {
            if let Some(p) = self.latest_profile(&slot.id)? {
                profiles.push(p.profile_json);
            }
            if let Some(d) = self.profile_draft_of(&slot.id)? {
                profiles.push(d.profile_json);
            }
        }
        // A profile that is not JSON uses no texture (it cannot be published or edited either).
        Ok(profiles.iter().filter_map(|p| serde_json::from_str(p).ok()).collect())
    }

    /// Removes the texture and the map files no other texture uses. Unless `force`, a texture used by a board of the
    /// published profile or the draft is refused with `in_use:<board names>`. Returns false when there was no such
    /// texture.
    pub fn texture_delete(&mut self, id: &str, force: bool) -> Result<bool, String> {
        if !force {
            let mut names: Vec<String> = Vec::new();
            for profile in self.texture_users()? {
                for n in boards_using_texture(&profile, id) {
                    if !names.contains(&n) {
                        names.push(n);
                    }
                }
            }
            if !names.is_empty() {
                return Err(format!("in_use:{}", names.join(", ")));
            }
        }
        let hashes: Vec<String> = {
            let mut st = self.conn.prepare("SELECT sha256 FROM texture_maps WHERE texture_id = ?1").map_err(err)?;
            let rows = st.query_map([id], |r| r.get(0)).map_err(err)?;
            rows.collect::<Result<_, _>>().map_err(err)?
        };
        let removed = self.conn.execute("DELETE FROM textures WHERE id = ?1", [id]).map_err(err)? > 0;
        let dir = self.textures_dir();
        for h in hashes {
            let used: i64 = self.conn.query_row("SELECT COUNT(*) FROM texture_maps WHERE sha256 = ?1", [&h], |r| r.get(0)).map_err(err)?;
            if used == 0 {
                let _ = std::fs::remove_file(dir.join(&h));
            }
        }
        Ok(removed)
    }

    /// The bytes of a map file.
    pub fn texture_map_read(&self, sha256: &str) -> Result<Vec<u8>, String> {
        if !is_sha256(sha256) {
            return Err("invalid: a map is named by its SHA-256".into());
        }
        std::fs::read(self.textures_dir().join(sha256)).map_err(|e| match e.kind() {
            std::io::ErrorKind::NotFound => format!("not_found: no map {sha256}"),
            _ => e.to_string(),
        })
    }
}

/* Import archives ------------------------------------------------------------------------------------ */

fn damaged<E>(_: E) -> String {
    "invalid: the file is not a zip archive or is damaged".into()
}

fn extension_of(name: &str) -> Option<String> {
    Path::new(name).extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase)
}

/// Whether an entry is one an import may read: a regular file under a safe relative path, not macOS metadata nor a
/// hidden file, with a known extension.
fn listable<R: Read>(file: &zip::read::ZipFile<'_, R>) -> Option<String> {
    if !file.is_file() {
        return None;
    }
    let name = file.name().ok()?.to_string();
    file.enclosed_name()?;
    let parts: Vec<&str> = name.split(['/', '\\']).collect();
    if name.starts_with(['/', '\\']) || parts.iter().any(|p| *p == ".." || p.contains(':')) {
        return None;
    }
    if parts.first() == Some(&"__MACOSX") || parts.last().is_none_or(|f| f.is_empty() || f.starts_with('.')) {
        return None;
    }
    extension_of(&name).filter(|e| ENTRY_EXTENSIONS.contains(&e.as_str()))?;
    Some(name)
}

/// Opens the archive within the file, entry count and total size limits.
fn open_archive<R: Read + Seek>(mut r: R, limits: &ArchiveLimits) -> Result<zip::ZipArchive<R>, String> {
    let len = r.seek(SeekFrom::End(0)).map_err(err)?;
    r.seek(SeekFrom::Start(0)).map_err(err)?;
    if len > limits.file {
        return Err(format!("too_large: the archive is larger than {} MB", limits.file / (1024 * 1024)));
    }
    let mut zip = zip::ZipArchive::new(r).map_err(damaged)?;
    if zip.len() > limits.entries {
        return Err(format!("too_large: the archive has more than {} entries", limits.entries));
    }
    let mut total: u64 = 0;
    for i in 0..zip.len() {
        total = total.saturating_add(zip.by_index_raw(i).map_err(damaged)?.size());
    }
    if total > limits.total {
        return Err(format!("too_large: the archive holds more than {} MB", limits.total / (1024 * 1024)));
    }
    Ok(zip)
}

/// The entries of an import archive that may be read, in archive order.
pub fn archive_entries<R: Read + Seek>(r: R, limits: &ArchiveLimits) -> Result<Vec<ArchiveEntry>, String> {
    let mut zip = open_archive(r, limits)?;
    let mut out = Vec::new();
    for i in 0..zip.len() {
        let file = zip.by_index_raw(i).map_err(damaged)?;
        if let Some(name) = listable(&file) {
            out.push(ArchiveEntry { name, size: file.size() });
        }
    }
    Ok(out)
}

/// The bytes of one entry that `archive_entries` lists; any other name is `not_found:`.
pub fn archive_entry_bytes<R: Read + Seek>(r: R, name: &str, limits: &ArchiveLimits) -> Result<Vec<u8>, String> {
    let mut zip = open_archive(r, limits)?;
    let not_found = || format!("not_found: no entry {name} in the archive");
    let index = zip.index_for_name(name).ok_or_else(not_found)?;
    {
        let file = zip.by_index_raw(index).map_err(damaged)?;
        if listable(&file).as_deref() != Some(name) {
            return Err(not_found());
        }
    }
    let too_large = || format!("too_large: {name} is larger than {} MB", limits.entry / (1024 * 1024));
    let file = zip.by_index(index).map_err(damaged)?;
    if file.size() > limits.entry {
        return Err(too_large());
    }
    let mut bytes = Vec::new();
    file.take(limits.entry + 1).read_to_end(&mut bytes).map_err(damaged)?;
    if bytes.len() as u64 > limits.entry {
        return Err(too_large());
    }
    Ok(bytes)
}

fn open_file(path: &Path) -> Result<std::fs::File, String> {
    let not_there = |e: std::io::Error| match e.kind() {
        std::io::ErrorKind::NotFound => format!("not_found: {} is not there", path.display()),
        _ => e.to_string(),
    };
    if !std::fs::metadata(path).map_err(not_there)?.is_file() {
        return Err(format!("not_allowed: {} is not a file", path.display()));
    }
    std::fs::File::open(path).map_err(not_there)
}

/// Reads a single image or model file for an import, within `MAX_MAP_BYTES`.
fn read_import_file(path: &Path) -> Result<Vec<u8>, String> {
    let ext = path.extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase).unwrap_or_default();
    if !FILE_EXTENSIONS.contains(&ext.as_str()) {
        return Err(format!("not_allowed: {} is not an image or a 3D model", path.display()));
    }
    let file = open_file(path)?;
    let mut bytes = Vec::new();
    file.take(MAX_MAP_BYTES + 1).read_to_end(&mut bytes).map_err(err)?;
    if bytes.len() as u64 > MAX_MAP_BYTES {
        return Err("too_large: the file is larger than 256 MB".into());
    }
    Ok(bytes)
}

/* Which files an import may read --------------------------------------------------------------------- */

/// Files an import may read besides the last drop and the downloads folder (files the user chose in a dialog).
#[derive(Default)]
pub struct TextureImports {
    allowed: Mutex<HashSet<PathBuf>>,
}

impl TextureImports {
    pub fn allow(&self, path: &Path) {
        if let Ok(mut a) = self.allowed.lock() {
            a.insert(path.to_path_buf());
        }
    }

    fn is_allowed(&self, path: &Path) -> bool {
        self.allowed.lock().map(|a| a.contains(path)).unwrap_or(false)
    }
}

/// A path an import may read: part of the last drop, allowed for imports, or inside `downloads` (texture downloads,
/// compared after resolving links and `..`).
fn may_import(path: &Path, dropped: &DroppedFiles, imports: &TextureImports, downloads: &Path) -> Result<(), String> {
    if dropped.was_dropped(path) || imports.is_allowed(path) {
        return Ok(());
    }
    if let (Ok(p), Ok(d)) = (path.canonicalize(), downloads.canonicalize())
        && p.starts_with(&d)
        && p != d
    {
        return Ok(());
    }
    Err(format!("not_allowed: {} was not dropped, chosen or downloaded", path.display()))
}

fn downloads_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(err)?.join("downloads").join("textures"))
}

fn check_import(app: &AppHandle, dropped: &DroppedFiles, imports: &TextureImports, path: &Path) -> Result<(), String> {
    may_import(path, dropped, imports, &downloads_dir(app)?)
}

/* Commands ------------------------------------------------------------------------------------------- */

#[tauri::command(async)]
pub fn texture_list(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<TextureRow>, String> {
    with(&app, &state, |s| s.texture_list())
}

#[tauri::command(async)]
pub fn texture_get(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<Option<TextureRow>, String> {
    with(&app, &state, |s| s.texture_get(&id))
}

/// Keeps a map file; the bytes are the raw request body. Returns its SHA-256.
#[tauri::command(async)]
pub fn texture_map_add(app: AppHandle, state: State<'_, Storage>, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected the map as binary data".into());
    };
    with(&app, &state, |s| s.texture_map_add(bytes))
}

#[tauri::command(async)]
pub fn texture_put(app: AppHandle, state: State<'_, Storage>, texture_json: String, thumbnail: Option<String>) -> Result<TextureRow, String> {
    with(&app, &state, |s| s.texture_put(&texture_json, thumbnail.as_deref()))
}

#[tauri::command(async)]
pub fn texture_delete(app: AppHandle, state: State<'_, Storage>, id: String, force: bool) -> Result<bool, String> {
    with(&app, &state, |s| s.texture_delete(&id, force))
}

#[tauri::command(async)]
pub fn texture_map_read(app: AppHandle, state: State<'_, Storage>, sha256: String) -> Result<tauri::ipc::Response, String> {
    with(&app, &state, |s| s.texture_map_read(&sha256)).map(tauri::ipc::Response::new)
}

/// The entries of an import archive that may be read.
#[tauri::command(async)]
pub fn texture_import_archive(
    app: AppHandle,
    dropped: State<'_, DroppedFiles>,
    imports: State<'_, TextureImports>,
    path: String,
) -> Result<Vec<ArchiveEntry>, String> {
    let path = Path::new(&path);
    check_import(&app, &dropped, &imports, path)?;
    archive_entries(std::io::BufReader::new(open_file(path)?), &ArchiveLimits::DEFAULT)
}

/// The bytes of one entry of an import archive.
#[tauri::command(async)]
pub fn texture_import_entry(
    app: AppHandle,
    dropped: State<'_, DroppedFiles>,
    imports: State<'_, TextureImports>,
    path: String,
    name: String,
) -> Result<tauri::ipc::Response, String> {
    let path = Path::new(&path);
    check_import(&app, &dropped, &imports, path)?;
    archive_entry_bytes(std::io::BufReader::new(open_file(path)?), &name, &ArchiveLimits::DEFAULT).map(tauri::ipc::Response::new)
}

/// The bytes of a single image or model file to import.
#[tauri::command(async)]
pub fn texture_import_file(
    app: AppHandle,
    dropped: State<'_, DroppedFiles>,
    imports: State<'_, TextureImports>,
    path: String,
) -> Result<tauri::ipc::Response, String> {
    let path = Path::new(&path);
    check_import(&app, &dropped, &imports, path)?;
    read_import_file(path).map(tauri::ipc::Response::new)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Cursor, Write};

    const ID: &str = "tex_0123456789ab";

    fn record(id: &str, albedo: &str, extra: &str) -> String {
        format!(r#"{{"id":"{id}","name":"Oak","maps":{{"albedo":{{"sha256":"{albedo}","size":[1,1]}}{extra}}}}}"#)
    }

    #[test]
    fn put_list_and_get() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.texture_map_add(b"albedo bytes").unwrap();
        assert_eq!(a, crate::library::sha256_hex(b"albedo bytes"));
        assert_eq!(s.texture_map_add(b"albedo bytes").unwrap(), a, "the same bytes are kept once");
        let n = s.texture_map_add(b"normal bytes").unwrap();
        let json = record(ID, &a, &format!(r#","normal":{{"sha256":"{n}"}}"#));
        let row = s.texture_put(&json, Some("data:image/webp;base64,AAAA")).unwrap();
        assert_eq!((row.id.as_str(), row.texture_json.as_str(), row.thumbnail.as_deref()), (ID, json.as_str(), Some("data:image/webp;base64,AAAA")));
        assert!(row.created_at.ends_with('Z'));
        assert_eq!(s.texture_map_read(&n).unwrap(), b"normal bytes");

        let other = "tex_aaaaaaaaaaaa";
        s.texture_put(&record(other, &a, ""), None).unwrap();
        assert_eq!(s.texture_list().unwrap().iter().map(|t| t.id.as_str()).collect::<Vec<_>>(), [other, ID]);

        // An update keeps the creation time and the thumbnail, and replaces the maps.
        std::thread::sleep(std::time::Duration::from_millis(3));
        let updated = s.texture_put(&record(ID, &a, ""), None).unwrap();
        assert_eq!((updated.created_at.as_str(), updated.thumbnail.as_deref()), (row.created_at.as_str(), Some("data:image/webp;base64,AAAA")));
        assert_ne!(updated.updated_at, row.updated_at);
        let maps: i64 = s.conn.query_row("SELECT COUNT(*) FROM texture_maps WHERE texture_id = ?1", [ID], |r| r.get(0)).unwrap();
        assert_eq!(maps, 1);
        assert!(s.texture_get("tex_ffffffffffff").unwrap().is_none());
    }

    #[test]
    fn records_are_checked() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.texture_map_add(b"albedo").unwrap();
        let missing = crate::library::sha256_hex(b"never added");
        assert_eq!(s.texture_put(&record(ID, &missing, ""), None).unwrap_err(), format!("missing_map: {missing}"));
        let n = format!(r#","normal":{{"sha256":"{missing}"}}"#);
        assert!(s.texture_put(&record(ID, &a, &n), None).unwrap_err().starts_with("missing_map:"));
        for bad in ["tex_0123456789AB", "tex_0123", "0123456789abcdef", "tex_0123456789abc", "../tex_0123456789ab"] {
            assert!(s.texture_put(&record(bad, &a, ""), None).unwrap_err().starts_with("invalid:"), "{bad}");
        }
        assert!(s.texture_put(&record(ID, "ABC", ""), None).unwrap_err().starts_with("invalid:"));
        assert!(s.texture_put(&record(ID, &a, "").replace("\"Oak\"", "\"  \""), None).unwrap_err().starts_with("invalid:"));
        assert!(s.texture_put(&record(ID, &a, "").replace("Oak", &"x".repeat(201)), None).unwrap_err().starts_with("invalid:"));
        assert!(s.texture_put(&format!(r#"{{"id":"{ID}","name":"Oak","maps":{{}}}}"#), None).unwrap_err().contains("albedo"));
        assert!(s.texture_put("not json", None).unwrap_err().starts_with("invalid:"));
        assert!(s.texture_put(&record(ID, &a, ""), Some("data:image/gif;base64,AA")).unwrap_err().starts_with("invalid:"));
        let big = format!("data:image/png;base64,{}", "A".repeat(MAX_THUMBNAIL_BYTES));
        assert!(s.texture_put(&record(ID, &a, ""), Some(&big)).unwrap_err().starts_with("too_large:"));
        assert!(s.texture_map_add(b"").unwrap_err().starts_with("invalid:"));
        assert!(s.texture_list().unwrap().is_empty());
        assert!(s.texture_map_read("nope").unwrap_err().starts_with("invalid:"));
        assert!(s.texture_map_read(&missing).unwrap_err().starts_with("not_found:"));
    }

    #[test]
    fn delete_removes_maps_no_other_texture_uses() {
        let mut s = Store::open_in_memory().unwrap();
        let shared = s.texture_map_add(b"shared albedo").unwrap();
        let own = s.texture_map_add(b"own normal").unwrap();
        s.texture_put(&record(ID, &shared, &format!(r#","normal":{{"sha256":"{own}"}}"#)), None).unwrap();
        s.texture_put(&record("tex_bbbbbbbbbbbb", &shared, ""), None).unwrap();
        assert!(s.texture_delete(ID, false).unwrap());
        assert!(!s.texture_delete(ID, false).unwrap());
        assert!(s.texture_map_read(&own).unwrap_err().starts_with("not_found:"));
        assert_eq!(s.texture_map_read(&shared).unwrap(), b"shared albedo");
        assert!(s.texture_delete("tex_bbbbbbbbbbbb", false).unwrap());
        assert!(s.texture_map_read(&shared).unwrap_err().starts_with("not_found:"));
    }

    const PROFILE: &str = r#"{"id":"p","name":"P","boards":[{"id":"b1","name":"Oak board","finish":{"textureId":"tex_0123456789ab"}}]}"#;

    #[test]
    fn delete_is_refused_while_a_board_uses_the_texture() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.texture_map_add(b"albedo").unwrap();
        s.texture_put(&record(ID, &a, ""), None).unwrap();
        s.seed_profile(PROFILE, "").unwrap();
        assert_eq!(s.texture_delete(ID, false).unwrap_err(), "in_use:Oak board");
        // The draft counts too, each board name once.
        let draft = PROFILE.replace(r#"}}]}"#, r#"}},{"id":"b2","name":"Oak shelf","finish":{"textureId":"tex_0123456789ab"}}]}"#);
        s.save_profile_draft(&draft, 1).unwrap();
        assert_eq!(s.texture_delete(ID, false).unwrap_err(), "in_use:Oak board, Oak shelf");
        assert!(s.texture_get(ID).unwrap().is_some());
        assert!(s.texture_delete(ID, true).unwrap());
        assert!(s.texture_get(ID).unwrap().is_none());
    }

    #[test]
    fn boards_using_a_texture() {
        let p: Value = serde_json::from_str(
            r#"{"boards":[{"name":"A","finish":{"textureId":"t1"}},{"name":"B","finish":{"textureId":"t2"}},{"name":"A","finish":{"textureId":"t1"}},{"id":"c","finish":{"textureId":"t1"}},{"name":"D"}]}"#,
        )
        .unwrap();
        assert_eq!(boards_using_texture(&p, "t1"), ["A", "c"]);
        assert_eq!(boards_using_texture(&p, "t2"), ["B"]);
        assert!(boards_using_texture(&p, "t3").is_empty());
        assert!(boards_using_texture(&Value::Null, "t1").is_empty());
    }

    /// A zip archive with the given entries; a name ending in `/` is a directory.
    fn zip_of(entries: &[(&str, &[u8])], method: zip::CompressionMethod) -> Vec<u8> {
        let mut out = Cursor::new(Vec::new());
        {
            let mut z = zip::ZipWriter::new(&mut out);
            let opts = zip::write::SimpleFileOptions::default().compression_method(method);
            for (name, bytes) in entries {
                if name.ends_with('/') {
                    z.add_directory(*name, opts).unwrap();
                } else {
                    z.start_file(*name, opts).unwrap();
                    z.write_all(bytes).unwrap();
                }
            }
            z.finish().unwrap();
        }
        out.into_inner()
    }

    const LIMITS: ArchiveLimits = ArchiveLimits::DEFAULT;

    #[test]
    fn archive_lists_only_importable_entries() {
        let bytes = zip_of(
            &[
                ("oak/", b""),
                ("oak/Oak_Color.JPG", b"jpg"),
                ("oak/oak_normal.png", b"png"),
                ("oak/model.gltf", b"{}"),
                ("__MACOSX/oak/._Oak_Color.JPG", b"meta"),
                ("oak/.DS_Store", b"ds"),
                ("../evil.png", b"evil"),
                ("oak/../../evil.png", b"evil"),
                ("/abs.png", b"abs"),
                ("oak/readme.pdf", b"pdf"),
                ("oak/noext", b"x"),
                ("LICENSE.txt", b"cc0"),
            ],
            zip::CompressionMethod::Deflated,
        );
        let names: Vec<String> = archive_entries(Cursor::new(&bytes), &LIMITS).unwrap().into_iter().map(|e| e.name).collect();
        assert_eq!(names, ["oak/Oak_Color.JPG", "oak/oak_normal.png", "oak/model.gltf", "LICENSE.txt"]);
        assert_eq!(archive_entries(Cursor::new(&bytes), &LIMITS).unwrap()[0].size, 3);
        assert_eq!(archive_entry_bytes(Cursor::new(&bytes), "oak/oak_normal.png", &LIMITS).unwrap(), b"png");
        for hidden in ["__MACOSX/oak/._Oak_Color.JPG", "oak/.DS_Store", "../evil.png", "oak/readme.pdf", "oak/", "missing.png"] {
            assert!(archive_entry_bytes(Cursor::new(&bytes), hidden, &LIMITS).unwrap_err().starts_with("not_found:"), "{hidden}");
        }
    }

    #[test]
    fn archive_limits_are_enforced() {
        let small = ArchiveLimits { file: 1024 * 1024, entries: 3, total: 1024 * 1024, entry: 8 };
        let many = zip_of(&[("a.png", b"a"), ("b.png", b"b"), ("c.png", b"c"), ("d.png", b"d")], zip::CompressionMethod::Stored);
        assert!(archive_entries(Cursor::new(&many), &small).unwrap_err().starts_with("too_large:"));

        let big = zip_of(&[("big.png", b"0123456789"), ("ok.png", b"01234567")], zip::CompressionMethod::Deflated);
        assert!(archive_entry_bytes(Cursor::new(&big), "big.png", &small).unwrap_err().starts_with("too_large:"));
        assert_eq!(archive_entry_bytes(Cursor::new(&big), "ok.png", &small).unwrap(), b"01234567");

        let total = ArchiveLimits { total: 15, ..small };
        assert!(archive_entries(Cursor::new(&big), &total).unwrap_err().starts_with("too_large:"));
        let file = ArchiveLimits { file: 16, ..small };
        assert!(archive_entries(Cursor::new(&big), &file).unwrap_err().starts_with("too_large:"));

        assert!(archive_entries(Cursor::new(b"not a zip at all"), &LIMITS).unwrap_err().starts_with("invalid:"));
        assert!(archive_entries(Cursor::new(&big[..big.len() / 2]), &LIMITS).unwrap_err().starts_with("invalid:"));
    }

    #[test]
    fn archives_and_files_are_read_from_disk() {
        let dir = std::env::temp_dir().join(format!("timbr-textures-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let zip_path = dir.join("oak.zip");
        std::fs::write(&zip_path, zip_of(&[("oak.png", b"png")], zip::CompressionMethod::Deflated)).unwrap();
        let open = || std::io::BufReader::new(open_file(&zip_path).unwrap());
        assert_eq!(archive_entries(open(), &LIMITS).unwrap(), [ArchiveEntry { name: "oak.png".into(), size: 3 }]);
        assert_eq!(archive_entry_bytes(open(), "oak.png", &LIMITS).unwrap(), b"png");

        let img = dir.join("oak.JPG");
        std::fs::write(&img, b"jpg").unwrap();
        assert_eq!(read_import_file(&img).unwrap(), b"jpg");
        assert!(read_import_file(&zip_path).unwrap_err().starts_with("not_allowed:"));
        assert!(read_import_file(&dir.join("gone.png")).unwrap_err().starts_with("not_found:"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn imports_read_dropped_chosen_or_downloaded_paths_only() {
        let root = std::env::temp_dir().join(format!("timbr-texture-imports-{}", std::process::id()));
        let downloads = root.join("downloads").join("textures");
        std::fs::create_dir_all(&downloads).unwrap();
        let downloaded = downloads.join("oak.zip");
        let outside = root.join("other.zip");
        std::fs::write(&downloaded, b"zip").unwrap();
        std::fs::write(&outside, b"zip").unwrap();
        let (dropped, imports) = (DroppedFiles::default(), TextureImports::default());

        assert!(may_import(&downloaded, &dropped, &imports, &downloads).is_ok());
        assert!(may_import(&downloads.join("..").join("..").join("other.zip"), &dropped, &imports, &downloads).unwrap_err().starts_with("not_allowed:"));
        assert!(may_import(&downloads, &dropped, &imports, &downloads).unwrap_err().starts_with("not_allowed:"));
        assert!(may_import(&outside, &dropped, &imports, &downloads).unwrap_err().starts_with("not_allowed:"));
        dropped.remember([outside.clone()]);
        assert!(may_import(&outside, &dropped, &imports, &downloads).is_ok());
        dropped.remember([]);
        imports.allow(&outside);
        assert!(may_import(&outside, &dropped, &imports, &downloads).is_ok());
        let _ = std::fs::remove_dir_all(&root);
    }
}
