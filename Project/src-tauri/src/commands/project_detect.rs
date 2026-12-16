use crate::commands::fs::{canonicalize_display, make_normalized_key};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

const MAX_ANCESTOR_DEPTH: usize = 16;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRuleInput {
    pub id: String,
    pub name: String,
    pub pattern: String,
    pub target_type: String, // "file" | "dir" | "any"
    pub priority: u8,        // 1 = workspace, 2 = project, 3 = vcs/build
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedProjectResult {
    pub file_path: String,
    pub normalized_file_key: String,
    pub project_root: String,
    pub normalized_project_key: String,
    pub project_name: String,
    pub rule_id: String,
    pub rule_label: String,
    pub matched_marker: Option<String>,
    pub is_fallback: bool,
}

#[derive(Debug, Clone)]
struct DirChild {
    name: String,
    name_lower: String,
    is_dir: bool,
}

struct MatchCandidate {
    dir: PathBuf,
    depth: usize,
    priority: u8,
    rule_id: String,
    rule_label: String,
    matched_marker: String,
    project_name: String,
}

fn read_dir_cached(
    dir: &Path,
    cache: &mut HashMap<PathBuf, Vec<DirChild>>,
) -> Vec<DirChild> {
    if let Some(entries) = cache.get(dir) {
        return entries.clone();
    }

    let mut list = Vec::new();
    if let Ok(read_dir) = fs::read_dir(dir) {
        for entry in read_dir.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let is_dir = entry
                .file_type()
                .map(|ft| ft.is_dir())
                .unwrap_or_else(|_| entry.path().is_dir());
            list.push(DirChild {
                name_lower: name.to_ascii_lowercase(),
                name,
                is_dir,
            });
        }
    }
    list.sort_by(|a, b| a.name_lower.cmp(&b.name_lower));
    cache.insert(dir.to_path_buf(), list.clone());
    list
}

fn pattern_matches(pattern_lower: &str, name_lower: &str) -> bool {
    let p = pattern_lower.trim();
    if p.is_empty() {
        return false;
    }
    if let Some(suffix) = p.strip_prefix('*') {
        if !suffix.contains('*') {
            return !suffix.is_empty() && name_lower.ends_with(suffix) && name_lower.len() > suffix.len();
        }
    }
    if !p.contains('*') {
        return name_lower == p;
    }

    // General simple wildcard matching supporting '*'
    let parts: Vec<&str> = p.split('*').collect();
    let mut rest = name_lower;
    for (idx, part) in parts.iter().enumerate() {
        if part.is_empty() {
            continue;
        }
        if idx == 0 {
            if let Some(after) = rest.strip_prefix(part) {
                rest = after;
            } else {
                return false;
            }
        } else if idx == parts.len() - 1 {
            return rest.ends_with(part);
        } else if let Some(pos) = rest.find(part) {
            rest = &rest[pos + part.len()..];
        } else {
            return false;
        }
    }
    true
}

fn dir_display_name(dir: &Path) -> String {
    dir.file_name()
        .map(|s| s.to_string_lossy().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| dir.to_string_lossy().to_string())
}

fn extract_project_name(
    dir: &Path,
    pattern_lower: &str,
    matched_names: &[&DirChild],
) -> String {
    // If matched a single wildcard file (e.g., "*.code-workspace", "*.DsnWrk", "*.uvmpw", "*.PrjPcb")
    // use the file stem; otherwise use the directory name.
    if pattern_lower.starts_with("*.") && matched_names.len() == 1 && !matched_names[0].is_dir {
        let stem = Path::new(&matched_names[0].name)
            .file_stem()
            .map(|s| s.to_string_lossy().trim().to_string())
            .unwrap_or_default();
        if !stem.is_empty() {
            return stem;
        }
    }
    dir_display_name(dir)
}

fn get_user_home_normalized() -> Option<String> {
    let raw = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME"))?;
    let p = PathBuf::from(raw);
    Some(make_normalized_key(&p))
}

fn is_restricted_boundary(dir: &Path, user_home_key: Option<&str>) -> bool {
    if dir.parent().is_none() {
        return true;
    }
    if let Some(home_key) = user_home_key {
        if make_normalized_key(dir) == home_key {
            return true;
        }
    }
    false
}

fn detect_single_file(
    raw_file_path: &str,
    enabled_rules: &[ProjectRuleInput],
    fallback_to_parent: bool,
    user_home_key: Option<&str>,
    dir_cache: &mut HashMap<PathBuf, Vec<DirChild>>,
) -> Option<DetectedProjectResult> {
    let input_path = PathBuf::from(raw_file_path);
    let canonical_file = canonicalize_display(&input_path);
    let normalized_file_key = make_normalized_key(&canonical_file);

    let start_dir = if canonical_file.is_dir() {
        canonical_file.clone()
    } else {
        canonical_file.parent()?.to_path_buf()
    };

    let mut best: Option<MatchCandidate> = None;
    let mut current: Option<&Path> = Some(start_dir.as_path());
    let mut depth: usize = 0;

    while let Some(dir) = current {
        if depth > MAX_ANCESTOR_DEPTH {
            break;
        }

        let restricted = is_restricted_boundary(dir, user_home_key);
        let children = read_dir_cached(dir, dir_cache);

        for rule in enabled_rules {
            if restricted && rule.priority > 1 {
                continue;
            }
            // Skip if we already found a strictly higher priority match,
            // or same priority at an equal/closer depth.
            if let Some(ref existing) = best {
                if rule.priority > existing.priority {
                    continue;
                }
                if rule.priority == existing.priority && depth >= existing.depth {
                    continue;
                }
            }

            let pattern_lower = rule.pattern.trim().to_ascii_lowercase();
            if pattern_lower.is_empty() {
                continue;
            }

            let matched: Vec<&DirChild> = children
                .iter()
                .filter(|child| {
                    let type_ok = match rule.target_type.as_str() {
                        "file" => !child.is_dir,
                        "dir" => child.is_dir,
                        _ => true,
                    };
                    type_ok && pattern_matches(&pattern_lower, &child.name_lower)
                })
                .collect();

            if !matched.is_empty() {
                let project_name = extract_project_name(dir, &pattern_lower, &matched);
                best = Some(MatchCandidate {
                    dir: dir.to_path_buf(),
                    depth,
                    priority: rule.priority,
                    rule_id: rule.id.clone(),
                    rule_label: rule.name.clone(),
                    matched_marker: matched[0].name.clone(),
                    project_name,
                });
            }
        }

        if restricted {
            break;
        }
        current = dir.parent();
        depth += 1;
    }

    if let Some(hit) = best {
        let canonical_root = canonicalize_display(&hit.dir);
        let normalized_project_key = make_normalized_key(&canonical_root);
        return Some(DetectedProjectResult {
            file_path: canonical_file.to_string_lossy().to_string(),
            normalized_file_key,
            project_root: canonical_root.to_string_lossy().to_string(),
            normalized_project_key,
            project_name: hit.project_name,
            rule_id: hit.rule_id,
            rule_label: hit.rule_label,
            matched_marker: Some(hit.matched_marker),
            is_fallback: false,
        });
    }

    if fallback_to_parent {
        let canonical_parent = canonicalize_display(&start_dir);
        let normalized_project_key = make_normalized_key(&canonical_parent);
        return Some(DetectedProjectResult {
            file_path: canonical_file.to_string_lossy().to_string(),
            normalized_file_key,
            project_root: canonical_parent.to_string_lossy().to_string(),
            normalized_project_key,
            project_name: dir_display_name(&canonical_parent),
            rule_id: "fallback-parent-dir".to_string(),
            rule_label: "直接父目录".to_string(),
            matched_marker: None,
            is_fallback: true,
        });
    }

    None
}

#[tauri::command]
pub fn detect_projects_for_files(
    file_paths: Vec<String>,
    rules: Vec<ProjectRuleInput>,
    fallback_to_parent: bool,
) -> Result<Vec<DetectedProjectResult>, String> {
    let mut enabled_rules: Vec<ProjectRuleInput> = rules
        .into_iter()
        .filter(|r| r.enabled && !r.pattern.trim().is_empty())
        .collect();
    enabled_rules.sort_by_key(|r| r.priority);

    let user_home_key = get_user_home_normalized();
    let mut dir_cache: HashMap<PathBuf, Vec<DirChild>> = HashMap::new();
    let mut results = Vec::new();

    for path in file_paths {
        if path.trim().is_empty() {
            continue;
        }
        if let Some(detected) = detect_single_file(
            &path,
            &enabled_rules,
            fallback_to_parent,
            user_home_key.as_deref(),
            &mut dir_cache,
        ) {
            results.push(detected);
        }
    }

    Ok(results)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_temp_root(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("mdreader_proj_detect_{label}_{nanos}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn sample_rules() -> Vec<ProjectRuleInput> {
        vec![
            ProjectRuleInput {
                id: "vscode-workspace".into(),
                name: "VS Code Workspace".into(),
                pattern: "*.code-workspace".into(),
                target_type: "file".into(),
                priority: 1,
                enabled: true,
            },
            ProjectRuleInput {
                id: "altium-workspace".into(),
                name: "Altium Designer Workspace".into(),
                pattern: "*.DsnWrk".into(),
                target_type: "file".into(),
                priority: 1,
                enabled: true,
            },
            ProjectRuleInput {
                id: "altium-project".into(),
                name: "Altium Designer Project".into(),
                pattern: "*.PrjPcb".into(),
                target_type: "file".into(),
                priority: 2,
                enabled: true,
            },
            ProjectRuleInput {
                id: "keil-workspace".into(),
                name: "Keil MDK5 Workspace".into(),
                pattern: "*.uvmpw".into(),
                target_type: "file".into(),
                priority: 1,
                enabled: true,
            },
            ProjectRuleInput {
                id: "keil-project".into(),
                name: "Keil MDK5 Project".into(),
                pattern: "*.uvprojx".into(),
                target_type: "file".into(),
                priority: 2,
                enabled: true,
            },
            ProjectRuleInput {
                id: "iar-workspace".into(),
                name: "IAR Workspace".into(),
                pattern: "*.eww".into(),
                target_type: "file".into(),
                priority: 1,
                enabled: true,
            },
            ProjectRuleInput {
                id: "stm32-ioc".into(),
                name: "STM32CubeMX".into(),
                pattern: "*.ioc".into(),
                target_type: "file".into(),
                priority: 2,
                enabled: true,
            },
            ProjectRuleInput {
                id: "git-repo".into(),
                name: "Git 仓库".into(),
                pattern: ".git".into(),
                target_type: "any".into(),
                priority: 3,
                enabled: true,
            },
        ]
    }

    #[test]
    fn prefers_workspace_over_nested_project_and_git() {
        let root = make_temp_root("nested");
        let ws_dir = root.join("HardwareSuite");
        let pcb_a = ws_dir.join("MainBoard");
        let pcb_b = ws_dir.join("PowerBoard");
        let docs_a = pcb_a.join("Docs");
        let docs_b = pcb_b.join("Notes");
        fs::create_dir_all(&docs_a).unwrap();
        fs::create_dir_all(&docs_b).unwrap();
        fs::create_dir_all(pcb_a.join(".git")).unwrap();

        fs::write(ws_dir.join("HardwareSuite.DsnWrk"), "").unwrap();
        fs::write(pcb_a.join("MainBoard.PrjPcb"), "").unwrap();
        fs::write(pcb_b.join("PowerBoard.PrjPcb"), "").unwrap();

        let md_a = docs_a.join("README.md");
        let md_b = docs_b.join("SPEC.md");
        fs::write(&md_a, "# A").unwrap();
        fs::write(&md_b, "# B").unwrap();

        let res = detect_projects_for_files(
            vec![
                md_a.to_string_lossy().to_string(),
                md_b.to_string_lossy().to_string(),
            ],
            sample_rules(),
            true,
        )
        .unwrap();

        assert_eq!(res.len(), 2);
        assert_eq!(res[0].rule_id, "altium-workspace");
        assert_eq!(res[1].rule_id, "altium-workspace");
        assert_eq!(res[0].normalized_project_key, res[1].normalized_project_key);
        assert_eq!(res[0].project_name, "HardwareSuite");

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn detects_vscode_keil_and_custom_rule() {
        let root = make_temp_root("multi");
        let vsc_dir = root.join("MyApp");
        let keil_dir = root.join("MotorCtrl");
        let custom_dir = root.join("FpgaLab");
        fs::create_dir_all(vsc_dir.join("docs")).unwrap();
        fs::create_dir_all(keil_dir.join("User")).unwrap();
        fs::create_dir_all(custom_dir.join("notes")).unwrap();

        fs::write(vsc_dir.join("MyApp.code-workspace"), "{}").unwrap();
        fs::write(keil_dir.join("Motor.uvprojx"), "<Project/>").unwrap();
        fs::write(custom_dir.join("Top.myfpga"), "").unwrap();

        let md_vsc = vsc_dir.join("docs").join("guide.md");
        let md_keil = keil_dir.join("User").join("readme.md");
        let md_custom = custom_dir.join("notes").join("timing.md");
        fs::write(&md_vsc, "# vsc").unwrap();
        fs::write(&md_keil, "# keil").unwrap();
        fs::write(&md_custom, "# fpga").unwrap();

        let mut rules = sample_rules();
        rules.push(ProjectRuleInput {
            id: "custom-fpga".into(),
            name: "自定义 FPGA".into(),
            pattern: "*.myfpga".into(),
            target_type: "file".into(),
            priority: 2,
            enabled: true,
        });

        let res = detect_projects_for_files(
            vec![
                md_vsc.to_string_lossy().to_string(),
                md_keil.to_string_lossy().to_string(),
                md_custom.to_string_lossy().to_string(),
            ],
            rules,
            true,
        )
        .unwrap();

        assert_eq!(res.len(), 3);
        assert_eq!(res[0].project_name, "MyApp");
        assert_eq!(res[0].rule_id, "vscode-workspace");
        assert_eq!(res[1].project_name, "Motor");
        assert_eq!(res[1].rule_id, "keil-project");
        assert_eq!(res[2].project_name, "Top");
        assert_eq!(res[2].rule_id, "custom-fpga");

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn falls_back_to_parent_dir_when_enabled() {
        let root = make_temp_root("fallback");
        let notes = root.join("ReadingNotes");
        fs::create_dir_all(&notes).unwrap();
        let md = notes.join("book.md");
        fs::write(&md, "# Book").unwrap();

        let res_with = detect_projects_for_files(
            vec![md.to_string_lossy().to_string()],
            sample_rules(),
            true,
        )
        .unwrap();
        assert_eq!(res_with.len(), 1);
        assert!(res_with[0].is_fallback);
        assert_eq!(res_with[0].project_name, "ReadingNotes");

        let res_without = detect_projects_for_files(
            vec![md.to_string_lossy().to_string()],
            sample_rules(),
            false,
        )
        .unwrap();
        assert!(res_without.is_empty());

        let _ = fs::remove_dir_all(&root);
    }
}
