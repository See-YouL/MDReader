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

const LEGACY_WORKSPACE_STORAGE_KEY = "mdreader.workspace.lastRoot.v1";
const WORKSPACE_SESSION_KEY = "mdreader.workspace.session.v2";
const SAVED_WORKSPACES_KEY = "mdreader.workspaces.saved.v1";

export interface WorkspaceFolder {
  id: string;
  path: string;
  name: string;
}

export interface SavedWorkspace {
  id: string;
  name: string;
  folders: WorkspaceFolder[];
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

export function loadSavedWorkspaces(): SavedWorkspace[] {
  try {
    const raw = localStorage.getItem(SAVED_WORKSPACES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (w): w is SavedWorkspace =>
          Boolean(w) &&
          typeof w.id === "string" &&
          typeof w.name === "string" &&
          Array.isArray(w.folders)
      )
      .map((w) => ({
        id: w.id,
        name: w.name.trim() || "未命名工作区",
        folders: w.folders
          .filter(
            (f): f is WorkspaceFolder =>
              Boolean(f) && typeof f.path === "string" && f.path.trim().length > 0
          )
          .map((f) => ({
            id: typeof f.id === "string" ? f.id : `fld-${normalizeComparePath(f.path)}`,
            path: f.path,
            name: typeof f.name === "string" && f.name ? f.name : f.path.split(/[\\/]/).pop() || f.path,
          })),
        updatedAt: typeof w.updatedAt === "number" ? w.updatedAt : Date.now(),
      }));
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
  if (activeWorkspaceId) {
    const found = savedWorkspaces.find((w) => w.id === activeWorkspaceId);
    if (found) return found.name;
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
  saveCurrentWorkspace: (name: string) => SavedWorkspace | null;
  overwriteSavedWorkspace: (id: string) => void;
  renameSavedWorkspace: (id: string, newName: string) => void;
  deleteSavedWorkspace: (id: string) => void;
  loadSavedWorkspace: (id: string) => Promise<void>;
  reloadSavedWorkspaces: () => void;
  restoreLastWorkspace: () => Promise<void>;
  closeWorkspace: () => void;
  toggleDirExpanded: (dirPath: string) => Promise<void>;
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
      const existing = get().folders;
      if (existing.some((f) => normalizeComparePath(f.path) === norm)) {
        set({ loading: false });
        return;
      }
      const entries = await readDirectoryEntries(info.path);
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
    const nextActiveId = nextFolders.length === 0 ? null : activeWorkspaceId;
    saveWorkspaceSession(nextFolders, nextActiveId);
    const nextGitRoot =
      activeGitRoot && normalizeComparePath(activeGitRoot) === norm
        ? (nextFolders[0]?.path ?? null)
        : (activeGitRoot ?? nextFolders[0]?.path ?? null);

    set({
      folders: nextFolders,
      activeWorkspaceId: nextActiveId,
      activeGitRoot: nextGitRoot,
      rootPath: nextFolders[0]?.path ?? null,
      rootName: deriveRootDisplayName(nextFolders, savedWorkspaces, nextActiveId),
    });
  },

  setActiveGitRoot: (dirPath) => set({ activeGitRoot: dirPath }),

  saveCurrentWorkspace: (rawName: string) => {
    const name = rawName.trim();
    const { folders, savedWorkspaces } = get();
    if (!name || folders.length === 0) return null;
    const created: SavedWorkspace = {
      id: `ws-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      folders: folders.map((f) => ({ ...f })),
      updatedAt: Date.now(),
    };
    const nextList = [created, ...savedWorkspaces];
    saveSavedWorkspaces(nextList);
    saveWorkspaceSession(folders, created.id);
    set({
      savedWorkspaces: nextList,
      activeWorkspaceId: created.id,
      rootName: created.name,
    });
    void broadcastPrefsChanged();
    return created;
  },

  overwriteSavedWorkspace: (id: string) => {
    const { folders, savedWorkspaces } = get();
    if (folders.length === 0) return;
    const nextList = savedWorkspaces.map((w) =>
      w.id === id
        ? { ...w, folders: folders.map((f) => ({ ...f })), updatedAt: Date.now() }
        : w
    );
    saveSavedWorkspaces(nextList);
    saveWorkspaceSession(folders, id);
    set({
      savedWorkspaces: nextList,
      activeWorkspaceId: id,
      rootName: deriveRootDisplayName(folders, nextList, id),
    });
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

  loadSavedWorkspace: async (id: string) => {
    const target = get().savedWorkspaces.find((w) => w.id === id);
    if (!target) return;
    set({ loading: true, error: null });
    try {
      const validFolders: WorkspaceFolder[] = [];
      const entriesByDir: Record<string, DirEntryItem[]> = {};
      const expandedDirs: Record<string, boolean> = {};

      for (const f of target.folders) {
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
          // Skip missing directory
        }
      }

      saveWorkspaceSession(validFolders, target.id);
      set({
        folders: validFolders,
        activeWorkspaceId: target.id,
        activeGitRoot: validFolders[0]?.path ?? null,
        rootPath: validFolders[0]?.path ?? null,
        rootName: target.name,
        entriesByDir,
        expandedDirs,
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
          await get().loadSavedWorkspace(wsId);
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
