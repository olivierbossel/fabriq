//! A connected folder of this computer (or a network drive the system mounted).
use super::{hidden, litter, parts, Entry};
use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};

fn coded(root: &Path, e: std::io::Error) -> String {
    match e.kind() {
        // The folder itself is gone: a drive unplugged, a share not mounted.
        _ if !root.is_dir() => format!("offline: {} is not there", root.display()),
        ErrorKind::NotFound => format!("not_found: {e}"),
        ErrorKind::PermissionDenied => format!("denied: {e}"),
        ErrorKind::AlreadyExists => format!("exists: {e}"),
        ErrorKind::StorageFull => format!("full: {e}"),
        _ => format!("failed: {e}"),
    }
}

/// The path on disk, following links only while they stay inside the folder.
fn resolve(root: &Path, path: &str) -> Result<PathBuf, String> {
    let names = parts(path)?;
    // On Windows `C:` or a stream name would leave the folder.
    if cfg!(windows) && names.iter().any(|n| n.contains(':')) {
        return Err(format!("invalid: {path}"));
    }
    let real_root = root.canonicalize().map_err(|e| coded(root, e))?;
    let full = names.iter().fold(real_root.clone(), |p, n| p.join(n)).canonicalize().map_err(|e| coded(root, e))?;
    if !full.starts_with(&real_root) {
        return Err("denied: a link leads outside the folder".into());
    }
    Ok(full)
}

/// Where a new file or folder goes: its parent must be inside.
fn resolve_new(root: &Path, path: &str) -> Result<PathBuf, String> {
    let names = parts(path)?;
    let Some((name, parents)) = names.split_last() else { return Err("invalid: an empty path".into()) };
    if cfg!(windows) && name.contains(':') {
        return Err(format!("invalid: {path}"));
    }
    Ok(resolve(root, &parents.join("/"))?.join(name))
}

pub fn list(root: &Path, path: &str) -> Result<Vec<Entry>, String> {
    let dir = resolve(root, path)?;
    let mut out = Vec::new();
    for e in std::fs::read_dir(&dir).map_err(|e| coded(root, e))? {
        let Ok(e) = e else { continue };
        let Ok(name) = e.file_name().into_string() else { continue };
        // Links are left out: a scan could otherwise go round in circles.
        let Ok(meta) = e.metadata() else { continue };
        if hidden(&name) || meta.is_symlink() || parts(&name).is_err() {
            continue;
        }
        let modified = meta.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as i64);
        out.push(Entry { name, dir: meta.is_dir(), size: if meta.is_dir() { 0 } else { meta.len() }, modified });
    }
    Ok(out)
}

pub fn read(root: &Path, path: &str, limit: u64) -> Result<Vec<u8>, String> {
    let file = resolve(root, path)?;
    let meta = std::fs::metadata(&file).map_err(|e| coded(root, e))?;
    if !meta.is_file() {
        return Err(format!("invalid: {path} is not a file"));
    }
    let mut bytes = Vec::new();
    std::fs::File::open(&file).and_then(|f| f.take(limit + 1).read_to_end(&mut bytes)).map_err(|e| coded(root, e))?;
    if bytes.len() as u64 > limit {
        return Err(format!("too_large: {path}"));
    }
    Ok(bytes)
}

pub fn create_new(root: &Path, path: &str, bytes: &[u8]) -> Result<(), String> {
    let file = resolve_new(root, path)?;
    let mut f = std::fs::OpenOptions::new().write(true).create_new(true).open(&file).map_err(|e| coded(root, e))?;
    if let Err(e) = f.write_all(bytes).and_then(|()| f.sync_all()) {
        drop(f);
        // The partial file is ours: created just above.
        let _ = std::fs::remove_file(&file);
        return Err(coded(root, e));
    }
    Ok(())
}

/// Writes a file in one step, over the one that is there: a reader sees the old content or the new one.
pub fn replace(root: &Path, path: &str, bytes: &[u8]) -> Result<(), String> {
    let file = resolve_new(root, path)?;
    let name = file.file_name().and_then(|n| n.to_str()).unwrap_or_default();
    let tmp = file.with_file_name(format!(".{name}.{}.tmp", super::new_id()));
    let write = || -> std::io::Result<()> {
        let mut f = std::fs::File::create(&tmp)?;
        f.write_all(bytes)?;
        f.sync_all()?;
        std::fs::rename(&tmp, &file)
    };
    write().map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        coded(root, e)
    })
}

/// Deletes a file; one that is already gone is fine.
pub fn delete(root: &Path, path: &str) -> Result<(), String> {
    let file = match resolve(root, path) {
        Err(e) if e.starts_with("not_found:") => return Ok(()),
        r => r?,
    };
    if !file.is_file() {
        return Err(format!("invalid: {path} is not a file"));
    }
    match std::fs::remove_file(&file) {
        Err(e) if e.kind() != ErrorKind::NotFound => Err(coded(root, e)),
        _ => Ok(()),
    }
}

pub fn create_dir(root: &Path, path: &str) -> Result<(), String> {
    let dir = resolve_new(root, path)?;
    match std::fs::create_dir(&dir) {
        Err(e) if !(e.kind() == ErrorKind::AlreadyExists && dir.is_dir()) => Err(coded(root, e)),
        _ => Ok(()),
    }
}

/// Creates a folder that is not there yet. `exists:` when it is, so that two computers never share one by accident.
pub fn make_dir(root: &Path, path: &str) -> Result<(), String> {
    std::fs::create_dir(resolve_new(root, path)?).map_err(|e| coded(root, e))
}

/// Renames a file or a folder. `exists:` when the name is taken by something else (capitals alone may change).
pub fn rename(root: &Path, from: &str, to: &str) -> Result<(), String> {
    let (from, to) = (resolve(root, from)?, resolve_new(root, to)?);
    if std::fs::symlink_metadata(&to).is_ok() && to.canonicalize().ok().as_ref() != Some(&from) {
        return Err(format!("exists: {}", to.display()));
    }
    std::fs::rename(&from, &to).map_err(|e| coded(root, e))
}

/// Deletes a folder with nothing in it but what the system left there. `exists:` when it holds something.
pub fn remove_dir(root: &Path, path: &str) -> Result<(), String> {
    let dir = match resolve(root, path) {
        Err(e) if e.starts_with("not_found:") => return Ok(()),
        r => r?,
    };
    let names: Vec<_> = std::fs::read_dir(&dir).map_err(|e| coded(root, e))?.filter_map(Result::ok).map(|e| e.file_name()).collect();
    if !names.iter().all(|n| n.to_str().is_some_and(litter)) {
        return Err(format!("exists: {path} is not empty"));
    }
    for n in names {
        std::fs::remove_file(dir.join(n)).map_err(|e| coded(root, e))?;
    }
    std::fs::remove_dir(&dir).map_err(|e| coded(root, e))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::folders::tests::tempdir;

    #[test]
    fn reads_lists_and_never_replaces() {
        let root = tempdir();
        create_dir(&root, "Egger").unwrap();
        create_dir(&root, "Egger").unwrap();
        create_new(&root, "Egger/a.txt", b"one").unwrap();
        assert!(create_new(&root, "Egger/a.txt", b"two").unwrap_err().starts_with("exists:"));
        assert_eq!(read(&root, "Egger/a.txt", 10).unwrap(), b"one");
        assert!(read(&root, "Egger/a.txt", 2).unwrap_err().starts_with("too_large:"));
        assert!(read(&root, "Egger/b.txt", 2).unwrap_err().starts_with("not_found:"));
        std::fs::write(root.join(".DS_Store"), b"x").unwrap();
        let top = list(&root, "").unwrap();
        assert_eq!(top.len(), 1);
        assert!(top[0].dir);
        let inside = list(&root, "Egger").unwrap();
        assert_eq!((inside[0].name.as_str(), inside[0].size), ("a.txt", 3));
        assert!(inside[0].modified > 0);
        std::fs::remove_dir_all(&root).unwrap();
        assert!(list(&root, "").unwrap_err().starts_with("offline:"));
    }

    #[test]
    fn replaces_and_deletes_one_file() {
        let root = tempdir();
        create_dir(&root, "locks").unwrap();
        replace(&root, "locks/a.json", b"one").unwrap();
        replace(&root, "locks/a.json", b"two").unwrap();
        assert_eq!(read(&root, "locks/a.json", 10).unwrap(), b"two");
        assert_eq!(std::fs::read_dir(root.join("locks")).unwrap().count(), 1, "nothing is left beside it");
        delete(&root, "locks/a.json").unwrap();
        delete(&root, "locks/a.json").unwrap();
        assert!(list(&root, "locks").unwrap().is_empty());
        assert!(delete(&root, "locks").unwrap_err().starts_with("invalid:"), "never a folder");
        assert!(delete(&root, "../x").unwrap_err().starts_with("invalid:"));
        std::fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn folders_are_made_once_renamed_and_removed_when_empty() {
        let root = tempdir();
        make_dir(&root, "Kitchen").unwrap();
        assert!(make_dir(&root, "Kitchen").unwrap_err().starts_with("exists:"));
        assert!(make_dir(&root, "none/Kitchen").unwrap_err().starts_with("not_found:"));
        create_new(&root, "Kitchen/a.timbr", b"x").unwrap();
        make_dir(&root, "Bath").unwrap();
        // An empty folder would be replaced without a word on macOS and Linux.
        assert!(rename(&root, "Kitchen", "Bath").unwrap_err().starts_with("exists:"));
        assert!(rename(&root, "none", "Other").unwrap_err().starts_with("not_found:"));
        assert!(rename(&root, "Kitchen", "../out").unwrap_err().starts_with("invalid:"));
        rename(&root, "Kitchen", "kitchen").unwrap();
        rename(&root, "kitchen", "Kitchen 2").unwrap();
        assert_eq!(read(&root, "Kitchen 2/a.timbr", 10).unwrap(), b"x");
        assert!(remove_dir(&root, "Kitchen 2").unwrap_err().starts_with("exists:"));
        delete(&root, "Kitchen 2/a.timbr").unwrap();
        std::fs::write(root.join("Kitchen 2/.DS_Store"), b"").unwrap();
        remove_dir(&root, "Kitchen 2").unwrap();
        remove_dir(&root, "Kitchen 2").unwrap();
        assert_eq!(list(&root, "").unwrap().len(), 1);
        std::fs::remove_dir_all(&root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn links_cannot_lead_out() {
        let root = tempdir();
        let outside = tempdir();
        std::fs::write(outside.join("secret.txt"), b"s").unwrap();
        std::os::unix::fs::symlink(&outside, root.join("out")).unwrap();
        assert!(read(&root, "out/secret.txt", 10).unwrap_err().starts_with("denied:"));
        assert!(create_new(&root, "out/new.txt", b"x").unwrap_err().starts_with("denied:"));
        assert!(list(&root, "").unwrap().is_empty());
        std::fs::remove_dir_all(root).unwrap();
        std::fs::remove_dir_all(outside).unwrap();
    }
}
