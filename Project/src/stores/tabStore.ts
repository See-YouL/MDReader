import { create } from "zustand";
import {
  renderMarkdownDocument,
  type TocItem,
} from "../core/markdown/renderer";
import { getPathInfo, readTextFile } from "../core/platform/ipc";

export type TabKind = "markdown" | "settings";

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
}

interface TabStoreState {
  tabs: TabItem[];
  activeTabId: string | null;
  lastError: string | null;
  untitledCounter: number;

  openFileTab: (path: string) => Promise<TabItem | null>;
  createUntitledTab: () => TabItem;
  openSettingsTab: () => void;
  setActiveTab: (tabId: string) => void;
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

欢迎使用 **MDReader**（M1 多标签阅读器 MVP）。

## 功能速览

- 支持左侧资源管理器浏览目录树、增删改查文件与文件夹
- 支持顶部多标签页、外部双击单实例打开与路径去重
- 支持底部大纲（Outline / TOC）实时定位与滚动联动
- 支持内置 WCAG Light / WCAG Dark 高对比双主题及跟随系统 / 自定义定时切换

## 快捷操作

- \`Ctrl + O\` 打开本地 Markdown 文件
- \`Ctrl + N\` 新建空白标签
- \`Ctrl + W\` 关闭当前标签
- \`Ctrl + Tab\` 切换标签页
- \`Ctrl + ,\` 打开主题与外观设置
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
      };

      set((state) => ({
        tabs: [...state.tabs, newTab],
        activeTabId: newTab.id,
      }));
      return newTab;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({ lastError: `无法打开文件：${message}` });
      return null;
    }
  },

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
    };
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: tab.id,
    }));
  },

  setActiveTab: (tabId) => set({ activeTabId: tabId }),

  closeTab: (tabId) =>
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
    }),

  closeOtherTabs: (keepTabId) =>
    set((state) => {
      const kept = state.tabs.filter(
        (t) => t.id === keepTabId || t.isDirty
      );
      return {
        tabs: kept,
        activeTabId: kept.some((t) => t.id === keepTabId)
          ? keepTabId
          : kept[0]?.id ?? null,
      };
    }),

  closeTabsToRight: (anchorTabId) =>
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.id === anchorTabId);
      if (idx === -1) return state;
      const kept = state.tabs.filter((t, i) => i <= idx || t.isDirty);
      const activeStillExists = kept.some((t) => t.id === state.activeTabId);
      return {
        tabs: kept,
        activeTabId: activeStillExists ? state.activeTabId : anchorTabId,
      };
    }),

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
  ) =>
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
    })),

  clearError: () => set({ lastError: null }),
}));
