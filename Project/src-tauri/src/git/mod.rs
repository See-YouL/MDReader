use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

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

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitCommitLogItem {
    pub hash: String,
    pub short_hash: String,
    pub author: String,
    pub relative_time: String,
    pub subject: String,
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

fn parse_branch_header(header_line: &str) -> (Option<String>, usize, usize) {
    let rest = header_line.trim_start_matches("##").trim();
    if rest.starts_with("No commits yet on ") {
        let branch = rest.trim_start_matches("No commits yet on ").trim();
        return (Some(branch.to_string()), 0, 0);
    }
    if rest.starts_with("HEAD (no branch)") {
        return (Some("HEAD (detached)".to_string()), 0, 0);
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
        ahead,
        behind,
    )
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
    let mut ahead = 0usize;
    let mut behind = 0usize;
    let mut staged = Vec::new();
    let mut changes = Vec::new();
    let mut untracked = Vec::new();

    for line in status_out.lines() {
        if line.starts_with("##") {
            let (b, a, bh) = parse_branch_header(line);
            branch = b;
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

        let original = run_git_ok(root, &["show", &head_spec]).unwrap_or_default();
        let modified = run_git_ok(root, &["show", &index_spec]).unwrap_or_default();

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
        let original = run_git_ok(root, &["show", &index_spec]).unwrap_or_default();
        let disk_path = root.join(&relative_path);
        let modified = fs::read_to_string(&disk_path).unwrap_or_default();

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
pub fn git_commit(repo_root: String, message: String) -> Result<String, String> {
    let trimmed = message.trim();
    if trimmed.is_empty() {
        return Err("提交说明不能为空".to_string());
    }
    run_git_ok(Path::new(&repo_root), &["commit", "-m", trimmed])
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
pub fn git_pull(repo_root: String) -> Result<String, String> {
    run_git_ok(Path::new(&repo_root), &["pull"])
}

#[tauri::command]
pub fn git_push(repo_root: String) -> Result<String, String> {
    run_git_ok(Path::new(&repo_root), &["push"])
}

#[tauri::command]
pub fn git_get_log(repo_root: String, limit: Option<usize>) -> Result<Vec<GitCommitLogItem>, String> {
    let max_count = limit.unwrap_or(20).clamp(1, 100).to_string();
    let res = run_git_ok(
        Path::new(&repo_root),
        &[
            "log",
            "-n",
            &max_count,
            "--pretty=format:%H%x1f%h%x1f%an%x1f%ar%x1f%s",
        ],
    );
    let Ok(out) = res else {
        // Fresh repository with no commits yet
        return Ok(Vec::new());
    };

    let mut items = Vec::new();
    for line in out.lines() {
        let parts: Vec<&str> = line.split('\x1f').collect();
        if parts.len() >= 5 {
            items.push(GitCommitLogItem {
                hash: parts[0].to_string(),
                short_hash: parts[1].to_string(),
                author: parts[2].to_string(),
                relative_time: parts[3].to_string(),
                subject: parts[4].to_string(),
            });
        }
    }
    Ok(items)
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
    fn parse_branch_header_extracts_branch_and_ahead_behind() {
        let (b, a, bh) = parse_branch_header("## main...origin/main [ahead 2, behind 1]");
        assert_eq!(b.as_deref(), Some("main"));
        assert_eq!(a, 2);
        assert_eq!(bh, 1);

        let (b2, a2, bh2) = parse_branch_header("## No commits yet on feature/docs");
        assert_eq!(b2.as_deref(), Some("feature/docs"));
        assert_eq!(a2, 0);
        assert_eq!(bh2, 0);
    }

    #[test]
    fn git_end_to_end_workflow_works_when_git_is_installed() {
        let probe = run_git_raw(None, &["--version"]);
        if probe.is_err() {
            return;
        }

        let dir = make_temp_repo("e2e");
        let dir_str = dir.to_string_lossy().to_string();
        run_git_ok(&dir, &["init"]).unwrap();
        run_git_ok(&dir, &["config", "user.name", "MDReader Test"]).unwrap();
        run_git_ok(&dir, &["config", "user.email", "test@mdreader.local"]).unwrap();

        fs::write(dir.join("notes.md"), "# First Version\n").unwrap();
        let st1 = get_git_status_inner(&dir_str);
        assert!(st1.is_repo);
        assert_eq!(st1.untracked.len(), 1);

        git_stage_files(dir_str.clone(), vec!["notes.md".to_string()]).unwrap();
        let st2 = get_git_status_inner(&dir_str);
        assert_eq!(st2.staged.len(), 1);

        git_commit(dir_str.clone(), "docs: initial notes".to_string()).unwrap();
        let logs = git_get_log(dir_str.clone(), Some(5)).unwrap();
        assert_eq!(logs.len(), 1);
        assert_eq!(logs[0].subject, "docs: initial notes");

        fs::write(dir.join("notes.md"), "# Second Version\nUpdated text\n").unwrap();
        let diff = git_get_file_diff_contents(dir_str.clone(), "notes.md".to_string(), false).unwrap();
        assert_eq!(diff.original, "# First Version\n");
        assert_eq!(diff.modified, "# Second Version\nUpdated text\n");

        git_checkout_branch(dir_str.clone(), "feature/test".to_string(), true).unwrap();
        let branches = git_list_branches(dir_str).unwrap();
        assert!(branches.iter().any(|b| b.name == "feature/test" && b.is_current));

        let _ = fs::remove_dir_all(&dir);
    }
}
