import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { openPath, openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";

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

export interface WorkspaceMarkdownFile {
  name: string;
  path: string;
  relativePath: string;
  normalizedKey: string;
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

export interface GitChangeItem {
  path: string;
  originalPath: string | null;
  statusCode: string;
  staged: boolean;
  untracked: boolean;
}

export interface GitStatusResponse {
  gitInstalled: boolean;
  gitVersion: string | null;
  isRepo: boolean;
  repoRoot: string | null;
  branch: string | null;
  hasUpstream: boolean;
  ahead: number;
  behind: number;
  staged: GitChangeItem[];
  changes: GitChangeItem[];
  untracked: GitChangeItem[];
  totalCount: number;
}

export interface GitDiffContents {
  relativePath: string;
  staged: boolean;
  original: string;
  modified: string;
  originalLabel: string;
  modifiedLabel: string;
}

export interface GitBranchItem {
  name: string;
  isCurrent: boolean;
}

export interface GitRefBadge {
  name: string;
  kind: "head" | "local" | "remote" | "tag" | string;
}

export interface GitCommitLogItem {
  hash: string;
  shortHash: string;
  parents: string[];
  refs: GitRefBadge[];
  isHead: boolean;
  author: string;
  relativeTime: string;
  timestamp: number;
  subject: string;
}

export interface GitCommitFileItem {
  path: string;
  originalPath: string | null;
  statusCode: string;
}

export interface PdfExportOptions {
  outputPath: string;
  paperSize: "a4" | "letter";
  landscape: boolean;
  marginMm: number;
  printBackground: boolean;
  displayHeaderFooter: boolean;
}

export interface PluginThemeContribution {
  id: string;
  label: string;
  uiTheme: string;
  definition: Record<string, unknown>;
}

export interface PluginPreviewStyle {
  id: string;
  name: string;
  css: string;
}

export interface PluginCalloutDefinition {
  keyword: string;
  title: string;
  color: string;
}

export interface InstalledPlugin {
  id: string;
  name: string;
  displayName: string;
  publisher: string;
  version: string;
  description: string;
  kind: "vsix" | "native";
  enabled: boolean;
  installedAt: number;
  source: "openvsx" | "local";
  homepage: string | null;
  readme: string | null;
  permissions: string[];
  themes: PluginThemeContribution[];
  previewStyles: PluginPreviewStyle[];
  callouts: PluginCalloutDefinition[];
}

export interface OpenVsxExtensionItem {
  id: string;
  namespace: string;
  name: string;
  displayName: string;
  version: string;
  description: string;
  downloadCount: number;
  averageRating: number | null;
  iconUrl: string | null;
  downloadUrl: string | null;
  readmeUrl: string | null;
  homepage: string | null;
  categories: string[];
}

export interface OpenVsxSearchResponse {
  totalSize: number;
  offset: number;
  extensions: OpenVsxExtensionItem[];
}

export interface OpenVsxDetailResponse {
  item: OpenVsxExtensionItem;
  readmeMarkdown: string | null;
  license: string | null;
  repository: string | null;
}

export async function setWindowZoom(scale: number): Promise<void> {
  if (isTauriRuntime()) {
    await invoke<void>("set_window_zoom", { scale });
  } else if (typeof document !== "undefined") {
    document.documentElement.style.zoom = String(scale);
  }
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

export async function listWorkspaceMarkdownFiles(
  rootPath: string,
  maxFiles?: number
): Promise<WorkspaceMarkdownFile[]> {
  if (!isTauriRuntime()) return [];
  return invoke<WorkspaceMarkdownFile[]>("list_workspace_markdown_files", {
    rootPath,
    maxFiles,
  });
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

export interface ProjectRuleInput {
  id: string;
  name: string;
  pattern: string;
  targetType: "file" | "dir" | "any";
  priority: 1 | 2 | 3;
  enabled: boolean;
}

export interface DetectedProjectResult {
  filePath: string;
  normalizedFileKey: string;
  projectRoot: string;
  normalizedProjectKey: string;
  projectName: string;
  ruleId: string;
  ruleLabel: string;
  matchedMarker: string | null;
  isFallback: boolean;
}

export async function detectProjectsForFiles(
  filePaths: string[],
  rules: ProjectRuleInput[],
  fallbackToParent: boolean
): Promise<DetectedProjectResult[]> {
  if (!isTauriRuntime() || filePaths.length === 0) return [];
  return invoke<DetectedProjectResult[]>("detect_projects_for_files", {
    filePaths,
    rules,
    fallbackToParent,
  });
}

export interface VsCodeIntegrationStatus {
  vscodeDetected: boolean;
  codeCliPath: string | null;
  settingsJsonPath: string | null;
  extensionInstalled: boolean;
  extensionVersion: string | null;
  associationEnabled: boolean;
  markdownExtEnabled: boolean;
  autoClosePlaceholderTab: boolean;
  configuredExePath: string | null;
  currentExePath: string;
  exePathMismatch: boolean;
  isDevBuild: boolean;
}

export interface VsCodeEnableOptions {
  includeMarkdownExt?: boolean;
  autoCloseTab?: boolean;
}

export interface VsCodeDisableOptions {
  uninstallExtension?: boolean;
}

export interface VsCodeIntegrationActionResult {
  status: VsCodeIntegrationStatus;
  backupPath: string | null;
  needsReload: boolean;
  message: string;
}

export async function getVsCodeIntegrationStatus(): Promise<VsCodeIntegrationStatus | null> {
  if (!isTauriRuntime()) return null;
  return invoke<VsCodeIntegrationStatus>("vscode_get_integration_status");
}

export async function enableVsCodeIntegration(
  options?: VsCodeEnableOptions
): Promise<VsCodeIntegrationActionResult> {
  if (!isTauriRuntime()) {
    throw new Error("仅在 MDReader 桌面客户端中支持配置 VS Code 集成。");
  }
  return invoke<VsCodeIntegrationActionResult>("vscode_enable_integration", {
    options: options ?? { includeMarkdownExt: true, autoCloseTab: true },
  });
}

export async function disableVsCodeIntegration(
  options?: VsCodeDisableOptions
): Promise<VsCodeIntegrationActionResult> {
  if (!isTauriRuntime()) {
    throw new Error("仅在 MDReader 桌面客户端中支持恢复 VS Code 默认设置。");
  }
  return invoke<VsCodeIntegrationActionResult>("vscode_disable_integration", {
    options: options ?? { uninstallExtension: true },
  });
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

export async function openLocalPath(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await openPath(path);
}

export async function pickSavePdfPath(defaultName?: string): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const baseName = (defaultName || "document")
    .replace(/\.(md|markdown|mdx|mdown|mkd)$/i, "");
  const selected = await saveDialog({
    title: "导出 PDF 文件",
    defaultPath: `${baseName}.pdf`,
    filters: [{ name: "PDF 文档", extensions: ["pdf"] }],
  });
  return selected ?? null;
}

export async function exportDocumentPdf(
  options: PdfExportOptions
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("当前未运行在 Tauri 桌面运行时环境中");
  }
  return invoke<string>("export_pdf", { options });
}

export async function gitGetStatus(
  workspacePath: string
): Promise<GitStatusResponse> {
  return invoke<GitStatusResponse>("git_get_status", { workspacePath });
}

export async function gitGetFileDiffContents(
  repoRoot: string,
  relativePath: string,
  staged: boolean
): Promise<GitDiffContents> {
  return invoke<GitDiffContents>("git_get_file_diff_contents", {
    repoRoot,
    relativePath,
    staged,
  });
}

export async function gitStageFiles(
  repoRoot: string,
  paths: string[]
): Promise<void> {
  return invoke<void>("git_stage_files", { repoRoot, paths });
}

export async function gitStageAll(repoRoot: string): Promise<void> {
  return invoke<void>("git_stage_all", { repoRoot });
}

export async function gitUnstageFiles(
  repoRoot: string,
  paths: string[]
): Promise<void> {
  return invoke<void>("git_unstage_files", { repoRoot, paths });
}

export async function gitUnstageAll(repoRoot: string): Promise<void> {
  return invoke<void>("git_unstage_all", { repoRoot });
}

export async function gitDiscardChanges(
  repoRoot: string,
  relativePath: string,
  isUntracked: boolean
): Promise<void> {
  return invoke<void>("git_discard_changes", {
    repoRoot,
    relativePath,
    isUntracked,
  });
}

export async function gitDiscardAll(repoRoot: string): Promise<void> {
  return invoke<void>("git_discard_all", { repoRoot });
}

export async function gitCommit(
  repoRoot: string,
  message: string
): Promise<string> {
  return invoke<string>("git_commit", { repoRoot, message });
}

export async function gitCommitAmend(
  repoRoot: string,
  message: string
): Promise<string> {
  return invoke<string>("git_commit_amend", { repoRoot, message });
}

export async function gitUndoLastCommit(repoRoot: string): Promise<string> {
  return invoke<string>("git_undo_last_commit", { repoRoot });
}

export async function gitListBranches(
  repoRoot: string
): Promise<GitBranchItem[]> {
  return invoke<GitBranchItem[]>("git_list_branches", { repoRoot });
}

export async function gitCheckoutBranch(
  repoRoot: string,
  branch: string,
  createNew: boolean
): Promise<void> {
  return invoke<void>("git_checkout_branch", { repoRoot, branch, createNew });
}

export async function gitFetch(repoRoot: string): Promise<string> {
  return invoke<string>("git_fetch", { repoRoot });
}

export async function gitPull(repoRoot: string): Promise<string> {
  return invoke<string>("git_pull", { repoRoot });
}

export async function gitPush(repoRoot: string): Promise<string> {
  return invoke<string>("git_push", { repoRoot });
}

export async function gitSync(repoRoot: string): Promise<string> {
  return invoke<string>("git_sync", { repoRoot });
}

export async function gitGetLog(
  repoRoot: string,
  limit = 30,
  skip = 0
): Promise<GitCommitLogItem[]> {
  return invoke<GitCommitLogItem[]>("git_get_log", { repoRoot, limit, skip });
}

export async function gitGetCommitFiles(
  repoRoot: string,
  commitHash: string
): Promise<GitCommitFileItem[]> {
  return invoke<GitCommitFileItem[]>("git_get_commit_files", {
    repoRoot,
    commitHash,
  });
}

export async function gitGetCommitFileDiff(
  repoRoot: string,
  commitHash: string,
  relativePath: string,
  originalPath?: string | null
): Promise<GitDiffContents> {
  return invoke<GitDiffContents>("git_get_commit_file_diff", {
    repoRoot,
    commitHash,
    relativePath,
    originalPath: originalPath ?? null,
  });
}

export async function pickPluginPackageFile(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await openDialog({
    multiple: false,
    directory: false,
    title: "选择 VS Code (.vsix) 或 MDReader (.zip) 插件包",
    filters: [
      { name: "插件安装包", extensions: ["vsix", "zip"] },
      { name: "所有文件", extensions: ["*"] },
    ],
  });
  if (!selected || Array.isArray(selected)) return null;
  return selected;
}

export async function pluginListInstalled(): Promise<InstalledPlugin[]> {
  if (!isTauriRuntime()) return [];
  return invoke<InstalledPlugin[]>("plugin_list_installed");
}

export async function pluginInstallLocal(
  filePath: string
): Promise<InstalledPlugin> {
  return invoke<InstalledPlugin>("plugin_install_local", { filePath });
}

export async function pluginSetEnabled(
  pluginId: string,
  enabled: boolean
): Promise<InstalledPlugin[]> {
  return invoke<InstalledPlugin[]>("plugin_set_enabled", {
    pluginId,
    enabled,
  });
}

export async function pluginUninstall(
  pluginId: string
): Promise<InstalledPlugin[]> {
  return invoke<InstalledPlugin[]>("plugin_uninstall", { pluginId });
}

export async function pluginSearchOpenVsx(params: {
  query: string;
  category?: string;
  offset?: number;
  size?: number;
  registryUrl?: string;
  proxyUrl?: string;
}): Promise<OpenVsxSearchResponse> {
  return invoke<OpenVsxSearchResponse>("plugin_search_openvsx", {
    query: params.query,
    category: params.category || null,
    offset: params.offset ?? 0,
    size: params.size ?? 20,
    registryUrl: params.registryUrl?.trim() || null,
    proxyUrl: params.proxyUrl?.trim() || null,
  });
}

export async function pluginGetOpenVsxDetail(params: {
  namespace: string;
  name: string;
  registryUrl?: string;
  proxyUrl?: string;
}): Promise<OpenVsxDetailResponse> {
  return invoke<OpenVsxDetailResponse>("plugin_get_openvsx_detail", {
    namespace: params.namespace,
    name: params.name,
    registryUrl: params.registryUrl?.trim() || null,
    proxyUrl: params.proxyUrl?.trim() || null,
  });
}

export async function pluginInstallOpenVsx(params: {
  downloadUrl: string;
  expectedSha256?: string;
  proxyUrl?: string;
}): Promise<InstalledPlugin> {
  return invoke<InstalledPlugin>("plugin_install_openvsx", {
    downloadUrl: params.downloadUrl,
    expectedSha256: params.expectedSha256 || null,
    proxyUrl: params.proxyUrl?.trim() || null,
  });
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

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseName: string | null;
  releaseNotes: string;
  publishedAt: string;
  releaseUrl: string;
  installerType: "nsis" | "msi" | "unknown";
  arch: string;
  recommendedDownloadUrl: string | null;
  assets: { name: string; downloadUrl: string; size: number }[];
}

export interface SystemProxyStatus {
  enabled: boolean;
  proxySummary: string | null;
  source: "env" | "windows-registry" | "none";
}

export interface ProxyTestResult {
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
  resolvedProxy: string | null;
  message: string;
}

export async function getSystemProxyStatus(): Promise<SystemProxyStatus> {
  if (!isTauriRuntime()) {
    return { enabled: false, proxySummary: null, source: "none" };
  }
  return invoke<SystemProxyStatus>("get_system_proxy_status");
}

export async function testProxyConnection(params: {
  proxyMode: "system" | "custom" | "direct";
  proxyUrl?: string;
}): Promise<ProxyTestResult> {
  if (!isTauriRuntime()) {
    return {
      ok: false,
      statusCode: null,
      latencyMs: 0,
      resolvedProxy: null,
      message: "仅桌面端支持代理连通性测试。",
    };
  }
  return invoke<ProxyTestResult>("test_proxy_connection", {
    proxyMode: params.proxyMode,
    proxyUrl: params.proxyUrl?.trim() || null,
  });
}

export async function openNewWindow(params?: {
  workspaceId?: string | null;
  folderPath?: string | null;
}): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invoke<string>("open_new_window", {
    workspaceId: params?.workspaceId ?? null,
    folderPath: params?.folderPath ?? null,
  });
}

export async function broadcastPrefsChanged(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke("broadcast_prefs_changed");
  } catch {
    // Ignore when single window or unsupported
  }
}

export async function listenPrefsChanged(
  handler: () => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  return listen("mdreader://prefs-changed", () => {
    handler();
  });
}

export async function claimUpdateStartup(): Promise<boolean> {
  return isTauriRuntime() && invoke<boolean>("claim_update_startup");
}

export async function checkForUpdates(
  proxyUrl?: string,
  proxyMode: "system" | "custom" | "direct" = "system"
): Promise<UpdateCheckResult> {
  if (!isTauriRuntime()) throw new Error("请在 MDReader 桌面应用中检查更新。");
  return invoke("check_for_updates", {
    proxyMode,
    proxyUrl: proxyUrl?.trim() || null,
  });
}
