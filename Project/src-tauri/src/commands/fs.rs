use crate::watcher::FileWatcherState;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::State;

#[derive(Default)]
pub struct StartupPathsState(pub Mutex<Vec<String>>);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirEntryItem {
    pub name: String,
    pub path: String,
    pub normalized_key: String,
    pub is_dir: bool,
    pub is_markdown: bool,
    pub extension: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileContentResponse {
    pub path: String,
    pub normalized_key: String,
    pub name: String,
    pub content: String,
    pub byte_size: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PathInfo {
    pub path: String,
    pub normalized_key: String,
    pub name: String,
    pub exists: bool,
    pub is_dir: bool,
    pub is_markdown: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceMarkdownFile {
    pub name: String,
    pub path: String,
    pub relative_path: String,
    pub normalized_key: String,
}

const IGNORED_DIRS: &[&str] = &[".git", "node_modules", "target"];

pub fn is_markdown_path(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| matches!(ext.to_ascii_lowercase().as_str(), "md" | "markdown" | "mdx" | "mdown" | "mkd"))
        .unwrap_or(false)
}

pub fn canonicalize_display(path: &Path) -> PathBuf {
    dunce::canonicalize(path).unwrap_or_else(|_| path.to_path_buf())
}

pub fn make_normalized_key(path: &Path) -> String {
    let canonical = canonicalize_display(path);
    let raw = canonical.to_string_lossy().to_string();
    #[cfg(target_os = "windows")]
    {
        raw.replace('/', "\\").to_ascii_lowercase()
    }
    #[cfg(not(target_os = "windows"))]
    {
        raw
    }
}

pub fn collect_cli_paths<I, S>(args: I, cwd: Option<&Path>) -> Vec<String>
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    let mut results = Vec::new();
    for raw in args.into_iter().skip(1) {
        let arg = raw.as_ref().trim();
        if arg.is_empty() || arg.starts_with('-') {
            continue;
        }
        let candidate = PathBuf::from(arg);
        let resolved = if candidate.is_absolute() {
            candidate
        } else if let Some(base) = cwd {
            base.join(candidate)
        } else {
            candidate
        };
        if resolved.exists() {
            let display = canonicalize_display(&resolved).to_string_lossy().to_string();
            if !results.contains(&display) {
                results.push(display);
            }
        }
    }
    results
}

fn validate_entry_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("名称不能为空".to_string());
    }
    if trimmed == "." || trimmed == ".." {
        return Err("名称不能为 . 或 ..".to_string());
    }
    if trimmed.contains('/') || trimmed.contains('\\') || trimmed.contains(':') {
        return Err("名称不能包含路径分隔符或冒号".to_string());
    }
    Ok(trimmed.to_string())
}

fn build_dir_entry(path: &Path) -> DirEntryItem {
    let canonical = canonicalize_display(path);
    let is_dir = canonical.is_dir();
    let name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| canonical.to_string_lossy().to_string());
    let extension = if is_dir {
        None
    } else {
        canonical
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
    };
    DirEntryItem {
        name,
        path: canonical.to_string_lossy().to_string(),
        normalized_key: make_normalized_key(&canonical),
        is_dir,
        is_markdown: !is_dir && is_markdown_path(&canonical),
        extension,
    }
}

#[tauri::command]
pub fn take_startup_paths(state: State<'_, StartupPathsState>) -> Vec<String> {
    let mut guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    std::mem::take(&mut *guard)
}

#[tauri::command]
pub fn get_path_info(path: String) -> PathInfo {
    let p = PathBuf::from(&path);
    let canonical = canonicalize_display(&p);
    let exists = canonical.exists();
    let is_dir = exists && canonical.is_dir();
    let name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| canonical.to_string_lossy().to_string());
    PathInfo {
        path: canonical.to_string_lossy().to_string(),
        normalized_key: make_normalized_key(&canonical),
        name,
        exists,
        is_dir,
        is_markdown: exists && !is_dir && is_markdown_path(&canonical),
    }
}

#[tauri::command]
pub fn resolve_relative_path(base_file: String, relative_target: String) -> Result<PathInfo, String> {
    let base_path = PathBuf::from(&base_file);
    let parent = base_path
        .parent()
        .ok_or_else(|| "无法解析当前文件的上级目录".to_string())?;
    let without_hash = relative_target.split('#').next().unwrap_or(&relative_target);
    let without_query = without_hash.split('?').next().unwrap_or(without_hash);
    let decoded = urlencoding::decode(without_query)
        .map(|s| s.into_owned())
        .unwrap_or_else(|_| without_query.to_string());

    #[cfg(not(target_os = "windows"))]
    let normalized_rel = decoded.replace('\\', "/");
    #[cfg(target_os = "windows")]
    let normalized_rel = decoded;

    let candidate = PathBuf::from(&normalized_rel);
    let joined = if candidate.is_absolute() {
        candidate
    } else {
        parent.join(candidate)
    };
    Ok(get_path_info(joined.to_string_lossy().to_string()))
}

#[tauri::command]
pub fn read_directory_entries(dir_path: String) -> Result<Vec<DirEntryItem>, String> {
    let root = PathBuf::from(&dir_path);
    if !root.is_dir() {
        return Err(format!("目录不存在或无法访问: {}", dir_path));
    }

    let read_dir = fs::read_dir(&root).map_err(|e| format!("读取目录失败: {}", e))?;
    let mut items = Vec::new();

    for entry in read_dir.flatten() {
        let entry_path = entry.path();
        if let Some(file_name) = entry_path.file_name().and_then(|n| n.to_str()) {
            if entry_path.is_dir() && IGNORED_DIRS.contains(&file_name) {
                continue;
            }
        }
        items.push(build_dir_entry(&entry_path));
    }

    // Sort: folders first -> markdown files -> other files, case-insensitive by name
    items.sort_by(|a, b| {
        b.is_dir
            .cmp(&a.is_dir)
            .then_with(|| b.is_markdown.cmp(&a.is_markdown))
            .then_with(|| a.name.to_ascii_lowercase().cmp(&b.name.to_ascii_lowercase()))
    });

    Ok(items)
}

#[tauri::command]
pub fn list_workspace_markdown_files(
    root_path: String,
    max_files: Option<usize>,
) -> Result<Vec<WorkspaceMarkdownFile>, String> {
    let root = canonicalize_display(Path::new(&root_path));
    if !root.is_dir() {
        return Err(format!("目录不存在或无法访问: {}", root_path));
    }

    let limit = max_files.unwrap_or(1500).clamp(1, 5000);
    let mut builder = ignore::WalkBuilder::new(&root);
    builder
        .hidden(false)
        .git_ignore(true)
        .git_global(false)
        .git_exclude(true)
        .filter_entry(|entry| {
            if entry.depth() == 0 {
                return true;
            }
            if entry.file_type().map(|ft| ft.is_dir()).unwrap_or(false) {
                if let Some(name) = entry.file_name().to_str() {
                    if IGNORED_DIRS.contains(&name) {
                        return false;
                    }
                }
            }
            true
        });

    let mut files = Vec::new();
    for result in builder.build() {
        if files.len() >= limit {
            break;
        }
        let Ok(entry) = result else {
            continue;
        };
        if !entry.file_type().map(|ft| ft.is_file()).unwrap_or(false) {
            continue;
        }
        let path = entry.path();
        if !is_markdown_path(path) {
            continue;
        }
        let canonical = canonicalize_display(path);
        let name = canonical
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| canonical.to_string_lossy().to_string());
        let relative_path = canonical
            .strip_prefix(&root)
            .unwrap_or(&canonical)
            .to_string_lossy()
            .replace('\\', "/");
        files.push(WorkspaceMarkdownFile {
            name,
            path: canonical.to_string_lossy().to_string(),
            relative_path,
            normalized_key: make_normalized_key(&canonical),
        });
    }

    files.sort_by(|a, b| {
        a.relative_path
            .to_ascii_lowercase()
            .cmp(&b.relative_path.to_ascii_lowercase())
    });

    Ok(files)
}

#[tauri::command]
pub fn read_text_file(path: String) -> Result<FileContentResponse, String> {
    let p = PathBuf::from(&path);
    let canonical = canonicalize_display(&p);
    if !canonical.is_file() {
        return Err(format!("文件不存在: {}", path));
    }
    let metadata = fs::metadata(&canonical).map_err(|e| format!("读取文件信息失败: {}", e))?;
    let content = fs::read_to_string(&canonical).map_err(|e| format!("读取 UTF-8 文本失败: {}", e))?;
    let name = canonical
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "Untitled.md".to_string());

    Ok(FileContentResponse {
        path: canonical.to_string_lossy().to_string(),
        normalized_key: make_normalized_key(&canonical),
        name,
        content,
        byte_size: metadata.len(),
    })
}

#[tauri::command]
pub fn write_text_file(
    path: String,
    content: String,
    watcher: State<'_, FileWatcherState>,
) -> Result<FileContentResponse, String> {
    let p = PathBuf::from(&path);
    watcher.suppress_self_write(&p);
    write_text_file_inner(&p, &content)
}

pub fn write_text_file_inner(p: &Path, content: &str) -> Result<FileContentResponse, String> {
    if let Some(parent) = p.parent() {
        if !parent.exists() {
            fs::create_dir_all(parent).map_err(|e| format!("创建上级目录失败: {}", e))?;
        }
    }
    fs::write(p, content.as_bytes()).map_err(|e| format!("保存文件失败: {}", e))?;
    read_text_file(p.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_file(parent_dir: String, name: String) -> Result<DirEntryItem, String> {
    let valid_name = validate_entry_name(&name)?;
    let target = PathBuf::from(&parent_dir).join(valid_name);
    if target.exists() {
        return Err(format!("目标已存在: {}", target.to_string_lossy()));
    }
    fs::write(&target, "").map_err(|e| format!("创建文件失败: {}", e))?;
    Ok(build_dir_entry(&target))
}

#[tauri::command]
pub fn create_directory(parent_dir: String, name: String) -> Result<DirEntryItem, String> {
    let valid_name = validate_entry_name(&name)?;
    let target = PathBuf::from(&parent_dir).join(valid_name);
    if target.exists() {
        return Err(format!("目录已存在: {}", target.to_string_lossy()));
    }
    fs::create_dir(&target).map_err(|e| format!("创建目录失败: {}", e))?;
    Ok(build_dir_entry(&target))
}

#[tauri::command]
pub fn rename_entry(path: String, new_name: String) -> Result<DirEntryItem, String> {
    let valid_name = validate_entry_name(&new_name)?;
    let source = PathBuf::from(&path);
    if !source.exists() {
        return Err(format!("源路径不存在: {}", path));
    }
    let parent = source
        .parent()
        .ok_or_else(|| "无法确定上级目录".to_string())?;
    let target = parent.join(valid_name);
    if target.exists() && make_normalized_key(&target) != make_normalized_key(&source) {
        return Err(format!("目标名称已存在: {}", target.to_string_lossy()));
    }
    fs::rename(&source, &target).map_err(|e| format!("重命名失败: {}", e))?;
    Ok(build_dir_entry(&target))
}

#[tauri::command]
pub fn delete_to_trash(path: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    if !target.exists() {
        return Err(format!("目标不存在: {}", path));
    }
    trash::delete(&target).map_err(|e| format!("移入回收站失败: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_temp_workspace(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("mdreader_test_{}_{}", label, nanos));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn directory_entries_sort_folders_then_markdown_then_others() {
        let root = make_temp_workspace("sort");
        create_file(root.to_string_lossy().to_string(), "notes.txt".to_string()).unwrap();
        create_file(root.to_string_lossy().to_string(), "README.md".to_string()).unwrap();
        create_file(root.to_string_lossy().to_string(), "alpha.md".to_string()).unwrap();
        create_directory(root.to_string_lossy().to_string(), "docs".to_string()).unwrap();

        let entries = read_directory_entries(root.to_string_lossy().to_string()).unwrap();
        let names: Vec<String> = entries.into_iter().map(|e| e.name).collect();
        assert_eq!(names, vec!["docs", "alpha.md", "README.md", "notes.txt"]);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn file_crud_and_relative_resolution_work() {
        let root = make_temp_workspace("crud");
        let root_str = root.to_string_lossy().to_string();

        let created = create_file(root_str.clone(), "guide.md".to_string()).unwrap();
        assert!(created.is_markdown);

        let written = write_text_file_inner(Path::new(&created.path), "# Hello MDReader\n").unwrap();
        assert_eq!(written.content, "# Hello MDReader\n");

        let renamed = rename_entry(created.path, "intro.md".to_string()).unwrap();
        assert_eq!(renamed.name, "intro.md");

        let sub = create_directory(root_str, "sub".to_string()).unwrap();
        let child = create_file(sub.path, "detail.md".to_string()).unwrap();

        let resolved = resolve_relative_path(renamed.path, "./sub/detail.md#section".to_string()).unwrap();
        assert!(resolved.exists);
        assert_eq!(resolved.normalized_key, child.normalized_key);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn reject_invalid_names() {
        assert!(validate_entry_name("").is_err());
        assert!(validate_entry_name("..").is_err());
        assert!(validate_entry_name("a/b.md").is_err());
        assert!(validate_entry_name("a\\b.md").is_err());
    }

    #[test]
    fn resolve_relative_path_supports_unicode_spaces_and_backslashes() {
        let root = make_temp_workspace("unicode_img");
        let root_str = root.to_string_lossy().to_string();
        let doc = create_file(root_str.clone(), "index.md".to_string()).unwrap();
        let img_dir = create_directory(root_str, "图片 资源".to_string()).unwrap();
        let img = create_file(img_dir.path, "架构 图 1.png".to_string()).unwrap();

        let encoded_rel = "./%E5%9B%BE%E7%89%87%20%E8%B5%84%E6%BA%90/%E6%9E%B6%E6%9E%84%20%E5%9B%BE%201.png?v=1";
        let resolved_encoded = resolve_relative_path(doc.path.clone(), encoded_rel.to_string()).unwrap();
        assert!(resolved_encoded.exists);
        assert_eq!(resolved_encoded.normalized_key, img.normalized_key);

        let backslash_rel = ".\\图片 资源\\架构 图 1.png";
        let resolved_bs = resolve_relative_path(doc.path, backslash_rel.to_string()).unwrap();
        assert!(resolved_bs.exists);
        assert_eq!(resolved_bs.normalized_key, img.normalized_key);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn list_workspace_markdown_files_finds_nested_and_skips_ignored_dirs() {
        let root = make_temp_workspace("list_md");
        let root_str = root.to_string_lossy().to_string();
        create_file(root_str.clone(), "README.md".to_string()).unwrap();
        create_file(root_str.clone(), "notes.txt".to_string()).unwrap();

        let docs_dir = create_directory(root_str.clone(), "docs".to_string()).unwrap();
        create_file(docs_dir.path, "guide.markdown".to_string()).unwrap();

        let nm_dir = create_directory(root_str.clone(), "node_modules".to_string()).unwrap();
        create_file(nm_dir.path, "ignored.md".to_string()).unwrap();

        let git_dir = create_directory(root_str.clone(), ".git".to_string()).unwrap();
        create_file(git_dir.path, "hidden.md".to_string()).unwrap();

        let found = list_workspace_markdown_files(root_str, Some(100)).unwrap();
        let rels: Vec<String> = found.into_iter().map(|f| f.relative_path).collect();
        assert_eq!(rels, vec!["docs/guide.markdown", "README.md"]);

        let _ = fs::remove_dir_all(&root);
    }
}
