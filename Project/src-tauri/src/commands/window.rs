use std::sync::atomic::{AtomicU64, Ordering};
use tauri::{AppHandle, Emitter, Manager, Theme, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

static WINDOW_COUNTER: AtomicU64 = AtomicU64::new(1);

#[tauri::command]
pub fn set_window_zoom(window: WebviewWindow, scale: f64) -> Result<(), String> {
    if !scale.is_finite() {
        return Err("Invalid window zoom".into());
    }
    window
        .set_zoom(scale.clamp(0.6, 2.0))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_window_theme(window: WebviewWindow, appearance: String) -> Result<(), String> {
    let target = match appearance.as_str() {
        "dark" => Some(Theme::Dark),
        "light" => Some(Theme::Light),
        _ => None,
    };

    window
        .set_theme(target)
        .map_err(|err| format!("Failed to synchronize native window theme: {err}"))
}

// WebView2 creation waits on the Windows message loop. Keep it off the UI thread.
#[tauri::command]
pub async fn open_new_window(
    app: AppHandle,
    workspace_id: Option<String>,
    folder_path: Option<String>,
) -> Result<String, String> {
    let id = WINDOW_COUNTER.fetch_add(1, Ordering::Relaxed);
    let label = format!("win-{id}");

    let mut query_parts = vec![format!("winId={label}")];
    if let Some(ws) = workspace_id.filter(|s| !s.trim().is_empty()) {
        query_parts.push(format!("workspaceId={}", urlencoding::encode(ws.trim())));
    }
    if let Some(folder) = folder_path.filter(|s| !s.trim().is_empty()) {
        query_parts.push(format!("folder={}", urlencoding::encode(folder.trim())));
    }

    let url = format!("index.html?{}", query_parts.join("&"));
    let builder = WebviewWindowBuilder::new(&app, &label, WebviewUrl::App(url.into()))
        .title("MDReader")
        .inner_size(1280.0, 820.0)
        .min_inner_size(800.0, 560.0)
        .decorations(false)
        .shadow(true)
        .resizable(true)
        .center();

    let win = builder
        .build()
        .map_err(|err| format!("Failed to create new MDReader window: {err}"))?;
    let _ = win.set_focus();
    Ok(label)
}

#[tauri::command]
pub fn broadcast_prefs_changed(app: AppHandle) -> Result<(), String> {
    app.emit("mdreader://prefs-changed", ())
        .map_err(|err| format!("Failed to broadcast preferences change: {err}"))?;
    // Ensure main window stays aware if present
    let _ = app.get_webview_window("main");
    Ok(())
}
