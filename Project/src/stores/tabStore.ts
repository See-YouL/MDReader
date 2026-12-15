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

欢迎使用 **MDReader**（M2 全离线渲染验收示例）[^m2]。

## 1. GFM 表格与任务列表

- [x] **Shiki** 离线代码高亮（消费当前 VS Code 主题 \`tokenColors\`）与一键复制
- [x] **KaTeX** 离线数学公式与严格金额 \`$\` 保护
- [x] **Mermaid** 离线流程图/时序图（SVG 哈希缓存 + 主题联动 + 语法容错）
- [x] Windows 本地相对路径图片（含中文路径、空格与反斜杠 \`\\\`）

| 能力模块 | 引擎 | 离线运行 | 主题联动 |
| :--- | :--- | :---: | :---: |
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

\`\`\`typescript
export function greet(name: string): string {
  const version = "0.1.0";
  return \`Hello \${name}, MDReader v\${version}\`;
}
\`\`\`

## 3. KaTeX 离线数学公式（防金额误判）

正文金额测试：单价 $100，活动区间 $50 - $80 不会被误判为数学公式。

行内公式：质能方程 $E = mc^2$，以及欧拉恒等式 $e^{i\\pi} + 1 = 0$。

块级公式：

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}, \\qquad \\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}
$$

## 4. Mermaid 离线流程图与时序图

\`\`\`mermaid
flowchart LR
    MD["Markdown 源码"] --> Pipe["markdown-it + KaTeX + DOMPurify"]
    Pipe --> Shiki["Shiki 主题代码高亮"]
    Pipe --> Mermaid["Mermaid SVG 哈希缓存"]
    Pipe --> Asset["Tauri convertFileSrc 本地图片"]
    Shiki --> View["MDReader 纯阅读视图"]
    Mermaid --> View
    Asset --> View
\`\`\`

\`\`\`mermaid
sequenceDiagram
    participant U as 用户
    participant UI as MDReader 前端
    participant Rust as Tauri 2 Rust 后端
    U->>UI: 双击外部 .md 文件
    Rust-->>UI: 单实例唤醒 + open-paths 事件
    UI->>Rust: read_text_file & resolve_relative_path
    Rust-->>UI: 返回 UTF-8 正文与规范化路径
    UI->>U: 渲染完整文档与大纲联动
\`\`\`

[^m2]: 本示例文档所有公式字体、语法高亮与 Mermaid 图表均在本地完全离线渲染，零外部 CDN 依赖。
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
