mod ai;
mod export;
mod secrets;
mod settings;
mod storage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        // Used from Rust only (export_save): the webview has no dialog permission.
        .plugin(tauri_plugin_dialog::init())
        .manage(storage::Storage::default())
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
            export::export_text,
            export::export_save,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
