use tauri::{Theme, Window};

#[tauri::command]
pub fn set_window_theme(window: Window, theme: String) -> Result<(), String> {
    let target = match theme.as_str() {
        "light" => Some(Theme::Light),
        "dark" => Some(Theme::Dark),
        "system" => None,
        other => return Err(format!("未知窗口主题值: {}", other)),
    };
    window
        .set_theme(target)
        .map_err(|e| format!("设置窗口标题栏主题失败: {}", e))
}
