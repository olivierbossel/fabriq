//! Models that run on this computer: the catalogue models the user downloaded (see `store`, `download`) and the
//! bundled llama.cpp `llama-server` that runs them (see `runner`).
pub mod download;
pub mod proxy;
pub mod runner;
pub mod store;

use serde::Serialize;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use store::{InstalledModel, ModelSpec};
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};

/// Shared state: where models live, the downloads in progress and the running servers.
pub struct LocalModels {
    pub store: store::Store,
    pub runner: runner::Runner,
    downloads: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl LocalModels {
    pub fn new(models_dir: PathBuf, log: PathBuf) -> Self {
        let runner = runner::Runner::new(&models_dir, log);
        Self { store: store::Store::new(models_dir), runner, downloads: Mutex::new(HashMap::new()) }
    }
}

/// Registers the state and stops servers left over by an earlier run that did not quit cleanly.
pub fn setup(app: &AppHandle) -> Result<(), String> {
    let data = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let logs = app.path().app_log_dir().unwrap_or_else(|_| data.join("logs"));
    let state = LocalModels::new(data.join("models"), logs.join("llama-server.log"));
    state.runner.pids.stop_leftovers();
    app.manage(state);
    // Stops servers without a request for 10 minutes.
    let handle = app.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(30)).await;
            handle.state::<LocalModels>().runner.stop_idle(runner::IDLE).await;
        }
    });
    Ok(())
}

/// Stops every server: called when the app exits.
pub fn on_exit(app: &AppHandle) {
    if let Some(state) = app.try_state::<LocalModels>() {
        state.runner.stop_all();
    }
}

/// `YYYY-MM-DDTHH:MM:SSZ` for a Unix time (UTC).
fn iso_utc(secs: u64) -> String {
    let days = (secs / 86_400) as i64;
    let rem = secs % 86_400;
    // Civil date from days since 1970-01-01 (Howard Hinnant's algorithm).
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!("{y:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}Z", rem / 3600, rem % 3600 / 60, rem % 60)
}

fn now_iso() -> String {
    iso_utc(SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0))
}

/// Removes a download from the registry however it ends.
struct Registered<'a> {
    downloads: &'a Mutex<HashMap<String, Arc<AtomicBool>>>,
    id: String,
}

impl Drop for Registered<'_> {
    fn drop(&mut self) {
        self.downloads.lock().unwrap_or_else(|e| e.into_inner()).remove(&self.id);
    }
}

#[tauri::command]
pub fn local_models_installed(state: State<'_, LocalModels>) -> Vec<InstalledModel> {
    state.store.list()
}

/// Downloads every file of a catalogue model, then records it as installed. Errors are coded: `busy`, `cancelled`,
/// `disk_full:<needed>:<free>`, `sha_mismatch:<file>`, `http:<status>`, `network: …`.
#[tauri::command]
pub async fn local_model_download(state: State<'_, LocalModels>, spec: ModelSpec, channel: Channel<download::DownloadEvent>) -> Result<InstalledModel, String> {
    let installed = install(&state, &spec, &|e| {
        let _ = channel.send(e);
    }).await?;
    let _ = channel.send(download::DownloadEvent::Done);
    Ok(installed)
}

/// The download itself (the command without its channel).
pub async fn install(state: &LocalModels, spec: &ModelSpec, send: &(dyn Fn(download::DownloadEvent) + Send + Sync)) -> Result<InstalledModel, String> {
    spec.validate()?;
    let cancel = Arc::new(AtomicBool::new(false));
    {
        let mut d = state.downloads.lock().map_err(|e| e.to_string())?;
        if d.contains_key(&spec.id) {
            return Err("busy".into());
        }
        d.insert(spec.id.clone(), cancel.clone());
    }
    let _registered = Registered { downloads: &state.downloads, id: spec.id.clone() };

    let present = state.store.bytes_present(spec);
    let total = spec.total_size();
    download::check_disk(total - present.min(total), download::free_space(&state.store.root))?;

    let client = download::client()?;
    let mut progress = download::Progress::new(0, total, send);
    for file in &spec.files {
        let url = spec.url(file)?;
        let target = state.store.file_path(&spec.id, file);
        download::fetch_file(&client, url, &target, file, &cancel, &mut progress).await?;
    }
    state.store.add(spec, now_iso())
}

/// Stops a download; what was received stays on disk for the next attempt.
#[tauri::command]
pub fn local_model_cancel(state: State<'_, LocalModels>, id: String) -> bool {
    let d = state.downloads.lock().unwrap_or_else(|e| e.into_inner());
    d.get(&id).map(|c| c.store(true, Ordering::SeqCst)).is_some()
}

/// Stops the model's server, then deletes its files (finished and partial) and its record.
#[tauri::command]
pub async fn local_model_delete(state: State<'_, LocalModels>, id: String) -> Result<(), String> {
    if let Some(c) = state.downloads.lock().map_err(|e| e.to_string())?.get(&id) {
        c.store(true, Ordering::SeqCst);
    }
    state.runner.stop_model(&id).await;
    state.store.remove(&id)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    /// Total memory in bytes, when known.
    total_memory: Option<u64>,
    /// Free bytes on the disk that holds the models, when known.
    free_disk: Option<u64>,
    /// Apple Silicon: models run on the GPU with Metal and share the memory.
    apple_silicon: bool,
    /// Whether the bundled llama-server is there.
    runtime: bool,
    /// Ids of the models with a server running now.
    running: Vec<String>,
    /// Bytes already downloaded per model id (partial downloads included), for resume.
    partial: HashMap<String, u64>,
}

#[cfg(target_os = "macos")]
fn total_memory() -> Option<u64> {
    let mut size: u64 = 0;
    let mut len = std::mem::size_of::<u64>();
    let name = c"hw.memsize";
    let r = unsafe { libc::sysctlbyname(name.as_ptr(), (&mut size as *mut u64).cast(), &mut len, std::ptr::null_mut(), 0) };
    (r == 0).then_some(size)
}

#[cfg(target_os = "linux")]
fn total_memory() -> Option<u64> {
    let info = std::fs::read_to_string("/proc/meminfo").ok()?;
    let kb: u64 = info.lines().find(|l| l.starts_with("MemTotal:"))?.split_whitespace().nth(1)?.parse().ok()?;
    Some(kb * 1024)
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
fn total_memory() -> Option<u64> {
    None
}

#[tauri::command]
pub async fn local_system_info(state: State<'_, LocalModels>, specs: Vec<ModelSpec>) -> Result<SystemInfo, String> {
    let partial = specs.iter().filter(|s| s.validate().is_ok())
        .map(|s| (s.id.clone(), state.store.bytes_present(s)))
        .filter(|(_, b)| *b > 0)
        .collect();
    Ok(SystemInfo {
        total_memory: total_memory(),
        free_disk: download::free_space(&state.store.root),
        apple_silicon: cfg!(all(target_os = "macos", target_arch = "aarch64")),
        runtime: runner::binary_path().is_some(),
        running: state.runner.running().await,
        partial,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn iso_dates() {
        assert_eq!(iso_utc(0), "1970-01-01T00:00:00Z");
        assert_eq!(iso_utc(951_782_400), "2000-02-29T00:00:00Z");
        assert_eq!(iso_utc(1_796_428_799), "2026-12-04T23:59:59Z");
    }

    #[test]
    fn memory_is_known_here() {
        if cfg!(any(target_os = "macos", target_os = "linux")) {
            assert!(total_memory().unwrap() > 1 << 30);
        }
    }
}

/// Downloads the real nomic-embed-text (146 MB) from Hugging Face through the app's code, cancels once, resumes,
/// verifies the sha256 and records the model as installed.
/// `TIMBR_MODELS_DIR=<app data>/models cargo test -- --ignored download_nomic_for_real --nocapture`.
#[cfg(test)]
mod live {
    use super::*;
    use crate::local_models::store::tests::spec;

    #[test]
    #[ignore]
    fn download_nomic_for_real() {
        let root = PathBuf::from(std::env::var("TIMBR_MODELS_DIR").expect("TIMBR_MODELS_DIR"));
        let state = LocalModels::new(root.clone(), root.join("llama-server-test.log"));
        let s = spec();
        state.store.remove(&s.id).unwrap();
        let client = download::client().unwrap();
        let file = &s.files[0];
        let target = state.store.file_path(&s.id, file);
        tauri::async_runtime::block_on(async {
            // First attempt: cancel after ~30 MB.
            let cancel = AtomicBool::new(false);
            let seen = Mutex::new(0u64);
            let send = |e: download::DownloadEvent| {
                if let download::DownloadEvent::Progress { downloaded, .. } = e {
                    *seen.lock().unwrap() = downloaded;
                    if downloaded > 30_000_000 {
                        cancel.store(true, Ordering::SeqCst);
                    }
                }
            };
            let mut p = download::Progress::new(0, file.size, &send);
            let r = download::fetch_file(&client, s.url(file).unwrap(), &target, file, &cancel, &mut p).await;
            assert_eq!(r.unwrap_err(), "cancelled");
            let part = std::fs::metadata(store::part_path(&target)).unwrap().len();
            println!("cancelled with {part} bytes on disk");
            assert!(part > 30_000_000 && part < file.size);

            // Second attempt resumes from the part file.
            let first = Mutex::new(None);
            let send = |e: download::DownloadEvent| {
                if let download::DownloadEvent::Progress { downloaded, .. } = e {
                    first.lock().unwrap().get_or_insert(downloaded);
                }
            };
            let mut p = download::Progress::new(0, file.size, &send);
            let cancel = AtomicBool::new(false);
            download::fetch_file(&client, s.url(file).unwrap(), &target, file, &cancel, &mut p).await.unwrap();
            let resumed_at = first.lock().unwrap().unwrap();
            println!("resumed at {resumed_at} bytes, sha256 verified");
            assert_eq!(resumed_at, part);
            assert_eq!(download::sha256_file(&target).unwrap(), file.sha256);
        });
        state.store.add(&s, now_iso()).unwrap();
        assert_eq!(state.store.list().iter().filter(|m| m.spec.id == s.id).count(), 1);
    }

    /// Installs any catalogue model with the command's code path:
    /// `TIMBR_MODELS_DIR=… TIMBR_SPEC='<modelSpec JSON>' cargo test -- --ignored install_spec_for_real --nocapture`.
    #[test]
    #[ignore]
    fn install_spec_for_real() {
        let root = PathBuf::from(std::env::var("TIMBR_MODELS_DIR").expect("TIMBR_MODELS_DIR"));
        let spec: ModelSpec = serde_json::from_str(&std::env::var("TIMBR_SPEC").expect("TIMBR_SPEC")).unwrap();
        let state = LocalModels::new(root.clone(), root.join("llama-server-test.log"));
        let last = Mutex::new(std::time::Instant::now());
        let send = |e: download::DownloadEvent| {
            let mut l = last.lock().unwrap();
            if l.elapsed().as_secs() >= 10 || !matches!(e, download::DownloadEvent::Progress { .. }) {
                println!("{e:?}");
                *l = std::time::Instant::now();
            }
        };
        let m = tauri::async_runtime::block_on(install(&state, &spec, &send)).unwrap();
        println!("installed {} at {}", m.spec.id, m.installed_at);
    }
}
