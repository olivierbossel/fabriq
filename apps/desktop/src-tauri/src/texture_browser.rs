//! The mtextur tab: https://www.mtextur.com in a child webview of the main window, placed by the front end over the
//! overlay's mtextur tab, that hands each texture download to the main webview's import dialog.
//!
//! What the site can do is kept small on purpose:
//! - the webview belongs to no capability (`capabilities/default.json` targets the `main` webview only, not the main
//!   window, whose pattern would also match its child webviews), so its pages have no IPC (tested below);
//! - timbr injects no script and never reads the pages: it only sees the URLs it is asked to navigate to and the
//!   downloads the user starts;
//! - navigation stays on the hosts of `ALLOWED_HOSTS` (and their subdomains); other links open in the system browser.
//!
//! It is hidden, not destroyed, when the tab or the overlay closes, so the page and the login stay; it is destroyed when
//! the browser is turned off. Its website data (the user's mtextur login) lives in its own persistent store. Downloads go to
//! `<app data>/downloads/textures/<random>.<ext>` (the only folder `textures.rs` reads without a drop or a dialog) and
//! are announced to `main` with `texture-downloaded`. Files are deleted once their import is done
//! (`texture_download_discard`), and any left after 7 days when the app starts.
//!
//! Its commands are `async`, so they run off the main thread: a synchronous command runs on it, and on Windows creating
//! a webview there waits for WebView2, which waits for that same thread, and the app freezes.
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::webview::{DownloadEvent, NewWindowResponse};
use tauri::{AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Rect, Runtime, Url, WebviewBuilder, WebviewUrl};
use tauri_plugin_opener::OpenerExt;

pub const LABEL: &str = "texture-browser";
const HOME: &str = "https://www.mtextur.com/";
/// Hosts the window may show, with their subdomains. Login and file hosts the site turns out to use are added here
/// (checked with the user in the real app; links elsewhere simply open in the system browser).
pub const ALLOWED_HOSTS: &[&str] = &["mtextur.com"];
/// Extensions (lowercase) of the downloads kept: archives, images and glTF.
pub const DOWNLOAD_EXTENSIONS: &[&str] = &["zip", "jpg", "jpeg", "png", "webp", "tif", "tiff", "glb", "gltf"];
/// Largest download kept, as the archive limit of `textures.rs`.
pub const MAX_DOWNLOAD: u64 = 512 * 1024 * 1024;
/// Downloads left over (an import never finished) are deleted after this long.
pub const KEEP_DOWNLOADS: Duration = Duration::from_secs(7 * 24 * 3600);
/// The window's own website data store (cookies, local storage): a fixed id, so the login lasts between runs.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
const DATA_STORE: [u8; 16] = *b"timbr-mtextur-01";

/// What `main` hears when a download is kept.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TextureDownloaded {
    pub path: String,
    pub page_url: String,
    pub file_name: String,
    /// A file of timbr's downloads folder (deleted once imported), not one of the user's Downloads.
    pub temporary: bool,
}

/// What `main` hears when a download is refused (its type or size).
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TextureDownloadRefused {
    pub file_name: String,
    /// `type` or `size`.
    pub reason: String,
}

/// Downloads under way: their URL → where they go and their name; whether the webview is shown.
#[derive(Default)]
pub struct TextureBrowser {
    pending: Mutex<HashMap<String, (PathBuf, String)>>,
    shown: AtomicBool,
}

impl TextureBrowser {
    /// The webview is shown over the overlay's mtextur tab (the menu's overlay items are enabled then).
    pub fn shown(&self) -> bool {
        self.shown.load(Ordering::Relaxed)
    }
}

/// A box of the main window in logical pixels, as the front end measures it; `None` when not drawable.
pub fn view_rect(x: f64, y: f64, width: f64, height: f64) -> Option<(LogicalPosition<f64>, LogicalSize<f64>)> {
    let ok = [x, y, width, height].iter().all(|v| v.is_finite()) && width >= 1.0 && height >= 1.0;
    ok.then(|| (LogicalPosition::new(x.round(), y.round()), LogicalSize::new(width.round(), height.round())))
}

/// A host is allowed when it is one of `allowed` or a subdomain of one.
pub fn host_allowed(host: &str, allowed: &[&str]) -> bool {
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    allowed.iter().any(|a| host == *a || host.ends_with(&format!(".{a}")))
}

/// What the window does with a navigation: stay (allowed page or an inner document), hand it to the system browser,
/// or refuse it (other schemes).
#[derive(Debug, PartialEq, Eq)]
pub enum Navigation {
    Stay,
    External,
    Refuse,
}

pub fn navigation(url: &Url, allowed: &[&str], http_host: Option<&str>) -> Navigation {
    match url.scheme() {
        // Documents the page makes itself (frames, downloads from blobs).
        "about" | "blob" | "data" => Navigation::Stay,
        "https" if url.host_str().is_some_and(|h| host_allowed(h, allowed)) => Navigation::Stay,
        // The debug stand-in page may be plain http on localhost.
        "http" if http_host.is_some() && url.host_str() == http_host => Navigation::Stay,
        "http" | "https" | "mailto" => Navigation::External,
        _ => Navigation::Refuse,
    }
}

/// The kept extension of a download from its suggested file name, else from its URL; `None` refuses it.
pub fn download_extension(file_name: &str, url: &Url) -> Option<String> {
    let ext_of = |name: &str| Path::new(name).extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase);
    let from_url = url.path_segments().and_then(|mut s| s.next_back().map(str::to_owned)).unwrap_or_default();
    [ext_of(file_name), ext_of(&from_url)].into_iter().flatten().find(|e| DOWNLOAD_EXTENSIONS.contains(&e.as_str()))
}

/// The name shown for a download: the suggested file name, else the last part of the URL.
pub fn download_name(suggested: &Path, url: &Url) -> String {
    suggested
        .file_name()
        .and_then(|n| n.to_str())
        .filter(|n| !n.is_empty())
        .map(str::to_owned)
        .or_else(|| url.path_segments().and_then(|mut s| s.next_back().map(str::to_owned)).filter(|s| !s.is_empty()))
        .unwrap_or_else(|| "texture".into())
}

/// 32 hex digits that no other download has.
fn random_name() -> String {
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let mut h = Sha256::new();
    h.update(nanos.to_le_bytes());
    h.update(COUNTER.fetch_add(1, Ordering::Relaxed).to_le_bytes());
    h.update(std::process::id().to_le_bytes());
    let digest = h.finalize();
    digest[..16].iter().map(|b| format!("{b:02x}")).collect()
}

pub fn downloads_dir<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("downloads").join("textures"))
}

/// Deletes the files of `dir` older than `keep`; returns how many.
pub fn sweep(dir: &Path, keep: Duration, now: SystemTime) -> usize {
    let Ok(entries) = std::fs::read_dir(dir) else { return 0 };
    let mut n = 0;
    for e in entries.flatten() {
        let Ok(meta) = e.metadata() else { continue };
        let old = meta.modified().ok().and_then(|m| now.duration_since(m).ok()).is_some_and(|age| age > keep);
        if meta.is_file() && old && std::fs::remove_file(e.path()).is_ok() {
            n += 1;
        }
    }
    n
}

/// The page the webview opens: mtextur in the app's language, or (debug builds) `TIMBR_TEXTURE_BROWSER_URL`, a local
/// stand-in page for tests.
fn start_url(locale: &str) -> (Url, Option<String>) {
    #[cfg(debug_assertions)]
    if let Some(u) = std::env::var("TIMBR_TEXTURE_BROWSER_URL").ok().and_then(|u| Url::parse(&u).ok()) {
        let host = u.host_str().map(str::to_owned);
        return (u, host);
    }
    let mut u = Url::parse(HOME).expect("home url");
    let locale: String = locale.chars().filter(|c| c.is_ascii_alphabetic() || *c == '-').take(8).collect();
    if !locale.is_empty() {
        u.query_pairs_mut().append_pair("locale", &locale);
    }
    (u, None)
}

fn open_external<R: Runtime>(app: &AppHandle<R>, url: &Url) {
    let _ = app.opener().open_url(url.as_str(), None::<&str>);
}

fn set_shown<R: Runtime>(app: &AppHandle<R>, shown: bool) {
    if let Some(state) = app.try_state::<TextureBrowser>() {
        state.shown.store(shown, Ordering::Relaxed);
    }
    crate::menu::refresh(app);
}

/// Shows mtextur over the given box of the main window: creates the child webview the first time, else moves it there
/// and shows it again (its page and login kept).
#[tauri::command]
pub async fn texture_browser_open<R: Runtime>(app: AppHandle<R>, locale: String, x: f64, y: f64, width: f64, height: f64) -> Result<(), String> {
    let (position, size) = view_rect(x, y, width, height).ok_or("invalid: empty box")?;
    if let Some(w) = app.get_webview(LABEL) {
        w.set_bounds(Rect { position: position.into(), size: size.into() }).map_err(|e| e.to_string())?;
        w.show().map_err(|e| e.to_string())?;
        set_shown(&app, true);
        return Ok(());
    }
    let main = app.get_window(crate::window_session::MAIN).ok_or("not_found: main window")?;
    let (url, http_host) = start_url(&locale);
    let dir = downloads_dir(&app)?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    let nav_app = app.clone();
    let nav_host = http_host.clone();
    let new_app = app.clone();
    let new_host = http_host.clone();
    let dl_app = app.clone();
    let builder = WebviewBuilder::new(LABEL, WebviewUrl::External(url))
        .on_navigation(move |u| match navigation(u, ALLOWED_HOSTS, nav_host.as_deref()) {
            Navigation::Stay => true,
            Navigation::External => {
                open_external(&nav_app, u);
                false
            }
            Navigation::Refuse => false,
        })
        .on_new_window(move |u, _features| {
            match navigation(&u, ALLOWED_HOSTS, new_host.as_deref()) {
                Navigation::Stay => {
                    if let Some(w) = new_app.get_webview(LABEL) {
                        let _ = w.navigate(u);
                    }
                }
                Navigation::External => open_external(&new_app, &u),
                Navigation::Refuse => {}
            }
            NewWindowResponse::Deny
        })
        .on_download(move |webview, event| on_download(&dl_app, &dir, webview.url().ok(), event));
    #[cfg(target_os = "macos")]
    let builder = builder.profile_identifier(DATA_STORE);
    #[cfg(not(target_os = "macos"))]
    let builder = builder.data_directory(downloads_dir(&app)?.parent().map(|p| p.join("mtextur-webview")).unwrap_or_default());
    main.add_child(builder, position, size).map_err(|e| e.to_string())?;
    set_shown(&app, true);
    Ok(())
}

/// Moves and sizes the webview over the tab's box (the window or the overlay changed size).
#[tauri::command]
pub async fn texture_browser_bounds<R: Runtime>(app: AppHandle<R>, x: f64, y: f64, width: f64, height: f64) -> Result<(), String> {
    let (Some(w), Some((position, size))) = (app.get_webview(LABEL), view_rect(x, y, width, height)) else { return Ok(()) };
    w.set_bounds(Rect { position: position.into(), size: size.into() }).map_err(|e| e.to_string())
}

/// Hides the webview (another tab, the overlay closed, a dialog over it), keeping its page and login, and gives the
/// keyboard back to the main webview.
#[tauri::command]
pub async fn texture_browser_hide<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    let was_shown = app.try_state::<TextureBrowser>().is_some_and(|s| s.shown());
    if let Some(w) = app.get_webview(LABEL) {
        w.hide().map_err(|e| e.to_string())?;
    }
    set_shown(&app, false);
    if was_shown && let Some(main) = app.get_webview(crate::window_session::MAIN) {
        let _ = main.set_focus();
    }
    Ok(())
}

/// Destroys the webview (the browser turned off).
#[tauri::command]
pub async fn texture_browser_close<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    if let Some(w) = app.get_webview(LABEL) {
        w.close().map_err(|e| e.to_string())?;
    }
    set_shown(&app, false);
    Ok(())
}

/// Deletes a downloaded file once its import is added or dismissed (only files of the downloads folder).
#[tauri::command]
pub fn texture_download_discard<R: Runtime>(app: AppHandle<R>, path: String) -> Result<(), String> {
    let dir = downloads_dir(&app)?;
    let p = Path::new(&path);
    match (p.canonicalize(), dir.canonicalize()) {
        (Ok(p), Ok(d)) if p.starts_with(&d) && p != d => std::fs::remove_file(p).map_err(|e| e.to_string()),
        (Err(_), _) => Ok(()), // already gone
        _ => Err("not_allowed: not a texture download".into()),
    }
}

fn on_download<R: Runtime>(app: &AppHandle<R>, dir: &Path, page: Option<Url>, event: DownloadEvent<'_>) -> bool {
    let Some(state) = app.try_state::<TextureBrowser>() else { return false };
    match event {
        DownloadEvent::Requested { url, destination } => {
            let name = download_name(destination, &url);
            let Some(ext) = download_extension(&name, &url) else {
                let _ = app.emit_to("main", "texture-download-refused", TextureDownloadRefused { file_name: name, reason: "type".into() });
                return false;
            };
            let path = dir.join(format!("{}.{ext}", random_name()));
            *destination = path.clone();
            if let Ok(mut p) = state.pending.lock() {
                p.insert(url.to_string(), (path, name));
            }
            true
        }
        DownloadEvent::Finished { url, success, .. } => {
            let Some((path, name)) = state.pending.lock().ok().and_then(|mut p| p.remove(url.as_str())) else { return true };
            let size = std::fs::metadata(&path).map(|m| m.len()).ok();
            match size {
                Some(n) if success && n > 0 && n <= MAX_DOWNLOAD => {
                    let page_url = page.map(|u| u.to_string()).unwrap_or_default();
                    let _ = app.emit_to("main", "texture-downloaded", TextureDownloaded { path: path.to_string_lossy().into_owned(), page_url, file_name: name, temporary: true });
                }
                _ => {
                    let _ = std::fs::remove_file(&path);
                    if success {
                        let _ = app.emit_to("main", "texture-download-refused", TextureDownloadRefused { file_name: name, reason: "size".into() });
                    }
                }
            }
            true
        }
        _ => true,
    }
}

/// At start: downloads left for more than 7 days go.
pub fn setup<R: Runtime>(app: &AppHandle<R>) {
    if let Ok(dir) = downloads_dir(app) {
        sweep(&dir, KEEP_DOWNLOADS, SystemTime::now());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn u(s: &str) -> Url {
        Url::parse(s).unwrap()
    }

    #[test]
    fn allows_mtextur_and_its_subdomains_only() {
        assert!(host_allowed("mtextur.com", ALLOWED_HOSTS));
        assert!(host_allowed("www.mtextur.com", ALLOWED_HOSTS));
        assert!(host_allowed("cdn.files.MTEXTUR.com.", ALLOWED_HOSTS));
        assert!(!host_allowed("mtextur.com.evil.example", ALLOWED_HOSTS));
        assert!(!host_allowed("notmtextur.com", ALLOWED_HOSTS));
        assert!(!host_allowed("example.com", ALLOWED_HOSTS));
    }

    #[test]
    fn navigation_stays_on_https_mtextur_and_sends_the_rest_out() {
        assert_eq!(navigation(&u("https://www.mtextur.com/de/textures?x=1"), ALLOWED_HOSTS, None), Navigation::Stay);
        assert_eq!(navigation(&u("http://www.mtextur.com/"), ALLOWED_HOSTS, None), Navigation::External);
        assert_eq!(navigation(&u("https://www.egger.com/decor"), ALLOWED_HOSTS, None), Navigation::External);
        assert_eq!(navigation(&u("mailto:info@example.com"), ALLOWED_HOSTS, None), Navigation::External);
        assert_eq!(navigation(&u("about:blank"), ALLOWED_HOSTS, None), Navigation::Stay);
        assert_eq!(navigation(&u("file:///etc/passwd"), ALLOWED_HOSTS, None), Navigation::Refuse);
        assert_eq!(navigation(&u("tauri://localhost/"), ALLOWED_HOSTS, None), Navigation::Refuse);
        assert_eq!(navigation(&u("javascript:alert(1)"), ALLOWED_HOSTS, None), Navigation::Refuse);
        // The debug stand-in page.
        assert_eq!(navigation(&u("http://127.0.0.1:8765/index.html"), ALLOWED_HOSTS, Some("127.0.0.1")), Navigation::Stay);
        assert_eq!(navigation(&u("http://127.0.0.1:8765/index.html"), ALLOWED_HOSTS, None), Navigation::External);
    }

    #[test]
    fn keeps_texture_files_only() {
        let any = u("https://cdn.mtextur.com/get?id=1");
        assert_eq!(download_extension("Oak_H1145_2800x2070mm.ZIP", &any).as_deref(), Some("zip"));
        assert_eq!(download_extension("decor.jpeg", &any).as_deref(), Some("jpeg"));
        assert_eq!(download_extension("model.glb", &any).as_deref(), Some("glb"));
        assert_eq!(download_extension("setup.exe", &any), None);
        assert_eq!(download_extension("data.pdf", &any), None);
        assert_eq!(download_extension("noext", &any), None);
        assert_eq!(download_extension("", &u("https://cdn.mtextur.com/files/oak.tif")).as_deref(), Some("tif"));
        assert_eq!(download_extension("archive.zip.exe", &any), None);
    }

    #[test]
    fn names_downloads() {
        assert_eq!(download_name(Path::new("/Users/x/Downloads/Oak.zip"), &u("https://a.mtextur.com/f/1")), "Oak.zip");
        assert_eq!(download_name(Path::new(""), &u("https://a.mtextur.com/f/walnut.png")), "walnut.png");
        assert_eq!(download_name(Path::new(""), &u("https://a.mtextur.com/")), "texture");
    }

    #[test]
    fn event_payload_is_camel_case() {
        let v = serde_json::to_value(TextureDownloaded { path: "/a/b.zip".into(), page_url: "https://www.mtextur.com/x".into(), file_name: "Oak.zip".into(), temporary: true }).unwrap();
        assert_eq!(v, serde_json::json!({ "path": "/a/b.zip", "pageUrl": "https://www.mtextur.com/x", "fileName": "Oak.zip", "temporary": true }));
        let r = serde_json::to_value(TextureDownloadRefused { file_name: "x.exe".into(), reason: "type".into() }).unwrap();
        assert_eq!(r, serde_json::json!({ "fileName": "x.exe", "reason": "type" }));
    }

    #[test]
    fn random_names_differ() {
        let a = random_name();
        assert_eq!(a.len(), 32);
        assert_ne!(a, random_name());
    }

    #[test]
    fn start_page_carries_the_locale() {
        let (url, host) = start_url("fr");
        if std::env::var("TIMBR_TEXTURE_BROWSER_URL").is_err() {
            assert_eq!(url.as_str(), "https://www.mtextur.com/?locale=fr");
            assert_eq!(host, None);
            assert_eq!(start_url("de\"><x").0.as_str(), "https://www.mtextur.com/?locale=dex");
        }
    }

    /// Tauri's rule: a capability applies to a webview when one of its `windows` patterns matches the webview's window
    /// label or one of its `webviews` patterns matches the webview's label (`*` matches any run of characters).
    fn capability_applies(cap: &serde_json::Value, window: &str, webview: &str) -> bool {
        fn glob(p: &str, s: &str) -> bool {
            match p.split_once('*') {
                None => p == s,
                Some((head, tail)) => s.starts_with(head) && (0..=s.len() - head.len()).any(|i| glob(tail, &s[head.len() + i..])),
            }
        }
        let any = |key: &str, label: &str| cap[key].as_array().is_some_and(|ps| ps.iter().filter_map(|p| p.as_str()).any(|p| glob(p, label)));
        any("windows", window) || any("webviews", webview)
    }

    #[test]
    fn the_mtextur_webview_gets_no_capability() {
        let cap: serde_json::Value = serde_json::from_str(include_str!("../capabilities/default.json")).unwrap();
        // The main webview keeps its IPC; the child webview of the same window has none.
        assert!(capability_applies(&cap, "main", "main"));
        assert!(!capability_applies(&cap, "main", LABEL));
        // The rule itself: a window pattern would have matched the child.
        let by_window = serde_json::json!({ "windows": ["main"] });
        assert!(capability_applies(&by_window, "main", LABEL));
        assert!(capability_applies(&serde_json::json!({ "webviews": ["ma*"] }), "x", "main"));
        assert!(!capability_applies(&serde_json::json!({ "webviews": ["ma*n"] }), "x", "texture-browser"));
        // Nothing else in the folder grants it either.
        for entry in std::fs::read_dir(concat!(env!("CARGO_MANIFEST_DIR"), "/capabilities")).unwrap().flatten() {
            let text = std::fs::read_to_string(entry.path()).unwrap();
            let other: serde_json::Value = serde_json::from_str(&text).unwrap();
            assert!(!capability_applies(&other, "main", LABEL), "{} grants the mtextur webview", entry.path().display());
        }
    }

    /// A synchronous command creating the webview froze the app on Windows (see the module's doc).
    #[test]
    fn webview_commands_are_async() {
        let src = include_str!("texture_browser.rs");
        for name in ["texture_browser_open", "texture_browser_bounds", "texture_browser_hide", "texture_browser_close"] {
            assert!(src.contains(&format!("#[tauri::command]\npub async fn {name}<")), "{name} must be an async command");
        }
    }

    #[test]
    fn view_rects_must_be_drawable() {
        let (p, s) = view_rect(24.4, 112.6, 1231.5, 600.0).unwrap();
        assert_eq!((p.x, p.y, s.width, s.height), (24.0, 113.0, 1232.0, 600.0));
        assert!(view_rect(0.0, 0.0, 0.0, 100.0).is_none());
        assert!(view_rect(f64::NAN, 0.0, 10.0, 10.0).is_none());
        assert!(view_rect(0.0, 0.0, 10.0, f64::INFINITY).is_none());
    }

    #[test]
    fn sweeps_old_downloads() {
        let dir = std::env::temp_dir().join(format!("timbr-sweep-{}", random_name()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("a.zip"), b"x").unwrap();
        let now = SystemTime::now();
        assert_eq!(sweep(&dir, KEEP_DOWNLOADS, now), 0);
        assert_eq!(sweep(&dir, KEEP_DOWNLOADS, now + Duration::from_secs(8 * 24 * 3600)), 1);
        assert!(!dir.join("a.zip").exists());
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
