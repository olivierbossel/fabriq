mod ai;
mod appearance;
mod calibration;
mod export;
mod library;
mod local_models;
mod secrets;
mod settings;
pub mod spaces;
mod storage;
mod window_session;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // A debug build relaunched by `tauri dev` (after a Rust change) must not take the focus: activating the app would
    // make macOS switch to the app's desktop while the developer works on another one. Release builds activate.
    #[cfg(target_os = "macos")]
    let builder = builder.activate_ignoring_other_apps(!cfg!(debug_assertions));
    builder
        .plugin(tauri_plugin_opener::init())
        // Used from Rust only (export_save): the webview has no dialog permission.
        .plugin(tauri_plugin_dialog::init())
        // Size, position, maximised and fullscreen; restored by window_session before the window is shown.
        .plugin(window_session::plugin())
        .manage(storage::Storage::default())
        .setup(|app| {
            window_session::open_main_window(app);
            local_models::setup(app.handle())?;
            Ok(())
        })
        .on_window_event(window_session::on_window_event)
        .invoke_handler(tauri::generate_handler![
            secrets::secret_set,
            secrets::secret_delete,
            secrets::secret_status,
            settings::settings_read,
            settings::settings_write,
            ai::ai_http,
            storage::project_list,
            storage::project_get,
            storage::project_create,
            storage::project_update,
            storage::project_delete,
            storage::project_duplicate,
            storage::project_seed,
            storage::quote_list,
            storage::quote_get,
            storage::quote_create,
            storage::profile_seed,
            storage::profile_current,
            storage::profile_versions,
            storage::profile_version_get,
            storage::profile_draft_get,
            storage::profile_draft_save,
            storage::profile_draft_discard,
            storage::profile_publish,
            library::library_list,
            library::library_get,
            library::library_create,
            library::library_update,
            library::library_delete,
            library::library_file_add,
            library::library_file_read,
            library::library_file_text,
            library::library_file_set_text,
            library::library_file_remove,
            library::library_embedding_set,
            library::library_embedding_hashes,
            library::library_vector_search,
            library::library_calibration_set,
            calibration::calibration_run_list,
            calibration::calibration_run_create,
            calibration::calibration_run_delete,
            export::export_text,
            export::export_save,
            local_models::local_models_installed,
            local_models::local_model_download,
            local_models::local_model_cancel,
            local_models::local_model_delete,
            local_models::local_system_info,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                window_session::on_exit(app);
                local_models::on_exit(app);
            }
        });
}
