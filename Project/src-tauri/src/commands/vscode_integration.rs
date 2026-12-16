use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

pub const BRIDGE_EXTENSION_ID: &str = "mdreader.mdreader-vscode-bridge";
pub const BRIDGE_VIEW_TYPE: &str = "mdreader.externalOpener";
pub const BRIDGE_EXE_PATH_KEY: &str = "mdreader.executablePath";
pub const BRIDGE_AUTO_CLOSE_KEY: &str = "mdreader.autoClosePlaceholderTab";
pub const EDITOR_ASSOCIATIONS_KEY: &str = "workbench.editorAssociations";

const EMBEDDED_BRIDGE_VSIX: &[u8] =
    include_bytes!("../../resources/mdreader-vscode-bridge.vsix");

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VsCodeIntegrationStatus {
    pub vscode_detected: bool,
    pub code_cli_path: Option<String>,
    pub settings_json_path: Option<String>,
    pub extension_installed: bool,
    pub extension_version: Option<String>,
    pub association_enabled: bool,
    pub markdown_ext_enabled: bool,
    pub auto_close_placeholder_tab: bool,
    pub configured_exe_path: Option<String>,
    pub current_exe_path: String,
    pub exe_path_mismatch: bool,
    pub is_dev_build: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VsCodeEnableOptions {
    #[serde(default = "default_true")]
    pub include_markdown_ext: bool,
    #[serde(default = "default_true")]
    pub auto_close_tab: bool,
}

impl Default for VsCodeEnableOptions {
    fn default() -> Self {
        Self {
            include_markdown_ext: true,
            auto_close_tab: true,
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VsCodeDisableOptions {
    #[serde(default = "default_true")]
    pub uninstall_extension: bool,
}

impl Default for VsCodeDisableOptions {
    fn default() -> Self {
        Self {
            uninstall_extension: true,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VsCodeIntegrationActionResult {
    pub status: VsCodeIntegrationStatus,
    pub backup_path: Option<String>,
    pub needs_reload: bool,
    pub message: String,
}

fn default_true() -> bool {
    true
}

fn current_executable_path() -> Result<PathBuf, String> {
    let exe = env::current_exe().map_err(|e| format!("无法获取当前 MDReader 路径: {e}"))?;
    Ok(dunce::canonicalize(&exe).unwrap_or(exe))
}

fn is_dev_executable(path: &Path) -> bool {
    let normalized = path.to_string_lossy().replace('\\', "/").to_lowercase();
    normalized.contains("/target/debug/") || normalized.contains("/target/release/")
}

fn normalize_path_for_compare(raw: &str) -> String {
    let path = Path::new(raw.trim());
    let resolved = dunce::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let text = resolved.to_string_lossy().replace('/', "\\");
    #[cfg(windows)]
    {
        text.to_lowercase()
    }
    #[cfg(not(windows))]
    {
        text
    }
}

fn find_code_cli_path() -> Option<PathBuf> {
    #[cfg(windows)]
    let binary_names = ["code.cmd", "code.exe"];
    #[cfg(not(windows))]
    let binary_names = ["code"];

    if let Some(path_var) = env::var_os("PATH") {
        for dir in env::split_paths(&path_var) {
            for bin in &binary_names {
                let candidate = dir.join(bin);
                if candidate.is_file() {
                    return Some(dunce::canonicalize(&candidate).unwrap_or(candidate));
                }
            }
        }
    }

    #[cfg(windows)]
    {
        let mut candidates: Vec<PathBuf> = Vec::new();
        if let Ok(local_app_data) = env::var("LOCALAPPDATA") {
            candidates.push(
                PathBuf::from(local_app_data)
                    .join("Programs")
                    .join("Microsoft VS Code")
                    .join("bin")
                    .join("code.cmd"),
            );
        }
        if let Ok(pf) = env::var("ProgramFiles") {
            candidates.push(
                PathBuf::from(pf)
                    .join("Microsoft VS Code")
                    .join("bin")
                    .join("code.cmd"),
            );
        }
        if let Ok(pf86) = env::var("ProgramFiles(x86)") {
            candidates.push(
                PathBuf::from(pf86)
                    .join("Microsoft VS Code")
                    .join("bin")
                    .join("code.cmd"),
            );
        }
        candidates.push(PathBuf::from(
            r"C:\Program Files\Microsoft VS Code\bin\code.cmd",
        ));
        candidates.push(PathBuf::from(
            r"C:\Program Files (x86)\Microsoft VS Code\bin\code.cmd",
        ));

        for candidate in candidates {
            if candidate.is_file() {
                return Some(dunce::canonicalize(&candidate).unwrap_or(candidate));
            }
        }
    }

    None
}

fn resolve_vscode_settings_path() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        env::var_os("APPDATA").map(|appdata| {
            PathBuf::from(appdata)
                .join("Code")
                .join("User")
                .join("settings.json")
        })
    }
    #[cfg(target_os = "macos")]
    {
        env::var_os("HOME").map(|home| {
            PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("Code")
                .join("User")
                .join("settings.json")
        })
    }
    #[cfg(all(not(windows), not(target_os = "macos")))]
    {
        if let Some(xdg) = env::var_os("XDG_CONFIG_HOME") {
            return Some(
                PathBuf::from(xdg)
                    .join("Code")
                    .join("User")
                    .join("settings.json"),
            );
        }
        env::var_os("HOME").map(|home| {
            PathBuf::from(home)
                .join(".config")
                .join("Code")
                .join("User")
                .join("settings.json")
        })
    }
}

fn resolve_vscode_extensions_dir() -> Option<PathBuf> {
    #[cfg(windows)]
    let home = env::var_os("USERPROFILE").or_else(|| env::var_os("HOME"))?;
    #[cfg(not(windows))]
    let home = env::var_os("HOME")?;

    Some(PathBuf::from(home).join(".vscode").join("extensions"))
}

fn detect_installed_bridge_extension() -> Option<String> {
    let ext_dir = resolve_vscode_extensions_dir()?;
    let entries = fs::read_dir(&ext_dir).ok()?;
    let prefix = format!("{}-", BRIDGE_EXTENSION_ID).to_lowercase();
    let mut versions: Vec<String> = Vec::new();

    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let lower = name.to_lowercase();
        if lower.starts_with(&prefix) && entry.path().is_dir() {
            let ver = name[prefix.len()..].to_string();
            versions.push(ver);
        }
    }

    versions.sort();
    versions.pop()
}

/// Strip UTF-8 BOM, JSONC comments (`//`, `/* ... */`), and trailing commas
/// while keeping string contents intact.
pub fn strip_jsonc(input: &str) -> String {
    let text = input.strip_prefix('\u{feff}').unwrap_or(input);
    let chars: Vec<char> = text.chars().collect();
    let len = chars.len();
    let mut no_comments = String::with_capacity(text.len());
    let mut i = 0;
    let mut in_string = false;

    while i < len {
        let ch = chars[i];
        if in_string {
            no_comments.push(ch);
            if ch == '\\' && i + 1 < len {
                no_comments.push(chars[i + 1]);
                i += 2;
                continue;
            }
            if ch == '"' {
                in_string = false;
            }
            i += 1;
            continue;
        }

        if ch == '"' {
            in_string = true;
            no_comments.push(ch);
            i += 1;
            continue;
        }

        if ch == '/' && i + 1 < len && chars[i + 1] == '/' {
            i += 2;
            while i < len && chars[i] != '\n' {
                i += 1;
            }
            continue;
        }

        if ch == '/' && i + 1 < len && chars[i + 1] == '*' {
            i += 2;
            while i + 1 < len && !(chars[i] == '*' && chars[i + 1] == '/') {
                if chars[i] == '\n' {
                    no_comments.push('\n');
                }
                i += 1;
            }
            if i + 1 < len {
                i += 2;
            }
            continue;
        }

        no_comments.push(ch);
        i += 1;
    }

    // Second pass: remove trailing commas before `}` or `]` outside strings.
    let c2: Vec<char> = no_comments.chars().collect();
    let len2 = c2.len();
    let mut cleaned = String::with_capacity(no_comments.len());
    let mut j = 0;
    in_string = false;

    while j < len2 {
        let ch = c2[j];
        if in_string {
            cleaned.push(ch);
            if ch == '\\' && j + 1 < len2 {
                cleaned.push(c2[j + 1]);
                j += 2;
                continue;
            }
            if ch == '"' {
                in_string = false;
            }
            j += 1;
            continue;
        }

        if ch == '"' {
            in_string = true;
            cleaned.push(ch);
            j += 1;
            continue;
        }

        if ch == ',' {
            let mut k = j + 1;
            while k < len2 && c2[k].is_whitespace() {
                k += 1;
            }
            if k < len2 && (c2[k] == '}' || c2[k] == ']') {
                j += 1;
                continue;
            }
        }

        cleaned.push(ch);
        j += 1;
    }

    cleaned
}

fn parse_settings_jsonc(raw: &str) -> Result<Map<String, Value>, String> {
    let cleaned = strip_jsonc(raw);
    if cleaned.trim().is_empty() {
        return Ok(Map::new());
    }
    let value: Value = serde_json::from_str(&cleaned)
        .map_err(|e| format!("解析 VS Code settings.json 失败（请检查 JSON 语法）: {e}"))?;
    match value {
        Value::Object(map) => Ok(map),
        _ => Err("VS Code settings.json 根节点不是有效的 JSON 对象".to_string()),
    }
}

fn read_settings_map(path: &Path) -> Result<Map<String, Value>, String> {
    if !path.is_file() {
        return Ok(Map::new());
    }
    let raw = fs::read_to_string(path)
        .map_err(|e| format!("读取 VS Code settings.json 失败: {e}"))?;
    parse_settings_jsonc(&raw)
}

pub fn apply_enable_to_settings_map(
    root: &mut Map<String, Value>,
    exe_path: &str,
    include_markdown_ext: bool,
    auto_close_tab: bool,
) {
    root.insert(
        BRIDGE_EXE_PATH_KEY.to_string(),
        Value::String(exe_path.to_string()),
    );
    root.insert(
        BRIDGE_AUTO_CLOSE_KEY.to_string(),
        Value::Bool(auto_close_tab),
    );

    let assoc_entry = root
        .entry(EDITOR_ASSOCIATIONS_KEY.to_string())
        .or_insert_with(|| Value::Object(Map::new()));
    if !assoc_entry.is_object() {
        *assoc_entry = Value::Object(Map::new());
    }
    if let Some(assoc_map) = assoc_entry.as_object_mut() {
        assoc_map.insert(
            "*.md".to_string(),
            Value::String(BRIDGE_VIEW_TYPE.to_string()),
        );
        if include_markdown_ext {
            assoc_map.insert(
                "*.markdown".to_string(),
                Value::String(BRIDGE_VIEW_TYPE.to_string()),
            );
        } else if assoc_map
            .get("*.markdown")
            .and_then(|v| v.as_str())
            == Some(BRIDGE_VIEW_TYPE)
        {
            assoc_map.remove("*.markdown");
        }
    }
}

pub fn apply_disable_to_settings_map(root: &mut Map<String, Value>) {
    root.remove(BRIDGE_EXE_PATH_KEY);
    root.remove(BRIDGE_AUTO_CLOSE_KEY);

    let mut should_remove_assoc = false;
    if let Some(assoc_map) = root
        .get_mut(EDITOR_ASSOCIATIONS_KEY)
        .and_then(|v| v.as_object_mut())
    {
        if assoc_map.get("*.md").and_then(|v| v.as_str()) == Some(BRIDGE_VIEW_TYPE) {
            assoc_map.remove("*.md");
        }
        if assoc_map.get("*.markdown").and_then(|v| v.as_str()) == Some(BRIDGE_VIEW_TYPE) {
            assoc_map.remove("*.markdown");
        }
        if assoc_map.is_empty() {
            should_remove_assoc = true;
        }
    }
    if should_remove_assoc {
        root.remove(EDITOR_ASSOCIATIONS_KEY);
    }
}

fn write_settings_map_with_backup(
    settings_path: &Path,
    map: &Map<String, Value>,
) -> Result<Option<PathBuf>, String> {
    if let Some(parent) = settings_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("创建 VS Code 配置目录失败: {e}"))?;
    }

    let backup_path = if settings_path.is_file() {
        let bak = settings_path.with_extension("json.mdreader.bak");
        fs::copy(settings_path, &bak)
            .map_err(|e| format!("备份 settings.json 失败: {e}"))?;
        Some(bak)
    } else {
        None
    };

    let serialized = serde_json::to_string_pretty(&Value::Object(map.clone()))
        .map_err(|e| format!("序列化 settings.json 失败: {e}"))?
        + "\n";

    if let Err(write_err) = fs::write(settings_path, &serialized) {
        if let Some(ref bak) = backup_path {
            let _ = fs::copy(bak, settings_path);
        }
        return Err(format!("写入 settings.json 失败: {write_err}"));
    }

    // Verify the written file parses cleanly; rollback on any corruption.
    let verify_raw = fs::read_to_string(settings_path)
        .map_err(|e| format!("校验写入后的 settings.json 失败: {e}"))?;
    if let Err(parse_err) = serde_json::from_str::<Value>(&verify_raw) {
        if let Some(ref bak) = backup_path {
            let _ = fs::copy(bak, settings_path);
        }
        return Err(format!(
            "settings.json 写入校验失败，已自动回滚原配置: {parse_err}"
        ));
    }

    Ok(backup_path)
}

fn run_code_cli(code_cli: &Path, args: &[&str]) -> Result<String, String> {
    let mut cmd = Command::new(code_cli);
    cmd.args(args);
    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = cmd
        .output()
        .map_err(|e| format!("调用 VS Code CLI 失败 ({}): {e}", code_cli.display()))?;

    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();

    if !output.status.success() {
        let detail = if !stderr.is_empty() {
            stderr
        } else if !stdout.is_empty() {
            stdout
        } else {
            format!("退出码 {:?}", output.status.code())
        };
        return Err(format!("VS Code CLI 执行失败：{detail}"));
    }

    Ok(stdout)
}

fn install_embedded_bridge_extension(code_cli: &Path) -> Result<(), String> {
    let temp_vsix = env::temp_dir().join(format!(
        "mdreader-vscode-bridge-{}.vsix",
        std::process::id()
    ));
    fs::write(&temp_vsix, EMBEDDED_BRIDGE_VSIX)
        .map_err(|e| format!("释放内置 VS Code 桥接插件失败: {e}"))?;

    let temp_str = temp_vsix.to_string_lossy().to_string();
    let result = run_code_cli(code_cli, &["--install-extension", &temp_str, "--force"]);
    let _ = fs::remove_file(&temp_vsix);
    result.map(|_| ())
}

fn collect_status() -> Result<VsCodeIntegrationStatus, String> {
    let current_exe = current_executable_path()?;
    let current_exe_str = current_exe.to_string_lossy().to_string();
    let is_dev_build = is_dev_executable(&current_exe);

    let code_cli = find_code_cli_path();
    let settings_path = resolve_vscode_settings_path();
    let settings_exists = settings_path.as_ref().is_some_and(|p| p.is_file());
    let vscode_detected = code_cli.is_some()
        || settings_exists
        || settings_path
            .as_ref()
            .and_then(|p| p.parent())
            .is_some_and(|dir| dir.is_dir());

    let extension_version = detect_installed_bridge_extension();
    let extension_installed = extension_version.is_some();

    let settings_map = match settings_path.as_deref() {
        Some(path) if path.is_file() => read_settings_map(path).unwrap_or_default(),
        _ => Map::new(),
    };

    let assoc_map = settings_map
        .get(EDITOR_ASSOCIATIONS_KEY)
        .and_then(|v| v.as_object());
    let association_enabled = assoc_map
        .and_then(|m| m.get("*.md"))
        .and_then(|v| v.as_str())
        == Some(BRIDGE_VIEW_TYPE);
    let markdown_ext_enabled = assoc_map
        .and_then(|m| m.get("*.markdown"))
        .and_then(|v| v.as_str())
        == Some(BRIDGE_VIEW_TYPE);

    let configured_exe_path = settings_map
        .get(BRIDGE_EXE_PATH_KEY)
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let auto_close_placeholder_tab = settings_map
        .get(BRIDGE_AUTO_CLOSE_KEY)
        .and_then(|v| v.as_bool())
        .unwrap_or(true);

    let exe_path_mismatch = match configured_exe_path.as_deref() {
        Some(cfg) if association_enabled => {
            normalize_path_for_compare(cfg) != normalize_path_for_compare(&current_exe_str)
        }
        None if association_enabled => true,
        _ => false,
    };

    Ok(VsCodeIntegrationStatus {
        vscode_detected,
        code_cli_path: code_cli.map(|p| p.to_string_lossy().to_string()),
        settings_json_path: settings_path.map(|p| p.to_string_lossy().to_string()),
        extension_installed,
        extension_version,
        association_enabled,
        markdown_ext_enabled,
        auto_close_placeholder_tab,
        configured_exe_path,
        current_exe_path: current_exe_str,
        exe_path_mismatch,
        is_dev_build,
    })
}

#[tauri::command]
pub fn vscode_get_integration_status() -> Result<VsCodeIntegrationStatus, String> {
    collect_status()
}

#[tauri::command]
pub fn vscode_enable_integration(
    options: Option<VsCodeEnableOptions>,
) -> Result<VsCodeIntegrationActionResult, String> {
    let opts = options.unwrap_or_default();
    let code_cli = find_code_cli_path().ok_or_else(|| {
        "未检测到本机 VS Code CLI（code.cmd）。请确认已安装 VS Code 并将其加入系统 PATH。".to_string()
    })?;
    let settings_path = resolve_vscode_settings_path()
        .ok_or_else(|| "无法定位 VS Code 用户配置目录（%APPDATA%\\Code\\User）。".to_string())?;
    let current_exe = current_executable_path()?;
    let current_exe_str = current_exe.to_string_lossy().to_string();

    let was_installed = detect_installed_bridge_extension().is_some();

    // 1. Install or refresh embedded bridge extension.
    install_embedded_bridge_extension(&code_cli)?;

    // 2. Parse, merge, backup and write settings.json.
    let mut settings_map = read_settings_map(&settings_path)?;
    apply_enable_to_settings_map(
        &mut settings_map,
        &current_exe_str,
        opts.include_markdown_ext,
        opts.auto_close_tab,
    );
    let backup = write_settings_map_with_backup(&settings_path, &settings_map)?;

    let status = collect_status()?;
    let message = if was_installed {
        "已更新 VS Code 默认打开方式与 MDReader 路径配置。".to_string()
    } else {
        "已安装 MDReader 桥接插件并配置为 VS Code 默认 Markdown 打开方式。".to_string()
    };

    Ok(VsCodeIntegrationActionResult {
        status,
        backup_path: backup.map(|p| p.to_string_lossy().to_string()),
        needs_reload: true,
        message,
    })
}

#[tauri::command]
pub fn vscode_disable_integration(
    options: Option<VsCodeDisableOptions>,
) -> Result<VsCodeIntegrationActionResult, String> {
    let opts = options.unwrap_or_default();
    let settings_path = resolve_vscode_settings_path()
        .ok_or_else(|| "无法定位 VS Code 用户配置目录（%APPDATA%\\Code\\User）。".to_string())?;

    let mut backup: Option<PathBuf> = None;
    if settings_path.is_file() {
        let mut settings_map = read_settings_map(&settings_path)?;
        apply_disable_to_settings_map(&mut settings_map);
        backup = write_settings_map_with_backup(&settings_path, &settings_map)?;
    }

    if opts.uninstall_extension {
        if let Some(code_cli) = find_code_cli_path() {
            if detect_installed_bridge_extension().is_some() {
                let _ = run_code_cli(&code_cli, &["--uninstall-extension", BRIDGE_EXTENSION_ID]);
            }
        }
    }

    let status = collect_status()?;
    Ok(VsCodeIntegrationActionResult {
        status,
        backup_path: backup.map(|p| p.to_string_lossy().to_string()),
        needs_reload: true,
        message: "已恢复 VS Code 默认 Markdown 打开方式并清理 MDReader 集成配置。".to_string(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;
    use zip::ZipArchive;

    #[test]
    fn strip_jsonc_handles_comments_urls_and_trailing_commas() {
        let input = "\u{feff}{\n  // single line comment\n  \"url\": \"https://example.com/a//b/*c*/\",\n  /* block\n     comment */\n  \"nested\": {\n    \"a\": 1,\n  },\n}\n";
        let cleaned = strip_jsonc(input);
        let parsed: Value = serde_json::from_str(&cleaned).expect("valid json after strip");
        assert_eq!(parsed["url"], "https://example.com/a//b/*c*/");
        assert_eq!(parsed["nested"]["a"], 1);
    }

    #[test]
    fn enable_and_disable_preserve_unrelated_settings_and_associations() {
        let raw = r#"{
            // user comment
            "editor.fontSize": 15,
            "workbench.editorAssociations": {
                "*.ipynb": "jupyter-notebook",
            }
        }"#;
        let mut map = parse_settings_jsonc(raw).expect("parse jsonc");
        apply_enable_to_settings_map(&mut map, r"C:\Apps\MDReader.exe", true, true);

        assert_eq!(map["editor.fontSize"], 15);
        assert_eq!(map[BRIDGE_EXE_PATH_KEY], r"C:\Apps\MDReader.exe");
        assert_eq!(map[BRIDGE_AUTO_CLOSE_KEY], true);
        assert_eq!(
            map[EDITOR_ASSOCIATIONS_KEY]["*.ipynb"],
            "jupyter-notebook"
        );
        assert_eq!(map[EDITOR_ASSOCIATIONS_KEY]["*.md"], BRIDGE_VIEW_TYPE);
        assert_eq!(
            map[EDITOR_ASSOCIATIONS_KEY]["*.markdown"],
            BRIDGE_VIEW_TYPE
        );

        apply_disable_to_settings_map(&mut map);
        assert!(map.get(BRIDGE_EXE_PATH_KEY).is_none());
        assert!(map.get(BRIDGE_AUTO_CLOSE_KEY).is_none());
        assert!(map[EDITOR_ASSOCIATIONS_KEY].get("*.md").is_none());
        assert!(map[EDITOR_ASSOCIATIONS_KEY].get("*.markdown").is_none());
        assert_eq!(
            map[EDITOR_ASSOCIATIONS_KEY]["*.ipynb"],
            "jupyter-notebook"
        );
    }

    #[test]
    fn disable_does_not_clobber_other_md_association() {
        let mut map = parse_settings_jsonc(
            r#"{
                "workbench.editorAssociations": {
                    "*.md": "vscode.markdown.preview.editor"
                }
            }"#,
        )
        .expect("parse");

        apply_disable_to_settings_map(&mut map);
        assert_eq!(
            map[EDITOR_ASSOCIATIONS_KEY]["*.md"],
            "vscode.markdown.preview.editor"
        );
    }

    #[test]
    fn embedded_vsix_is_valid_zip_archive() {
        let cursor = Cursor::new(EMBEDDED_BRIDGE_VSIX);
        let mut archive = ZipArchive::new(cursor).expect("valid zip");
        assert!(archive.by_name("[Content_Types].xml").is_ok());
        assert!(archive.by_name("extension.vsixmanifest").is_ok());
        assert!(archive.by_name("extension/package.json").is_ok());
        assert!(archive.by_name("extension/extension.js").is_ok());
    }
}
