import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";

export interface PingResponse {
  reply: string;
  serverTimestampMs: number;
}

export interface PlatformCapabilities {
  gitCli: boolean;
  nativePdfExport: boolean;
  singleInstance: boolean;
}

export interface RuntimeInfo {
  appName: string;
  appVersion: string;
  os: string;
  arch: string;
  debug: boolean;
  capabilities: PlatformCapabilities;
}

export interface DirEntryItem {
  name: string;
  path: string;
  normalizedKey: string;
  isDir: boolean;
  isMarkdown: boolean;
  extension: string | null;
}

export interface FileContentResponse {
  path: string;
  normalizedKey: string;
  name: string;
  content: string;
  byteSize: number;
}

export interface PathInfo {
  path: string;
  normalizedKey: string;
  name: string;
  exists: boolean;
  isDir: boolean;
  isMarkdown: boolean;
}

export interface WorkspaceSearchRequest {
  rootPath: string;
  query: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  useRegex: boolean;
  includeGlob?: string;
  excludeGlob?: string;
  maxMatches?: number;
}

export interface SearchMatchItem {
  lineNumber: number;
  lineText: string;
  matchStart: number;
  matchEnd: number;
}

export interface FileSearchGroup {
  path: string;
  normalizedKey: string;
  relativePath: string;
  fileName: string;
  matches: SearchMatchItem[];
}

export interface WorkspaceSearchResponse {
  files: FileSearchGroup[];
  totalMatches: number;
  totalFiles: number;
  truncated: boolean;
  elapsedMs: number;
}

export interface WorkspaceReplaceRequest {
  filePaths: string[];
  query: string;
  replacement: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  useRegex: boolean;
  skipNormalizedKeys: string[];
}

export interface WorkspaceReplaceResponse {
  replacedFiles: number;
  replacedOccurrences: number;
  skippedOpenFiles: number;
}

export interface FileChangedEventPayload {
  path: string;
  normalizedKey: string;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function pingBackend(message?: string): Promise<PingResponse> {
  if (!isTauriRuntime()) {
    throw new Error("当前未运行在 Tauri 桌面运行时环境中");
  }
  return invoke<PingResponse>("ping_backend", { message });
}

export async function getRuntimeInfo(): Promise<RuntimeInfo> {
  if (!isTauriRuntime()) {
    throw new Error("当前未运行在 Tauri 桌面运行时环境中");
  }
  return invoke<RuntimeInfo>("get_runtime_info");
}

export async function takeStartupPaths(): Promise<string[]> {
  if (!isTauriRuntime()) return [];
  return invoke<string[]>("take_startup_paths");
}

export async function getPathInfo(path: string): Promise<PathInfo> {
  return invoke<PathInfo>("get_path_info", { path });
}

export async function resolveRelativePath(
  baseFile: string,
  relativeTarget: string
): Promise<PathInfo> {
  return invoke<PathInfo>("resolve_relative_path", {
    baseFile,
    relativeTarget,
  });
}

export async function readDirectoryEntries(dirPath: string): Promise<DirEntryItem[]> {
  return invoke<DirEntryItem[]>("read_directory_entries", { dirPath });
}

export async function readTextFile(path: string): Promise<FileContentResponse> {
  return invoke<FileContentResponse>("read_text_file", { path });
}

export async function writeTextFile(
  path: string,
  content: string
): Promise<FileContentResponse> {
  return invoke<FileContentResponse>("write_text_file", { path, content });
}

export async function createFileEntry(
  parentDir: string,
  name: string
): Promise<DirEntryItem> {
  return invoke<DirEntryItem>("create_file", { parentDir, name });
}

export async function createDirectoryEntry(
  parentDir: string,
  name: string
): Promise<DirEntryItem> {
  return invoke<DirEntryItem>("create_directory", { parentDir, name });
}

export async function renameFsEntry(
  path: string,
  newName: string
): Promise<DirEntryItem> {
  return invoke<DirEntryItem>("rename_entry", { path, newName });
}

export async function deleteFsEntryToTrash(path: string): Promise<void> {
  return invoke<void>("delete_to_trash", { path });
}

export async function searchWorkspace(
  request: WorkspaceSearchRequest
): Promise<WorkspaceSearchResponse> {
  return invoke<WorkspaceSearchResponse>("search_workspace", { request });
}

export async function replaceInWorkspace(
  request: WorkspaceReplaceRequest
): Promise<WorkspaceReplaceResponse> {
  return invoke<WorkspaceReplaceResponse>("replace_in_workspace", { request });
}

export async function watchFile(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke<void>("watch_file", { path });
  } catch {
    // Non-fatal
  }
}

export async function unwatchFile(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke<void>("unwatch_file", { path });
  } catch {
    // Non-fatal
  }
}

export async function setWindowTheme(
  theme: "light" | "dark" | "system"
): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke<void>("set_window_theme", { theme });
  } catch {
    // Non-fatal on platforms that do not support titlebar theme switching
  }
}

export async function pickMarkdownFiles(): Promise<string[]> {
  if (!isTauriRuntime()) return [];
  const selected = await openDialog({
    multiple: true,
    directory: false,
    title: "打开 Markdown 文档",
    filters: [
      { name: "Markdown 文档", extensions: ["md", "markdown", "mdx", "mdown", "mkd"] },
      { name: "文本文件", extensions: ["txt", "json", "toml", "yaml", "yml"] },
      { name: "所有文件", extensions: ["*"] },
    ],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickSaveMarkdownPath(
  defaultFileName?: string
): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await saveDialog({
    title: "保存 Markdown 文档",
    defaultPath: defaultFileName || "Untitled.md",
    filters: [
      { name: "Markdown 文档", extensions: ["md", "markdown"] },
      { name: "所有文件", extensions: ["*"] },
    ],
  });
  return selected ?? null;
}

export async function pickWorkspaceFolder(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await openDialog({
    multiple: false,
    directory: true,
    title: "选择工作区文件夹",
  });
  if (!selected || Array.isArray(selected)) return null;
  return selected;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriRuntime()) {
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export async function revealInFileManager(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await revealItemInDir(path);
}

export async function listenOpenPaths(
  handler: (paths: string[]) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  return listen<string[]>("mdreader://open-paths", (event) => {
    if (Array.isArray(event.payload) && event.payload.length > 0) {
      handler(event.payload);
    }
  });
}

export async function listenFileChanged(
  handler: (payload: FileChangedEventPayload) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  return listen<FileChangedEventPayload>("mdreader://file-changed", (event) => {
    if (event.payload?.normalizedKey) {
      handler(event.payload);
    }
  });
}

export async function listenFileDrop(
  handler: (paths: string[]) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  const win = getCurrentWindow();
  return win.onDragDropEvent((event) => {
    if (event.payload.type === "drop" && event.payload.paths.length > 0) {
      handler(event.payload.paths);
    }
  });
}

export async function listenWindowThemeChange(
  handler: (appearance: "light" | "dark") => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  const win = getCurrentWindow();
  return win.onThemeChanged((event) => {
    handler(event.payload === "dark" ? "dark" : "light");
  });
}

export async function listenWindowCloseRequested(
  shouldPreventClose: () => Promise<boolean>
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  const win = getCurrentWindow();
  return win.onCloseRequested(async (event) => {
    const prevent = await shouldPreventClose();
    if (prevent) {
      event.preventDefault();
    }
  });
}
