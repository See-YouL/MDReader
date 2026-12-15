use crate::commands::fs::{canonicalize_display, make_normalized_key};
use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

const SELF_WRITE_SUPPRESS_MS: u64 = 1200;
const DEBOUNCE_WINDOW_MS: u64 = 240;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileChangedPayload {
    pub path: String,
    pub normalized_key: String,
}

#[derive(Default)]
struct WatcherRegistry {
    watched_files: HashMap<String, usize>,
    watched_dirs: HashMap<PathBuf, usize>,
    suppressed_until: HashMap<String, Instant>,
    last_emitted: HashMap<String, Instant>,
}

pub struct FileWatcherState {
    registry: Arc<Mutex<WatcherRegistry>>,
    watcher: Mutex<Option<RecommendedWatcher>>,
}

impl Default for FileWatcherState {
    fn default() -> Self {
        Self {
            registry: Arc::new(Mutex::new(WatcherRegistry::default())),
            watcher: Mutex::new(None),
        }
    }
}

impl FileWatcherState {
    pub fn init_with_app(&self, app_handle: AppHandle) {
        let registry = Arc::clone(&self.registry);
        let created = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
            let Ok(event) = res else {
                return;
            };

            let relevant = matches!(
                event.kind,
                EventKind::Modify(_) | EventKind::Create(_) | EventKind::Any
            );
            if !relevant {
                return;
            }

            let now = Instant::now();
            let mut to_emit = Vec::new();

            if let Ok(mut guard) = registry.lock() {
                for path in event.paths {
                    let key = make_normalized_key(&path);
                    if !guard.watched_files.contains_key(&key) {
                        continue;
                    }
                    if let Some(until) = guard.suppressed_until.get(&key) {
                        if now < *until {
                            continue;
                        }
                    }
                    if let Some(prev) = guard.last_emitted.get(&key) {
                        if now.duration_since(*prev) < Duration::from_millis(DEBOUNCE_WINDOW_MS) {
                            continue;
                        }
                    }
                    guard.last_emitted.insert(key.clone(), now);
                    let display = canonicalize_display(&path).to_string_lossy().to_string();
                    to_emit.push(FileChangedPayload {
                        path: display,
                        normalized_key: key,
                    });
                }
            }

            for payload in to_emit {
                let _ = app_handle.emit("mdreader://file-changed", payload);
            }
        });

        if let Ok(watcher) = created {
            if let Ok(mut slot) = self.watcher.lock() {
                *slot = Some(watcher);
            }
        }
    }

    pub fn suppress_self_write(&self, path: &Path) {
        let key = make_normalized_key(path);
        if let Ok(mut guard) = self.registry.lock() {
            guard.suppressed_until.insert(
                key,
                Instant::now() + Duration::from_millis(SELF_WRITE_SUPPRESS_MS),
            );
        }
    }

    pub fn watch(&self, raw_path: &str) -> Result<(), String> {
        let canonical = canonicalize_display(Path::new(raw_path));
        let Some(parent) = canonical.parent().map(Path::to_path_buf) else {
            return Ok(());
        };
        let key = make_normalized_key(&canonical);

        let should_watch_dir = {
            let mut guard = self.registry.lock().map_err(|_| "监听器状态锁异常".to_string())?;
            *guard.watched_files.entry(key).or_insert(0) += 1;
            let dir_count = guard.watched_dirs.entry(parent.clone()).or_insert(0);
            *dir_count += 1;
            *dir_count == 1
        };

        if should_watch_dir && parent.exists() {
            if let Ok(mut watcher_slot) = self.watcher.lock() {
                if let Some(watcher) = watcher_slot.as_mut() {
                    let _ = watcher.watch(&parent, RecursiveMode::NonRecursive);
                }
            }
        }

        Ok(())
    }

    pub fn unwatch(&self, raw_path: &str) -> Result<(), String> {
        let canonical = canonicalize_display(Path::new(raw_path));
        let Some(parent) = canonical.parent().map(Path::to_path_buf) else {
            return Ok(());
        };
        let key = make_normalized_key(&canonical);

        let should_unwatch_dir = {
            let mut guard = self.registry.lock().map_err(|_| "监听器状态锁异常".to_string())?;
            if let Some(count) = guard.watched_files.get_mut(&key) {
                if *count <= 1 {
                    guard.watched_files.remove(&key);
                } else {
                    *count -= 1;
                }
            }
            if let Some(dir_count) = guard.watched_dirs.get_mut(&parent) {
                if *dir_count <= 1 {
                    guard.watched_dirs.remove(&parent);
                    true
                } else {
                    *dir_count -= 1;
                    false
                }
            } else {
                false
            }
        };

        if should_unwatch_dir {
            if let Ok(mut watcher_slot) = self.watcher.lock() {
                if let Some(watcher) = watcher_slot.as_mut() {
                    let _ = watcher.unwatch(&parent);
                }
            }
        }

        Ok(())
    }
}

#[tauri::command]
pub fn watch_file(path: String, state: State<'_, FileWatcherState>) -> Result<(), String> {
    state.watch(&path)
}

#[tauri::command]
pub fn unwatch_file(path: String, state: State<'_, FileWatcherState>) -> Result<(), String> {
    state.unwatch(&path)
}
