mod ai;
mod appearance;
mod calibration;
mod clipboard;
mod close_guard;
mod downloads_watch;
mod dropped_files;
mod export;
mod folders;
mod library;
mod project_files;
mod project_saved;
mod scene_assets;
mod local_models;
mod menu;
mod secrets;
mod settings;
pub mod spaces;
mod storage;
mod texture_folders;
mod textures;
mod texture_browser;
mod updates;
mod window_session;
mod workspace_items;
mod workspace_secrets;
mod workspaces;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // A debug build relaunched by `tauri dev` (after a Rust change) must not take the focus: activating the app would
    // make macOS switch to the app's desktop while the developer works on another one. Release builds activate.
    #[cfg(target_os = "macos")]
    let builder = builder.activate_ignoring_other_apps(!cfg!(debug_assertions));
    // The default macOS menu with the overlay's items (Close panel, its tabs) and File › Close (⌘W).
    #[cfg(target_os = "macos")]
    let builder = builder.menu(menu::build);
    builder
        .on_menu_event(|app, event| menu::on_event(app, event.id().as_ref()))
        .plugin(tauri_plugin_opener::init())
        // Used from Rust only (export_save): the webview has no dialog permission.
        .plugin(tauri_plugin_dialog::init())
        // Used from Rust only (updates.rs), like the dialogs.
        .plugin(tauri_plugin_updater::Builder::new().build())
        // Used from Rust only (clipboard.rs), like the dialogs.
        .plugin(tauri_plugin_clipboard_manager::init())
        // Size, position, maximised and fullscreen; restored by window_session before the window is shown.
        .plugin(window_session::plugin())
        .manage(storage::Storage::default())
        .manage(project_files::ProjectFiles::default())
        .manage(dropped_files::DroppedFiles::default())
        .manage(textures::TextureImports::default())
        .manage(texture_browser::TextureBrowser::default())
        .manage(downloads_watch::DownloadsWatch::default())
        .manage(menu::OverlayState::default())
        .manage(updates::Updates::default())
        .manage(close_guard::CloseGuard::default())
        .manage(folders::Folders::default())
        .manage(texture_folders::TextureFolders::default())
        .setup(|app| {
            window_session::open_main_window(app);
            // Windows and Linux pass the files to open as launch arguments (macOS sends RunEvent::Opened).
            let launched = project_files::project_paths(std::env::args_os().skip(1).map(std::path::PathBuf::from));
            if !launched.is_empty() {
                project_files::request_open(app.handle(), launched);
            }
            local_models::setup(app.handle())?;
            texture_browser::setup(app.handle());
            Ok(())
        })
        .on_webview_event(|webview, event| {
            use tauri::Manager as _;
            // With the `unstable` feature (the mtextur child web view), every web view is a window child, so drops
            // arrive here rather than as window events. A project file dropped on the app opens it; other files are
            // remembered for the screen under the drop (intake, library), which reads them through `dropped_file_read`.
            // Drops on the mtextur web view are the site's, not the app's.
            if webview.label() != window_session::MAIN {
                return;
            }
            if let tauri::WebviewEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                let files = project_files::project_paths(paths.iter().cloned());
                if let Some(dropped) = webview.app_handle().try_state::<dropped_files::DroppedFiles>() {
                    dropped.remember(paths.iter().filter(|p| !files.contains(p)).cloned());
                }
                if !files.is_empty() {
                    project_files::request_open(webview.app_handle(), files);
                }
            }
        })
        .on_window_event(|window, event| {
            window_session::on_window_event(window, event);
        })
        .invoke_handler(tauri::generate_handler![
            clipboard::clipboard_text,
            secrets::secret_set,
            secrets::secret_delete,
            secrets::secret_status,
            workspace_secrets::workspace_password_status,
            workspace_secrets::workspace_secrets_seal,
            workspace_secrets::workspace_secrets_open,
            workspaces::workspace_state,
            workspaces::workspace_add,
            workspaces::workspace_update,
            workspaces::workspace_activate,
            workspaces::workspace_remove,
            workspace_items::workspace_items,
            workspace_items::workspace_item_read,
            workspace_items::workspace_item_write,
            workspace_items::workspace_item_mark,
            workspace_items::workspace_item_touch,
            workspace_items::workspace_item_base,
            workspace_items::workspace_files_missing,
            workspace_items::workspace_file_read,
            workspace_items::workspace_file_write,
            settings::settings_read,
            settings::settings_write,
            ai::ai_http,
            storage::project_list,
            storage::project_get,
            storage::project_create,
            storage::project_update,
            storage::project_delete,
            storage::project_to_workspace,
            storage::project_duplicate,
            project_saved::project_save,
            project_saved::project_discard,
            storage::project_seed,
            storage::quote_list,
            storage::quote_get,
            storage::quote_create,
            project_files::project_file_pick_open,
            project_files::project_file_pick_save,
            project_files::project_file_read,
            dropped_files::dropped_file_read,
            project_files::project_file_write,
            project_files::project_file_stat,
            project_files::project_file_pending,
            project_files::project_link_file,
            project_files::project_find_by_file,
            project_files::recent_files_list,
            project_files::recent_file_add,
            project_files::recent_file_remove,
            project_files::project_asset_add,
            project_files::project_asset_list,
            project_files::project_asset_read,
            project_files::project_asset_remove,
            project_files::project_asset_set_meuble,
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
            textures::texture_list,
            textures::texture_get,
            textures::texture_map_add,
            textures::texture_put,
            textures::texture_delete,
            textures::texture_map_read,
            textures::texture_import_archive,
            textures::texture_import_entry,
            textures::texture_import_file,
            texture_browser::texture_browser_open,
            texture_browser::texture_browser_bounds,
            texture_browser::texture_browser_hide,
            texture_browser::texture_browser_close,
            menu::overlay_state,
            texture_browser::texture_download_discard,
            downloads_watch::downloads_watch_set,
            calibration::calibration_run_list,
            calibration::calibration_run_create,
            calibration::calibration_run_delete,
            export::export_text,
            export::export_save,
            local_models::local_models_installed,
            local_models::local_model_download,
            scene_assets::scene_assets_present,
            scene_assets::scene_asset_download,
            scene_assets::scene_asset_read,
            local_models::local_model_cancel,
            local_models::local_model_delete,
            local_models::local_system_info,
            folders::folder_locations,
            folders::folder_pick_local,
            folders::folder_enter,
            folders::shares::smb_shares,
            folders::shares::smb_shares_shared,
            folders::shares::smb_shares_apply,
            folders::shares::smb_server_shares,
            folders::shares::smb_share_add,
            folders::shares::smb_share_update,
            folders::shares::smb_share_remove,
            folders::shares::smb_share_browse,
            folders::shares::smb_share_create_dir,
            folders::folder_add_smb,
            folders::folder_remove,
            folders::folder_list,
            folders::folder_read,
            folders::folder_create,
            folders::folder_delete,
            folders::folder_make,
            folders::folder_rename,
            folders::folder_remove_empty,
            folders::folder_adopt,
            folders::folder_user_name,
            texture_folders::texture_folder_index,
            texture_folders::texture_folder_scan,
            texture_folders::texture_folder_thumbs,
            texture_folders::texture_folder_thumb_put,
            texture_folders::texture_folder_forget,
            close_guard::close_guard_set,
            close_guard::close_guard_heard,
            close_guard::app_quit,
            updates::update_check,
            updates::update_download,
            updates::update_install,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            match event {
                tauri::RunEvent::Exit => {
                    window_session::on_exit(app);
                    local_models::on_exit(app);
                }
                // Double-click on a .timbr file, Open With, or a file dropped on the dock icon.
                #[cfg(target_os = "macos")]
                tauri::RunEvent::Opened { urls } => {
                    let paths = urls.iter().filter_map(|u| u.to_file_path().ok());
                    project_files::request_open(app, project_files::project_paths(paths));
                }
                _ => {}
            }
        });
}
