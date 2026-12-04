//! Runs installed models with the bundled `llama-server` sidecar: at most one chat/vision server and one embedding
//! server, each on 127.0.0.1 and a free port, started on first use, stopped after 10 idle minutes and when the app quits.
use super::store::{FileRole, InstalledModel, ModelKind, Store};
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Seek, SeekFrom};
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::time::{Duration, Instant};
use tokio::sync::Mutex;

/// A server with no request for this long is stopped.
pub const IDLE: Duration = Duration::from_secs(10 * 60);
/// Loading a large model from a cold disk can take a while.
const START_TIMEOUT: Duration = Duration::from_secs(180);
const LOG_LIMIT: u64 = 8 * 1024 * 1024;

const EXE: &str = if cfg!(windows) { "llama-server.exe" } else { "llama-server" };

/// The sidecar: Tauri copies `binaries/llama-server-<triple>` next to the app's executable as `llama-server`
/// (in the bundle and in `target/debug` during development). `TIMBR_LLAMA_SERVER` overrides it for tests.
pub fn binary_path() -> Option<PathBuf> {
    if let Some(p) = std::env::var_os("TIMBR_LLAMA_SERVER") {
        return Some(PathBuf::from(p));
    }
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?;
    // Unit tests run from target/debug/deps.
    [dir.join(EXE), dir.parent()?.join(EXE)].into_iter().find(|p| p.is_file())
}

/// A free TCP port on the loopback interface.
fn free_port() -> Result<u16, String> {
    let l = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    Ok(l.local_addr().map_err(|e| e.to_string())?.port())
}

/// The command-line arguments for a model.
pub fn server_args(store: &Store, model: &InstalledModel, port: u16) -> Vec<String> {
    let spec = &model.spec;
    let mut args: Vec<String> = Vec::new();
    let path = |role| spec.file(role).map(|f| store.file_path(&spec.id, f).to_string_lossy().into_owned());
    args.extend(["--model".into(), path(FileRole::Weights).unwrap_or_default()]);
    if let Some(mmproj) = path(FileRole::Mmproj) {
        args.extend(["--mmproj".into(), mmproj]);
    }
    let ctx = spec.context.to_string();
    args.extend(["--host".into(), "127.0.0.1".into(), "--port".into(), port.to_string()]);
    args.extend(["--ctx-size".into(), ctx.clone(), "--parallel".into(), "1".into(), "--n-gpu-layers".into(), "999".into()]);
    args.extend(["--alias".into(), spec.id.clone(), "--no-webui".into()]);
    match spec.kind {
        // No thinking phase (Qwen3): answers come at once and within the token budget of the checks and tasks.
        ModelKind::Chat => args.extend(["--jinja".into(), "--reasoning-budget".into(), "0".into()]),
        // An embedding model must see a whole text in one batch.
        ModelKind::Embedding => args.extend(["--embeddings".into(), "--batch-size".into(), ctx.clone(), "--ubatch-size".into(), ctx]),
    }
    args
}

/// A running llama-server.
pub struct Server {
    pub model_id: String,
    pub port: u16,
    child: Child,
    busy: Arc<AtomicUsize>,
    last_used: Arc<AtomicU64>,
}

impl Server {
    fn alive(&mut self) -> bool {
        matches!(self.child.try_wait(), Ok(None))
    }

    fn stop(mut self, pids: &PidFile) {
        let _ = self.child.kill();
        let _ = self.child.wait();
        pids.remove(self.child.id());
    }
}

/// Held while a request runs: the server is not stopped as idle, and its idle time starts when the request ends.
pub struct Lease {
    pub port: u16,
    busy: Arc<AtomicUsize>,
    last_used: Arc<AtomicU64>,
    epoch: Instant,
}

impl Drop for Lease {
    fn drop(&mut self) {
        self.last_used.store(self.epoch.elapsed().as_secs(), Ordering::SeqCst);
        self.busy.fetch_sub(1, Ordering::SeqCst);
    }
}

/// Process ids of the servers this app started, so that servers left by a crash are stopped at the next start.
pub struct PidFile(PathBuf);

impl PidFile {
    fn read(&self) -> Vec<u32> {
        fs::read_to_string(&self.0).unwrap_or_default().split_whitespace().filter_map(|s| s.parse().ok()).collect()
    }
    fn write(&self, pids: &[u32]) {
        if let Some(dir) = self.0.parent() {
            let _ = fs::create_dir_all(dir);
        }
        let _ = fs::write(&self.0, pids.iter().map(|p| p.to_string()).collect::<Vec<_>>().join("\n"));
    }
    fn add(&self, pid: u32) {
        let mut pids = self.read();
        pids.push(pid);
        self.write(&pids);
    }
    fn remove(&self, pid: u32) {
        let pids: Vec<u32> = self.read().into_iter().filter(|p| *p != pid).collect();
        self.write(&pids);
    }

    /// Stops the llama-server processes recorded by an earlier run that did not quit cleanly.
    pub fn stop_leftovers(&self) {
        for pid in self.read() {
            if is_llama_server(pid) {
                #[cfg(unix)]
                unsafe {
                    libc::kill(pid as i32, libc::SIGTERM);
                }
            }
        }
        self.write(&[]);
    }
}

/// Whether a process id is (still) a llama-server, so an unrelated process that reused the id is left alone.
fn is_llama_server(pid: u32) -> bool {
    if cfg!(not(unix)) {
        return false;
    }
    Command::new("ps").args(["-p", &pid.to_string(), "-o", "comm="]).output()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().ends_with("llama-server"))
        .unwrap_or(false)
}

/// The last lines of the server log, to explain a failed start.
fn log_tail(path: &Path) -> String {
    let Ok(mut f) = File::open(path) else { return String::new() };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    let _ = f.seek(SeekFrom::Start(len.saturating_sub(2000)));
    let mut s = String::new();
    let _ = f.read_to_string(&mut s);
    s.lines().rev().filter(|l| !l.trim().is_empty()).take(4).collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>().join("\n")
}

/// Starts llama-server and waits until `/health` answers.
pub async fn start(binary: &Path, args: &[String], port: u16, log: &Path) -> Result<Child, String> {
    if let Some(dir) = log.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    if fs::metadata(log).map(|m| m.len() > LOG_LIMIT).unwrap_or(false) {
        let _ = fs::remove_file(log);
    }
    let out = OpenOptions::new().create(true).append(true).open(log).map_err(|e| e.to_string())?;
    let err = out.try_clone().map_err(|e| e.to_string())?;
    let mut child = Command::new(binary).args(args).stdin(Stdio::null()).stdout(out).stderr(err).spawn()
        .map_err(|e| format!("runtime_missing: cannot start {}: {e}", binary.display()))?;

    let client = reqwest::Client::builder().timeout(Duration::from_secs(2)).build().map_err(|e| e.to_string())?;
    let health = format!("http://127.0.0.1:{port}/health");
    let started = Instant::now();
    loop {
        if let Ok(Some(status)) = child.try_wait() {
            return Err(format!("start_failed: llama-server stopped ({status})\n{}", log_tail(log)));
        }
        if let Ok(res) = client.get(&health).send().await
            && res.status().is_success()
        {
            return Ok(child);
        }
        if started.elapsed() > START_TIMEOUT {
            let _ = child.kill();
            let _ = child.wait();
            return Err(format!("start_failed: the model did not load in time\n{}", log_tail(log)));
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
    }
}

/// The two server slots.
pub struct Runner {
    chat: Mutex<Option<Server>>,
    embedding: Mutex<Option<Server>>,
    pub pids: PidFile,
    log: PathBuf,
    epoch: Instant,
}

impl Runner {
    pub fn new(models_dir: &Path, log: PathBuf) -> Self {
        Self { chat: Mutex::new(None), embedding: Mutex::new(None), pids: PidFile(models_dir.join("servers.pid")), log, epoch: Instant::now() }
    }

    fn slot(&self, kind: ModelKind) -> &Mutex<Option<Server>> {
        match kind {
            ModelKind::Chat => &self.chat,
            ModelKind::Embedding => &self.embedding,
        }
    }

    /// A server for this model, started (or the slot's other model replaced) if needed.
    pub async fn lease(&self, store: &Store, model: &InstalledModel) -> Result<Lease, String> {
        let mut slot = self.slot(model.spec.kind).lock().await;
        let reuse = match slot.as_mut() {
            Some(s) => s.model_id == model.spec.id && s.alive(),
            None => false,
        };
        if !reuse {
            if let Some(old) = slot.take() {
                old.stop(&self.pids);
            }
            let binary = binary_path().ok_or("runtime_missing: the llama-server runtime is not installed with the app")?;
            let port = free_port()?;
            let child = start(&binary, &server_args(store, model, port), port, &self.log).await?;
            self.pids.add(child.id());
            *slot = Some(Server {
                model_id: model.spec.id.clone(),
                port,
                child,
                busy: Arc::new(AtomicUsize::new(0)),
                last_used: Arc::new(AtomicU64::new(self.epoch.elapsed().as_secs())),
            });
        }
        let s = slot.as_ref().expect("a server in the slot");
        s.busy.fetch_add(1, Ordering::SeqCst);
        s.last_used.store(self.epoch.elapsed().as_secs(), Ordering::SeqCst);
        Ok(Lease { port: s.port, busy: s.busy.clone(), last_used: s.last_used.clone(), epoch: self.epoch })
    }

    /// Stops the servers idle for longer than `idle`.
    pub async fn stop_idle(&self, idle: Duration) {
        let now = self.epoch.elapsed().as_secs();
        for kind in [ModelKind::Chat, ModelKind::Embedding] {
            let mut slot = self.slot(kind).lock().await;
            let stale = matches!(slot.as_ref(), Some(s) if s.busy.load(Ordering::SeqCst) == 0 && now.saturating_sub(s.last_used.load(Ordering::SeqCst)) >= idle.as_secs());
            if stale && let Some(s) = slot.take() {
                s.stop(&self.pids);
            }
        }
    }

    /// Stops the server running this model, if any (before its files are deleted).
    pub async fn stop_model(&self, id: &str) {
        for kind in [ModelKind::Chat, ModelKind::Embedding] {
            let mut slot = self.slot(kind).lock().await;
            if matches!(slot.as_ref(), Some(s) if s.model_id == id)
                && let Some(s) = slot.take()
            {
                s.stop(&self.pids);
            }
        }
    }

    /// Stops every server. Blocking: called when the app exits.
    pub fn stop_all(&self) {
        for kind in [ModelKind::Chat, ModelKind::Embedding] {
            if let Some(s) = self.slot(kind).blocking_lock().take() {
                s.stop(&self.pids);
            }
        }
    }

    /// Model ids with a server running now.
    pub async fn running(&self) -> Vec<String> {
        let mut ids = Vec::new();
        for kind in [ModelKind::Chat, ModelKind::Embedding] {
            if let Some(s) = self.slot(kind).lock().await.as_mut()
                && s.alive()
            {
                ids.push(s.model_id.clone());
            }
        }
        ids
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::local_models::store::tests::spec;

    #[test]
    fn embedding_args() {
        let store = Store::new(PathBuf::from("/m"));
        let m = InstalledModel { spec: spec(), installed_at: String::new() };
        let a = server_args(&store, &m, 4321).join(" ");
        assert!(a.contains("--model /m/nomic-embed-text-v1.5/nomic-embed-text-v1.5.Q8_0.gguf"));
        assert!(a.contains("--host 127.0.0.1 --port 4321"));
        assert!(a.contains("--embeddings --batch-size 2048 --ubatch-size 2048"));
        assert!(!a.contains("--mmproj"));
        assert!(!a.contains("--jinja"));
    }

    #[test]
    fn vision_args_carry_the_projector() {
        use crate::local_models::store::{FileRole, ModelFile};
        let store = Store::new(PathBuf::from("/m"));
        let mut s = spec();
        s.id = "gemma-3-4b".into();
        s.kind = ModelKind::Chat;
        s.context = 8192;
        s.files.push(ModelFile { name: "mmproj.gguf".into(), size: 1, sha256: "0".repeat(64), role: FileRole::Mmproj });
        let a = server_args(&store, &InstalledModel { spec: s, installed_at: String::new() }, 1).join(" ");
        assert!(a.contains("--mmproj /m/gemma-3-4b/mmproj.gguf"));
        assert!(a.contains("--jinja"));
        assert!(a.contains("--ctx-size 8192"));
    }

    #[test]
    fn pid_file_round_trip() {
        let p = PidFile(std::env::temp_dir().join(format!("timbr-pids-{}", std::process::id())));
        p.add(11);
        p.add(12);
        p.remove(11);
        assert_eq!(p.read(), vec![12]);
        // Not a llama-server: left alone, and the record is cleared.
        p.stop_leftovers();
        assert!(p.read().is_empty());
        let _ = fs::remove_file(&p.0);
    }
}

/// Runs the real sidecar: `TIMBR_TEST_GGUF=/path/model.gguf cargo test -- --ignored runs_llama_server`.
/// Needs `binaries/llama-server-<triple>` (`pnpm --filter @timbr/desktop fetch:llama-server`).
#[cfg(test)]
mod live {
    use super::*;
    use crate::local_models::store::tests::spec;

    #[test]
    #[ignore]
    fn runs_llama_server() {
        let gguf = PathBuf::from(std::env::var("TIMBR_TEST_GGUF").expect("TIMBR_TEST_GGUF"));
        let root = std::env::temp_dir().join(format!("timbr-runner-{}", std::process::id()));
        let mut s = spec();
        let dir = root.join(&s.id);
        fs::create_dir_all(&dir).unwrap();
        let target = dir.join(&s.files[0].name);
        let _ = fs::remove_file(&target);
        #[cfg(unix)]
        std::os::unix::fs::symlink(&gguf, &target).unwrap();
        s.files[0].size = fs::metadata(&gguf).unwrap().len();
        let store = Store::new(root.clone());
        store.add(&s, String::new()).unwrap();
        let model = store.get(&s.id).unwrap();
        let runner = Runner::new(&root, root.join("llama-server.log"));
        tauri::async_runtime::block_on(async {
            let lease = runner.lease(&store, &model).await.unwrap();
            let body = serde_json::json!({ "model": s.id, "input": ["hello", "world"] });
            let res = reqwest::Client::new().post(format!("http://127.0.0.1:{}/v1/embeddings", lease.port))
                .header("content-type", "application/json").body(body.to_string()).send().await.unwrap().text().await.unwrap();
            let res: serde_json::Value = serde_json::from_str(&res).unwrap();
            assert_eq!(res["data"].as_array().unwrap().len(), 2);
            assert!(res["data"][0]["embedding"].as_array().unwrap().len() > 100);
            drop(lease);
            assert_eq!(runner.running().await, vec![s.id.clone()]);
            runner.stop_idle(Duration::ZERO).await;
            assert!(runner.running().await.is_empty());
        });
        let _ = fs::remove_dir_all(&root);
    }
}
