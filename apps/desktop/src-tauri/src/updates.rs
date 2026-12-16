//! Automatic updates: the published release is checked, downloaded and installed here, so the webview needs no updater
//! permission. The interface asks for each step; nothing is downloaded or installed on its own.
//!
//! The manifest and the installers come from the public releases repository (`plugins.updater` in tauri.conf.json). Each
//! installer is signed with timbr's key and the signature names its version, so neither a changed file nor an older
//! release under a newer number is installed.
//!
//! Errors are "code: message" (see `code`).
use serde::Serialize;
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, State, ipc::Channel};
use tauri_plugin_updater::{Error, Update, UpdaterExt};
use tokio::sync::Mutex;

const CHECK_TIMEOUT: Duration = Duration::from_secs(20);
const CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
/// A download that receives nothing for this long has failed (the whole download has no limit: slow lines exist).
const STALL_TIMEOUT: Duration = Duration::from_secs(60);

/// The newer release found by the last check, and its installer once downloaded (kept for another try at installing).
struct Found {
    update: Update,
    installer: Option<Arc<Vec<u8>>>,
}

#[derive(Default)]
pub struct Updates(Mutex<Option<Found>>);

#[derive(Serialize)]
pub struct AvailableUpdate {
    version: String,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Progress {
    downloaded: u64,
    total: Option<u64>,
}

fn code(e: &Error) -> &'static str {
    match e {
        Error::Reqwest(_) | Error::Network(_) | Error::ReleaseNotFound => "network",
        Error::TargetNotFound(_) | Error::TargetsNotFound(_) | Error::UnsupportedOs | Error::UnsupportedArch => "platform",
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::MissingSignedVersion
        | Error::SignedVersionMismatch { .. } => "signature",
        _ => "failed",
    }
}

fn coded(e: Error) -> String {
    format!("{}: {e}", code(&e))
}

/// The newer release for this computer, or null when timbr is up to date.
#[tauri::command]
pub async fn update_check(app: AppHandle, updates: State<'_, Updates>) -> Result<Option<AvailableUpdate>, String> {
    let mut found = updates.0.try_lock().map_err(|_| "busy: an update is already being prepared")?;
    let handle = app.clone();
    let update = app
        .updater_builder()
        .timeout(CHECK_TIMEOUT)
        .configure_client(|c| c.connect_timeout(CONNECT_TIMEOUT).read_timeout(STALL_TIMEOUT))
        // Windows only: the process ends inside `install`, without RunEvent::Exit.
        .on_before_exit(move || {
            crate::window_session::on_exit(&handle);
            handle.cleanup_before_exit();
        })
        .build()
        .map_err(coded)?
        .check()
        .await
        .map_err(coded)?;
    let Some(mut update) = update else {
        *found = None;
        return Ok(None);
    };
    // The check's time limit would also apply to the whole download.
    update.timeout = None;
    let version = update.version.clone();
    // The same release found again keeps its downloaded installer.
    let installer = found
        .take()
        .filter(|f| f.update.version == version && f.update.signature == update.signature)
        .and_then(|f| f.installer);
    *found = Some(Found { update, installer });
    Ok(Some(AvailableUpdate { version }))
}

/// Downloads the installer of the release found and checks its signature; already downloaded, it returns at once.
#[tauri::command]
pub async fn update_download(updates: State<'_, Updates>, channel: Channel<Progress>) -> Result<(), String> {
    let mut found = updates.0.try_lock().map_err(|_| "busy: an update is already being prepared")?;
    let found = found.as_mut().ok_or("failed: no update was found")?;
    if found.installer.is_some() {
        return Ok(());
    }
    let mut meter = Meter::default();
    let bytes = found
        .update
        .download(
            |chunk, total| {
                if let Some(p) = meter.add(chunk as u64, total) {
                    let _ = channel.send(p);
                }
            },
            || {},
        )
        .await
        .map_err(coded)?;
    found.installer = Some(Arc::new(bytes));
    Ok(())
}

/// Installs the downloaded release and restarts timbr. The interface has saved everything before calling this.
#[tauri::command]
pub async fn update_install(app: AppHandle, updates: State<'_, Updates>) -> Result<(), String> {
    let found = updates.0.try_lock().map_err(|_| "busy: an update is already being prepared")?;
    let (update, bytes) = found
        .as_ref()
        .and_then(|f| Some((f.update.clone(), f.installer.clone()?)))
        .ok_or("failed: no update was downloaded")?;
    let handle = app.clone();
    // Off the async threads: it unpacks the app, may wait for a password prompt, and stopping the models blocks.
    tauri::async_runtime::spawn_blocking(move || {
        // A running llama-server.exe cannot be replaced on Windows; it starts again when a model is next used.
        crate::local_models::on_exit(&handle);
        update.install(bytes.as_slice())
    })
    .await
    .map_err(|e| format!("failed: {e}"))?
    .map_err(coded)?;
    app.request_restart();
    Ok(())
}

/// Adds up a download and says when to report it: each whole percent, or each megabyte when the size is unknown.
#[derive(Default)]
struct Meter {
    downloaded: u64,
    reported: Option<u64>,
}

impl Meter {
    fn add(&mut self, chunk: u64, total: Option<u64>) -> Option<Progress> {
        self.downloaded += chunk;
        let step = match total {
            Some(t) if t > 0 => self.downloaded * 100 / t,
            _ => self.downloaded / 1_000_000,
        };
        if self.reported == Some(step) {
            return None;
        }
        self.reported = Some(step);
        Some(Progress { downloaded: self.downloaded, total })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reports_each_percent_once() {
        let mut m = Meter::default();
        let sent: Vec<_> = (0..1000).filter_map(|_| m.add(1, Some(1000))).collect();
        assert_eq!(sent.len(), 101);
        assert_eq!(sent.last(), Some(&Progress { downloaded: 1000, total: Some(1000) }));
    }

    #[test]
    fn reports_megabytes_without_a_size() {
        let mut m = Meter::default();
        let sent = (0..30).filter_map(|_| m.add(100_000, None)).count();
        assert_eq!(sent, 4);
    }

    #[test]
    fn errors_name_their_kind() {
        assert_eq!(code(&Error::ReleaseNotFound), "network");
        assert_eq!(code(&Error::TargetsNotFound(vec![])), "platform");
        assert_eq!(code(&Error::MissingSignedVersion), "signature");
        assert!(coded(Error::Network("503".into())).starts_with("network: "));
    }
}
