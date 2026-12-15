#[cfg(target_os = "windows")]
pub mod windows;

use serde::Deserialize;
use tauri::WebviewWindow;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfExportOptions {
    pub output_path: String,
    pub paper_size: String, // "a4" | "letter"
    pub landscape: bool,
    pub margin_mm: f64,
    pub print_background: bool,
    pub display_header_footer: bool,
}

#[tauri::command]
pub async fn export_pdf(
    webview: WebviewWindow,
    options: PdfExportOptions,
) -> Result<String, String> {
    if options.output_path.trim().is_empty() {
        return Err("导出文件路径不能为空".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        windows::pdf::export_webview_pdf(webview, options).await
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (webview, options);
        Err("当前平台暂未实现原生 PDF 导出适配层（Windows 已优先支持）".to_string())
    }
}
