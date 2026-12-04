//! Downloads a catalogue model's files from Hugging Face: `.part` file, resume with a Range request, sha256 check,
//! then rename into place.
use super::store::{part_path, ModelFile};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use tokio::io::AsyncWriteExt;

/// Free space kept after a download, so the computer does not run out.
pub const DISK_MARGIN: u64 = 1024 * 1024 * 1024;
const PROGRESS_EVERY: Duration = Duration::from_millis(200);

/// Progress sent to the interface over a Tauri channel.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase", tag = "event")]
pub enum DownloadEvent {
    /// `downloaded` and `total` count every file of the model.
    Progress { downloaded: u64, total: u64, bytes_per_second: f64 },
    /// The sha256 of a finished file is being computed.
    Verifying { file: String },
    Done,
}

/// Redirects are followed only to Hugging Face's own hosts over https (the files are served from its CDN).
pub fn redirect_allowed(url: &reqwest::Url) -> bool {
    url.scheme() == "https"
        && url.host_str().is_some_and(|h| h == "huggingface.co" || h.ends_with(".huggingface.co") || h.ends_with(".hf.co"))
}

/// The HTTP client for model downloads: redirects restricted to Hugging Face, no overall timeout (files are large).
pub fn client() -> Result<reqwest::Client, String> {
    let policy = reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= 10 {
            attempt.error("too many redirects")
        } else if redirect_allowed(attempt.url()) {
            attempt.follow()
        } else {
            let host = attempt.url().host_str().unwrap_or("?").to_string();
            attempt.error(format!("redirect to {host} refused"))
        }
    });
    reqwest::Client::builder()
        .redirect(policy)
        .connect_timeout(Duration::from_secs(20))
        .read_timeout(Duration::from_secs(60))
        .user_agent("timbr")
        .build()
        .map_err(|e| e.to_string())
}

/// The sha256 of a file, in lowercase hex. Blocking: run it off the async runtime.
pub fn sha256_file(path: &Path) -> std::io::Result<String> {
    let mut f = std::fs::File::open(path)?;
    let mut h = Sha256::new();
    std::io::copy(&mut f, &mut h)?;
    Ok(format!("{:x}", h.finalize()))
}

/// Counts the bytes of the whole model and reports progress at most every 200 ms.
pub struct Progress<'a> {
    pub done_before: u64,
    pub total: u64,
    pub send: &'a (dyn Fn(DownloadEvent) + Send + Sync),
    started: Instant,
    started_at: u64,
    last: Option<Instant>,
}

impl<'a> Progress<'a> {
    pub fn new(done_before: u64, total: u64, send: &'a (dyn Fn(DownloadEvent) + Send + Sync)) -> Self {
        Self { done_before, total, send, started: Instant::now(), started_at: done_before, last: None }
    }

    fn report(&mut self, downloaded: u64, force: bool) {
        if !force && self.last.is_some_and(|t| t.elapsed() < PROGRESS_EVERY) {
            return;
        }
        self.last = Some(Instant::now());
        let secs = self.started.elapsed().as_secs_f64();
        let bytes_per_second = if secs > 0.0 { downloaded.saturating_sub(self.started_at) as f64 / secs } else { 0.0 };
        (self.send)(DownloadEvent::Progress { downloaded, total: self.total, bytes_per_second });
    }
}

/// Downloads one file to `target` through `<target>.part`, resuming what is there, and checks its sha256.
/// Returns `Err("cancelled")` when `cancel` is set (the part file is kept), `Err("sha_mismatch:<file>")` when the bytes
/// are wrong (the part file is deleted).
pub async fn fetch_file(client: &reqwest::Client, url: reqwest::Url, target: &Path, file: &ModelFile, cancel: &AtomicBool, progress: &mut Progress<'_>) -> Result<(), String> {
    if tokio::fs::metadata(target).await.map(|m| m.len() == file.size).unwrap_or(false) {
        progress.done_before += file.size;
        return Ok(());
    }
    if let Some(dir) = target.parent() {
        tokio::fs::create_dir_all(dir).await.map_err(|e| e.to_string())?;
    }
    let part = part_path(target);
    let mut have = tokio::fs::metadata(&part).await.map(|m| m.len()).unwrap_or(0);
    if have > file.size {
        tokio::fs::remove_file(&part).await.map_err(|e| e.to_string())?;
        have = 0;
    }

    if have < file.size {
        let mut req = client.get(url);
        if have > 0 {
            req = req.header(reqwest::header::RANGE, format!("bytes={have}-"));
        }
        let mut res = req.send().await.map_err(network)?;
        let status = res.status();
        let append = status == reqwest::StatusCode::PARTIAL_CONTENT;
        if !append && !status.is_success() {
            return Err(format!("http:{}", status.as_u16()));
        }
        if !append {
            // The server ignored the range: start over.
            have = 0;
        }
        let mut out = tokio::fs::OpenOptions::new().create(true).write(true).append(append).truncate(!append).open(&part).await.map_err(|e| e.to_string())?;
        let mut got = have;
        progress.report(progress.done_before + got, true);
        loop {
            // A tokio file writes in the background: flush before any early return so the part file keeps every byte.
            let chunk = match res.chunk().await {
                Ok(Some(c)) => c,
                Ok(None) => break,
                Err(e) => {
                    out.flush().await.map_err(|e| e.to_string())?;
                    return Err(network(e));
                }
            };
            if cancel.load(Ordering::SeqCst) {
                out.flush().await.map_err(|e| e.to_string())?;
                return Err("cancelled".into());
            }
            out.write_all(&chunk).await.map_err(|e| e.to_string())?;
            got += chunk.len() as u64;
            if got > file.size {
                break;
            }
            progress.report(progress.done_before + got, false);
        }
        out.flush().await.map_err(|e| e.to_string())?;
        drop(out);
        if got < file.size {
            // The connection ended early: what arrived is kept for the next attempt.
            return Err("network: the download stopped before the end".into());
        }
    }

    (progress.send)(DownloadEvent::Verifying { file: file.name.clone() });
    let p: PathBuf = part.clone();
    let sha = tauri::async_runtime::spawn_blocking(move || sha256_file(&p)).await.map_err(|e| e.to_string())?.map_err(|e| e.to_string())?;
    let size = tokio::fs::metadata(&part).await.map(|m| m.len()).unwrap_or(0);
    if size != file.size || sha != file.sha256 {
        let _ = tokio::fs::remove_file(&part).await;
        return Err(format!("sha_mismatch:{}", file.name));
    }
    tokio::fs::rename(&part, target).await.map_err(|e| e.to_string())?;
    progress.done_before += file.size;
    progress.report(progress.done_before, true);
    Ok(())
}

fn network(e: reqwest::Error) -> String {
    format!("network: {e}")
}

/// Free bytes for the user on the disk holding `path` (or its nearest existing parent).
#[cfg(unix)]
pub fn free_space(path: &Path) -> Option<u64> {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;
    let existing = path.ancestors().find(|p| p.exists())?;
    let c = CString::new(existing.as_os_str().as_bytes()).ok()?;
    let mut s: libc::statvfs = unsafe { std::mem::zeroed() };
    if unsafe { libc::statvfs(c.as_ptr(), &mut s) } != 0 {
        return None;
    }
    #[allow(clippy::unnecessary_cast)]
    Some(s.f_bavail as u64 * s.f_frsize as u64)
}

#[cfg(not(unix))]
pub fn free_space(_path: &Path) -> Option<u64> {
    None
}

/// Refuses a download that would not fit with the margin. Unknown free space does not block.
pub fn check_disk(missing: u64, free: Option<u64>) -> Result<(), String> {
    match free {
        Some(free) if free < missing + DISK_MARGIN => Err(format!("disk_full:{}:{free}", missing + DISK_MARGIN)),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::local_models::store::FileRole;
    use std::io::{BufRead, BufReader, Write};
    use std::net::TcpListener;
    use std::sync::Mutex;

    /// A one-file HTTP server on 127.0.0.1 that honours `Range` unless `ranges` is false; `cut` closes the connection
    /// after that many body bytes. Returns its URL and the Range headers it received.
    fn serve(body: Vec<u8>, ranges: bool, cut: Option<usize>) -> (reqwest::Url, std::sync::Arc<Mutex<Vec<Option<String>>>>) {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = reqwest::Url::parse(&format!("http://{}/model.gguf", l.local_addr().unwrap())).unwrap();
        let seen = std::sync::Arc::new(Mutex::new(Vec::new()));
        let log = seen.clone();
        std::thread::spawn(move || {
            for stream in l.incoming() {
                let Ok(mut s) = stream else { continue };
                let mut range = None;
                let mut reader = BufReader::new(s.try_clone().unwrap());
                loop {
                    let mut line = String::new();
                    if reader.read_line(&mut line).unwrap_or(0) == 0 || line == "\r\n" {
                        break;
                    }
                    if let Some(v) = line.to_ascii_lowercase().strip_prefix("range: bytes=") {
                        range = Some(v.trim().trim_end_matches('-').to_string());
                    }
                }
                log.lock().unwrap().push(range.clone());
                let from: usize = if ranges { range.and_then(|r| r.parse().ok()).unwrap_or(0) } else { 0 };
                let slice = &body[from..];
                let status = if from > 0 { "206 Partial Content" } else { "200 OK" };
                let _ = write!(s, "HTTP/1.1 {status}\r\ncontent-length: {}\r\nconnection: close\r\n\r\n", slice.len());
                let n = cut.map(|c| c.min(slice.len())).unwrap_or(slice.len());
                let _ = s.write_all(&slice[..n]);
            }
        });
        (url, seen)
    }

    fn file_for(body: &[u8]) -> ModelFile {
        let mut h = Sha256::new();
        h.update(body);
        ModelFile { name: "model.gguf".into(), size: body.len() as u64, sha256: format!("{:x}", h.finalize()), role: FileRole::Weights }
    }

    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("timbr-dl-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d.join("model.gguf")
    }

    fn run(url: reqwest::Url, target: &Path, file: &ModelFile, cancel: &AtomicBool) -> (Result<(), String>, Vec<DownloadEvent>) {
        let events = Mutex::new(Vec::new());
        let send = |e: DownloadEvent| events.lock().unwrap().push(e);
        let mut p = Progress::new(0, file.size, &send);
        let client = reqwest::Client::new();
        let r = tauri::async_runtime::block_on(fetch_file(&client, url, target, file, cancel, &mut p));
        (r, events.into_inner().unwrap())
    }

    fn body() -> Vec<u8> {
        (0..200_000u32).map(|i| (i % 251) as u8).collect()
    }

    #[test]
    fn downloads_and_verifies() {
        let b = body();
        let (url, _) = serve(b.clone(), true, None);
        let target = tmp("full");
        let (r, events) = run(url, &target, &file_for(&b), &AtomicBool::new(false));
        r.unwrap();
        assert_eq!(std::fs::read(&target).unwrap(), b);
        assert!(!part_path(&target).exists());
        assert!(events.iter().any(|e| matches!(e, DownloadEvent::Verifying { .. })));
        assert!(matches!(events.last(), Some(DownloadEvent::Progress { downloaded, total, .. }) if downloaded == total));
    }

    #[test]
    fn resumes_from_the_part_file() {
        let b = body();
        let (url, seen) = serve(b.clone(), true, None);
        let target = tmp("resume");
        std::fs::write(part_path(&target), &b[..70_000]).unwrap();
        run(url, &target, &file_for(&b), &AtomicBool::new(false)).0.unwrap();
        assert_eq!(seen.lock().unwrap().as_slice(), &[Some("70000".to_string())]);
        assert_eq!(std::fs::read(&target).unwrap(), b);
    }

    #[test]
    fn keeps_what_arrived_when_the_connection_drops() {
        let b = body();
        let (url, _) = serve(b.clone(), true, Some(50_000));
        let target = tmp("cut");
        let (r, _) = run(url.clone(), &target, &file_for(&b), &AtomicBool::new(false));
        assert!(r.unwrap_err().starts_with("network"));
        assert_eq!(std::fs::metadata(part_path(&target)).unwrap().len(), 50_000);
    }

    #[test]
    fn starts_over_when_the_server_ignores_the_range() {
        let b = body();
        let (url, _) = serve(b.clone(), false, None);
        let target = tmp("norange");
        std::fs::write(part_path(&target), &b[..1_000]).unwrap();
        run(url, &target, &file_for(&b), &AtomicBool::new(false)).0.unwrap();
        assert_eq!(std::fs::read(&target).unwrap(), b);
    }

    #[test]
    fn rejects_a_wrong_sha256_and_deletes_the_part() {
        let b = body();
        let (url, _) = serve(b.clone(), true, None);
        let target = tmp("sha");
        let mut f = file_for(&b);
        f.sha256 = "0".repeat(64);
        let (r, _) = run(url, &target, &f, &AtomicBool::new(false));
        assert_eq!(r.unwrap_err(), "sha_mismatch:model.gguf");
        assert!(!target.exists());
        assert!(!part_path(&target).exists());
    }

    #[test]
    fn cancel_keeps_the_part_file() {
        let b = body();
        let (url, _) = serve(b.clone(), true, None);
        let target = tmp("cancel");
        let (r, _) = run(url, &target, &file_for(&b), &AtomicBool::new(true));
        assert_eq!(r.unwrap_err(), "cancelled");
        assert!(part_path(&target).exists());
        assert!(!target.exists());
    }

    #[test]
    fn redirects_stay_on_hugging_face() {
        let ok = |u: &str| redirect_allowed(&reqwest::Url::parse(u).unwrap());
        assert!(ok("https://huggingface.co/a/b"));
        assert!(ok("https://cdn-lfs.huggingface.co/x"));
        assert!(ok("https://us.aws.cdn.hf.co/xet-bridge-us/x"));
        assert!(ok("https://cas-bridge.xethub.hf.co/x"));
        assert!(!ok("http://cdn-lfs.huggingface.co/x"));
        assert!(!ok("https://huggingface.co.evil.com/x"));
        assert!(!ok("https://evilhf.co/x"));
        assert!(!ok("https://example.com/huggingface.co"));
    }

    #[test]
    fn disk_check() {
        assert!(check_disk(100, Some(DISK_MARGIN + 100)).is_ok());
        assert_eq!(check_disk(100, Some(5)).unwrap_err(), format!("disk_full:{}:5", DISK_MARGIN + 100));
        assert!(check_disk(100, None).is_ok());
        assert!(free_space(&std::env::temp_dir().join("does/not/exist")).unwrap_or(1) > 0);
    }
}
