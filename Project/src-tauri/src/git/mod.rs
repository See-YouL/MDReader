use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const MAX_DIFF_PREVIEW_BYTES: usize = 4 * 1024 * 1024;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitChangeItem {
    pub path: String,
    pub original_path: Option<String>,
    pub status_code: String,
    pub staged: bool,
    pub untracked: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatusResponse {
    pub git_installed: bool,
    pub git_version: Option<String>,
    pub is_repo: bool,
    pub repo_root: Option<String>,
    pub branch: Option<String>,
    pub has_upstream: bool,
    pub ahead: usize,
    pub behind: usize,
    pub staged: Vec<GitChangeItem>,
    pub changes: Vec<GitChangeItem>,
    pub untracked: Vec<GitChangeItem>,
    pub total_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitDiffContents {
    pub relative_path: String,
    pub staged: bool,
    pub original: String,
    pub modified: String,
    pub original_label: String,
    pub modified_label: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitBranchItem {
    pub name: String,
    pub is_current: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct GitRefBadge {
    pub name: String,
    pub kind: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitCommitLogItem {
    pub hash: String,
    pub short_hash: String,
    pub parents: Vec<String>,
    pub refs: Vec<GitRefBadge>,
    pub is_head: bool,
    pub author: String,
    pub relative_time: String,
    pub timestamp: i64,
    pub subject: String,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct GitCommitFileItem {
    pub path: String,
    pub original_path: Option<String>,
    pub status_code: String,
}

fn new_git_command(cwd: Option<&Path>) -> Command {
    let mut cmd = Command::new("git");
    cmd.arg("-c").arg("core.quotepath=false");
    if let Some(dir) = cwd {
        cmd.current_dir(dir);
    }
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

fn run_git_raw(cwd: Option<&Path>, args: &[&str]) -> Result<(bool, String, String), String> {
    let output = new_git_command(cwd)
        .args(args)
        .output()
        .map_err(|e| format!("无法调用 git 命令: {}", e))?;
    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();
    Ok((output.status.success(), stdout, stderr))
}

fn run_git_bytes(cwd: &Path, args: &[&str]) -> Option<Vec<u8>> {
    let output = new_git_command(Some(cwd)).args(args).output().ok()?;
    if output.status.success() {
        Some(output.stdout)
    } else {
        None
    }
}

fn run_git_ok(cwd: &Path, args: &[&str]) -> Result<String, String> {
    let (ok, stdout, stderr) = run_git_raw(Some(cwd), args)?;
    if ok {
        Ok(stdout)
    } else {
        let detail = stderr.trim();
        let fallback = stdout.trim();
        Err(if !detail.is_empty() {
            detail.to_string()
        } else if !fallback.is_empty() {
            fallback.to_string()
        } else {
            format!("git {:?} 执行失败", args)
        })
    }
}

fn decode_diff_bytes(bytes: Option<Vec<u8>>) -> (bool, String) {
    let Some(data) = bytes else {
        return (false, String::new());
    };
    if data.len() > MAX_DIFF_PREVIEW_BYTES {
        return (
            true,
            format!(
                "[文件体积超过 {:.1} MB，已跳过文本 Diff 预览]",
                MAX_DIFF_PREVIEW_BYTES as f64 / (1024.0 * 1024.0)
            ),
        );
    }
    if data.iter().take(8192).any(|&b| b == 0) {
        return (true, "[二进制文件，暂不支持文本 Diff 对比]".to_string());
    }
    (true, String::from_utf8_lossy(&data).to_string())
}

fn validate_commit_ref(commit_hash: &str) -> Result<&str, String> {
    let trimmed = commit_hash.trim();
    if trimmed.is_empty() {
        return Err("提交哈希不能为空".to_string());
    }
    if trimmed.starts_with('-') {
        return Err("非法的提交引用参数".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '^' | '~' | '.' | '_' | '/' | '-'))
    {
        return Err("提交引用包含非法字符".to_string());
    }
    Ok(trimmed)
}

fn parse_branch_header(header_line: &str) -> (Option<String>, bool, usize, usize) {
    let rest = header_line.trim_start_matches("##").trim();
    if rest.starts_with("No commits yet on ") {
        let branch = rest.trim_start_matches("No commits yet on ").trim();
        return (Some(branch.to_string()), false, 0, 0);
    }
    if rest.starts_with("HEAD (no branch)") {
        return (Some("HEAD (detached)".to_string()), false, 0, 0);
    }

    let mut ahead = 0usize;
    let mut behind = 0usize;
    let branch_part = if let Some(bracket_idx) = rest.find(" [") {
        let meta = &rest[bracket_idx + 2..].trim_end_matches(']');
        for token in meta.split(',').map(str::trim) {
            if let Some(num) = token.strip_prefix("ahead ") {
                ahead = num.parse().unwrap_or(0);
            } else if let Some(num) = token.strip_prefix("behind ") {
                behind = num.parse().unwrap_or(0);
            }
        }
        &rest[..bracket_idx]
    } else {
        rest
    };

    let has_upstream = branch_part.contains("...");
    let branch_name = branch_part
        .split("...")
        .next()
        .unwrap_or(branch_part)
        .trim();

    (
        if branch_name.is_empty() {
            None
        } else {
            Some(branch_name.to_string())
        },
        has_upstream,
        ahead,
        behind,
    )
}

fn parse_decorations(raw: &str) -> (bool, Vec<GitRefBadge>) {
    let mut is_head = false;
    let mut badges = Vec::new();
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return (is_head, badges);
    }

    for part in trimmed.split(',').map(str::trim).filter(|s| !s.is_empty()) {
        if let Some(target) = part.strip_prefix("HEAD -> ") {
            is_head = true;
            let name = target.trim();
            if !name.is_empty() {
                badges.push(GitRefBadge {
                    name: name.to_string(),
                    kind: "local".to_string(),
                });
            }
        } else if part == "HEAD" {
            is_head = true;
            badges.push(GitRefBadge {
                name: "HEAD".to_string(),
                kind: "head".to_string(),
            });
        } else if let Some(tag) = part.strip_prefix("tag: ") {
            let name = tag.trim();
            if !name.is_empty() {
                badges.push(GitRefBadge {
                    name: name.to_string(),
                    kind: "tag".to_string(),
                });
            }
        } else if part.ends_with("/HEAD") {
            continue;
        } else if part.contains('/') {
            badges.push(GitRefBadge {
                name: part.to_string(),
                kind: "remote".to_string(),
            });
        } else {
            badges.push(GitRefBadge {
                name: part.to_string(),
                kind: "local".to_string(),
            });
        }
    }

    (is_head, badges)
}

fn parse_commit_files_output(output: &str) -> Vec<GitCommitFileItem> {
    let mut files = Vec::new();
    for line in output.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let cols: Vec<&str> = line.split('\t').collect();
        if cols.len() < 2 {
            continue;
        }
        let raw_status = cols[0].trim();
        let code_char = raw_status.chars().next().unwrap_or('M');
        if matches!(code_char, 'R' | 'C') && cols.len() >= 3 {
            files.push(GitCommitFileItem {
                path: cols[2].trim().to_string(),
                original_path: Some(cols[1].trim().to_string()),
                status_code: code_char.to_string(),
            });
        } else {
            files.push(GitCommitFileItem {
                path: cols[1].trim().to_string(),
                original_path: None,
                status_code: code_char.to_string(),
            });
        }
    }
    files
}

fn truncate_label(text: &str, max_chars: usize) -> String {
    let mut chars = text.chars();
    let collected: String = chars.by_ref().take(max_chars).collect();
    if chars.next().is_some() {
        format!("{}…", collected)
    } else {
        collected
    }
}

pub fn get_git_status_inner(workspace_path: &str) -> GitStatusResponse {
    let version_res = run_git_raw(None, &["--version"]);
    let Ok((ver_ok, ver_out, _)) = version_res else {
        return GitStatusResponse {
            git_installed: false,
            git_version: None,
            is_repo: false,
            repo_root: None,
            branch: None,
            has_upstream: false,
            ahead: 0,
            behind: 0,
            staged: Vec::new(),
            changes: Vec::new(),
            untracked: Vec::new(),
            total_count: 0,
        };
    };

    if !ver_ok {
        return GitStatusResponse {
            git_installed: false,
            git_version: None,
            is_repo: false,
            repo_root: None,
            branch: None,
            has_upstream: false,
            ahead: 0,
            behind: 0,
            staged: Vec::new(),
            changes: Vec::new(),
            untracked: Vec::new(),
            total_count: 0,
        };
    }

    let git_version = Some(ver_out.trim().to_string());
    let ws = Path::new(workspace_path);
    if !ws.exists() {
        return GitStatusResponse {
            git_installed: true,
            git_version,
            is_repo: false,
            repo_root: None,
            branch: None,
            has_upstream: false,
            ahead: 0,
            behind: 0,
            staged: Vec::new(),
            changes: Vec::new(),
            untracked: Vec::new(),
            total_count: 0,
        };
    }

    let Ok((root_ok, root_out, _)) = run_git_raw(Some(ws), &["rev-parse", "--show-toplevel"]) else {
        return GitStatusResponse {
            git_installed: true,
            git_version,
            is_repo: false,
            repo_root: None,
            branch: None,
            has_upstream: false,
            ahead: 0,
            behind: 0,
            staged: Vec::new(),
            changes: Vec::new(),
            untracked: Vec::new(),
            total_count: 0,
        };
    };

    if !root_ok || root_out.trim().is_empty() {
        return GitStatusResponse {
            git_installed: true,
            git_version,
            is_repo: false,
            repo_root: None,
            branch: None,
            has_upstream: false,
            ahead: 0,
            behind: 0,
            staged: Vec::new(),
            changes: Vec::new(),
            untracked: Vec::new(),
            total_count: 0,
        };
    }

    let repo_root_path = dunce::canonicalize(PathBuf::from(root_out.trim()))
        .unwrap_or_else(|_| PathBuf::from(root_out.trim()));
    let repo_root = repo_root_path.to_string_lossy().to_string();

    let status_out = run_git_ok(
        &repo_root_path,
        &["status", "--porcelain=v1", "-b", "-uall"],
    )
    .unwrap_or_default();

    let mut branch = None;
    let mut has_upstream = false;
    let mut ahead = 0usize;
    let mut behind = 0usize;
    let mut staged = Vec::new();
    let mut changes = Vec::new();
    let mut untracked = Vec::new();

    for line in status_out.lines() {
        if line.starts_with("##") {
            let (b, up, a, bh) = parse_branch_header(line);
            branch = b;
            has_upstream = up;
            ahead = a;
            behind = bh;
            continue;
        }
        if line.len() < 4 {
            continue;
        }

        let bytes = line.as_bytes();
        let x = bytes[0] as char;
        let y = bytes[1] as char;
        let raw_path = line[3..].trim();

        let (file_path, orig_path) = if let Some((old_p, new_p)) = raw_path.split_once(" -> ") {
            (new_p.trim().to_string(), Some(old_p.trim().to_string()))
        } else {
            (raw_path.to_string(), None)
        };

        if x == '?' && y == '?' {
            untracked.push(GitChangeItem {
                path: file_path,
                original_path: None,
                status_code: "U".to_string(),
                staged: false,
                untracked: true,
            });
            continue;
        }

        if x != ' ' && x != '?' {
            staged.push(GitChangeItem {
                path: file_path.clone(),
                original_path: orig_path.clone(),
                status_code: x.to_string(),
                staged: true,
                untracked: false,
            });
        }

        if y != ' ' && y != '?' {
            changes.push(GitChangeItem {
                path: file_path,
                original_path: orig_path,
                status_code: y.to_string(),
                staged: false,
                untracked: false,
            });
        }
    }

    let total_count = staged.len() + changes.len() + untracked.len();

    GitStatusResponse {
        git_installed: true,
        git_version,
        is_repo: true,
        repo_root: Some(repo_root),
        branch,
        has_upstream,
        ahead,
        behind,
        staged,
        changes,
        untracked,
        total_count,
    }
}

#[tauri::command]
pub fn git_get_status(workspace_path: String) -> GitStatusResponse {
    get_git_status_inner(&workspace_path)
}

#[tauri::command]
pub fn git_get_file_diff_contents(
    repo_root: String,
    relative_path: String,
    staged: bool,
) -> Result<GitDiffContents, String> {
    let root = Path::new(&repo_root);
    let git_path = relative_path.replace('\\', "/");

    if staged {
        let head_spec = format!("HEAD:{}", git_path);
        let index_spec = format!(":{}", git_path);

        let (_, original) = decode_diff_bytes(run_git_bytes(root, &["show", &head_spec]));
        let (_, modified) = decode_diff_bytes(run_git_bytes(root, &["show", &index_spec]));

        Ok(GitDiffContents {
            relative_path: git_path,
            staged: true,
            original,
            modified,
            original_label: "HEAD（上次提交）".to_string(),
            modified_label: "暂存区（Staged）".to_string(),
        })
    } else {
        let index_spec = format!(":{}", git_path);
        let (_, original) = decode_diff_bytes(run_git_bytes(root, &["show", &index_spec]));
        let disk_path = root.join(&relative_path);
        let (_, modified) = decode_diff_bytes(fs::read(&disk_path).ok());

        Ok(GitDiffContents {
            relative_path: git_path,
            staged: false,
            original,
            modified,
            original_label: "暂存区 / HEAD".to_string(),
            modified_label: "工作区（当前修改）".to_string(),
        })
    }
}

#[tauri::command]
pub fn git_stage_files(repo_root: String, paths: Vec<String>) -> Result<(), String> {
    if paths.is_empty() {
        return Ok(());
    }
    let root = Path::new(&repo_root);
    let mut args: Vec<&str> = vec!["add", "--"];
    for p in &paths {
        args.push(p.as_str());
    }
    run_git_ok(root, &args)?;
    Ok(())
}

#[tauri::command]
pub fn git_stage_all(repo_root: String) -> Result<(), String> {
    run_git_ok(Path::new(&repo_root), &["add", "-A"])?;
    Ok(())
}

#[tauri::command]
pub fn git_unstage_files(repo_root: String, paths: Vec<String>) -> Result<(), String> {
    if paths.is_empty() {
        return Ok(());
    }
    let root = Path::new(&repo_root);
    // Check if HEAD exists; on initial repo without commits use `git rm --cached`
    let has_head = run_git_ok(root, &["rev-parse", "--verify", "HEAD"]).is_ok();
    let mut args: Vec<&str> = if has_head {
        vec!["reset", "HEAD", "--"]
    } else {
        vec!["rm", "--cached", "-q", "--"]
    };
    for p in &paths {
        args.push(p.as_str());
    }
    run_git_ok(root, &args)?;
    Ok(())
}

#[tauri::command]
pub fn git_unstage_all(repo_root: String) -> Result<(), String> {
    let root = Path::new(&repo_root);
    let has_head = run_git_ok(root, &["rev-parse", "--verify", "HEAD"]).is_ok();
    if has_head {
        run_git_ok(root, &["reset", "HEAD"])?;
    } else {
        run_git_ok(root, &["rm", "--cached", "-r", "-q", "."])?;
    }
    Ok(())
}

#[tauri::command]
pub fn git_discard_changes(
    repo_root: String,
    relative_path: String,
    is_untracked: bool,
) -> Result<(), String> {
    let root = Path::new(&repo_root);
    if is_untracked {
        let target = root.join(&relative_path);
        if target.exists() {
            trash::delete(&target).map_err(|e| format!("移入回收站失败: {}", e))?;
        }
        return Ok(());
    }
    run_git_ok(root, &["checkout", "--", &relative_path])?;
    Ok(())
}

#[tauri::command]
pub fn git_discard_all(repo_root: String) -> Result<(), String> {
    let status = get_git_status_inner(&repo_root);
    if !status.is_repo {
        return Err("当前目录不是 Git 仓库".to_string());
    }
    let root = Path::new(&repo_root);
    for item in &status.untracked {
        let target = root.join(&item.path);
        if target.exists() {
            trash::delete(&target).map_err(|e| format!("移入回收站失败 ({}): {}", item.path, e))?;
        }
    }
    if !status.changes.is_empty() {
        run_git_ok(root, &["checkout", "--", "."])?;
    }
    Ok(())
}

#[tauri::command]
pub fn git_commit(repo_root: String, message: String) -> Result<String, String> {
    let trimmed = message.trim();
    if trimmed.is_empty() {
        return Err("提交说明不能为空".to_string());
    }
    run_git_ok(Path::new(&repo_root), &["commit", "-m", trimmed])
}

#[tauri::command]
pub fn git_commit_amend(repo_root: String, message: String) -> Result<String, String> {
    let trimmed = message.trim();
    if trimmed.is_empty() {
        return Err("提交说明不能为空".to_string());
    }
    let root = Path::new(&repo_root);
    if run_git_ok(root, &["rev-parse", "--verify", "HEAD"]).is_err() {
        return Err("当前仓库尚无提交记录，无法修改上次提交".to_string());
    }
    run_git_ok(root, &["commit", "--amend", "-m", trimmed])
}

#[tauri::command]
pub fn git_undo_last_commit(repo_root: String) -> Result<String, String> {
    let root = Path::new(&repo_root);
    if run_git_ok(root, &["rev-parse", "--verify", "HEAD~1"]).is_err() {
        return Err("当前处于首次提交或无历史提交，无法撤销上次提交".to_string());
    }
    run_git_ok(root, &["reset", "--soft", "HEAD~1"])?;
    Ok("已撤销上次提交，更改已保留在暂存区".to_string())
}

#[tauri::command]
pub fn git_list_branches(repo_root: String) -> Result<Vec<GitBranchItem>, String> {
    let out = run_git_ok(
        Path::new(&repo_root),
        &["branch", "--format=%(HEAD)|%(refname:short)"],
    )?;
    let mut branches = Vec::new();
    for line in out.lines() {
        if let Some((head, name)) = line.split_once('|') {
            let trimmed = name.trim();
            if !trimmed.is_empty() {
                branches.push(GitBranchItem {
                    name: trimmed.to_string(),
                    is_current: head.trim() == "*",
                });
            }
        }
    }
    Ok(branches)
}

#[tauri::command]
pub fn git_checkout_branch(
    repo_root: String,
    branch: String,
    create_new: bool,
) -> Result<(), String> {
    let trimmed = branch.trim();
    if trimmed.is_empty() {
        return Err("分支名称不能为空".to_string());
    }
    let root = Path::new(&repo_root);
    if create_new {
        run_git_ok(root, &["checkout", "-b", trimmed])?;
    } else {
        run_git_ok(root, &["checkout", trimmed])?;
    }
    Ok(())
}

#[tauri::command]
pub fn git_fetch(repo_root: String) -> Result<String, String> {
    let out = run_git_ok(Path::new(&repo_root), &["fetch", "--prune"])?;
    Ok(if out.trim().is_empty() {
        "已从远程获取最新引用".to_string()
    } else {
        out.trim().to_string()
    })
}

#[tauri::command]
pub fn git_pull(repo_root: String) -> Result<String, String> {
    run_git_ok(Path::new(&repo_root), &["pull"])
}

#[tauri::command]
pub fn git_push(repo_root: String) -> Result<String, String> {
    run_git_ok(Path::new(&repo_root), &["push"])
}

#[tauri::command]
pub fn git_sync(repo_root: String) -> Result<String, String> {
    let root = Path::new(&repo_root);
    let has_upstream = run_git_ok(
        root,
        &["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"],
    )
    .is_ok();

    if !has_upstream {
        let branch = run_git_ok(root, &["rev-parse", "--abbrev-ref", "HEAD"])?;
        let branch_name = branch.trim();
        if branch_name.is_empty() || branch_name == "HEAD" {
            return Err("当前处于分离 HEAD 状态，无法发布分支".to_string());
        }
        run_git_ok(root, &["push", "-u", "origin", branch_name])?;
        return Ok(format!("已发布分支 {} 至 origin", branch_name));
    }

    run_git_ok(root, &["pull"])?;
    run_git_ok(root, &["push"])?;
    Ok("同步更改完成（已拉取并推送）".to_string())
}

#[tauri::command]
pub fn git_get_log(
    repo_root: String,
    limit: Option<usize>,
    skip: Option<usize>,
) -> Result<Vec<GitCommitLogItem>, String> {
    let max_count = limit.unwrap_or(30).clamp(1, 200).to_string();
    let skip_count = skip.unwrap_or(0).to_string();
    let mut args = vec!["log", "-n", &max_count];
    if skip.unwrap_or(0) > 0 {
        args.push("--skip");
        args.push(&skip_count);
    }
    args.push("--pretty=format:%H%x1f%h%x1f%P%x1f%D%x1f%an%x1f%ar%x1f%ct%x1f%s");

    let res = run_git_ok(Path::new(&repo_root), &args);
    let Ok(out) = res else {
        // Fresh repository with no commits yet
        return Ok(Vec::new());
    };

    let mut items = Vec::new();
    for line in out.lines() {
        let parts: Vec<&str> = line.split('\x1f').collect();
        if parts.len() >= 8 {
            let parents: Vec<String> = parts[2]
                .split_whitespace()
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
                .collect();
            let (is_head, refs) = parse_decorations(parts[3]);
            let timestamp = parts[6].trim().parse::<i64>().unwrap_or(0);
            items.push(GitCommitLogItem {
                hash: parts[0].to_string(),
                short_hash: parts[1].to_string(),
                parents,
                refs,
                is_head,
                author: parts[4].to_string(),
                relative_time: parts[5].to_string(),
                timestamp,
                subject: parts[7].to_string(),
            });
        }
    }
    Ok(items)
}

#[tauri::command]
pub fn git_get_commit_files(
    repo_root: String,
    commit_hash: String,
) -> Result<Vec<GitCommitFileItem>, String> {
    let valid_ref = validate_commit_ref(&commit_hash)?;
    let out = run_git_ok(
        Path::new(&repo_root),
        &[
            "diff-tree",
            "--no-commit-id",
            "--name-status",
            "-r",
            "-M",
            "--root",
            "-m",
            "--first-parent",
            valid_ref,
        ],
    )?;
    Ok(parse_commit_files_output(&out))
}

#[tauri::command]
pub fn git_get_commit_file_diff(
    repo_root: String,
    commit_hash: String,
    relative_path: String,
    original_path: Option<String>,
) -> Result<GitDiffContents, String> {
    let valid_ref = validate_commit_ref(&commit_hash)?;
    let root = Path::new(&repo_root);
    let git_path = relative_path.replace('\\', "/");
    let old_git_path = original_path
        .as_deref()
        .map(|p| p.replace('\\', "/"))
        .unwrap_or_else(|| git_path.clone());

    let meta_out = run_git_ok(root, &["show", "-s", "--format=%h%x1f%s", valid_ref])
        .unwrap_or_else(|_| format!("{}\x1f", &valid_ref[..valid_ref.len().min(7)]));
    let mut meta_parts = meta_out.trim().splitn(2, '\x1f');
    let short_hash = meta_parts
        .next()
        .filter(|s| !s.is_empty())
        .unwrap_or(&valid_ref[..valid_ref.len().min(7)])
        .to_string();
    let subject = meta_parts.next().unwrap_or("").trim().to_string();

    let parent_spec_query = format!("{}^", valid_ref);
    let parent_hash = run_git_ok(root, &["rev-parse", "--verify", &parent_spec_query])
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let (orig_exists, original, original_label) = if let Some(parent_full) = parent_hash {
        let parent_short: String = parent_full.chars().take(7).collect();
        let spec = format!("{}:{}", parent_full, old_git_path);
        let (exists, content) = decode_diff_bytes(run_git_bytes(root, &["show", &spec]));
        let label = if exists {
            format!("{}（父提交）", parent_short)
        } else {
            "空文件（新增）".to_string()
        };
        (exists, content, label)
    } else {
        (false, String::new(), "空文件（首次提交）".to_string())
    };

    let new_spec = format!("{}:{}", valid_ref, git_path);
    let (mod_exists, modified) = decode_diff_bytes(run_git_bytes(root, &["show", &new_spec]));

    let subject_hint = if subject.is_empty() {
        String::new()
    } else {
        format!(" · {}", truncate_label(&subject, 24))
    };
    let modified_label = if mod_exists {
        format!("{}{}", short_hash, subject_hint)
    } else {
        format!("{}（已删除）", short_hash)
    };

    if !orig_exists && !mod_exists {
        return Err(format!("提交 {} 中未找到文件 {}", short_hash, git_path));
    }

    Ok(GitDiffContents {
        relative_path: git_path,
        staged: false,
        original,
        modified,
        original_label,
        modified_label,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_temp_repo(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("mdreader_git_{}_{}", label, nanos));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn parse_branch_header_extracts_branch_upstream_and_ahead_behind() {
        let (b, up, a, bh) = parse_branch_header("## main...origin/main [ahead 2, behind 1]");
        assert_eq!(b.as_deref(), Some("main"));
        assert!(up);
        assert_eq!(a, 2);
        assert_eq!(bh, 1);

        let (b2, up2, a2, bh2) = parse_branch_header("## No commits yet on feature/docs");
        assert_eq!(b2.as_deref(), Some("feature/docs"));
        assert!(!up2);
        assert_eq!(a2, 0);
        assert_eq!(bh2, 0);

        let (b3, up3, a3, bh3) = parse_branch_header("## local-only");
        assert_eq!(b3.as_deref(), Some("local-only"));
        assert!(!up3);
        assert_eq!(a3, 0);
        assert_eq!(bh3, 0);
    }

    #[test]
    fn parse_decorations_splits_head_local_remote_and_tags() {
        let (is_head, badges) =
            parse_decorations("HEAD -> main, origin/main, origin/HEAD, tag: v1.0.2, dev");
        assert!(is_head);
        assert_eq!(
            badges,
            vec![
                GitRefBadge {
                    name: "main".to_string(),
                    kind: "local".to_string()
                },
                GitRefBadge {
                    name: "origin/main".to_string(),
                    kind: "remote".to_string()
                },
                GitRefBadge {
                    name: "v1.0.2".to_string(),
                    kind: "tag".to_string()
                },
                GitRefBadge {
                    name: "dev".to_string(),
                    kind: "local".to_string()
                },
            ]
        );
    }

    #[test]
    fn validate_commit_ref_rejects_option_injection() {
        assert!(validate_commit_ref("5e04b5c").is_ok());
        assert!(validate_commit_ref("HEAD~1").is_ok());
        assert!(validate_commit_ref("--exec=bad").is_err());
        assert!(validate_commit_ref("").is_err());
        assert!(validate_commit_ref("abc def").is_err());
    }

    #[test]
    fn git_end_to_end_workflow_and_commit_history_files_diff_work() {
        let probe = run_git_raw(None, &["--version"]);
        if probe.is_err() {
            return;
        }

        let dir = make_temp_repo("e2e");
        let dir_str = dir.to_string_lossy().to_string();
        run_git_ok(&dir, &["init"]).unwrap();
        run_git_ok(&dir, &["config", "user.name", "MDReader Test"]).unwrap();
        run_git_ok(&dir, &["config", "user.email", "test@mdreader.local"]).unwrap();

        // Commit 1 (root commit): add notes.md
        fs::write(dir.join("notes.md"), "# First Version\n").unwrap();
        let st1 = get_git_status_inner(&dir_str);
        assert!(st1.is_repo);
        assert_eq!(st1.untracked.len(), 1);
        assert!(!st1.has_upstream);

        git_stage_files(dir_str.clone(), vec!["notes.md".to_string()]).unwrap();
        let st2 = get_git_status_inner(&dir_str);
        assert_eq!(st2.staged.len(), 1);

        git_commit(dir_str.clone(), "docs: initial notes".to_string()).unwrap();

        // Commit 2: modify notes.md + add extra.md
        fs::write(dir.join("notes.md"), "# Second Version\nUpdated text\n").unwrap();
        fs::write(dir.join("extra.md"), "Extra content\n").unwrap();
        git_stage_all(dir_str.clone()).unwrap();
        git_commit(dir_str.clone(), "docs: update notes and add extra".to_string()).unwrap();

        // Commit 3: delete extra.md
        fs::remove_file(dir.join("extra.md")).unwrap();
        git_stage_all(dir_str.clone()).unwrap();
        git_commit(dir_str.clone(), "docs: remove extra".to_string()).unwrap();

        let logs = git_get_log(dir_str.clone(), Some(10), None).unwrap();
        assert_eq!(logs.len(), 3);
        assert!(logs[0].is_head);
        assert_eq!(logs[0].subject, "docs: remove extra");
        assert!(!logs[0].parents.is_empty());
        assert!(logs[2].parents.is_empty());

        // Root commit files & diff
        let root_files = git_get_commit_files(dir_str.clone(), logs[2].hash.clone()).unwrap();
        assert_eq!(root_files.len(), 1);
        assert_eq!(root_files[0].path, "notes.md");
        assert_eq!(root_files[0].status_code, "A");

        let root_diff = git_get_commit_file_diff(
            dir_str.clone(),
            logs[2].hash.clone(),
            "notes.md".to_string(),
            None,
        )
        .unwrap();
        assert_eq!(root_diff.original, "");
        assert_eq!(root_diff.modified, "# First Version\n");

        // Second commit files & diff
        let c2_files = git_get_commit_files(dir_str.clone(), logs[1].hash.clone()).unwrap();
        assert_eq!(c2_files.len(), 2);
        let c2_notes_diff = git_get_commit_file_diff(
            dir_str.clone(),
            logs[1].hash.clone(),
            "notes.md".to_string(),
            None,
        )
        .unwrap();
        assert_eq!(c2_notes_diff.original, "# First Version\n");
        assert_eq!(c2_notes_diff.modified, "# Second Version\nUpdated text\n");

        // Deleted file diff in Commit 3
        let c3_files = git_get_commit_files(dir_str.clone(), logs[0].hash.clone()).unwrap();
        assert_eq!(c3_files[0].path, "extra.md");
        assert_eq!(c3_files[0].status_code, "D");
        let c3_diff = git_get_commit_file_diff(
            dir_str.clone(),
            logs[0].hash.clone(),
            "extra.md".to_string(),
            None,
        )
        .unwrap();
        assert_eq!(c3_diff.original, "Extra content\n");
        assert_eq!(c3_diff.modified, "");

        // Amend & Undo last commit
        git_commit_amend(dir_str.clone(), "docs: remove extra (amended)".to_string()).unwrap();
        let amended_logs = git_get_log(dir_str.clone(), Some(5), None).unwrap();
        assert_eq!(amended_logs[0].subject, "docs: remove extra (amended)");

        git_undo_last_commit(dir_str.clone()).unwrap();
        let after_undo_logs = git_get_log(dir_str.clone(), Some(5), None).unwrap();
        assert_eq!(after_undo_logs.len(), 2);

        // Working tree diff & branch checkout
        git_unstage_all(dir_str.clone()).unwrap();
        git_discard_all(dir_str.clone()).unwrap();
        fs::write(dir.join("notes.md"), "# Third Version\n").unwrap();
        let diff =
            git_get_file_diff_contents(dir_str.clone(), "notes.md".to_string(), false).unwrap();
        assert_eq!(diff.original, "# Second Version\nUpdated text\n");
        assert_eq!(diff.modified, "# Third Version\n");

        git_checkout_branch(dir_str.clone(), "feature/test".to_string(), true).unwrap();
        let branches = git_list_branches(dir_str).unwrap();
        assert!(branches.iter().any(|b| b.name == "feature/test" && b.is_current));

        let _ = fs::remove_dir_all(&dir);
    }
}
