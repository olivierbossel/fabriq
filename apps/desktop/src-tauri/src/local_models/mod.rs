//! Models that run on this computer: the catalogue models the user downloaded (see `store`, `download`) and the
//! bundled llama.cpp `llama-server` that runs them (see `runner`).
// Parts used only by the commands and the proxy of later task groups.
#![allow(dead_code)]
pub mod runner;
pub mod store;

use std::path::PathBuf;
use tauri::{AppHandle, Manager};

/// Shared state: where models live and the running servers.
pub struct LocalModels {
    pub store: store::Store,
    pub runner: runner::Runner,
}

impl LocalModels {
    pub fn new(models_dir: PathBuf, log: PathBuf) -> Self {
        let runner = runner::Runner::new(&models_dir, log);
        Self { store: store::Store::new(models_dir), runner }
    }
}

/// Registers the state and stops servers left over by an earlier run that did not quit cleanly.
pub fn setup(app: &AppHandle) -> Result<(), String> {
    let data = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let logs = app.path().app_log_dir().unwrap_or_else(|_| data.join("logs"));
    let state = LocalModels::new(data.join("models"), logs.join("llama-server.log"));
    state.runner.pids.stop_leftovers();
    app.manage(state);
    Ok(())
}

/// Stops every server: called when the app exits.
pub fn on_exit(app: &AppHandle) {
    if let Some(state) = app.try_state::<LocalModels>() {
        state.runner.stop_all();
    }
}
