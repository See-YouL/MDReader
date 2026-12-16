import { create } from "zustand";
import { clearEditorState } from "../core/editor/editorStateCache";
import {
  renderMarkdownDocument,
  type TocItem,
} from "../core/markdown/renderer";
import {
  detectProjectsForFiles,
  getPathInfo,
  type InstalledPlugin,
  type OpenVsxExtensionItem,
  pickSaveMarkdownPath,
  readTextFile,
  unwatchFile,
  watchFile,
  writeTextFile,
} from "../core/platform/ipc";
import {
  isValidTabGroupColor,
  pickDistinctRandomGroupColor,
  type TabGroupColor,
} from "../core/tabs/groupColorAllocator";
import { buildEffectiveProjectRules } from "../core/tabs/projectRules";
import { useSettingsStore } from "./settingsStore";

function resolveSessionStorageKey(): string {
  if (typeof window === "undefined") return "mdreader.session.v1";
  try {
    const winId = new URLSearchParams(window.location.search).get("winId");
    return winId ? `mdreader.session.v1.${winId}` : "mdreader.session.v1";
  } catch {
    return "mdreader.session.v1";
  }
}

export type TabKind = "markdown" | "diff" | "extension-detail" | "settings";
export type DocumentViewMode = "read" | "split" | "source";

export interface TabGroup {
  id: string;
  name: string;
  color: TabGroupColor;
  collapsed: boolean;
  source: "manual" | "auto";
  projectRoot: string | null;
  matchedRuleLabel?: string | null;
  createdAt: number;
}

export interface AutoGroupSummary {
  groupedCount: number;
  groupCount: number;
  skippedCount: number;
  mode: "ungrouped-only" | "reset-all";
}

export interface DiffTabData {
  repoRoot: string;
  relativePath: string;
  staged: boolean;
  mode?: "working" | "staged" | "commit";
  commitHash?: string;
  commitShortHash?: string;
  statusCode?: string;
  originalPath?: string | null;
  original: string;
  modified: string;
  originalLabel: string;
  modifiedLabel: string;
}

export interface ExtensionDetailTabData {
  id: string;
  source: "builtin" | "installed" | "openvsx";
  title: string;
  publisher: string;
  version: string;
  description: string;
  permissions: string[];
  readme?: string;
  installedPlugin?: InstalledPlugin;
  remoteItem?: OpenVsxExtensionItem;
}

export interface PendingJumpTarget {
  line: number;
  token: number;
}

export interface TabItem {
  id: string;
  kind: TabKind;
  title: string;
  customTitle: string | null;
  groupId: string | null;
  filePath: string | null;
  normalizedKey: string | null;
  content: string;
  savedContent: string;
  html: string;
  toc: TocItem[];
  activeHeadingId: string | null;
  scrollTop: number;
  isDirty: boolean;
  viewMode: DocumentViewMode;
  externalConflict: boolean;
  contentVersion: number;
  pendingJump: PendingJumpTarget | null;
  diffData?: DiffTabData;
  extensionDetail?: ExtensionDetailTabData;
}

export function getTabDisplayTitle(tab: Pick<TabItem, "title" | "customTitle">): string {
  const custom = tab.customTitle?.trim();
  return custom ? custom : tab.title;
}

interface PersistedSessionV1 {
  version: 1;
  activeTabKey: string | null;
  groups: Array<{
    id: string;
    name: string;
    color: TabGroupColor;
    collapsed: boolean;
    source: "manual" | "auto";
    projectRoot: string | null;
    matchedRuleLabel?: string | null;
  }>;
  tabs: Array<{
    filePath: string;
    normalizedKey: string;
    groupId: string | null;
    customTitle: string | null;
    viewMode: DocumentViewMode;
  }>;
}

interface TabStoreState {
  tabs: TabItem[];
  groups: TabGroup[];
  activeTabId: string | null;
  lastError: string | null;
  statusMessage: string | null;
  untitledCounter: number;
  sessionRestored: boolean;

  openFileTab: (path: string) => Promise<TabItem | null>;
  openDiffTab: (diffData: DiffTabData) => void;
  openExtensionDetailTab: (detail: ExtensionDetailTabData) => void;
  rerenderAllMarkdownTabs: () => void;
  createUntitledTab: (targetGroupId?: string | null) => TabItem;
  openSettingsTab: () => void;
  openReleaseNotesTab: (title: string, markdownContent: string) => void;
  setActiveTab: (tabId: string) => void;
  setTabViewMode: (tabId: string, mode: DocumentViewMode) => void;
  toggleTabEditMode: (tabId: string) => void;
  updateTabContentFromEditor: (tabId: string, nextContent: string) => void;
  syncTabRenderedPreview: (tabId: string, sourceContent: string) => void;
  saveTab: (tabId: string) => Promise<boolean>;
  saveTabAs: (tabId: string) => Promise<boolean>;
  handleExternalFileChanged: (normalizedKey: string) => Promise<void>;
  reloadTabFromDisk: (tabId: string) => Promise<void>;
  dismissExternalConflict: (tabId: string) => void;
  jumpToFileLine: (path: string, line: number) => Promise<void>;
  applyTextReplaceToTab: (
    tabId: string,
    nextContent: string,
    alsoSaveIfClean: boolean
  ) => Promise<void>;
  closeTab: (tabId: string) => void;
  closeOtherTabs: (keepTabId: string) => void;
  closeTabsToRight: (anchorTabId: string) => void;
  cycleTab: (direction: 1 | -1) => void;
  updateTabScroll: (
    tabId: string,
    scrollTop: number,
    activeHeadingId: string | null
  ) => void;
  renameOpenFilePath: (
    oldNormalizedKey: string,
    newPath: string,
    newNormalizedKey: string,
    newTitle: string
  ) => void;
  renameTabDisplayTitle: (tabId: string, customTitle: string | null) => void;
  resetTabDisplayTitle: (tabId: string) => void;

  createGroup: (options: {
    name: string;
    color?: TabGroupColor;
    initialTabIds?: string[];
    source?: "manual" | "auto";
    projectRoot?: string | null;
    matchedRuleLabel?: string | null;
  }) => TabGroup;
  renameGroup: (groupId: string, nextName: string) => void;
  setGroupColor: (groupId: string, color: TabGroupColor) => void;
  randomizeGroupColor: (groupId: string) => TabGroupColor | null;
  toggleGroupCollapsed: (groupId: string) => void;
  setAllGroupsCollapsed: (collapsed: boolean) => void;
  assignTabToGroup: (tabId: string, groupId: string | null) => void;
  ungroupTabs: (groupId: string) => void;
  ungroupAllTabs: () => void;
  closeGroupTabs: (groupId: string, includeDirty?: boolean) => void;
  moveTab: (tabId: string, targetIndex: number, targetGroupId: string | null) => void;
  moveGroup: (sourceGroupId: string, targetGroupId: string) => void;
  autoGroupTabsByProject: (
    mode: "ungrouped-only" | "reset-all"
  ) => Promise<AutoGroupSummary>;
  restoreSession: () => Promise<number>;
  clearError: () => void;
  clearStatusMessage: () => void;
}

function makeTabId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function pruneEmptyGroups(tabs: TabItem[], groups: TabGroup[]): TabGroup[] {
  const usedIds = new Set(
    tabs.map((t) => t.groupId).filter((id): id is string => Boolean(id))
  );
  return groups.filter((g) => usedIds.has(g.id));
}

/**
 * 保持同一分组内的标签在数组中连续排列，避免同一组在标签栏中被拆成多段。
 */
function ensureContiguousGroups(tabs: TabItem[]): TabItem[] {
  const result: TabItem[] = [];
  const emittedGroups = new Set<string>();
  const groupedTabsMap = new Map<string, TabItem[]>();

  for (const tab of tabs) {
    if (tab.groupId) {
      const list = groupedTabsMap.get(tab.groupId) ?? [];
      list.push(tab);
      groupedTabsMap.set(tab.groupId, list);
    }
  }

  for (const tab of tabs) {
    if (!tab.groupId) {
      result.push(tab);
    } else if (!emittedGroups.has(tab.groupId)) {
      emittedGroups.add(tab.groupId);
      const members = groupedTabsMap.get(tab.groupId);
      if (members) {
        result.push(...members);
      }
    }
  }

  return result;
}

function expandGroupForTab(
  tabs: TabItem[],
  groups: TabGroup[],
  tabId: string | null
): TabGroup[] {
  if (!tabId) return groups;
  const target = tabs.find((t) => t.id === tabId);
  if (!target?.groupId) return groups;
  const grp = groups.find((g) => g.id === target.groupId);
  if (!grp || !grp.collapsed) return groups;
  return groups.map((g) =>
    g.id === target.groupId ? { ...g, collapsed: false } : g
  );
}

function getParentDirHint(projectRoot: string): string {
  const normalized = projectRoot.replace(/[\\/]+$/, "");
  const parts = normalized.split(/[\\/]/).filter(Boolean);
  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }
  return normalized;
}

const SAMPLE_UNTITLED_TEMPLATE = (index: number) => `# 未命名文档 ${index}

欢迎使用 **MDReader**（全功能示例文档）[^m5]。

> [!TIP] 内置 Callout 插件已启用
> 本提示框由 MDReader 内置示例插件（\`MDReaderPluginAPI\`）提供，可在左侧「插件市场」查看详情或随时启用/禁用。

## 1. GFM 表格与任务列表

- [x] **CodeMirror 6** 分屏实时预览、纯源码编辑与双向同步滚动（按 \`Ctrl+E\` 快速切换）
- [x] **多标签独立撤销栈**（切换标签保留各自的 \`Ctrl+Z\` / \`Ctrl+Y\` 历史）
- [x] **Shiki + KaTeX + Mermaid** 全离线扩展渲染
- [x] **工作区全局搜索替换**（\`Ctrl+Shift+F\`）与本地文件热重载

| 能力模块 | 引擎 | 离线运行 | 主题联动 |
| :--- | :--- | :---: | :---: |
| 源码编辑 | CodeMirror 6 | ✅ | ✅ |
| 代码高亮 | Shiki (JS Engine) | ✅ | ✅ |
| 数学公式 | KaTeX (本地字体) | ✅ | ✅ |
| 流程图 | Mermaid | ✅ | ✅ |

## 2. Shiki 离线代码高亮与一键复制

\`\`\`rust
use std::path::PathBuf;

/// MDReader 离线路径规范化示例
pub fn normalize_doc_path(raw: &str) -> PathBuf {
    let path = PathBuf::from(raw);
    dunce::canonicalize(&path).unwrap_or(path)
}
\`\`\`

## 3. KaTeX 离线数学公式（防金额误判）

正文金额测试：单价 $100，活动区间 $50 - $80 不会被误判为数学公式。

行内公式：质能方程 $E = mc^2$，欧拉恒等式 $e^{i\\pi} + 1 = 0$。

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}, \\qquad \\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}
$$

## 4. Mermaid 离线流程图

\`\`\`mermaid
flowchart LR
    CM["CodeMirror 6 编辑区"] <--> Sync["行号双向同步滚动"]
    Sync <--> View["MDReader 离线预览区"]
    Watch["notify 文件监听"] --> Reload["未修改静默热刷新 / 已修改冲突提示"]
\`\`\`

[^m5]: 您可以按下 \`Ctrl+E\` 进入左右分屏实时预览，或在左侧「插件市场 (\`Ctrl+Shift+X\`)」一键安装 VS Code \`.vsix\` 主题。
`;

export const useTabStore = create<TabStoreState>((set, get) => ({
  tabs: [],
  groups: [],
  activeTabId: null,
  lastError: null,
  statusMessage: null,
  untitledCounter: 1,
  sessionRestored: false,

  openFileTab: async (path: string) => {
    set({ lastError: null });
    try {
      const info = await getPathInfo(path);
      if (!info.exists || info.isDir) {
        return null;
      }

      const existing = get().tabs.find(
        (t) => t.kind === "markdown" && t.normalizedKey === info.normalizedKey
      );
      if (existing) {
        set((state) => ({
          activeTabId: existing.id,
          groups: expandGroupForTab(state.tabs, state.groups, existing.id),
        }));
        return existing;
      }

      const fileData = await readTextFile(info.path);
      const rendered = renderMarkdownDocument(fileData.content);
      const newTab: TabItem = {
        id: makeTabId("md"),
        kind: "markdown",
        title: fileData.name,
        customTitle: null,
        groupId: null,
        filePath: fileData.path,
        normalizedKey: fileData.normalizedKey,
        content: fileData.content,
        savedContent: fileData.content,
        html: rendered.html,
        toc: rendered.toc,
        activeHeadingId: rendered.toc[0]?.id ?? null,
        scrollTop: 0,
        isDirty: false,
        viewMode: "read",
        externalConflict: false,
        contentVersion: 1,
        pendingJump: null,
      };

      set((state) => ({
        tabs: [...state.tabs, newTab],
        activeTabId: newTab.id,
      }));
      void watchFile(fileData.path);
      return newTab;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({ lastError: `无法打开文件：${message}` });
      return null;
    }
  },

  openDiffTab: (diffData) => {
    const mode = diffData.mode ?? (diffData.staged ? "staged" : "working");
    const scopeKey =
      mode === "commit" && diffData.commitHash
        ? `commit:${diffData.commitHash}`
        : mode;
    const diffKey = `diff:${diffData.repoRoot}:${diffData.relativePath}:${scopeKey}`.toLowerCase();
    const fileName = diffData.relativePath.split("/").pop() ?? diffData.relativePath;
    const title =
      mode === "commit" && diffData.commitShortHash
        ? `${fileName} (${diffData.commitShortHash})`
        : `${fileName} (${mode === "staged" ? "已暂存" : "工作树"})`;

    const existing = get().tabs.find(
      (t) => t.kind === "diff" && t.normalizedKey === diffKey
    );
    if (existing) {
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === existing.id
            ? { ...t, title, diffData, contentVersion: t.contentVersion + 1 }
            : t
        ),
        activeTabId: existing.id,
      }));
      return;
    }

    const newTab: TabItem = {
      id: makeTabId("diff"),
      kind: "diff",
      title,
      customTitle: null,
      groupId: null,
      filePath: `${diffData.repoRoot}/${diffData.relativePath}`,
      normalizedKey: diffKey,
      content: "",
      savedContent: "",
      html: "",
      toc: [],
      activeHeadingId: null,
      scrollTop: 0,
      isDirty: false,
      viewMode: "read",
      externalConflict: false,
      contentVersion: 1,
      pendingJump: null,
      diffData,
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
    }));
  },

  openExtensionDetailTab: (detail) => {
    const extKey = `ext:${detail.id.toLowerCase()}`;
    const existing = get().tabs.find(
      (t) => t.kind === "extension-detail" && t.normalizedKey === extKey
    );
    if (existing) {
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === existing.id
            ? { ...t, title: detail.title, extensionDetail: detail }
            : t
        ),
        activeTabId: existing.id,
      }));
      return;
    }

    const newTab: TabItem = {
      id: makeTabId("ext"),
      kind: "extension-detail",
      title: detail.title,
      customTitle: null,
      groupId: null,
      filePath: null,
      normalizedKey: extKey,
      content: "",
      savedContent: "",
      html: "",
      toc: [],
      activeHeadingId: null,
      scrollTop: 0,
      isDirty: false,
      viewMode: "read",
      externalConflict: false,
      contentVersion: 1,
      pendingJump: null,
      extensionDetail: detail,
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
    }));
  },

  rerenderAllMarkdownTabs: () =>
    set((state) => ({
      tabs: state.tabs.map((tab) => {
        if (tab.kind !== "markdown") return tab;
        const rendered = renderMarkdownDocument(tab.content);
        return {
          ...tab,
          html: rendered.html,
          toc: rendered.toc,
        };
      }),
    })),

  createUntitledTab: (targetGroupId = null) => {
    const index = get().untitledCounter;
    const content = SAMPLE_UNTITLED_TEMPLATE(index);
    const rendered = renderMarkdownDocument(content);
    const validGroupId =
      targetGroupId && get().groups.some((g) => g.id === targetGroupId)
        ? targetGroupId
        : null;
    const tab: TabItem = {
      id: makeTabId("untitled"),
      kind: "markdown",
      title: `Untitled-${index}.md`,
      customTitle: null,
      groupId: validGroupId,
      filePath: null,
      normalizedKey: null,
      content,
      savedContent: "",
      html: rendered.html,
      toc: rendered.toc,
      activeHeadingId: rendered.toc[0]?.id ?? null,
      scrollTop: 0,
      isDirty: true,
      viewMode: "split",
      externalConflict: false,
      contentVersion: 1,
      pendingJump: null,
    };

    set((state) => {
      const nextTabs = ensureContiguousGroups([...state.tabs, tab]);
      const nextGroups = expandGroupForTab(nextTabs, state.groups, tab.id);
      return {
        tabs: nextTabs,
        groups: nextGroups,
        activeTabId: tab.id,
        untitledCounter: state.untitledCounter + 1,
      };
    });
    return tab;
  },

  openSettingsTab: () => {
    const existing = get().tabs.find((t) => t.kind === "settings");
    if (existing) {
      set((state) => ({
        activeTabId: existing.id,
        groups: expandGroupForTab(state.tabs, state.groups, existing.id),
      }));
      return;
    }
    const tab: TabItem = {
      id: "tab-settings",
      kind: "settings",
      title: useSettingsStore.getState().locale === "en-US" ? "Settings" : "设置",
      customTitle: null,
      groupId: null,
      filePath: null,
      normalizedKey: null,
      content: "",
      savedContent: "",
      html: "",
      toc: [],
      activeHeadingId: null,
      scrollTop: 0,
      isDirty: false,
      viewMode: "read",
      externalConflict: false,
      contentVersion: 1,
      pendingJump: null,
    };
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: tab.id,
    }));
  },

  openReleaseNotesTab: (title, markdownContent) => {
    const rendered = renderMarkdownDocument(markdownContent);
    const existing = get().tabs.find((t) => t.id === "tab-release-notes");
    if (existing) {
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === "tab-release-notes"
            ? {
                ...t,
                title,
                content: markdownContent,
                savedContent: markdownContent,
                html: rendered.html,
                toc: rendered.toc,
                activeHeadingId: rendered.toc[0]?.id ?? null,
                isDirty: false,
                viewMode: "read",
                contentVersion: t.contentVersion + 1,
              }
            : t
        ),
        activeTabId: existing.id,
        groups: expandGroupForTab(state.tabs, state.groups, existing.id),
      }));
      return;
    }

    const tab: TabItem = {
      id: "tab-release-notes",
      kind: "markdown",
      title,
      customTitle: null,
      groupId: null,
      filePath: null,
      normalizedKey: null,
      content: markdownContent,
      savedContent: markdownContent,
      html: rendered.html,
      toc: rendered.toc,
      activeHeadingId: rendered.toc[0]?.id ?? null,
      scrollTop: 0,
      isDirty: false,
      viewMode: "read",
      externalConflict: false,
      contentVersion: 1,
      pendingJump: null,
    };
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: tab.id,
    }));
  },

  setActiveTab: (tabId) =>
    set((state) => ({
      activeTabId: tabId,
      groups: expandGroupForTab(state.tabs, state.groups, tabId),
    })),

  setTabViewMode: (tabId, mode) =>
    set((state) => ({
      tabs: state.tabs.map((tab) => {
        if (tab.id !== tabId) return tab;
        // Ensure preview HTML is fresh when switching back into read/split
        if (mode !== "source") {
          const rendered = renderMarkdownDocument(tab.content);
          return {
            ...tab,
            viewMode: mode,
            html: rendered.html,
            toc: rendered.toc,
          };
        }
        return { ...tab, viewMode: mode };
      }),
    })),

  toggleTabEditMode: (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab || tab.kind !== "markdown") return;
    const nextMode: DocumentViewMode = tab.viewMode === "read" ? "split" : "read";
    get().setTabViewMode(tabId, nextMode);
  },

  updateTabContentFromEditor: (tabId, nextContent) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === tabId
          ? {
              ...tab,
              content: nextContent,
              isDirty: nextContent !== tab.savedContent,
            }
          : tab
      ),
    })),

  syncTabRenderedPreview: (tabId, sourceContent) => {
    const rendered = renderMarkdownDocument(sourceContent);
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === tabId
          ? {
              ...tab,
              html: rendered.html,
              toc: rendered.toc,
              activeHeadingId:
                tab.activeHeadingId &&
                rendered.toc.some((item) => item.id === tab.activeHeadingId)
                  ? tab.activeHeadingId
                  : rendered.toc[0]?.id ?? null,
            }
          : tab
      ),
    }));
  },

  saveTab: async (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab || tab.kind !== "markdown") return false;
    if (!tab.filePath) {
      return get().saveTabAs(tabId);
    }

    try {
      const saved = await writeTextFile(tab.filePath, tab.content);
      set((state) => ({
        lastError: null,
        tabs: state.tabs.map((t) =>
          t.id === tabId
            ? {
                ...t,
                title: saved.name,
                filePath: saved.path,
                normalizedKey: saved.normalizedKey,
                savedContent: tab.content,
                isDirty: false,
                externalConflict: false,
              }
            : t
        ),
      }));
      return true;
    } catch (err) {
      set({
        lastError: `保存失败：${err instanceof Error ? err.message : String(err)}`,
      });
      return false;
    }
  },

  saveTabAs: async (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab || tab.kind !== "markdown") return false;

    const targetPath = await pickSaveMarkdownPath(tab.title);
    if (!targetPath) return false;

    const prevPath = tab.filePath;
    try {
      const saved = await writeTextFile(targetPath, tab.content);
      if (prevPath && prevPath !== saved.path) {
        void unwatchFile(prevPath);
      }
      void watchFile(saved.path);

      set((state) => ({
        lastError: null,
        tabs: state.tabs.map((t) =>
          t.id === tabId
            ? {
                ...t,
                title: saved.name,
                filePath: saved.path,
                normalizedKey: saved.normalizedKey,
                savedContent: tab.content,
                isDirty: false,
                externalConflict: false,
              }
            : t
        ),
      }));
      return true;
    } catch (err) {
      set({
        lastError: `另存为失败：${err instanceof Error ? err.message : String(err)}`,
      });
      return false;
    }
  },

  handleExternalFileChanged: async (normalizedKey) => {
    const tab = get().tabs.find(
      (t) => t.kind === "markdown" && t.normalizedKey === normalizedKey
    );
    if (!tab || !tab.filePath) return;

    if (tab.isDirty) {
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tab.id ? { ...t, externalConflict: true } : t
        ),
      }));
      return;
    }

    // Silent hot reload preserving current scroll position
    try {
      const disk = await readTextFile(tab.filePath);
      if (disk.content === tab.content) return;
      const rendered = renderMarkdownDocument(disk.content);
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === tab.id
            ? {
                ...t,
                content: disk.content,
                savedContent: disk.content,
                html: rendered.html,
                toc: rendered.toc,
                isDirty: false,
                externalConflict: false,
                contentVersion: t.contentVersion + 1,
              }
            : t
        ),
      }));
    } catch {
      // File might have been deleted or temporarily locked externally
    }
  },

  reloadTabFromDisk: async (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab || !tab.filePath) return;
    try {
      const disk = await readTextFile(tab.filePath);
      const rendered = renderMarkdownDocument(disk.content);
      set((state) => ({
        lastError: null,
        tabs: state.tabs.map((t) =>
          t.id === tabId
            ? {
                ...t,
                content: disk.content,
                savedContent: disk.content,
                html: rendered.html,
                toc: rendered.toc,
                isDirty: false,
                externalConflict: false,
                contentVersion: t.contentVersion + 1,
              }
            : t
        ),
      }));
    } catch (err) {
      set({
        lastError: `重新加载失败：${err instanceof Error ? err.message : String(err)}`,
      });
    }
  },

  dismissExternalConflict: (tabId) =>
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === tabId ? { ...t, externalConflict: false } : t
      ),
    })),

  jumpToFileLine: async (path, line) => {
    const tab = await get().openFileTab(path);
    if (!tab) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === tab.id
          ? {
              ...t,
              viewMode: t.viewMode === "read" ? "split" : t.viewMode,
              pendingJump: { line, token: Date.now() },
            }
          : t
      ),
      activeTabId: tab.id,
    }));
  },

  applyTextReplaceToTab: async (tabId, nextContent, alsoSaveIfClean) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab || tab.kind !== "markdown") return;

    const wasClean = !tab.isDirty;
    const rendered = renderMarkdownDocument(nextContent);
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === tabId
          ? {
              ...t,
              content: nextContent,
              html: rendered.html,
              toc: rendered.toc,
              isDirty: nextContent !== t.savedContent,
              contentVersion: t.contentVersion + 1,
            }
          : t
      ),
    }));

    if (alsoSaveIfClean && wasClean && tab.filePath) {
      await get().saveTab(tabId);
    }
  },

  closeTab: (tabId) => {
    const target = get().tabs.find((t) => t.id === tabId);
    if (target?.filePath) {
      void unwatchFile(target.filePath);
    }
    clearEditorState(tabId);

    set((state) => {
      const idx = state.tabs.findIndex((t) => t.id === tabId);
      if (idx === -1) return state;
      const nextTabs = state.tabs.filter((t) => t.id !== tabId);
      let nextActiveId = state.activeTabId;
      if (state.activeTabId === tabId) {
        const fallback = nextTabs[idx] ?? nextTabs[idx - 1] ?? null;
        nextActiveId = fallback ? fallback.id : null;
      }
      const nextGroups = pruneEmptyGroups(nextTabs, state.groups);
      return { tabs: nextTabs, groups: nextGroups, activeTabId: nextActiveId };
    });
  },

  closeOtherTabs: (keepTabId) => {
    const closing = get().tabs.filter((t) => t.id !== keepTabId && !t.isDirty);
    for (const tab of closing) {
      if (tab.filePath) void unwatchFile(tab.filePath);
      clearEditorState(tab.id);
    }
    set((state) => {
      const kept = state.tabs.filter((t) => t.id === keepTabId || t.isDirty);
      const nextGroups = pruneEmptyGroups(kept, state.groups);
      return {
        tabs: kept,
        groups: nextGroups,
        activeTabId: kept.some((t) => t.id === keepTabId)
          ? keepTabId
          : kept[0]?.id ?? null,
      };
    });
  },

  closeTabsToRight: (anchorTabId) => {
    const tabs = get().tabs;
    const idx = tabs.findIndex((t) => t.id === anchorTabId);
    if (idx === -1) return;
    const closing = tabs.filter((t, i) => i > idx && !t.isDirty);
    for (const tab of closing) {
      if (tab.filePath) void unwatchFile(tab.filePath);
      clearEditorState(tab.id);
    }
    set((state) => {
      const kept = state.tabs.filter((t, i) => i <= idx || t.isDirty);
      const nextGroups = pruneEmptyGroups(kept, state.groups);
      const activeStillExists = kept.some((t) => t.id === state.activeTabId);
      return {
        tabs: kept,
        groups: nextGroups,
        activeTabId: activeStillExists ? state.activeTabId : anchorTabId,
      };
    });
  },

  cycleTab: (direction) =>
    set((state) => {
      if (state.tabs.length <= 1) return state;
      const currentIdx = state.tabs.findIndex((t) => t.id === state.activeTabId);
      const baseIdx = currentIdx === -1 ? 0 : currentIdx;
      const nextIdx =
        (baseIdx + direction + state.tabs.length) % state.tabs.length;
      const nextActiveId = state.tabs[nextIdx].id;
      return {
        activeTabId: nextActiveId,
        groups: expandGroupForTab(state.tabs, state.groups, nextActiveId),
      };
    }),

  updateTabScroll: (tabId, scrollTop, activeHeadingId) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === tabId
          ? {
              ...tab,
              scrollTop,
              activeHeadingId: activeHeadingId ?? tab.activeHeadingId,
            }
          : tab
      ),
    })),

  renameOpenFilePath: (
    oldNormalizedKey,
    newPath,
    newNormalizedKey,
    newTitle
  ) => {
    const match = get().tabs.find((t) => t.normalizedKey === oldNormalizedKey);
    if (match?.filePath) {
      void unwatchFile(match.filePath);
      void watchFile(newPath);
    }
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.normalizedKey === oldNormalizedKey
          ? {
              ...tab,
              filePath: newPath,
              normalizedKey: newNormalizedKey,
              title: newTitle,
            }
          : tab
      ),
    }));
  },

  renameTabDisplayTitle: (tabId, customTitle) =>
    set((state) => {
      const cleaned = customTitle?.trim() || null;
      return {
        tabs: state.tabs.map((tab) =>
          tab.id === tabId ? { ...tab, customTitle: cleaned } : tab
        ),
      };
    }),

  resetTabDisplayTitle: (tabId) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === tabId ? { ...tab, customTitle: null } : tab
      ),
    })),

  createGroup: (options) => {
    const existingColors = get().groups.map((g) => g.color);
    const chosenColor =
      options.color ?? pickDistinctRandomGroupColor(existingColors);
    const group: TabGroup = {
      id: makeTabId("grp"),
      name: options.name.trim() || "未命名分组",
      color: chosenColor,
      collapsed: false,
      source: options.source ?? "manual",
      projectRoot: options.projectRoot ?? null,
      matchedRuleLabel: options.matchedRuleLabel ?? null,
      createdAt: Date.now(),
    };

    const initialSet = new Set(options.initialTabIds ?? []);
    set((state) => {
      const updatedTabs = state.tabs.map((t) =>
        initialSet.has(t.id) ? { ...t, groupId: group.id } : t
      );
      const contiguousTabs = ensureContiguousGroups(updatedTabs);
      const nextGroups = pruneEmptyGroups(contiguousTabs, [...state.groups, group]);
      // 如果传入了 initialTabIds 但为空数组（极少见），仍然允许保留新建分组逻辑
      return {
        tabs: contiguousTabs,
        groups: initialSet.size > 0 ? nextGroups : [...state.groups, group],
      };
    });
    return group;
  },

  renameGroup: (groupId, nextName) =>
    set((state) => {
      const trimmed = nextName.trim();
      if (!trimmed) return state;
      return {
        groups: state.groups.map((g) =>
          g.id === groupId ? { ...g, name: trimmed } : g
        ),
      };
    }),

  setGroupColor: (groupId, color) =>
    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId ? { ...g, color } : g
      ),
    })),

  randomizeGroupColor: (groupId) => {
    const state = get();
    const targetIdx = state.groups.findIndex((g) => g.id === groupId);
    if (targetIdx === -1) return null;
    const target = state.groups[targetIdx];
    const otherColors = state.groups
      .filter((g) => g.id !== groupId)
      .map((g) => g.color);
    const adjacentColors: TabGroupColor[] = [];
    if (targetIdx > 0) adjacentColors.push(state.groups[targetIdx - 1].color);
    if (targetIdx < state.groups.length - 1) {
      adjacentColors.push(state.groups[targetIdx + 1].color);
    }

    const nextColor = pickDistinctRandomGroupColor(otherColors, {
      excludeCurrent: target.color,
      adjacentColors,
    });

    set((s) => ({
      groups: s.groups.map((g) =>
        g.id === groupId ? { ...g, color: nextColor } : g
      ),
    }));
    return nextColor;
  },

  toggleGroupCollapsed: (groupId) =>
    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId ? { ...g, collapsed: !g.collapsed } : g
      ),
    })),

  setAllGroupsCollapsed: (collapsed) =>
    set((state) => ({
      groups: state.groups.map((g) => ({ ...g, collapsed })),
    })),

  assignTabToGroup: (tabId, groupId) =>
    set((state) => {
      const nextTabs = ensureContiguousGroups(
        state.tabs.map((t) => (t.id === tabId ? { ...t, groupId } : t))
      );
      const nextGroups = pruneEmptyGroups(nextTabs, state.groups);
      return {
        tabs: nextTabs,
        groups: groupId
          ? nextGroups.map((g) =>
              g.id === groupId ? { ...g, collapsed: false } : g
            )
          : nextGroups,
      };
    }),

  ungroupTabs: (groupId) =>
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.groupId === groupId ? { ...t, groupId: null } : t
      ),
      groups: state.groups.filter((g) => g.id !== groupId),
    })),

  ungroupAllTabs: () =>
    set((state) => ({
      tabs: state.tabs.map((t) => ({ ...t, groupId: null })),
      groups: [],
      statusMessage: "已解散所有标签分组",
    })),

  closeGroupTabs: (groupId, includeDirty = false) => {
    const closing = get().tabs.filter(
      (t) => t.groupId === groupId && (includeDirty || !t.isDirty)
    );
    for (const tab of closing) {
      if (tab.filePath) void unwatchFile(tab.filePath);
      clearEditorState(tab.id);
    }
    const closingIds = new Set(closing.map((t) => t.id));
    set((state) => {
      const kept = state.tabs.filter((t) => !closingIds.has(t.id));
      const nextGroups = pruneEmptyGroups(kept, state.groups);
      const activeExists = kept.some((t) => t.id === state.activeTabId);
      return {
        tabs: kept,
        groups: nextGroups,
        activeTabId: activeExists ? state.activeTabId : kept[0]?.id ?? null,
      };
    });
  },

  moveTab: (tabId, targetIndex, targetGroupId) =>
    set((state) => {
      const fromIndex = state.tabs.findIndex((t) => t.id === tabId);
      if (fromIndex === -1) return state;
      const cloned = [...state.tabs];
      const [moved] = cloned.splice(fromIndex, 1);
      const updatedMoved: TabItem = { ...moved, groupId: targetGroupId };
      const safeIdx = Math.max(0, Math.min(targetIndex, cloned.length));
      cloned.splice(safeIdx, 0, updatedMoved);
      const contiguous = ensureContiguousGroups(cloned);
      const nextGroups = pruneEmptyGroups(contiguous, state.groups);
      return {
        tabs: contiguous,
        groups: targetGroupId
          ? nextGroups.map((g) =>
              g.id === targetGroupId ? { ...g, collapsed: false } : g
            )
          : nextGroups,
      };
    }),

  moveGroup: (sourceGroupId, targetGroupId) =>
    set((state) => {
      if (sourceGroupId === targetGroupId) return state;
      const sourceMembers = state.tabs.filter((t) => t.groupId === sourceGroupId);
      if (sourceMembers.length === 0) return state;
      const remaining = state.tabs.filter((t) => t.groupId !== sourceGroupId);
      const targetStart = remaining.findIndex((t) => t.groupId === targetGroupId);
      if (targetStart === -1) return state;
      remaining.splice(targetStart, 0, ...sourceMembers);
      return { tabs: ensureContiguousGroups(remaining) };
    }),

  autoGroupTabsByProject: async (mode) => {
    const state = get();
    const { tabGrouping } = useSettingsStore.getState();

    const candidateTabs = state.tabs.filter((t) => {
      if (t.kind !== "markdown" || !t.filePath) return false;
      if (mode === "ungrouped-only") {
        return t.groupId === null;
      }
      return true;
    });

    if (candidateTabs.length === 0) {
      const msg =
        mode === "ungrouped-only"
          ? "当前没有需要分组的未分组本地文档"
          : "当前没有可按工程分组的本地文档";
      set({ statusMessage: msg });
      return { groupedCount: 0, groupCount: 0, skippedCount: 0, mode };
    }

    const effectiveRules = buildEffectiveProjectRules(
      tabGrouping.disabledBuiltinRuleIds,
      tabGrouping.customRules
    );
    const filePaths = candidateTabs
      .map((t) => t.filePath)
      .filter((p): p is string => Boolean(p));

    let detections = await detectProjectsForFiles(
      filePaths,
      effectiveRules,
      tabGrouping.fallbackToParentDir
    );

    // 浏览器预览降级（非 Tauri 环境）：按父目录兜底
    if (detections.length === 0 && tabGrouping.fallbackToParentDir && filePaths.length > 0) {
      detections = filePaths.map((fp) => {
        const normalized = fp.replace(/\//g, "\\");
        const idx = normalized.lastIndexOf("\\");
        const parent = idx > 0 ? normalized.slice(0, idx) : normalized;
        const name = parent.split("\\").filter(Boolean).pop() ?? parent;
        return {
          filePath: fp,
          normalizedFileKey: normalized.toLowerCase(),
          projectRoot: parent,
          normalizedProjectKey: parent.toLowerCase(),
          projectName: name,
          ruleId: "fallback-parent-dir",
          ruleLabel: "直接父目录",
          matchedMarker: null,
          isFallback: true,
        };
      });
    }

    const detectByFileKey = new Map(
      detections.map((d) => [d.normalizedFileKey, d])
    );

    const baseGroups: TabGroup[] = mode === "reset-all" ? [] : [...state.groups];
    const baseTabs: TabItem[] =
      mode === "reset-all"
        ? state.tabs.map((t) => ({ ...t, groupId: null }))
        : [...state.tabs];

    // 先按 normalizedProjectKey 聚合本次待分组的标签
    const groupByProjectKey = new Map<string, TabGroup>();
    for (const g of baseGroups) {
      if (g.projectRoot) {
        groupByProjectKey.set(g.projectRoot.toLowerCase(), g);
      }
    }

    const allocatedColors: TabGroupColor[] = baseGroups.map((g) => g.color);
    const newGroups: TabGroup[] = [];
    const tabGroupAssignments = new Map<string, string>();
    const touchedGroupIds = new Set<string>();

    for (const tab of candidateTabs) {
      const key = tab.normalizedKey ?? tab.filePath?.toLowerCase();
      if (!key) continue;
      const detected = detectByFileKey.get(key);
      if (!detected) continue;

      const projKey = detected.normalizedProjectKey.toLowerCase();
      let group = groupByProjectKey.get(projKey);
      if (!group) {
        const color = pickDistinctRandomGroupColor(allocatedColors);
        allocatedColors.push(color);
        group = {
          id: makeTabId("grp"),
          name: detected.projectName,
          color,
          collapsed: false,
          source: "auto",
          projectRoot: detected.projectRoot,
          matchedRuleLabel: detected.ruleLabel,
          createdAt: Date.now(),
        };
        groupByProjectKey.set(projKey, group);
        newGroups.push(group);
      }
      tabGroupAssignments.set(tab.id, group.id);
      touchedGroupIds.add(group.id);
    }

    const mergedGroupsRaw = [...baseGroups, ...newGroups];

    // 同名自动分组消歧：当不同 projectRoot 的自动分组同名时，追加上一级父目录后缀
    const nameBuckets = new Map<string, TabGroup[]>();
    for (const g of mergedGroupsRaw) {
      if (g.source !== "auto" || !g.projectRoot) continue;
      const bucketKey = g.name.toLowerCase();
      const list = nameBuckets.get(bucketKey) ?? [];
      list.push(g);
      nameBuckets.set(bucketKey, list);
    }
    const disambiguatedNames = new Map<string, string>();
    for (const bucket of nameBuckets.values()) {
      if (bucket.length <= 1) continue;
      for (const g of bucket) {
        if (!g.projectRoot) continue;
        const hint = getParentDirHint(g.projectRoot);
        if (hint && hint.toLowerCase() !== g.name.toLowerCase()) {
          disambiguatedNames.set(g.id, `${g.name} (${hint})`);
        }
      }
    }

    const finalTabs = ensureContiguousGroups(
      baseTabs.map((t) => {
        const assigned = tabGroupAssignments.get(t.id);
        return assigned ? { ...t, groupId: assigned } : t;
      })
    );

    const finalGroups = pruneEmptyGroups(
      finalTabs,
      mergedGroupsRaw.map((g) => {
        const renamed = disambiguatedNames.get(g.id);
        return renamed ? { ...g, name: renamed } : g;
      })
    );

    const groupedCount = tabGroupAssignments.size;
    const skippedCount = candidateTabs.length - groupedCount;
    const msg =
      groupedCount > 0
        ? mode === "reset-all"
          ? `已重置并将 ${groupedCount} 个文档归入 ${touchedGroupIds.size} 个工程分组`
          : `已将 ${groupedCount} 个未分组文档归入 ${touchedGroupIds.size} 个工程分组`
        : "未识别到可归组的工程目录";

    set({
      tabs: finalTabs,
      groups: finalGroups,
      statusMessage: msg,
    });

    return {
      groupedCount,
      groupCount: touchedGroupIds.size,
      skippedCount,
      mode,
    };
  },

  restoreSession: async () => {
    const { tabGrouping } = useSettingsStore.getState();
    if (!tabGrouping.restoreSessionOnStartup) {
      set({ sessionRestored: true });
      return 0;
    }

    try {
      const raw = localStorage.getItem(resolveSessionStorageKey());
      if (!raw) {
        set({ sessionRestored: true });
        return 0;
      }
      const snapshot = JSON.parse(raw) as Partial<PersistedSessionV1>;
      if (snapshot.version !== 1 || !Array.isArray(snapshot.tabs)) {
        set({ sessionRestored: true });
        return 0;
      }

      const restoredGroups: TabGroup[] = Array.isArray(snapshot.groups)
        ? snapshot.groups
            .filter((g) => Boolean(g) && typeof g.id === "string" && typeof g.name === "string")
            .map((g) => ({
              id: g.id,
              name: g.name,
              color: isValidTabGroupColor(g.color) ? g.color : "blue",
              collapsed: Boolean(g.collapsed),
              source: g.source === "auto" ? "auto" : "manual",
              projectRoot: typeof g.projectRoot === "string" ? g.projectRoot : null,
              matchedRuleLabel:
                typeof g.matchedRuleLabel === "string" ? g.matchedRuleLabel : null,
              createdAt: Date.now(),
            }))
        : [];
      const validGroupIds = new Set(restoredGroups.map((g) => g.id));

      const existingKeys = new Set(
        get()
          .tabs.map((t) => t.normalizedKey)
          .filter((k): k is string => Boolean(k))
      );

      const loadedTabs: TabItem[] = [];
      for (const item of snapshot.tabs) {
        if (!item?.filePath || existingKeys.has(item.normalizedKey)) continue;
        try {
          const info = await getPathInfo(item.filePath);
          if (!info.exists || info.isDir) continue;
          const fileData = await readTextFile(info.path);
          const rendered = renderMarkdownDocument(fileData.content);
          const groupId =
            item.groupId && validGroupIds.has(item.groupId) ? item.groupId : null;
          loadedTabs.push({
            id: makeTabId("md"),
            kind: "markdown",
            title: fileData.name,
            customTitle:
              typeof item.customTitle === "string" && item.customTitle.trim()
                ? item.customTitle.trim()
                : null,
            groupId,
            filePath: fileData.path,
            normalizedKey: fileData.normalizedKey,
            content: fileData.content,
            savedContent: fileData.content,
            html: rendered.html,
            toc: rendered.toc,
            activeHeadingId: rendered.toc[0]?.id ?? null,
            scrollTop: 0,
            isDirty: false,
            viewMode:
              item.viewMode === "read" ||
              item.viewMode === "split" ||
              item.viewMode === "source"
                ? item.viewMode
                : "read",
            externalConflict: false,
            contentVersion: 1,
            pendingJump: null,
          });
          existingKeys.add(fileData.normalizedKey);
          void watchFile(fileData.path);
        } catch {
          // 跳过已删除或无权限读取的旧会话文件
        }
      }

      set((state) => {
        const mergedTabs = ensureContiguousGroups([...loadedTabs, ...state.tabs]);
        const mergedGroups = pruneEmptyGroups(mergedTabs, [
          ...restoredGroups,
          ...state.groups,
        ]);
        let nextActiveId = state.activeTabId;
        if (!nextActiveId && snapshot.activeTabKey) {
          const matched = mergedTabs.find(
            (t) => t.normalizedKey === snapshot.activeTabKey
          );
          if (matched) nextActiveId = matched.id;
        }
        if (!nextActiveId && mergedTabs.length > 0) {
          nextActiveId = mergedTabs[0].id;
        }
        return {
          tabs: mergedTabs,
          groups: mergedGroups,
          activeTabId: nextActiveId,
          sessionRestored: true,
        };
      });

      return loadedTabs.length;
    } catch {
      set({ sessionRestored: true });
      return 0;
    }
  },

  clearError: () => set({ lastError: null }),
  clearStatusMessage: () => set({ statusMessage: null }),
}));

// 防抖持久化已打开的本地标签页、自定义别名与分组折叠状态
let persistTimer: number | null = null;
useTabStore.subscribe((state) => {
  if (!state.sessionRestored) return;
  if (persistTimer !== null) {
    window.clearTimeout(persistTimer);
  }
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    try {
      const persistedTabs = state.tabs
        .filter((t) => t.kind === "markdown" && Boolean(t.filePath) && Boolean(t.normalizedKey))
        .map((t) => ({
          filePath: t.filePath as string,
          normalizedKey: t.normalizedKey as string,
          groupId: t.groupId,
          customTitle: t.customTitle,
          viewMode: t.viewMode,
        }));
      const usedGroupIds = new Set(
        persistedTabs.map((t) => t.groupId).filter((id): id is string => Boolean(id))
      );
      const persistedGroups = state.groups
        .filter((g) => usedGroupIds.has(g.id))
        .map((g) => ({
          id: g.id,
          name: g.name,
          color: g.color,
          collapsed: g.collapsed,
          source: g.source,
          projectRoot: g.projectRoot,
          matchedRuleLabel: g.matchedRuleLabel ?? null,
        }));
      const activeTab = state.tabs.find((t) => t.id === state.activeTabId);
      const snapshot: PersistedSessionV1 = {
        version: 1,
        activeTabKey:
          activeTab?.kind === "markdown" ? activeTab.normalizedKey : null,
        groups: persistedGroups,
        tabs: persistedTabs,
      };
      localStorage.setItem(resolveSessionStorageKey(), JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }, 300);
});
