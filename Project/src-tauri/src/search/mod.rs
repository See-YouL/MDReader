use crate::commands::fs::{canonicalize_display, make_normalized_key};
use crate::watcher::FileWatcherState;
use grep_regex::RegexMatcherBuilder;
use grep_searcher::{BinaryDetection, SearcherBuilder, Sink, SinkMatch};
use ignore::{overrides::OverrideBuilder, WalkBuilder};
use regex::{NoExpand, RegexBuilder};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::Instant;
use tauri::State;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceSearchRequest {
    pub root_path: String,
    pub query: String,
    pub case_sensitive: bool,
    pub whole_word: bool,
    pub use_regex: bool,
    pub include_glob: Option<String>,
    pub exclude_glob: Option<String>,
    pub max_matches: Option<usize>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchMatchItem {
    pub line_number: usize,
    pub line_text: String,
    pub match_start: usize,
    pub match_end: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileSearchGroup {
    pub path: String,
    pub normalized_key: String,
    pub relative_path: String,
    pub file_name: String,
    pub matches: Vec<SearchMatchItem>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceSearchResponse {
    pub files: Vec<FileSearchGroup>,
    pub total_matches: usize,
    pub total_files: usize,
    pub truncated: bool,
    pub elapsed_ms: u128,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceReplaceRequest {
    pub file_paths: Vec<String>,
    pub query: String,
    pub replacement: String,
    pub case_sensitive: bool,
    pub whole_word: bool,
    pub use_regex: bool,
    /// Normalized keys of files currently open in frontend tabs (handled in memory by frontend)
    pub skip_normalized_keys: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceReplaceResponse {
    pub replaced_files: usize,
    pub replaced_occurrences: usize,
    pub skipped_open_files: usize,
}

fn build_search_regex(
    query: &str,
    case_sensitive: bool,
    whole_word: bool,
    use_regex: bool,
) -> Result<regex::Regex, String> {
    let base = if use_regex {
        query.to_string()
    } else {
        regex::escape(query)
    };
    let pattern = if whole_word {
        format!(r"\b(?:{})\b", base)
    } else {
        base
    };
    RegexBuilder::new(&pattern)
        .case_insensitive(!case_sensitive)
        .build()
        .map_err(|e| format!("无效的搜索表达式: {}", e))
}

struct LineMatchSink<'a> {
    re: &'a regex::Regex,
    matches: Vec<SearchMatchItem>,
    remaining_budget: usize,
    truncated: bool,
}

impl<'a> Sink for LineMatchSink<'a> {
    type Error = io::Error;

    fn matched(
        &mut self,
        _searcher: &grep_searcher::Searcher,
        mat: &SinkMatch<'_>,
    ) -> Result<bool, io::Error> {
        let line_number = mat.line_number().unwrap_or(1) as usize;
        let raw_line = String::from_utf8_lossy(mat.bytes())
            .trim_end_matches(['\r', '\n'])
            .to_string();

        // Find individual match spans within the line (character indices for JS UTF-16 friendliness)
        for found in self.re.find_iter(&raw_line) {
            if self.remaining_budget == 0 {
                self.truncated = true;
                return Ok(false);
            }
            let char_start = raw_line[..found.start()].chars().count();
            let char_end = raw_line[..found.end()].chars().count();

            // Clamp super long lines around the match for crisp UI preview
            let (preview_line, adj_start, adj_end) = if raw_line.chars().count() > 260 {
                let chars: Vec<char> = raw_line.chars().collect();
                let win_start = char_start.saturating_sub(60);
                let win_end = (char_end + 140).min(chars.len());
                let slice: String = chars[win_start..win_end].iter().collect();
                let prefix = if win_start > 0 { "…" } else { "" };
                let suffix = if win_end < chars.len() { "…" } else { "" };
                let shift = if win_start > 0 { 1 } else { 0 };
                (
                    format!("{}{}{}", prefix, slice, suffix),
                    char_start - win_start + shift,
                    char_end - win_start + shift,
                )
            } else {
                (raw_line.clone(), char_start, char_end)
            };

            self.matches.push(SearchMatchItem {
                line_number,
                line_text: preview_line,
                match_start: adj_start,
                match_end: adj_end,
            });
            self.remaining_budget -= 1;
        }

        Ok(self.remaining_budget > 0)
    }
}

pub fn execute_workspace_search(
    request: &WorkspaceSearchRequest,
) -> Result<WorkspaceSearchResponse, String> {
    let started = Instant::now();
    if request.query.is_empty() {
        return Ok(WorkspaceSearchResponse {
            files: Vec::new(),
            total_matches: 0,
            total_files: 0,
            truncated: false,
            elapsed_ms: 0,
        });
    }

    let root = PathBuf::from(&request.root_path);
    if !root.is_dir() {
        return Err(format!("工作区目录不存在: {}", request.root_path));
    }
    let canonical_root = canonicalize_display(&root);

    let matcher = RegexMatcherBuilder::new()
        .case_insensitive(!request.case_sensitive)
        .word(request.whole_word)
        .fixed_strings(!request.use_regex)
        .build(&request.query)
        .map_err(|e| format!("无效的搜索表达式: {}", e))?;

    let highlight_re = build_search_regex(
        &request.query,
        request.case_sensitive,
        request.whole_word,
        request.use_regex,
    )?;

    let mut walk_builder = WalkBuilder::new(&canonical_root);
    walk_builder
        .hidden(false)
        .git_ignore(true)
        .git_global(true)
        .git_exclude(true)
        .filter_entry(|entry| {
            if let Some(name) = entry.file_name().to_str() {
                if entry.file_type().map(|t| t.is_dir()).unwrap_or(false)
                    && matches!(name, ".git" | "node_modules" | "target")
                {
                    return false;
                }
            }
            true
        });

    let include_raw = request.include_glob.as_deref().unwrap_or("").trim();
    let exclude_raw = request.exclude_glob.as_deref().unwrap_or("").trim();
    if !include_raw.is_empty() || !exclude_raw.is_empty() {
        let mut overrides = OverrideBuilder::new(&canonical_root);
        for pat in include_raw.split(',').map(str::trim).filter(|s| !s.is_empty()) {
            overrides
                .add(pat)
                .map_err(|e| format!("包含规则无效 ({}): {}", pat, e))?;
        }
        for pat in exclude_raw.split(',').map(str::trim).filter(|s| !s.is_empty()) {
            let negated = if pat.starts_with('!') {
                pat.to_string()
            } else {
                format!("!{}", pat)
            };
            overrides
                .add(&negated)
                .map_err(|e| format!("排除规则无效 ({}): {}", pat, e))?;
        }
        let built = overrides
            .build()
            .map_err(|e| format!("过滤规则构建失败: {}", e))?;
        walk_builder.overrides(built);
    }

    let mut searcher = SearcherBuilder::new()
        .binary_detection(BinaryDetection::quit(b'\x00'))
        .line_number(true)
        .build();

    let max_matches = request.max_matches.unwrap_or(2000).clamp(1, 10_000);
    let mut remaining = max_matches;
    let mut truncated = false;
    let mut files = Vec::new();
    let mut total_matches = 0usize;

    for result in walk_builder.build().flatten() {
        if remaining == 0 {
            truncated = true;
            break;
        }
        let path = result.path();
        if !path.is_file() {
            continue;
        }

        let mut sink = LineMatchSink {
            re: &highlight_re,
            matches: Vec::new(),
            remaining_budget: remaining,
            truncated: false,
        };

        if searcher.search_path(&matcher, path, &mut sink).is_err() {
            continue;
        }

        if sink.truncated {
            truncated = true;
        }

        if !sink.matches.is_empty() {
            let count = sink.matches.len();
            total_matches += count;
            remaining = remaining.saturating_sub(count);

            let canonical = canonicalize_display(path);
            let rel = canonical
                .strip_prefix(&canonical_root)
                .unwrap_or(&canonical)
                .to_string_lossy()
                .replace('\\', "/");
            let file_name = canonical
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_else(|| rel.clone());

            files.push(FileSearchGroup {
                path: canonical.to_string_lossy().to_string(),
                normalized_key: make_normalized_key(&canonical),
                relative_path: rel,
                file_name,
                matches: sink.matches,
            });
        }
    }

    Ok(WorkspaceSearchResponse {
        total_files: files.len(),
        files,
        total_matches,
        truncated,
        elapsed_ms: started.elapsed().as_millis(),
    })
}

pub fn execute_workspace_replace(
    request: &WorkspaceReplaceRequest,
    watcher: Option<&FileWatcherState>,
) -> Result<WorkspaceReplaceResponse, String> {
    if request.query.is_empty() {
        return Ok(WorkspaceReplaceResponse {
            replaced_files: 0,
            replaced_occurrences: 0,
            skipped_open_files: 0,
        });
    }

    let re = build_search_regex(
        &request.query,
        request.case_sensitive,
        request.whole_word,
        request.use_regex,
    )?;

    let skip_set: HashSet<String> = request.skip_normalized_keys.iter().cloned().collect();
    let mut replaced_files = 0usize;
    let mut replaced_occurrences = 0usize;
    let mut skipped_open_files = 0usize;

    for raw_path in &request.file_paths {
        let p = Path::new(raw_path);
        let key = make_normalized_key(p);
        if skip_set.contains(&key) {
            skipped_open_files += 1;
            continue;
        }
        if !p.is_file() {
            continue;
        }
        let Ok(content) = fs::read_to_string(p) else {
            continue;
        };
        let count = re.find_iter(&content).count();
        if count == 0 {
            continue;
        }

        let updated = if request.use_regex {
            re.replace_all(&content, request.replacement.as_str())
                .into_owned()
        } else {
            re.replace_all(&content, NoExpand(request.replacement.as_str()))
                .into_owned()
        };

        if let Some(w) = watcher {
            w.suppress_self_write(p);
        }
        fs::write(p, updated.as_bytes())
            .map_err(|e| format!("写入替换结果失败 ({}): {}", raw_path, e))?;

        replaced_files += 1;
        replaced_occurrences += count;
    }

    Ok(WorkspaceReplaceResponse {
        replaced_files,
        replaced_occurrences,
        skipped_open_files,
    })
}

#[tauri::command]
pub fn search_workspace(
    request: WorkspaceSearchRequest,
) -> Result<WorkspaceSearchResponse, String> {
    execute_workspace_search(&request)
}

#[tauri::command]
pub fn replace_in_workspace(
    request: WorkspaceReplaceRequest,
    watcher: State<'_, FileWatcherState>,
) -> Result<WorkspaceReplaceResponse, String> {
    execute_workspace_replace(&request, Some(&watcher))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("mdreader_search_{}_{}", label, nanos));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn workspace_search_supports_case_whole_word_and_regex() {
        let root = make_temp_dir("modes");
        fs::write(
            root.join("a.md"),
            "Hello MDReader\nhello mdreader_extra\nprice $100 and $250\n",
        )
        .unwrap();
        fs::write(root.join("b.md"), "Only MDReader here\n").unwrap();

        // Case-insensitive plain search
        let res = execute_workspace_search(&WorkspaceSearchRequest {
            root_path: root.to_string_lossy().to_string(),
            query: "mdreader".to_string(),
            case_sensitive: false,
            whole_word: false,
            use_regex: false,
            include_glob: None,
            exclude_glob: None,
            max_matches: None,
        })
        .unwrap();
        assert_eq!(res.total_files, 2);
        assert_eq!(res.total_matches, 3);

        // Case-sensitive + whole word
        let res_ww = execute_workspace_search(&WorkspaceSearchRequest {
            root_path: root.to_string_lossy().to_string(),
            query: "MDReader".to_string(),
            case_sensitive: true,
            whole_word: true,
            use_regex: false,
            include_glob: None,
            exclude_glob: None,
            max_matches: None,
        })
        .unwrap();
        assert_eq!(res_ww.total_matches, 2);

        // Regex search
        let res_re = execute_workspace_search(&WorkspaceSearchRequest {
            root_path: root.to_string_lossy().to_string(),
            query: r"\$\d+".to_string(),
            case_sensitive: false,
            whole_word: false,
            use_regex: true,
            include_glob: Some("*.md".to_string()),
            exclude_glob: None,
            max_matches: None,
        })
        .unwrap();
        assert_eq!(res_re.total_matches, 2);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn workspace_replace_updates_closed_files_and_skips_open_keys() {
        let root = make_temp_dir("replace");
        let f1 = root.join("closed.md");
        let f2 = root.join("open.md");
        fs::write(&f1, "foo bar foo").unwrap();
        fs::write(&f2, "foo bar").unwrap();

        let open_key = make_normalized_key(&f2);
        let res = execute_workspace_replace(
            &WorkspaceReplaceRequest {
                file_paths: vec![
                    f1.to_string_lossy().to_string(),
                    f2.to_string_lossy().to_string(),
                ],
                query: "foo".to_string(),
                replacement: "baz".to_string(),
                case_sensitive: true,
                whole_word: true,
                use_regex: false,
                skip_normalized_keys: vec![open_key],
            },
            None,
        )
        .unwrap();

        assert_eq!(res.replaced_files, 1);
        assert_eq!(res.replaced_occurrences, 2);
        assert_eq!(res.skipped_open_files, 1);
        assert_eq!(fs::read_to_string(&f1).unwrap(), "baz bar baz");
        assert_eq!(fs::read_to_string(&f2).unwrap(), "foo bar");

        let _ = fs::remove_dir_all(&root);
    }
}
