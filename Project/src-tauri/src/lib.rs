pub mod commands;

use commands::fs::{collect_cli_paths, StartupPathsState};
use std::path::Path;
use std::sync::Mutex;
use tauri::{Emitter, Manager};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_cwd = std::env::current_dir().ok();
    let initial_paths = collect_cli_paths(std::env::args(), initial_cwd.as_deref());

    let mut builder = tauri::Builder::default()
        .manage(StartupPathsState(Mutex::new(initial_paths)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init());

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            let paths = collect_cli_paths(argv, Some(Path::new(&cwd)));
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
            if !paths.is_empty() {
                let _ = app.emit("mdreader://open-paths", paths);
            }
        }));
    }

    builder
        .invoke_handler(tauri::generate_handler![
            commands::system::ping_backend,
            commands::system::get_runtime_info,
            commands::fs::take_startup_paths,
            commands::fs::get_path_info,
            commands::fs::resolve_relative_path,
            commands::fs::read_directory_entries,
            commands::fs::read_text_file,
            commands::fs::write_text_file,
            commands::fs::create_file,
            commands::fs::create_directory,
            commands::fs::rename_entry,
            commands::fs::delete_to_trash,
            commands::window::set_window_theme,
        ])
        .run(tauri::generate_context!())
        .expect("error while running MDReader Tauri application");
}
