import { create } from "zustand";
import {
  broadcastPrefsChanged,
  createDirectoryEntry,
  createFileEntry,
  deleteFsEntryToTrash,
  type DirEntryItem,
  getPathInfo,
  readDirectoryEntries,
  renameFsEntry,
} from "../core/platform/ipc";
import {
  collapseSubtree,
  expandTopLevel,
} from "../core/layout/treeCollapse";

const LEGACY_WORKSPACE_STORAGE_KEY = "mdreader.workspace.lastRoot.v1";
const WORKSPACE_SESSION_KEY = "mdreader.workspace.session.v2";
const LEGACY_SAVED_KEY = "mdreader.workspaces.saved.v1";
const SAVED_WORKSPACES_KEY = "mdreader.workspaces.saved.v2";

export interface WorkspaceFolder {
  id: string;
  path: string;
  name: string;
}

export interface SavedWorkspace {
  id: string;
  name: string;
  path: string;
  updatedAt: number;
}

function normalizeComparePath(p: string): string {
  return p.replace(/[\\/]+$/, "").replace(/\\/g, "/").toLowerCase();
}

function getWindowSessionSuffix(): string {
  if (typeof window === "undefined") return "";
  try {
    const params = new URLSearchParams(window.location.search);
    const winId = params.get("winId");
    return winId ? `.${winId}` : "";
  } catch {
    return "";
  }
}

function folderName(path: string) {
  return path.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || path;
}

export function migrateSavedWorkspaces(raw: unknown): SavedWorkspace[] {
  if (!Array.isArray(raw)) return [];
  const saved = new Map<string, SavedWorkspace>();
  const named = new Set<string>();
  for (const item of raw) {
    const roots = Array.isArray(item?.folders) ? item.folders : [item];
    for (const [index, root] of roots.entries()) {
      if (typeof root?.path !== "string" || !root.path.trim()) continue;
      const path = root.path;
      const key = normalizeComparePath(path);
      const single = roots.length === 1;
      if (saved.has(key) && (!single || named.has(key))) continue;
      const name = single ? item.name : root.name;
      const id = typeof item.id === "string" && item.id ? item.id : "ws-" + key;
      saved.set(key, {
        id: index ? id + "-" + index : id,
        path,
        name: (typeof name === "string" && name.trim()) || folderName(path),
        updatedAt: Number.isFinite(item.updatedAt) ? item.updatedAt : 0,
      });
      if (single) named.add(key);
    }
  }
  return [...saved.values()];
}

export function loadSavedWorkspaces(): SavedWorkspace[] {
  try {
    const current = localStorage.getItem(SAVED_WORKSPACES_KEY);
    const raw = current ?? localStorage.getItem(LEGACY_SAVED_KEY);
    if (!raw) return [];
    const list = migrateSavedWorkspaces(JSON.parse(raw));
    if (current === null) saveSavedWorkspaces(list);
    return list;
  } catch {
    return [];
  }
}

function saveSavedWorkspaces(list: SavedWorkspace[]): void {
  try {
    localStorage.setItem(SAVED_WORKSPACES_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function saveWorkspaceSession(
  folders: WorkspaceFolder[],
  activeWorkspaceId: string | null
): void {
  try {
    const suffix = getWindowSessionSuffix();
    const key = `${WORKSPACE_SESSION_KEY}${suffix}`;
    localStorage.setItem(
      key,
      JSON.stringify({
        folders,
        activeWorkspaceId,
      })
    );
    if (!suffix) {
      if (folders[0]?.path) {
        localStorage.setItem(LEGACY_WORKSPACE_STORAGE_KEY, folders[0].path);
      } else {
        localStorage.removeItem(LEGACY_WORKSPACE_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

function loadWorkspaceSession(): {
  folders: WorkspaceFolder[];
  activeWorkspaceId: string | null;
} | null {
  try {
    const suffix = getWindowSessionSuffix();
    const raw = localStorage.getItem(`${WORKSPACE_SESSION_KEY}${suffix}`);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        folders?: WorkspaceFolder[];
        activeWorkspaceId?: string | null;
      };
      if (Array.isArray(parsed.folders)) {
        return {
          folders: parsed.folders.filter((f) => Boolean(f?.path)),
          activeWorkspaceId:
            typeof parsed.activeWorkspaceId === "string"
              ? parsed.activeWorkspaceId
              : null,
        };
      }
    }
    if (!suffix) {
      const legacy = localStorage.getItem(LEGACY_WORKSPACE_STORAGE_KEY);
      if (legacy) {
        return {
          folders: [
            {
              id: `fld-${normalizeComparePath(legacy)}`,
              path: legacy,
              name: legacy.split(/[\\/]/).pop() || legacy,
            },
          ],
          activeWorkspaceId: null,
        };
      }
    }
  } catch {
    // Ignore
  }
  return null;
}

function deriveRootDisplayName(
  folders: WorkspaceFolder[],
  savedWorkspaces: SavedWorkspace[],
  activeWorkspaceId: string | null
): string | null {
  if (folders.length === 1 && activeWorkspaceId) {
    const found = savedWorkspaces.find((w) => w.id === activeWorkspaceId);
    if (found && normalizeComparePath(found.path) === normalizeComparePath(folders[0].path)) return found.name;
  }
  if (folders.length === 0) return null;
  if (folders.length === 1) return folders[0].name;
  return `${folders[0].name} (+${folders.length - 1})`;
}

interface WorkspaceState {
  folders: WorkspaceFolder[];
  activeWorkspaceId: string | null;
  savedWorkspaces: SavedWorkspace[];
  activeGitRoot: string | null;
  /** Primary root path for backward compatibility */
  rootPath: string | null;
  /** Primary display name (saved workspace name or folder name) */
  rootName: string | null;
  entriesByDir: Record<string, DirEntryItem[]>;
  expandedDirs: Record<string, boolean>;
  selectedPath: string | null;
  loading: boolean;
  error: string | null;

  openWorkspace: (dirPath: string) => Promise<void>;
  addFolderToWorkspace: (dirPath: string) => Promise<void>;
  removeFolderFromWorkspace: (dirPath: string) => void;
  setActiveGitRoot: (dirPath: string | null) => void;
  saveWorkspaceFolder: (dirPath: string, customName?: string) => void;
  isFolderSaved: (dirPath: string) => boolean;
  isWorkspaceOpen: (dirPath: string) => boolean;
  openSavedWorkspace: (id: string, mode?: "append" | "replace") => Promise<void>;
  renameSavedWorkspace: (id: string, newName: string) => void;
  deleteSavedWorkspace: (id: string) => void;
  reloadSavedWorkspaces: () => void;
  restoreLastWorkspace: () => Promise<void>;
  closeWorkspace: () => void;
  toggleDirExpanded: (dirPath: string) => Promise<void>;
  collapseWorkspaceSubtree: (rootPath: string) => void;
  expandWorkspaceTopLevel: (rootPath: string) => Promise<void>;
  collapseAllWorkspaces: () => void;
  refreshDirectory: (dirPath?: string) => Promise<void>;
  setSelectedPath: (path: string | null) => void;
  createFile: (parentDir: string, name: string) => Promise<DirEntryItem>;
  createFolder: (parentDir: string, name: string) => Promise<DirEntryItem>;
  renameEntry: (
    entry: DirEntryItem,
    parentDir: string,
    newName: string
  ) => Promise<DirEntryItem>;
  deleteEntry: (entry: DirEntryItem, parentDir: string) => Promise<void>;
  clearError: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  folders: [],
  activeWorkspaceId: null,
  savedWorkspaces: loadSavedWorkspaces(),
  activeGitRoot: null,
  rootPath: null,
  rootName: null,
  entriesByDir: {},
  expandedDirs: {},
  selectedPath: null,
  loading: false,
  error: null,

  openWorkspace: async (dirPath: string) => {
    set({ loading: true, error: null });
    try {
      const info = await getPathInfo(dirPath);
      if (!info.exists || !info.isDir) {
        throw new Error("所选工作区目录不存在");
      }
      const entries = await readDirectoryEntries(info.path);
      const folder: WorkspaceFolder = {
        id: `fld-${normalizeComparePath(info.path)}`,
        path: info.path,
        name: info.name,
      };
      const folders = [folder];
      saveWorkspaceSession(folders, null);
      set({
        folders,
        activeWorkspaceId: null,
        activeGitRoot: info.path,
        rootPath: info.path,
        rootName: info.name,
        entriesByDir: { [info.path]: entries },
        expandedDirs: { [info.path]: true },
        selectedPath: null,
        loading: false,
      });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  addFolderToWorkspace: async (dirPath: string) => {
    set({ loading: true, error: null });
    try {
      const info = await getPathInfo(dirPath);
      if (!info.exists || !info.isDir) {
        throw new Error("所选工作区目录不存在");
      }
      const norm = normalizeComparePath(info.path);
      const entries = await readDirectoryEntries(info.path);
      const existing = get().folders;
      const mounted = existing.find(f => normalizeComparePath(f.path) === norm);
      if (mounted) {
        set(state => ({
          loading: false, selectedPath: mounted.path,
          entriesByDir: { ...state.entriesByDir, [mounted.path]: entries },
          expandedDirs: { ...state.expandedDirs, [mounted.path]: true },
        }));
        return;
      }
      const nextFolder: WorkspaceFolder = {
        id: `fld-${norm}`,
        path: info.path,
        name: info.name,
      };
      const folders = [...existing, nextFolder];
      const { savedWorkspaces, activeWorkspaceId } = get();
      saveWorkspaceSession(folders, activeWorkspaceId);
      set((state) => ({
        folders,
        selectedPath: info.path,
        activeGitRoot: state.activeGitRoot ?? info.path,
        rootPath: folders[0]?.path ?? null,
        rootName: deriveRootDisplayName(folders, savedWorkspaces, activeWorkspaceId),
        entriesByDir: { ...state.entriesByDir, [info.path]: entries },
        expandedDirs: { ...state.expandedDirs, [info.path]: true },
        loading: false,
      }));
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  removeFolderFromWorkspace: (dirPath: string) => {
    const norm = normalizeComparePath(dirPath);
    const { folders, savedWorkspaces, activeWorkspaceId, activeGitRoot } = get();
    const nextFolders = folders.filter(
      (f) => normalizeComparePath(f.path) !== norm
    );
    const nextActiveId = savedWorkspaces.some(w =>
      w.id === activeWorkspaceId && normalizeComparePath(w.path) === norm
    ) ? null : activeWorkspaceId;
    const belongs = (path: string) => nextFolders.some(f => {
      const root = normalizeComparePath(f.path);
      const key = normalizeComparePath(path);
      return key === root || key.startsWith(root + "/");
    });
    const { selectedPath, expandedDirs, entriesByDir } = get();
    saveWorkspaceSession(nextFolders, nextActiveId);
    const nextGitRoot =
      activeGitRoot && normalizeComparePath(activeGitRoot) === norm
        ? (nextFolders[0]?.path ?? null)
        : (activeGitRoot ?? nextFolders[0]?.path ?? null);

    set({
      folders: nextFolders,
      selectedPath: selectedPath && belongs(selectedPath) ? selectedPath : null,
      expandedDirs: Object.fromEntries(Object.entries(expandedDirs).filter(([p]) => belongs(p))),
      entriesByDir: Object.fromEntries(Object.entries(entriesByDir).filter(([p]) => belongs(p))),
      activeWorkspaceId: nextActiveId,
      activeGitRoot: nextGitRoot,
      rootPath: nextFolders[0]?.path ?? null,
      rootName: deriveRootDisplayName(nextFolders, savedWorkspaces, nextActiveId),
    });
  },

  setActiveGitRoot: (dirPath) => set({ activeGitRoot: dirPath }),

  isFolderSaved: path => get().savedWorkspaces.some(w =>
    normalizeComparePath(w.path) === normalizeComparePath(path)),
  isWorkspaceOpen: path => get().folders.some(f =>
    normalizeComparePath(f.path) === normalizeComparePath(path)),

  saveWorkspaceFolder: (path, customName) => {
    if (!path.trim()) return;
    const { savedWorkspaces, folders, activeWorkspaceId } = get();
    const found = savedWorkspaces.find(w => normalizeComparePath(w.path) === normalizeComparePath(path));
    const item: SavedWorkspace = {
      path: found?.path ?? path,
      id: found?.id ?? crypto.randomUUID(),
      name: customName?.trim() || found?.name || folderName(path),
      updatedAt: Date.now(),
    };
    const list = [item, ...savedWorkspaces.filter(w => w !== found)];
    saveSavedWorkspaces(list);
    set({ savedWorkspaces: list, rootName: deriveRootDisplayName(folders, list, activeWorkspaceId) });
    void broadcastPrefsChanged();
  },

  renameSavedWorkspace: (id: string, rawName: string) => {
    const name = rawName.trim();
    if (!name) return;
    const { savedWorkspaces, folders, activeWorkspaceId } = get();
    const nextList = savedWorkspaces.map((w) =>
      w.id === id ? { ...w, name, updatedAt: Date.now() } : w
    );
    saveSavedWorkspaces(nextList);
    set({
      savedWorkspaces: nextList,
      rootName: deriveRootDisplayName(folders, nextList, activeWorkspaceId),
    });
    void broadcastPrefsChanged();
  },

  deleteSavedWorkspace: (id: string) => {
    const { savedWorkspaces, folders, activeWorkspaceId } = get();
    const nextList = savedWorkspaces.filter((w) => w.id !== id);
    const nextActiveId = activeWorkspaceId === id ? null : activeWorkspaceId;
    saveSavedWorkspaces(nextList);
    saveWorkspaceSession(folders, nextActiveId);
    set({
      savedWorkspaces: nextList,
      activeWorkspaceId: nextActiveId,
      rootName: deriveRootDisplayName(folders, nextList, nextActiveId),
    });
    void broadcastPrefsChanged();
  },

  openSavedWorkspace: async (id, mode = "append") => {
    const ws = get().savedWorkspaces.find(w => w.id === id);
    if (!ws) return;
    if (mode === "replace") await get().openWorkspace(ws.path);
    else await get().addFolderToWorkspace(ws.path);
    if (get().error) return;
    const { folders, savedWorkspaces } = get();
    const root = folders.find(f => normalizeComparePath(f.path) === normalizeComparePath(ws.path));
    if (!root) return;
    const list = savedWorkspaces.map(w => w.id === id ? { ...w, updatedAt: Date.now() } : w);
    const activeWorkspaceId = folders.length === 1 ? id : null;
    saveWorkspaceSession(folders, activeWorkspaceId);
    saveSavedWorkspaces(list);
    set({
      savedWorkspaces: list, selectedPath: root.path, activeWorkspaceId,
      rootName: deriveRootDisplayName(folders, list, activeWorkspaceId),
    });
    void broadcastPrefsChanged();
  },

  reloadSavedWorkspaces: () => {
    const nextList = loadSavedWorkspaces();
    const { folders, activeWorkspaceId } = get();
    set({
      savedWorkspaces: nextList,
      rootName: deriveRootDisplayName(folders, nextList, activeWorkspaceId),
    });
  },

  restoreLastWorkspace: async () => {
    // 1. Check multi-window launch query parameters first (?workspaceId= or ?folder=)
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const wsId = params.get("workspaceId");
        const folderParam = params.get("folder");
        if (wsId) {
          await get().openSavedWorkspace(wsId, "replace");
          return;
        }
        if (folderParam) {
          await get().openWorkspace(folderParam);
          return;
        }
        if (params.get("winId")) {
          // Fresh blank secondary window
          return;
        }
      } catch {
        // Fall through to saved session
      }
    }

    const session = loadWorkspaceSession();
    if (!session || session.folders.length === 0) return;

    set({ loading: true, error: null });
    const validFolders: WorkspaceFolder[] = [];
    const entriesByDir: Record<string, DirEntryItem[]> = {};
    const expandedDirs: Record<string, boolean> = {};

    for (const f of session.folders) {
      try {
        const info = await getPathInfo(f.path);
        if (info.exists && info.isDir) {
          const entries = await readDirectoryEntries(info.path);
          validFolders.push({
            id: `fld-${normalizeComparePath(info.path)}`,
            path: info.path,
            name: info.name,
          });
          entriesByDir[info.path] = entries;
          expandedDirs[info.path] = true;
        }
      } catch {
        // Ignore stale folder
      }
    }

    const savedWorkspaces = get().savedWorkspaces;
    const validActiveId =
      session.activeWorkspaceId &&
      savedWorkspaces.some((w) => w.id === session.activeWorkspaceId)
        ? session.activeWorkspaceId
        : null;

    set({
      folders: validFolders,
      activeWorkspaceId: validActiveId,
      activeGitRoot: validFolders[0]?.path ?? null,
      rootPath: validFolders[0]?.path ?? null,
      rootName: deriveRootDisplayName(validFolders, savedWorkspaces, validActiveId),
      entriesByDir,
      expandedDirs,
      selectedPath: null,
      loading: false,
    });
  },

  closeWorkspace: () => {
    saveWorkspaceSession([], null);
    set({
      folders: [],
      activeWorkspaceId: null,
      activeGitRoot: null,
      rootPath: null,
      rootName: null,
      entriesByDir: {},
      expandedDirs: {},
      selectedPath: null,
      error: null,
    });
  },

  toggleDirExpanded: async (dirPath: string) => {
    const isExpanded = Boolean(get().expandedDirs[dirPath]);
    if (isExpanded) {
      set((state) => ({
        expandedDirs: { ...state.expandedDirs, [dirPath]: false },
      }));
      return;
    }

    set((state) => ({
      expandedDirs: { ...state.expandedDirs, [dirPath]: true },
    }));

    try {
      const entries = await readDirectoryEntries(dirPath);
      set((state) => ({
        entriesByDir: { ...state.entriesByDir, [dirPath]: entries },
      }));
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  /**
   * Collapse only `rootPath` and its descendants; sibling workspaces, the
   * selection and the cached directory listings are kept as they are.
   */
  collapseWorkspaceSubtree: (rootPath: string) => {
    if (!rootPath) return;
    set((state) => ({
      expandedDirs: collapseSubtree(state.expandedDirs, rootPath),
    }));
  },

  /**
   * Expand `rootPath` and its direct child folders only (deeper levels stay
   * collapsed). Missing listings are reloaded so a fresh mount shows contents.
   */
  expandWorkspaceTopLevel: async (rootPath: string) => {
    if (!rootPath) return;
    const { entriesByDir, folders } = get();
    const mounted = folders.find(
      (folder) => normalizeComparePath(folder.path) === normalizeComparePath(rootPath)
    );
    const root = mounted?.path ?? rootPath;
    let rootEntries = entriesByDir[root];

    if (!rootEntries) {
      try {
        rootEntries = await readDirectoryEntries(root);
        set((state) => ({
          entriesByDir: { ...state.entriesByDir, [root]: rootEntries as DirEntryItem[] },
        }));
      } catch (err) {
        set({ error: err instanceof Error ? err.message : String(err) });
        rootEntries = [];
      }
    }

    const childDirs = (rootEntries ?? [])
      .filter((entry) => entry.isDir)
      .map((entry) => entry.path);

    set((state) => ({
      expandedDirs: {
        ...state.expandedDirs,
        ...expandTopLevel(root, childDirs),
      },
    }));
  },

  /** Top bar "Collapse all": reset every workspace tree in one shot. */
  collapseAllWorkspaces: () =>
    set({ expandedDirs: {}, selectedPath: null }),

  refreshDirectory: async (dirPath?: string) => {
    const { folders, expandedDirs } = get();
    if (folders.length === 0) return;
    const targetDirs = dirPath
      ? [dirPath]
      : Object.keys(expandedDirs).filter((d) => expandedDirs[d]);

    try {
      const updates: Record<string, DirEntryItem[]> = {};
      for (const dir of targetDirs) {
        try {
          updates[dir] = await readDirectoryEntries(dir);
        } catch {
          // Directory might have been deleted externally
        }
      }
      set((state) => ({
        entriesByDir: { ...state.entriesByDir, ...updates },
      }));
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  setSelectedPath: (selectedPath) => set({ selectedPath }),

  createFile: async (parentDir, name) => {
    const created = await createFileEntry(parentDir, name);
    await get().refreshDirectory(parentDir);
    set({ selectedPath: created.path });
    return created;
  },

  createFolder: async (parentDir, name) => {
    const created = await createDirectoryEntry(parentDir, name);
    await get().refreshDirectory(parentDir);
    set((state) => ({
      selectedPath: created.path,
      expandedDirs: { ...state.expandedDirs, [parentDir]: true },
    }));
    return created;
  },

  renameEntry: async (entry, parentDir, newName) => {
    const renamed = await renameFsEntry(entry.path, newName);
    await get().refreshDirectory(parentDir);
    set({ selectedPath: renamed.path });
    return renamed;
  },

  deleteEntry: async (entry, parentDir) => {
    await deleteFsEntryToTrash(entry.path);
    await get().refreshDirectory(parentDir);
    if (get().selectedPath === entry.path) {
      set({ selectedPath: null });
    }
  },

  clearError: () => set({ error: null }),
}));
