pub mod openvsx;

use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use zip::ZipArchive;

const MAX_ARCHIVE_FILES: usize = 500;
const MAX_ARCHIVE_BYTES: u64 = 50 * 1024 * 1024; // 50 MB
const MAX_INCLUDE_DEPTH: usize = 8;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginThemeContribution {
    pub id: String,
    pub label: String,
    pub ui_theme: String,
    pub definition: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginPreviewStyle {
    pub id: String,
    pub name: String,
    pub css: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginCalloutDefinition {
    pub keyword: String,
    pub title: String,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledPlugin {
    pub id: String,
    pub name: String,
    pub display_name: String,
    pub publisher: String,
    pub version: String,
    pub description: String,
    pub kind: String, // "vsix" | "native"
    pub enabled: bool,
    pub installed_at: u64,
    pub source: String, // "openvsx" | "local"
    pub homepage: Option<String>,
    pub readme: Option<String>,
    pub permissions: Vec<String>,
    pub themes: Vec<PluginThemeContribution>,
    pub preview_styles: Vec<PluginPreviewStyle>,
    pub callouts: Vec<PluginCalloutDefinition>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PluginRegistryFile {
    plugins: Vec<InstalledPlugin>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct NativePluginManifest {
    id: String,
    name: String,
    display_name: Option<String>,
    publisher: Option<String>,
    version: Option<String>,
    description: Option<String>,
    homepage: Option<String>,
    #[serde(default)]
    themes: Vec<NativeThemeEntry>,
    #[serde(default)]
    preview_styles: Vec<String>,
    #[serde(default)]
    callouts: Vec<PluginCalloutDefinition>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct NativeThemeEntry {
    id: Option<String>,
    label: String,
    ui_theme: Option<String>,
    path: String,
}

fn plugins_root_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取应用数据目录: {}", e))?;
    let dir = base.join("plugins");
    fs::create_dir_all(&dir).map_err(|e| format!("创建插件目录失败: {}", e))?;
    Ok(dir)
}

fn registry_file_path(root: &Path) -> PathBuf {
    root.join("registry.json")
}

fn sanitize_dir_name(id: &str) -> String {
    id.chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' {
                c
            } else {
                '_'
            }
        })
        .collect()
}

fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn load_registry(root: &Path) -> PluginRegistryFile {
    let path = registry_file_path(root);
    let Ok(raw) = fs::read_to_string(&path) else {
        return PluginRegistryFile::default();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

fn save_registry(root: &Path, registry: &PluginRegistryFile) -> Result<(), String> {
    fs::create_dir_all(root).map_err(|e| format!("创建插件目录失败: {}", e))?;
    let content =
        serde_json::to_string_pretty(registry).map_err(|e| format!("序列化插件清单失败: {}", e))?;
    fs::write(registry_file_path(root), content).map_err(|e| format!("写入插件清单失败: {}", e))
}

/// Strip JSONC single-line comments, block comments, and trailing commas while
/// preserving string literals (including `https://...`).
pub fn strip_jsonc(raw: &str) -> String {
    let chars: Vec<char> = raw.chars().collect();
    let mut out = String::with_capacity(raw.len());
    let mut i = 0usize;
    let mut in_string = false;
    let mut escaped = false;

    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();

        if in_string {
            out.push(ch);
            if escaped {
                escaped = false;
            } else if ch == '\\' {
                escaped = true;
            } else if ch == '"' {
                in_string = false;
            }
            i += 1;
            continue;
        }

        if ch == '"' {
            in_string = true;
            out.push(ch);
            i += 1;
            continue;
        }

        if ch == '/' && next == Some('/') {
            i += 2;
            while i < chars.len() && chars[i] != '\n' {
                i += 1;
            }
            continue;
        }

        if ch == '/' && next == Some('*') {
            i += 2;
            while i + 1 < chars.len() && !(chars[i] == '*' && chars[i + 1] == '/') {
                i += 1;
            }
            i = (i + 2).min(chars.len());
            continue;
        }

        out.push(ch);
        i += 1;
    }

    // Remove trailing commas before `}` or `]`
    let re = Regex::new(r",(\s*[}\]])").unwrap();
    re.replace_all(&out, "$1").into_owned()
}

pub fn parse_jsonc_value(raw: &str) -> Result<Value, String> {
    let trimmed = raw.trim_start_matches('\u{feff}');
    let cleaned = strip_jsonc(trimmed);
    serde_json::from_str::<Value>(&cleaned).map_err(|e| format!("JSONC 解析失败: {}", e))
}

/// Strip `@import` and remote `url(http...)` from preview CSS to enforce offline safety.
pub fn sanitize_preview_css(raw_css: &str) -> String {
    let import_re = Regex::new(r"(?i)@import\s+[^;]+;?").unwrap();
    let remote_url_re = Regex::new(r#"(?i)url\(\s*['"]?\s*https?://[^)]+\)"#).unwrap();
    let step1 = import_re.replace_all(raw_css, "/* @import stripped */");
    remote_url_re.replace_all(&step1, "none").into_owned()
}

fn safe_extract_zip(bytes: &[u8], dest_dir: &Path) -> Result<(), String> {
    let reader = Cursor::new(bytes);
    let mut archive =
        ZipArchive::new(reader).map_err(|e| format!("无法打开插件压缩包: {}", e))?;

    if archive.len() > MAX_ARCHIVE_FILES {
        return Err(format!("插件包内文件数量超过安全上限 ({})", MAX_ARCHIVE_FILES));
    }

    let mut total_bytes = 0u64;
    fs::create_dir_all(dest_dir).map_err(|e| format!("创建解包目录失败: {}", e))?;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("读取压缩条目失败: {}", e))?;

        let Some(safe_rel) = entry.enclosed_name().map(|p| p.to_path_buf()) else {
            return Err(format!("检测到非法路径穿越条目: {}", entry.name()));
        };

        let out_path = dest_dir.join(&safe_rel);

        if entry.is_dir() {
            fs::create_dir_all(&out_path).map_err(|e| format!("创建子目录失败: {}", e))?;
            continue;
        }

        total_bytes = total_bytes.saturating_add(entry.size());
        if total_bytes > MAX_ARCHIVE_BYTES {
            return Err("插件包解压体积超过 50 MB 安全限制".to_string());
        }

        if let Some(parent) = out_path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("创建上级目录失败: {}", e))?;
        }

        let mut buf = Vec::new();
        entry
            .read_to_end(&mut buf)
            .map_err(|e| format!("读取条目内容失败: {}", e))?;
        fs::write(&out_path, buf).map_err(|e| format!("写入解包文件失败: {}", e))?;
    }

    Ok(())
}

fn merge_theme_values(parent: Value, child: Value) -> Value {
    let mut merged = match parent {
        Value::Object(map) => map,
        _ => Map::new(),
    };
    let child_map = match child {
        Value::Object(map) => map,
        _ => Map::new(),
    };

    // Merge colors (child overrides parent)
    let mut merged_colors = merged
        .remove("colors")
        .and_then(|v| v.as_object().cloned())
        .unwrap_or_default();
    if let Some(child_colors) = child_map.get("colors").and_then(|v| v.as_object()) {
        for (k, v) in child_colors {
            merged_colors.insert(k.clone(), v.clone());
        }
    }

    // Concatenate tokenColors (parent first, then child overrides)
    let mut merged_tokens = merged
        .remove("tokenColors")
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default();
    if let Some(child_tokens) = child_map.get("tokenColors").and_then(|v| v.as_array()) {
        merged_tokens.extend(child_tokens.iter().cloned());
    }

    for (k, v) in child_map {
        if k == "colors" || k == "tokenColors" || k == "include" {
            continue;
        }
        merged.insert(k, v);
    }

    merged.insert("colors".to_string(), Value::Object(merged_colors));
    merged.insert("tokenColors".to_string(), Value::Array(merged_tokens));
    merged.remove("include");
    Value::Object(merged)
}

fn load_theme_with_includes(
    theme_path: &Path,
    package_root: &Path,
    depth: usize,
    visited: &mut HashSet<PathBuf>,
) -> Result<Value, String> {
    if depth > MAX_INCLUDE_DEPTH {
        return Err("主题 include 继承深度超过限制".to_string());
    }

    let canonical_root = dunce::canonicalize(package_root).unwrap_or_else(|_| package_root.to_path_buf());
    let canonical_file = dunce::canonicalize(theme_path)
        .map_err(|_| format!("找不到主题文件: {}", theme_path.to_string_lossy()))?;

    if !canonical_file.starts_with(&canonical_root) {
        return Err("主题 include 路径越界".to_string());
    }
    if !visited.insert(canonical_file.clone()) {
        return Err("检测到主题 include 循环引用".to_string());
    }

    let raw = fs::read_to_string(&canonical_file)
        .map_err(|e| format!("读取主题文件失败: {}", e))?;
    let mut parsed = parse_jsonc_value(&raw)?;

    if let Some(include_rel) = parsed
        .get("include")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
    {
        if let Some(parent_dir) = canonical_file.parent() {
            let parent_path = parent_dir.join(include_rel);
            let parent_val =
                load_theme_with_includes(&parent_path, package_root, depth + 1, visited)?;
            parsed = merge_theme_values(parent_val, parsed);
        }
    }

    Ok(parsed)
}

fn infer_theme_type(ui_theme: Option<&str>, def: &Value) -> String {
    if let Some(t) = def.get("type").and_then(|v| v.as_str()) {
        return t.to_string();
    }
    match ui_theme.unwrap_or("vs-dark") {
        "vs" => "light".to_string(),
        "hc-light" => "hcLight".to_string(),
        "hc-black" => "hcDark".to_string(),
        _ => "dark".to_string(),
    }
}

fn parse_vsix_package(
    ext_dir: &Path,
    source: &str,
) -> Result<InstalledPlugin, String> {
    let pkg_path = ext_dir.join("package.json");
    let raw_pkg = fs::read_to_string(&pkg_path)
        .map_err(|e| format!("读取 VSIX package.json 失败: {}", e))?;
    let pkg: Value = parse_jsonc_value(&raw_pkg)?;

    let name = pkg
        .get("name")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "VSIX 缺少 name 字段".to_string())?
        .to_string();
    let publisher = pkg
        .get("publisher")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();
    let id = format!("{}.{}", publisher, name);
    let display_name = pkg
        .get("displayName")
        .and_then(|v| v.as_str())
        .filter(|s| !s.starts_with('%'))
        .unwrap_or(&name)
        .to_string();
    let version = pkg
        .get("version")
        .and_then(|v| v.as_str())
        .unwrap_or("0.0.0")
        .to_string();
    let description = pkg
        .get("description")
        .and_then(|v| v.as_str())
        .filter(|s| !s.starts_with('%'))
        .unwrap_or("")
        .to_string();
    let homepage = pkg
        .get("homepage")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let readme = ["README.md", "readme.md", "Readme.md"]
        .iter()
        .find_map(|file| fs::read_to_string(ext_dir.join(file)).ok());

    let mut themes = Vec::new();
    let mut preview_styles = Vec::new();
    let mut permissions = Vec::new();

    if let Some(contributes) = pkg.get("contributes").and_then(|v| v.as_object()) {
        if let Some(theme_arr) = contributes.get("themes").and_then(|v| v.as_array()) {
            for (idx, item) in theme_arr.iter().enumerate() {
                let Some(rel_path) = item.get("path").and_then(|v| v.as_str()) else {
                    continue;
                };
                let label = item
                    .get("label")
                    .and_then(|v| v.as_str())
                    .unwrap_or(&display_name)
                    .to_string();
                let ui_theme = item
                    .get("uiTheme")
                    .and_then(|v| v.as_str())
                    .unwrap_or("vs-dark")
                    .to_string();
                let theme_file = ext_dir.join(rel_path);
                let mut visited = HashSet::new();
                if let Ok(mut def) =
                    load_theme_with_includes(&theme_file, ext_dir, 0, &mut visited)
                {
                    let resolved_type = infer_theme_type(Some(&ui_theme), &def);
                    if let Some(obj) = def.as_object_mut() {
                        obj.entry("name".to_string())
                            .or_insert_with(|| Value::String(label.clone()));
                        obj.insert("type".to_string(), Value::String(resolved_type));
                    }
                    let theme_id = format!(
                        "vsix.{}.{}",
                        sanitize_dir_name(&id),
                        item.get("id")
                            .and_then(|v| v.as_str())
                            .map(sanitize_dir_name)
                            .unwrap_or_else(|| format!("theme-{}", idx))
                    );
                    themes.push(PluginThemeContribution {
                        id: theme_id,
                        label,
                        ui_theme,
                        definition: def,
                    });
                }
            }
        }

        if let Some(style_arr) = contributes
            .get("markdown.previewStyles")
            .and_then(|v| v.as_array())
        {
            for (idx, item) in style_arr.iter().enumerate() {
                let Some(rel_path) = item.as_str() else {
                    continue;
                };
                let css_path = ext_dir.join(rel_path);
                if let Ok(raw_css) = fs::read_to_string(&css_path) {
                    preview_styles.push(PluginPreviewStyle {
                        id: format!("style-{}-{}", sanitize_dir_name(&id), idx),
                        name: rel_path.to_string(),
                        css: sanitize_preview_css(&raw_css),
                    });
                }
            }
        }
    }

    if themes.is_empty() && preview_styles.is_empty() {
        return Err(
            "该 .vsix 扩展不包含兼容的配色主题 (contributes.themes) 或 Markdown 预览样式 (contributes.markdown.previewStyles)"
                .to_string(),
        );
    }

    if !themes.is_empty() {
        permissions.push("声明式配色主题（零 JS 执行，自动适配界面/Shiki/CodeMirror/Mermaid）".to_string());
    }
    if !preview_styles.is_empty() {
        permissions.push("Markdown 阅读区预览样式表（已自动过滤外部 @import 与外链）".to_string());
    }

    Ok(InstalledPlugin {
        id,
        name,
        display_name,
        publisher,
        version,
        description,
        kind: "vsix".to_string(),
        enabled: true,
        installed_at: now_unix_secs(),
        source: source.to_string(),
        homepage,
        readme,
        permissions,
        themes,
        preview_styles,
        callouts: Vec::new(),
    })
}

fn parse_native_plugin_package(
    pkg_dir: &Path,
    source: &str,
) -> Result<InstalledPlugin, String> {
    let manifest_path = pkg_dir.join("mdreader-plugin.json");
    let raw = fs::read_to_string(&manifest_path)
        .map_err(|e| format!("读取 mdreader-plugin.json 失败: {}", e))?;
    let manifest_val = parse_jsonc_value(&raw)?;
    let manifest: NativePluginManifest = serde_json::from_value(manifest_val)
        .map_err(|e| format!("mdreader-plugin.json 格式错误: {}", e))?;

    let readme = ["README.md", "readme.md"]
        .iter()
        .find_map(|file| fs::read_to_string(pkg_dir.join(file)).ok());

    let mut themes = Vec::new();
    for (idx, t) in manifest.themes.iter().enumerate() {
        let theme_file = pkg_dir.join(&t.path);
        let mut visited = HashSet::new();
        if let Ok(mut def) = load_theme_with_includes(&theme_file, pkg_dir, 0, &mut visited) {
            let resolved_type = infer_theme_type(t.ui_theme.as_deref(), &def);
            if let Some(obj) = def.as_object_mut() {
                obj.entry("name".to_string())
                    .or_insert_with(|| Value::String(t.label.clone()));
                obj.insert("type".to_string(), Value::String(resolved_type));
            }
            themes.push(PluginThemeContribution {
                id: t
                    .id
                    .clone()
                    .unwrap_or_else(|| format!("plugin.{}.theme-{}", sanitize_dir_name(&manifest.id), idx)),
                label: t.label.clone(),
                ui_theme: t.ui_theme.clone().unwrap_or_else(|| "vs-dark".to_string()),
                definition: def,
            });
        }
    }

    let mut preview_styles = Vec::new();
    for (idx, rel) in manifest.preview_styles.iter().enumerate() {
        if let Ok(raw_css) = fs::read_to_string(pkg_dir.join(rel)) {
            preview_styles.push(PluginPreviewStyle {
                id: format!("style-{}-{}", sanitize_dir_name(&manifest.id), idx),
                name: rel.clone(),
                css: sanitize_preview_css(&raw_css),
            });
        }
    }

    let mut permissions = Vec::new();
    if !themes.is_empty() {
        permissions.push("声明式配色主题（零 JS 执行）".to_string());
    }
    if !preview_styles.is_empty() {
        permissions.push("Markdown 阅读区预览样式表（已过滤外链）".to_string());
    }
    if !manifest.callouts.is_empty() {
        permissions.push("声明式 Markdown Callout 语法扩展".to_string());
    }

    Ok(InstalledPlugin {
        id: manifest.id.clone(),
        name: manifest.name.clone(),
        display_name: manifest.display_name.unwrap_or(manifest.name),
        publisher: manifest.publisher.unwrap_or_else(|| "community".to_string()),
        version: manifest.version.unwrap_or_else(|| "0.1.0".to_string()),
        description: manifest.description.unwrap_or_default(),
        kind: "native".to_string(),
        enabled: true,
        installed_at: now_unix_secs(),
        source: source.to_string(),
        homepage: manifest.homepage,
        readme,
        permissions,
        themes,
        preview_styles,
        callouts: manifest.callouts,
    })
}

pub fn install_package_bytes_into(
    root: &Path,
    bytes: &[u8],
    source: &str,
) -> Result<InstalledPlugin, String> {
    let staging_dir = root.join(format!(".staging-{}", now_unix_secs()));
    if staging_dir.exists() {
        let _ = fs::remove_dir_all(&staging_dir);
    }

    let extract_res = safe_extract_zip(bytes, &staging_dir);
    if let Err(err) = extract_res {
        let _ = fs::remove_dir_all(&staging_dir);
        return Err(err);
    }

    let parsed = if staging_dir.join("extension").join("package.json").is_file() {
        parse_vsix_package(&staging_dir.join("extension"), source)
    } else if staging_dir.join("package.json").is_file() {
        parse_vsix_package(&staging_dir, source)
    } else if staging_dir.join("mdreader-plugin.json").is_file() {
        parse_native_plugin_package(&staging_dir, source)
    } else {
        Err("未识别的插件包格式：需要 VS Code .vsix (extension/package.json) 或 MDReader 插件 (mdreader-plugin.json)".to_string())
    };

    let plugin = match parsed {
        Ok(p) => p,
        Err(err) => {
            let _ = fs::remove_dir_all(&staging_dir);
            return Err(err);
        }
    };

    let packages_dir = root.join("packages");
    fs::create_dir_all(&packages_dir).map_err(|e| format!("创建插件存储目录失败: {}", e))?;
    let final_dir = packages_dir.join(sanitize_dir_name(&plugin.id));
    if final_dir.exists() {
        let _ = fs::remove_dir_all(&final_dir);
    }
    fs::rename(&staging_dir, &final_dir).map_err(|e| format!("保存插件目录失败: {}", e))?;

    let mut registry = load_registry(root);
    if let Some(existing) = registry.plugins.iter_mut().find(|p| p.id == plugin.id) {
        let prev_enabled = existing.enabled;
        *existing = plugin.clone();
        existing.enabled = prev_enabled;
    } else {
        registry.plugins.push(plugin.clone());
    }
    save_registry(root, &registry)?;

    Ok(plugin)
}

pub fn set_plugin_enabled_in(
    root: &Path,
    plugin_id: &str,
    enabled: bool,
) -> Result<Vec<InstalledPlugin>, String> {
    let mut registry = load_registry(root);
    let target = registry
        .plugins
        .iter_mut()
        .find(|p| p.id == plugin_id)
        .ok_or_else(|| format!("未找到插件: {}", plugin_id))?;
    target.enabled = enabled;
    save_registry(root, &registry)?;
    Ok(registry.plugins)
}

pub fn uninstall_plugin_in(
    root: &Path,
    plugin_id: &str,
) -> Result<Vec<InstalledPlugin>, String> {
    let mut registry = load_registry(root);
    let before = registry.plugins.len();
    registry.plugins.retain(|p| p.id != plugin_id);
    if registry.plugins.len() == before {
        return Err(format!("未找到插件: {}", plugin_id));
    }
    let pkg_dir = root.join("packages").join(sanitize_dir_name(plugin_id));
    if pkg_dir.exists() {
        let _ = fs::remove_dir_all(&pkg_dir);
    }
    save_registry(root, &registry)?;
    Ok(registry.plugins)
}

#[tauri::command]
pub fn plugin_list_installed(app: AppHandle) -> Result<Vec<InstalledPlugin>, String> {
    let root = plugins_root_dir(&app)?;
    Ok(load_registry(&root).plugins)
}

#[tauri::command]
pub fn plugin_install_local(
    app: AppHandle,
    file_path: String,
) -> Result<InstalledPlugin, String> {
    let root = plugins_root_dir(&app)?;
    let mut file = File::open(&file_path).map_err(|e| format!("无法打开插件文件: {}", e))?;
    let mut bytes = Vec::new();
    file.read_to_end(&mut bytes)
        .map_err(|e| format!("读取插件文件失败: {}", e))?;
    install_package_bytes_into(&root, &bytes, "local")
}

#[tauri::command]
pub fn plugin_set_enabled(
    app: AppHandle,
    plugin_id: String,
    enabled: bool,
) -> Result<Vec<InstalledPlugin>, String> {
    let root = plugins_root_dir(&app)?;
    set_plugin_enabled_in(&root, &plugin_id, enabled)
}

#[tauri::command]
pub fn plugin_uninstall(
    app: AppHandle,
    plugin_id: String,
) -> Result<Vec<InstalledPlugin>, String> {
    let root = plugins_root_dir(&app)?;
    uninstall_plugin_in(&root, &plugin_id)
}

#[tauri::command]
pub async fn plugin_search_openvsx(
    query: String,
    category: Option<String>,
    offset: Option<usize>,
    size: Option<usize>,
    registry_url: Option<String>,
    proxy_url: Option<String>,
) -> Result<openvsx::OpenVsxSearchResponse, String> {
    openvsx::search_openvsx(query, category, offset, size, registry_url, proxy_url).await
}

#[tauri::command]
pub async fn plugin_get_openvsx_detail(
    namespace: String,
    name: String,
    registry_url: Option<String>,
    proxy_url: Option<String>,
) -> Result<openvsx::OpenVsxDetailResponse, String> {
    openvsx::get_openvsx_detail(namespace, name, registry_url, proxy_url).await
}

#[tauri::command]
pub async fn plugin_install_openvsx(
    app: AppHandle,
    download_url: String,
    expected_sha256: Option<String>,
    proxy_url: Option<String>,
) -> Result<InstalledPlugin, String> {
    let root = plugins_root_dir(&app)?;
    let bytes = openvsx::download_package_bytes(
        &download_url,
        expected_sha256.as_deref(),
        proxy_url.as_deref(),
    )
    .await?;
    install_package_bytes_into(&root, &bytes, "openvsx")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use zip::write::SimpleFileOptions;
    use zip::ZipWriter;

    fn make_temp_plugins_root(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("mdreader_plugins_{}_{}", label, nanos));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn build_zip_bytes(entries: &[(&str, &str)]) -> Vec<u8> {
        let mut cursor = Cursor::new(Vec::new());
        {
            let mut writer = ZipWriter::new(&mut cursor);
            let options = SimpleFileOptions::default();
            for (name, content) in entries {
                writer.start_file(*name, options).unwrap();
                writer.write_all(content.as_bytes()).unwrap();
            }
            writer.finish().unwrap();
        }
        cursor.into_inner()
    }

    #[test]
    fn jsonc_parser_preserves_urls_and_strips_comments_and_trailing_commas() {
        let raw = r##"{
            // comment
            "homepage": "https://open-vsx.org/test",
            /* block comment */
            "colors": {
                "editor.background": "#282c34",
            },
        }"##;
        let val = parse_jsonc_value(raw).unwrap();
        assert_eq!(val["homepage"], "https://open-vsx.org/test");
        assert_eq!(val["colors"]["editor.background"], "#282c34");
    }

    #[test]
    fn vsix_install_resolves_include_chain_and_sanitizes_preview_css() {
        let root = make_temp_plugins_root("vsix");
        let bytes = build_zip_bytes(&[
            (
                "extension/package.json",
                r##"{
                    "name": "demo-dark",
                    "publisher": "acme",
                    "displayName": "Demo Dark Pro",
                    "version": "1.2.3",
                    "description": "Test VS Code theme",
                    "contributes": {
                        "themes": [
                            { "label": "Demo Dark", "uiTheme": "vs-dark", "path": "./themes/child.json" }
                        ],
                        "markdown.previewStyles": ["./styles/preview.css"]
                    }
                }"##,
            ),
            (
                "extension/themes/base.json",
                r##"{
                    "type": "dark",
                    "colors": {
                        "editor.background": "#111111",
                        "editor.foreground": "#eeeeee",
                    },
                    "tokenColors": [
                        { "scope": "comment", "settings": { "foreground": "#777777" } }
                    ]
                }"##,
            ),
            (
                "extension/themes/child.json",
                r##"{
                    // Inherits base.json
                    "include": "./base.json",
                    "colors": {
                        "editor.background": "#1e222a",
                    },
                    "tokenColors": [
                        { "scope": "keyword", "settings": { "foreground": "#c678dd" } }
                    ]
                }"##,
            ),
            (
                "extension/styles/preview.css",
                r##"@import url("https://evil.example/a.css"); .mdr-markdown-body h1 { letter-spacing: 0.02em; }"##,
            ),
        ]);

        let installed = install_package_bytes_into(&root, &bytes, "local").unwrap();
        assert_eq!(installed.id, "acme.demo-dark");
        assert_eq!(installed.themes.len(), 1);
        let def = &installed.themes[0].definition;
        assert_eq!(def["colors"]["editor.background"], "#1e222a");
        assert_eq!(def["colors"]["editor.foreground"], "#eeeeee");
        assert_eq!(def["tokenColors"].as_array().unwrap().len(), 2);

        assert_eq!(installed.preview_styles.len(), 1);
        assert!(!installed.preview_styles[0].css.contains("https://evil.example"));

        let disabled = set_plugin_enabled_in(&root, "acme.demo-dark", false).unwrap();
        assert!(!disabled[0].enabled);

        let after_uninstall = uninstall_plugin_in(&root, "acme.demo-dark").unwrap();
        assert!(after_uninstall.is_empty());

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn rejects_zip_path_traversal() {
        let root = make_temp_plugins_root("traversal");
        let bytes = build_zip_bytes(&[("../../escape.txt", "bad")]);
        let res = install_package_bytes_into(&root, &bytes, "local");
        assert!(res.is_err());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn installs_declarative_native_zip_plugin() {
        let root = make_temp_plugins_root("native");
        let bytes = build_zip_bytes(&[(
            "mdreader-plugin.json",
            r##"{
                "id": "community.extra-callouts",
                "name": "extra-callouts",
                "displayName": "Extra Callouts",
                "version": "1.0.0",
                "description": "Adds declarative callouts",
                "callouts": [
                    { "keyword": "TODO", "title": "待办", "color": "#8250df" }
                ]
            }"##,
        )]);

        let installed = install_package_bytes_into(&root, &bytes, "local").unwrap();
        assert_eq!(installed.kind, "native");
        assert_eq!(installed.callouts.len(), 1);
        assert_eq!(installed.callouts[0].keyword, "TODO");

        let _ = fs::remove_dir_all(&root);
    }
}
