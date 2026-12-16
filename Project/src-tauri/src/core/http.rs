use serde::Serialize;
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SystemProxyStatus {
    pub enabled: bool,
    pub proxy_summary: Option<String>,
    pub source: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProxyTestResult {
    pub ok: bool,
    pub status_code: Option<u16>,
    pub latency_ms: u64,
    pub resolved_proxy: Option<String>,
    pub message: String,
}

/// Parse Windows `Internet Settings\ProxyServer` registry strings.
/// Supports both global `"127.0.0.1:7890"` and protocol-scoped
/// `"http=127.0.0.1:7890;https=127.0.0.1:7890;socks=127.0.0.1:7891"`.
pub fn parse_windows_proxy_server(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }

    if !trimmed.contains('=') {
        if trimmed.contains("://") {
            return Some(trimmed.to_string());
        }
        return Some(format!("http://{trimmed}"));
    }

    let mut https_val: Option<String> = None;
    let mut http_val: Option<String> = None;
    let mut socks_val: Option<String> = None;

    for part in trimmed.split(';') {
        let piece = part.trim();
        let Some((scheme, addr)) = piece.split_once('=') else {
            continue;
        };
        let scheme_lower = scheme.trim().to_ascii_lowercase();
        let host = addr.trim();
        if host.is_empty() {
            continue;
        }
        match scheme_lower.as_str() {
            "https" => {
                https_val = Some(if host.contains("://") {
                    host.to_string()
                } else {
                    format!("http://{host}")
                });
            }
            "http" => {
                http_val = Some(if host.contains("://") {
                    host.to_string()
                } else {
                    format!("http://{host}")
                });
            }
            "socks" | "socks5" => {
                socks_val = Some(if host.contains("://") {
                    host.to_string()
                } else {
                    format!("socks5://{host}")
                });
            }
            _ => {}
        }
    }

    https_val.or(http_val).or(socks_val)
}

fn detect_env_proxy() -> Option<String> {
    for key in [
        "HTTPS_PROXY",
        "https_proxy",
        "HTTP_PROXY",
        "http_proxy",
        "ALL_PROXY",
        "all_proxy",
    ] {
        if let Ok(val) = std::env::var(key) {
            let trimmed = val.trim();
            if !trimmed.is_empty() {
                return Some(if trimmed.contains("://") {
                    trimmed.to_string()
                } else {
                    format!("http://{trimmed}")
                });
            }
        }
    }
    None
}

#[cfg(windows)]
fn detect_windows_registry_proxy() -> Option<String> {
    use winreg::{enums::*, RegKey};
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let key = hkcu
        .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Internet Settings")
        .ok()?;
    let enabled: u32 = key.get_value("ProxyEnable").unwrap_or(0);
    if enabled != 1 {
        return None;
    }
    let server: String = key.get_value("ProxyServer").ok()?;
    parse_windows_proxy_server(&server)
}

#[cfg(not(windows))]
fn detect_windows_registry_proxy() -> Option<String> {
    None
}

pub fn detect_system_proxy() -> SystemProxyStatus {
    if let Some(env_proxy) = detect_env_proxy() {
        return SystemProxyStatus {
            enabled: true,
            proxy_summary: Some(env_proxy),
            source: "env",
        };
    }
    if let Some(reg_proxy) = detect_windows_registry_proxy() {
        return SystemProxyStatus {
            enabled: true,
            proxy_summary: Some(reg_proxy),
            source: "windows-registry",
        };
    }
    SystemProxyStatus {
        enabled: false,
        proxy_summary: None,
        source: "none",
    }
}

pub fn build_http_client(
    proxy_mode: Option<&str>,
    custom_proxy_url: Option<&str>,
    timeout_secs: u64,
    allow_redirects: bool,
    user_agent: &str,
) -> Result<(reqwest::Client, Option<String>), String> {
    let mut builder = reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .user_agent(user_agent);

    if !allow_redirects {
        builder = builder.redirect(reqwest::redirect::Policy::none());
    }

    let mode = proxy_mode.unwrap_or("system").trim().to_ascii_lowercase();
    let resolved_proxy: Option<String>;

    match mode.as_str() {
        "direct" => {
            builder = builder.no_proxy();
            resolved_proxy = None;
        }
        "custom" => {
            let trimmed = custom_proxy_url.unwrap_or("").trim();
            if trimmed.is_empty() {
                return Err("已选择自定义代理，但代理地址为空。".into());
            }
            let proxy = reqwest::Proxy::all(trimmed)
                .map_err(|_| "自定义代理地址格式无效，请检查协议与端口。".to_string())?;
            builder = builder.no_proxy().proxy(proxy);
            resolved_proxy = Some(trimmed.to_string());
        }
        _ => {
            // Default: follow system proxy (env vars -> Windows Internet Settings)
            let sys = detect_system_proxy();
            if let Some(url) = sys.proxy_summary {
                let proxy = reqwest::Proxy::all(&url)
                    .map_err(|_| "系统代理地址解析失败，请检查系统代理配置。".to_string())?;
                builder = builder.no_proxy().proxy(proxy);
                resolved_proxy = Some(url);
            } else {
                builder = builder.no_proxy();
                resolved_proxy = None;
            }
        }
    }

    let client = builder
        .build()
        .map_err(|_| "无法初始化 HTTP 网络客户端。".to_string())?;

    Ok((client, resolved_proxy))
}

#[tauri::command]
pub fn get_system_proxy_status() -> SystemProxyStatus {
    detect_system_proxy()
}

#[tauri::command]
pub async fn test_proxy_connection(
    proxy_mode: Option<String>,
    proxy_url: Option<String>,
) -> Result<ProxyTestResult, String> {
    let current = env!("CARGO_PKG_VERSION");
    let ua = format!("MDReader/{current}");
    let (client, resolved) = build_http_client(
        proxy_mode.as_deref(),
        proxy_url.as_deref(),
        8,
        true,
        &ua,
    )?;

    let started = Instant::now();
    match client
        .get("https://api.github.com/zen")
        .header(reqwest::header::ACCEPT, "text/plain")
        .send()
        .await
    {
        Ok(resp) => {
            let status = resp.status().as_u16();
            let latency_ms = started.elapsed().as_millis() as u64;
            let ok = resp.status().is_success();
            Ok(ProxyTestResult {
                ok,
                status_code: Some(status),
                latency_ms,
                resolved_proxy: resolved,
                message: if ok {
                    format!("连接成功（HTTP {status}）")
                } else {
                    format!("服务器返回 HTTP {status}")
                },
            })
        }
        Err(err) => Ok(ProxyTestResult {
            ok: false,
            status_code: None,
            latency_ms: started.elapsed().as_millis() as u64,
            resolved_proxy: resolved,
            message: if err.is_timeout() {
                "连接超时，请检查网络或代理设置。".into()
            } else {
                format!("连接失败：{err}")
            },
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_global_and_scoped_windows_proxy_strings() {
        assert_eq!(
            parse_windows_proxy_server("127.0.0.1:7890").as_deref(),
            Some("http://127.0.0.1:7890")
        );
        assert_eq!(
            parse_windows_proxy_server("socks5://127.0.0.1:1080").as_deref(),
            Some("socks5://127.0.0.1:1080")
        );
        assert_eq!(
            parse_windows_proxy_server("http=127.0.0.1:8080;https=127.0.0.1:8443;socks=127.0.0.1:1080")
                .as_deref(),
            Some("http://127.0.0.1:8443")
        );
        assert_eq!(
            parse_windows_proxy_server("socks=127.0.0.1:1080").as_deref(),
            Some("socks5://127.0.0.1:1080")
        );
        assert_eq!(parse_windows_proxy_server("   "), None);
    }

    #[test]
    fn custom_mode_rejects_empty_proxy_url() {
        let err = build_http_client(Some("custom"), Some("  "), 5, false, "MDReader/test")
            .unwrap_err();
        assert!(err.contains("为空"));
    }

    #[test]
    fn direct_mode_builds_cleanly() {
        let (_, resolved) =
            build_http_client(Some("direct"), Some("http://127.0.0.1:7890"), 5, false, "MDReader/test")
                .unwrap();
        assert_eq!(resolved, None);
    }
}
