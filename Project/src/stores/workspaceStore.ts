import { create } from "zustand";
import {
  createDirectoryEntry,
  createFileEntry,
  deleteFsEntryToTrash,
  type DirEntryItem,
  getPathInfo,
  readDirectoryEntries,
  renameFsEntry,
} from "../core/platform/ipc";

const WORKSPACE_STORAGE_KEY = "mdreader.workspace.lastRoot.v1";

function loadLastWorkspace(): string | null {
  try {
    return localStorage.getItem(WORKSPACE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveLastWorkspace(path: string | null): void {
  try {
    if (path) {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, path);
    } else {
      localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

interface WorkspaceState {
  rootPath: string | null;
  rootName: string | null;
  entriesByDir: Record<string, DirEntryItem[]>;
  expandedDirs: Record<string, boolean>;
  selectedPath: string | null;
  loading: boolean;
  error: string | null;

  openWorkspace: (dirPath: string) => Promise<void>;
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
      saveLastWorkspace(info.path);
      set({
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

  restoreLastWorkspace: async () => {
    const saved = loadLastWorkspace();
    if (!saved) return;
    try {
      const info = await getPathInfo(saved);
      if (info.exists && info.isDir) {
        await get().openWorkspace(info.path);
      }
    } catch {
      // Ignore stale workspace path
    }
  },

  closeWorkspace: () => {
    saveLastWorkspace(null);
    set({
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
    const root = get().rootPath;
    if (!root) return;
    const targetDirs = dirPath
      ? [dirPath]
      : Object.keys(get().expandedDirs).filter((d) => get().expandedDirs[d]);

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
