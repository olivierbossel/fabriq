mod ai;
mod secrets;
mod settings;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            secrets::secret_set,
            secrets::secret_delete,
            secrets::secret_status,
            settings::settings_read,
            settings::settings_write,
            ai::ai_http,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
