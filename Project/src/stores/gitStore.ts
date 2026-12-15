import { create } from "zustand";
import {
  type GitBranchItem,
  type GitChangeItem,
  type GitCommitLogItem,
  type GitStatusResponse,
  gitCheckoutBranch,
  gitCommit,
  gitDiscardChanges,
  gitGetFileDiffContents,
  gitGetLog,
  gitGetStatus,
  gitListBranches,
  gitPull,
  gitPush,
  gitStageAll,
  gitStageFiles,
  gitUnstageAll,
  gitUnstageFiles,
} from "../core/platform/ipc";
import { useTabStore } from "./tabStore";
import { useWorkspaceStore } from "./workspaceStore";

interface GitStoreState {
  status: GitStatusResponse | null;
  branches: GitBranchItem[];
  commits: GitCommitLogItem[];
  commitMessage: string;
  loading: boolean;
  busyAction: string | null;
  error: string | null;
  notice: string | null;

  setCommitMessage: (msg: string) => void;
  refresh: () => Promise<void>;
  stageFile: (path: string) => Promise<void>;
  stageAll: () => Promise<void>;
  unstageFile: (path: string) => Promise<void>;
  unstageAll: () => Promise<void>;
  discardFile: (item: GitChangeItem) => Promise<void>;
  commit: () => Promise<void>;
  checkoutBranch: (branch: string, createNew?: boolean) => Promise<void>;
  pull: () => Promise<void>;
  push: () => Promise<void>;
  openDiff: (item: GitChangeItem) => Promise<void>;
  clearMessages: () => void;
}

export const useGitStore = create<GitStoreState>((set, get) => ({
  status: null,
  branches: [],
  commits: [],
  commitMessage: "",
  loading: false,
  busyAction: null,
  error: null,
  notice: null,

  setCommitMessage: (commitMessage) => set({ commitMessage }),

  clearMessages: () => set({ error: null, notice: null }),

  refresh: async () => {
    const rootPath = useWorkspaceStore.getState().rootPath;
    if (!rootPath) {
      set({ status: null, branches: [], commits: [], error: null });
      return;
    }

    set({ loading: true, error: null });
    try {
      const status = await gitGetStatus(rootPath);
      if (status.isRepo && status.repoRoot) {
        const [branches, commits] = await Promise.all([
          gitListBranches(status.repoRoot).catch(() => []),
          gitGetLog(status.repoRoot, 25).catch(() => []),
        ]);
        set({ status, branches, commits, loading: false });
      } else {
        set({ status, branches: [], commits: [], loading: false });
      }
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  stageFile: async (path) => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "stage", error: null, notice: null });
    try {
      await gitStageFiles(repoRoot, [path]);
      await get().refresh();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  stageAll: async () => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "stage-all", error: null, notice: null });
    try {
      await gitStageAll(repoRoot);
      await get().refresh();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  unstageFile: async (path) => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "unstage", error: null, notice: null });
    try {
      await gitUnstageFiles(repoRoot, [path]);
      await get().refresh();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  unstageAll: async () => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "unstage-all", error: null, notice: null });
    try {
      await gitUnstageAll(repoRoot);
      await get().refresh();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  discardFile: async (item) => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "discard", error: null, notice: null });
    try {
      await gitDiscardChanges(repoRoot, item.path, item.untracked);
      await get().refresh();
      await useWorkspaceStore.getState().refreshDirectory();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  commit: async () => {
    const { status, commitMessage } = get();
    const repoRoot = status?.repoRoot;
    if (!repoRoot) return;
    if (!commitMessage.trim()) {
      set({ error: "请输入提交说明（Commit Message）" });
      return;
    }

    set({ busyAction: "commit", error: null, notice: null });
    try {
      await gitCommit(repoRoot, commitMessage.trim());
      set({ commitMessage: "", notice: "提交成功" });
      await get().refresh();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  checkoutBranch: async (branch, createNew = false) => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "checkout", error: null, notice: null });
    try {
      await gitCheckoutBranch(repoRoot, branch, createNew);
      set({
        notice: createNew ? `已创建并切换至分支 ${branch}` : `已切换至分支 ${branch}`,
      });
      await get().refresh();
      await useWorkspaceStore.getState().refreshDirectory();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  pull: async () => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "pull", error: null, notice: null });
    try {
      const out = await gitPull(repoRoot);
      set({ notice: out.trim() || "Pull 完成" });
      await get().refresh();
      await useWorkspaceStore.getState().refreshDirectory();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  push: async () => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "push", error: null, notice: null });
    try {
      const out = await gitPush(repoRoot);
      set({ notice: out.trim() || "Push 完成" });
      await get().refresh();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  openDiff: async (item) => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ error: null });
    try {
      const diff = await gitGetFileDiffContents(repoRoot, item.path, item.staged);
      useTabStore.getState().openDiffTab({
        repoRoot,
        relativePath: diff.relativePath,
        staged: diff.staged,
        original: diff.original,
        modified: diff.modified,
        originalLabel: diff.originalLabel,
        modifiedLabel: diff.modifiedLabel,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },
}));
