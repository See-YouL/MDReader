import { create } from "zustand";
import {
  type FileSearchGroup,
  replaceInWorkspace,
  searchWorkspace,
} from "../core/platform/ipc";
import { useTabStore } from "./tabStore";
import { useWorkspaceStore } from "./workspaceStore";

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildJsSearchRegex(
  query: string,
  caseSensitive: boolean,
  wholeWord: boolean,
  useRegex: boolean
): RegExp {
  const base = useRegex ? query : escapeRegExp(query);
  const pattern = wholeWord ? `\\b(?:${base})\\b` : base;
  const flags = caseSensitive ? "g" : "gi";
  return new RegExp(pattern, flags);
}

interface SearchState {
  query: string;
  replacement: string;
  showReplace: boolean;
  caseSensitive: boolean;
  wholeWord: boolean;
  useRegex: boolean;
  includeGlob: string;
  excludeGlob: string;
  showFilters: boolean;

  groups: FileSearchGroup[];
  collapsedFiles: Record<string, boolean>;
  totalMatches: number;
  totalFiles: number;
  truncated: boolean;
  elapsedMs: number | null;
  searching: boolean;
  replacing: boolean;
  error: string | null;
  statusMessage: string | null;

  setQuery: (query: string) => void;
  setReplacement: (replacement: string) => void;
  setShowReplace: (show: boolean) => void;
  toggleCaseSensitive: () => void;
  toggleWholeWord: () => void;
  toggleUseRegex: () => void;
  setIncludeGlob: (glob: string) => void;
  setExcludeGlob: (glob: string) => void;
  toggleShowFilters: () => void;
  toggleFileCollapsed: (normalizedKey: string) => void;
  runSearch: () => Promise<void>;
  replaceInFiles: (fileGroups: FileSearchGroup[]) => Promise<void>;
}

export const useSearchStore = create<SearchState>((set, get) => ({
  query: "",
  replacement: "",
  showReplace: false,
  caseSensitive: false,
  wholeWord: false,
  useRegex: false,
  includeGlob: "",
  excludeGlob: "",
  showFilters: false,

  groups: [],
  collapsedFiles: {},
  totalMatches: 0,
  totalFiles: 0,
  truncated: false,
  elapsedMs: null,
  searching: false,
  replacing: false,
  error: null,
  statusMessage: null,

  setQuery: (query) => set({ query }),
  setReplacement: (replacement) => set({ replacement }),
  setShowReplace: (showReplace) => set({ showReplace }),
  toggleCaseSensitive: () =>
    set((s) => ({ caseSensitive: !s.caseSensitive })),
  toggleWholeWord: () => set((s) => ({ wholeWord: !s.wholeWord })),
  toggleUseRegex: () => set((s) => ({ useRegex: !s.useRegex })),
  setIncludeGlob: (includeGlob) => set({ includeGlob }),
  setExcludeGlob: (excludeGlob) => set({ excludeGlob }),
  toggleShowFilters: () => set((s) => ({ showFilters: !s.showFilters })),

  toggleFileCollapsed: (normalizedKey) =>
    set((s) => ({
      collapsedFiles: {
        ...s.collapsedFiles,
        [normalizedKey]: !s.collapsedFiles[normalizedKey],
      },
    })),

  runSearch: async () => {
    const rootPath = useWorkspaceStore.getState().rootPath;
    const {
      query,
      caseSensitive,
      wholeWord,
      useRegex,
      includeGlob,
      excludeGlob,
    } = get();

    if (!rootPath) {
      set({
        groups: [],
        totalMatches: 0,
        totalFiles: 0,
        error: "请先在资源管理器中打开一个工作区文件夹",
        elapsedMs: null,
      });
      return;
    }

    if (!query) {
      set({
        groups: [],
        totalMatches: 0,
        totalFiles: 0,
        truncated: false,
        elapsedMs: null,
        error: null,
        statusMessage: null,
      });
      return;
    }

    set({ searching: true, error: null, statusMessage: null });
    try {
      const res = await searchWorkspace({
        rootPath,
        query,
        caseSensitive,
        wholeWord,
        useRegex,
        includeGlob: includeGlob.trim() || undefined,
        excludeGlob: excludeGlob.trim() || undefined,
        maxMatches: 3000,
      });
      set({
        groups: res.files,
        totalMatches: res.totalMatches,
        totalFiles: res.totalFiles,
        truncated: res.truncated,
        elapsedMs: res.elapsedMs,
        searching: false,
      });
    } catch (err) {
      set({
        searching: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  replaceInFiles: async (fileGroups) => {
    const { query, replacement, caseSensitive, wholeWord, useRegex } = get();
    if (!query || fileGroups.length === 0) return;

    set({ replacing: true, error: null, statusMessage: null });
    try {
      const tabStore = useTabStore.getState();
      const openTabsByKey = new Map(
        tabStore.tabs
          .filter((t) => t.kind === "markdown" && t.normalizedKey)
          .map((t) => [t.normalizedKey!, t])
      );

      const skipKeys: string[] = [];
      let openReplacedFiles = 0;
      let openReplacedCount = 0;

      const jsRegex = buildJsSearchRegex(
        query,
        caseSensitive,
        wholeWord,
        useRegex
      );

      // 1. Update open tabs in memory (and save if they were clean) so unsaved edits are never clobbered
      for (const group of fileGroups) {
        const openTab = openTabsByKey.get(group.normalizedKey);
        if (!openTab) continue;

        skipKeys.push(group.normalizedKey);
        const matches = openTab.content.match(jsRegex);
        if (!matches || matches.length === 0) continue;

        const nextContent = useRegex
          ? openTab.content.replace(jsRegex, replacement)
          : openTab.content.replace(jsRegex, () => replacement);

        await tabStore.applyTextReplaceToTab(openTab.id, nextContent, true);
        openReplacedFiles += 1;
        openReplacedCount += matches.length;
      }

      // 2. Replace closed files directly on disk via Rust
      const diskRes = await replaceInWorkspace({
        filePaths: fileGroups.map((g) => g.path),
        query,
        replacement,
        caseSensitive,
        wholeWord,
        useRegex,
        skipNormalizedKeys: skipKeys,
      });

      const totalFiles = diskRes.replacedFiles + openReplacedFiles;
      const totalOccurrences = diskRes.replacedOccurrences + openReplacedCount;

      set({
        replacing: false,
        statusMessage: `已完成替换：${totalFiles} 个文件共 ${totalOccurrences} 处`,
      });

      await get().runSearch();
    } catch (err) {
      set({
        replacing: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },
}));
