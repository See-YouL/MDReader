import { create } from "zustand";
import { clearEditorState } from "../core/editor/editorStateCache";
import {
  renderMarkdownDocument,
  type TocItem,
} from "../core/markdown/renderer";
import {
  getPathInfo,
  type InstalledPlugin,
  type OpenVsxExtensionItem,
  pickSaveMarkdownPath,
  readTextFile,
  unwatchFile,
  watchFile,
  writeTextFile,
} from "../core/platform/ipc";

export type TabKind = "markdown" | "diff" | "extension-detail" | "settings";
export type DocumentViewMode = "read" | "split" | "source";

export interface DiffTabData {
  repoRoot: string;
  relativePath: string;
  staged: boolean;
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

interface TabStoreState {
  tabs: TabItem[];
  activeTabId: string | null;
  lastError: string | null;
  untitledCounter: number;

  openFileTab: (path: string) => Promise<TabItem | null>;
  openDiffTab: (diffData: DiffTabData) => void;
  openExtensionDetailTab: (detail: ExtensionDetailTabData) => void;
  rerenderAllMarkdownTabs: () => void;
  createUntitledTab: () => TabItem;
  openSettingsTab: () => void;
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
  clearError: () => void;
}

function makeTabId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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
  activeTabId: null,
  lastError: null,
  untitledCounter: 1,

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
        set({ activeTabId: existing.id });
        return existing;
      }

      const fileData = await readTextFile(info.path);
      const rendered = renderMarkdownDocument(fileData.content);
      const newTab: TabItem = {
        id: makeTabId("md"),
        kind: "markdown",
        title: fileData.name,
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
    const diffKey = `diff:${diffData.repoRoot}:${diffData.relativePath}:${diffData.staged ? "staged" : "working"}`.toLowerCase();
    const fileName = diffData.relativePath.split("/").pop() ?? diffData.relativePath;
    const title = `${fileName} (${diffData.staged ? "Staged Diff" : "Diff"})`;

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

  createUntitledTab: () => {
    const index = get().untitledCounter;
    const content = SAMPLE_UNTITLED_TEMPLATE(index);
    const rendered = renderMarkdownDocument(content);
    const tab: TabItem = {
      id: makeTabId("untitled"),
      kind: "markdown",
      title: `Untitled-${index}.md`,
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

    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: tab.id,
      untitledCounter: state.untitledCounter + 1,
    }));
    return tab;
  },

  openSettingsTab: () => {
    const existing = get().tabs.find((t) => t.kind === "settings");
    if (existing) {
      set({ activeTabId: existing.id });
      return;
    }
    const tab: TabItem = {
      id: "tab-settings",
      kind: "settings",
      title: "设置 · 主题与外观",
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

  setActiveTab: (tabId) => set({ activeTabId: tabId }),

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
      return { tabs: nextTabs, activeTabId: nextActiveId };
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
      return {
        tabs: kept,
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
      const activeStillExists = kept.some((t) => t.id === state.activeTabId);
      return {
        tabs: kept,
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
      return { activeTabId: state.tabs[nextIdx].id };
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

  clearError: () => set({ lastError: null }),
}));
