pub mod commands;
pub mod core;
pub mod git;
pub mod platform;
pub mod plugins;
pub mod search;
pub mod watcher;

use commands::fs::{collect_cli_paths, StartupPathsState};
use std::path::Path;
use std::sync::Mutex;
use tauri::{Emitter, Manager};
use watcher::FileWatcherState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_cwd = std::env::current_dir().ok();
    let initial_paths = collect_cli_paths(std::env::args(), initial_cwd.as_deref());

    let mut builder = tauri::Builder::default()
        .manage(StartupPathsState(Mutex::new(initial_paths)))
        .manage(FileWatcherState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let watcher_state = app.state::<FileWatcherState>();
            watcher_state.init_with_app(app.handle().clone());
            Ok(())
        });

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            let wants_new_window = argv.iter().any(|arg| arg == "--new-window");
            let paths = collect_cli_paths(argv, Some(Path::new(&cwd)));
            if wants_new_window {
                let folder = paths
                    .iter()
                    .find(|p| Path::new(p).is_dir())
                    .cloned();
                tauri::async_runtime::spawn(commands::window::open_new_window(
                    app.clone(), None, folder,
                ));
                return;
            }
            let target_window = app
                .webview_windows()
                .into_values()
                .find(|w| w.is_focused().unwrap_or(false))
                .or_else(|| app.get_webview_window("main"));
            if let Some(window) = target_window {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
                if !paths.is_empty() {
                    let _ = window.emit("mdreader://open-paths", paths);
                }
            } else if !paths.is_empty() {
                let _ = app.emit("mdreader://open-paths", paths);
            }
        }));
    }

    builder
        .invoke_handler(tauri::generate_handler![
            commands::system::ping_backend,
            commands::updater::claim_update_startup,
            commands::updater::check_for_updates,
            commands::system::get_runtime_info,
            commands::fs::take_startup_paths,
            commands::fs::get_path_info,
            commands::fs::resolve_relative_path,
            commands::fs::read_directory_entries,
            commands::fs::list_workspace_markdown_files,
            commands::fs::read_text_file,
            commands::fs::write_text_file,
            commands::fs::create_file,
            commands::fs::create_directory,
            commands::fs::rename_entry,
            commands::fs::delete_to_trash,
            commands::project_detect::detect_projects_for_files,
            commands::vscode_integration::vscode_get_integration_status,
            commands::vscode_integration::vscode_enable_integration,
            commands::vscode_integration::vscode_disable_integration,
            commands::window::set_window_theme,
            commands::window::set_window_zoom,
            commands::window::open_new_window,
            commands::window::broadcast_prefs_changed,
            core::http::get_system_proxy_status,
            core::http::test_proxy_connection,
            search::search_workspace,
            search::replace_in_workspace,
            watcher::watch_file,
            watcher::unwatch_file,
            git::git_get_status,
            git::git_get_file_diff_contents,
            git::git_stage_files,
            git::git_stage_all,
            git::git_unstage_files,
            git::git_unstage_all,
            git::git_discard_changes,
            git::git_discard_all,
            git::git_commit,
            git::git_commit_amend,
            git::git_undo_last_commit,
            git::git_list_branches,
            git::git_checkout_branch,
            git::git_fetch,
            git::git_pull,
            git::git_push,
            git::git_sync,
            git::git_get_log,
            git::git_get_commit_files,
            git::git_get_commit_file_diff,
            platform::export_pdf,
            plugins::plugin_list_installed,
            plugins::plugin_install_local,
            plugins::plugin_set_enabled,
            plugins::plugin_uninstall,
            plugins::plugin_search_openvsx,
            plugins::plugin_get_openvsx_detail,
            plugins::plugin_install_openvsx,
        ])
        .run(tauri::generate_context!())
        .expect("error while running MDReader Tauri application");
}
