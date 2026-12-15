use crate::platform::PdfExportOptions;
use tauri::WebviewWindow;
use tokio::sync::oneshot;
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2Environment6, ICoreWebView2_7, COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE,
    COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT,
};
use webview2_com::PrintToPdfCompletedHandler;
use windows_core::{Interface, HSTRING, PCWSTR};

pub async fn export_webview_pdf(
    webview: WebviewWindow,
    options: PdfExportOptions,
) -> Result<String, String> {
    let output_path = options.output_path.clone();
    let (tx, rx) = oneshot::channel::<Result<(), String>>();

    webview
        .with_webview(move |platform_webview| {
            let mut sender = Some(tx);

            let invoke_result: Result<(), String> = (|| unsafe {
                let controller = platform_webview.controller();
                let core_webview = controller
                    .CoreWebView2()
                    .map_err(|e| format!("获取 CoreWebView2 失败: {}", e))?;
                let webview7: ICoreWebView2_7 = core_webview
                    .cast()
                    .map_err(|e| format!("当前 WebView2 版本不支持 PrintToPdf (ICoreWebView2_7): {}", e))?;

                let env6: ICoreWebView2Environment6 = platform_webview
                    .environment()
                    .cast()
                    .map_err(|e| format!("获取 ICoreWebView2Environment6 失败: {}", e))?;
                let settings = env6
                    .CreatePrintSettings()
                    .map_err(|e| format!("创建 WebView2 打印配置失败: {}", e))?;

                let (page_w, page_h) = match options.paper_size.as_str() {
                    "letter" => (8.5_f64, 11.0_f64),
                    _ => (8.27_f64, 11.69_f64), // A4 in inches
                };

                let orientation = if options.landscape {
                    COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE
                } else {
                    COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT
                };

                settings
                    .SetOrientation(orientation)
                    .map_err(|e| format!("设置页面方向失败: {}", e))?;
                settings
                    .SetPageWidth(page_w)
                    .map_err(|e| format!("设置纸张宽度失败: {}", e))?;
                settings
                    .SetPageHeight(page_h)
                    .map_err(|e| format!("设置纸张高度失败: {}", e))?;

                let margin_in = (options.margin_mm.clamp(0.0, 50.0)) / 25.4;
                let _ = settings.SetMarginTop(margin_in);
                let _ = settings.SetMarginBottom(margin_in);
                let _ = settings.SetMarginLeft(margin_in);
                let _ = settings.SetMarginRight(margin_in);
                let _ = settings.SetShouldPrintBackgrounds(options.print_background);
                let _ = settings.SetShouldPrintHeaderAndFooter(options.display_header_footer);

                let callback_tx = sender.take();
                let handler = PrintToPdfCompletedHandler::create(Box::new(
                    move |err_code, is_successful| {
                        if let Some(done) = callback_tx {
                            let result = match err_code {
                                Ok(()) if is_successful => Ok(()),
                                Ok(()) => Err("WebView2 PrintToPdf 未成功生成 PDF 文件".to_string()),
                                Err(e) => Err(format!("WebView2 PrintToPdf 执行错误: {}", e)),
                            };
                            let _ = done.send(result);
                        }
                        Ok(())
                    },
                ));

                let wide_path = HSTRING::from(&options.output_path);
                let pcwstr = PCWSTR::from_raw(wide_path.as_ptr());

                webview7
                    .PrintToPdf(pcwstr, &settings, &handler)
                    .map_err(|e| format!("启动 PrintToPdf 失败: {}", e))?;

                Ok(())
            })();

            if let Err(err) = invoke_result {
                if let Some(done) = sender.take() {
                    let _ = done.send(Err(err));
                }
            }
        })
        .map_err(|e| format!("调度 WebView STA 线程失败: {}", e))?;

    match rx.await {
        Ok(Ok(())) => Ok(output_path),
        Ok(Err(e)) => Err(e),
        Err(_) => Err("PDF 导出回调通道意外中断".to_string()),
    }
}
