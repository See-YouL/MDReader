use serde::Serialize;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PingResponse {
    pub reply: String,
    pub server_timestamp_ms: u128,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeInfo {
    pub app_name: String,
    pub app_version: String,
    pub os: String,
    pub arch: String,
    pub debug: bool,
    pub capabilities: PlatformCapabilities,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformCapabilities {
    pub git_cli: bool,
    pub native_pdf_export: bool,
    pub single_instance: bool,
}

#[tauri::command]
pub fn ping_backend(message: Option<String>) -> PingResponse {
    let trimmed = message.unwrap_or_default().trim().to_string();
    let reply = if trimmed.is_empty() {
        "pong from MDReader Rust backend".to_string()
    } else {
        format!("pong: {}", trimmed)
    };

    let server_timestamp_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);

    PingResponse {
        reply,
        server_timestamp_ms,
    }
}

#[tauri::command]
pub fn get_runtime_info() -> RuntimeInfo {
    RuntimeInfo {
        app_name: "MDReader".to_string(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        debug: cfg!(debug_assertions),
        capabilities: PlatformCapabilities {
            git_cli: cfg!(any(
                target_os = "windows",
                target_os = "macos",
                target_os = "linux"
            )),
            native_pdf_export: cfg!(target_os = "windows"),
            single_instance: cfg!(any(
                target_os = "windows",
                target_os = "macos",
                target_os = "linux"
            )),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ping_backend_handles_empty_and_custom_message() {
        let default_res = ping_backend(None);
        assert_eq!(default_res.reply, "pong from MDReader Rust backend");
        assert!(default_res.server_timestamp_ms > 0);

        let custom_res = ping_backend(Some("hello M0".to_string()));
        assert_eq!(custom_res.reply, "pong: hello M0");
    }

    #[test]
    fn get_runtime_info_returns_metadata() {
        let info = get_runtime_info();
        assert_eq!(info.app_name, "MDReader");
        let bundle: serde_json::Value =
            serde_json::from_str(include_str!("../../tauri.conf.json")).unwrap();
        let frontend: serde_json::Value =
            serde_json::from_str(include_str!("../../../package.json")).unwrap();
        assert_eq!(bundle["version"], info.app_version);
        assert_eq!(frontend["version"], info.app_version);
        assert!(!info.os.is_empty());
        assert!(!info.arch.is_empty());
    }
}
