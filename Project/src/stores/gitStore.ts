import { create } from "zustand";
import {
  type GitBranchItem,
  type GitChangeItem,
  type GitCommitFileItem,
  type GitCommitLogItem,
  type GitStatusResponse,
  gitCheckoutBranch,
  gitCommit,
  gitCommitAmend,
  gitDiscardAll,
  gitDiscardChanges,
  gitFetch,
  gitGetCommitFileDiff,
  gitGetCommitFiles,
  gitGetFileDiffContents,
  gitGetLog,
  gitGetStatus,
  gitListBranches,
  gitPull,
  gitPush,
  gitStageAll,
  gitStageFiles,
  gitSync,
  gitUndoLastCommit,
  gitUnstageAll,
  gitUnstageFiles,
} from "../core/platform/ipc";
import { useTabStore } from "./tabStore";
import { useWorkspaceStore } from "./workspaceStore";

export type CommitPostAction = "none" | "push" | "sync";

export interface CommitOptions {
  stageAllFirst?: boolean;
  postAction?: CommitPostAction;
}

const LOG_PAGE_SIZE = 30;

interface GitStoreState {
  status: GitStatusResponse | null;
  branches: GitBranchItem[];
  commits: GitCommitLogItem[];
  hasMoreCommits: boolean;
  expandedCommitHashes: Record<string, boolean>;
  commitFilesCache: Record<string, GitCommitFileItem[]>;
  loadingCommitFiles: Record<string, boolean>;
  commitMessage: string;
  loading: boolean;
  loadingMoreCommits: boolean;
  busyAction: string | null;
  error: string | null;
  notice: string | null;

  setCommitMessage: (msg: string) => void;
  refresh: () => Promise<void>;
  loadMoreCommits: () => Promise<void>;
  stageFile: (path: string) => Promise<void>;
  stageAll: () => Promise<void>;
  unstageFile: (path: string) => Promise<void>;
  unstageAll: () => Promise<void>;
  discardFile: (item: GitChangeItem) => Promise<void>;
  discardAll: () => Promise<void>;
  commit: (options?: CommitOptions) => Promise<boolean>;
  commitAmend: () => Promise<boolean>;
  undoLastCommit: () => Promise<void>;
  checkoutBranch: (branch: string, createNew?: boolean) => Promise<void>;
  fetch: () => Promise<void>;
  pull: () => Promise<void>;
  push: () => Promise<void>;
  sync: () => Promise<void>;
  openDiff: (item: GitChangeItem) => Promise<void>;
  openWorkingFile: (relativePath: string) => Promise<void>;
  toggleCommitExpanded: (commitHash: string) => Promise<void>;
  openCommitFileDiff: (
    commit: GitCommitLogItem,
    file: GitCommitFileItem
  ) => Promise<void>;
  clearMessages: () => void;
}

export const useGitStore = create<GitStoreState>((set, get) => ({
  status: null,
  branches: [],
  commits: [],
  hasMoreCommits: false,
  expandedCommitHashes: {},
  commitFilesCache: {},
  loadingCommitFiles: {},
  commitMessage: "",
  loading: false,
  loadingMoreCommits: false,
  busyAction: null,
  error: null,
  notice: null,

  setCommitMessage: (commitMessage) => set({ commitMessage }),

  clearMessages: () => set({ error: null, notice: null }),

  refresh: async () => {
    const ws = useWorkspaceStore.getState();
    const rootPath = ws.activeGitRoot ?? ws.rootPath;
    if (!rootPath) {
      set({
        status: null,
        branches: [],
        commits: [],
        hasMoreCommits: false,
        expandedCommitHashes: {},
        commitFilesCache: {},
        loadingCommitFiles: {},
        error: null,
      });
      return;
    }

    const prevRepoRoot = get().status?.repoRoot;
    set({ loading: true, error: null });
    try {
      const status = await gitGetStatus(rootPath);
      if (status.isRepo && status.repoRoot) {
        const [branches, commits] = await Promise.all([
          gitListBranches(status.repoRoot).catch(() => []),
          gitGetLog(status.repoRoot, LOG_PAGE_SIZE, 0).catch(() => []),
        ]);
        const repoChanged = prevRepoRoot && prevRepoRoot !== status.repoRoot;
        set((state) => ({
          status,
          branches,
          commits,
          hasMoreCommits: commits.length >= LOG_PAGE_SIZE,
          expandedCommitHashes: repoChanged ? {} : state.expandedCommitHashes,
          commitFilesCache: repoChanged ? {} : state.commitFilesCache,
          loadingCommitFiles: repoChanged ? {} : state.loadingCommitFiles,
          loading: false,
        }));
      } else {
        set({
          status,
          branches: [],
          commits: [],
          hasMoreCommits: false,
          expandedCommitHashes: {},
          commitFilesCache: {},
          loadingCommitFiles: {},
          loading: false,
        });
      }
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  loadMoreCommits: async () => {
    const { status, commits, loadingMoreCommits, hasMoreCommits } = get();
    const repoRoot = status?.repoRoot;
    if (!repoRoot || loadingMoreCommits || !hasMoreCommits) return;

    set({ loadingMoreCommits: true, error: null });
    try {
      const nextBatch = await gitGetLog(repoRoot, LOG_PAGE_SIZE, commits.length);
      const existing = new Set(commits.map((c) => c.hash));
      const merged = [
        ...commits,
        ...nextBatch.filter((item) => !existing.has(item.hash)),
      ];
      set({
        commits: merged,
        hasMoreCommits: nextBatch.length >= LOG_PAGE_SIZE,
        loadingMoreCommits: false,
      });
    } catch (err) {
      set({
        loadingMoreCommits: false,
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

  discardAll: async () => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "discard-all", error: null, notice: null });
    try {
      await gitDiscardAll(repoRoot);
      set({ notice: "已放弃所有未暂存更改" });
      await get().refresh();
      await useWorkspaceStore.getState().refreshDirectory();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  commit: async (options = {}) => {
    const { status, commitMessage } = get();
    const repoRoot = status?.repoRoot;
    if (!repoRoot) return false;
    const trimmed = commitMessage.trim();
    if (!trimmed) {
      set({
        error: `请输入提交消息以在“${status?.branch ?? "当前分支"}”上提交`,
      });
      return false;
    }

    const postAction = options.postAction ?? "none";
    set({ busyAction: "commit", error: null, notice: null });
    try {
      if (options.stageAllFirst) {
        await gitStageAll(repoRoot);
      }
      await gitCommit(repoRoot, trimmed);
      set({ commitMessage: "" });

      let okNotice = "提交成功";
      if (postAction === "push") {
        await gitPush(repoRoot);
        okNotice = "提交并推送成功";
      } else if (postAction === "sync") {
        const syncMsg = await gitSync(repoRoot);
        okNotice = `提交完成 · ${syncMsg}`;
      }

      set({ notice: okNotice });
      await get().refresh();
      return true;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
      await get().refresh();
      return false;
    } finally {
      set({ busyAction: null });
    }
  },

  commitAmend: async () => {
    const { status, commitMessage, commits } = get();
    const repoRoot = status?.repoRoot;
    if (!repoRoot) return false;

    const msg = commitMessage.trim() || commits[0]?.subject?.trim() || "";
    if (!msg) {
      set({ error: "请输入用于修改上次提交（Amend）的提交消息" });
      return false;
    }

    set({ busyAction: "commit", error: null, notice: null });
    try {
      await gitCommitAmend(repoRoot, msg);
      set({
        commitMessage: "",
        notice: "已修改上次提交（Amend）",
        commitFilesCache: {},
      });
      await get().refresh();
      return true;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
      return false;
    } finally {
      set({ busyAction: null });
    }
  },

  undoLastCommit: async () => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "undo-commit", error: null, notice: null });
    try {
      const msg = await gitUndoLastCommit(repoRoot);
      set({ notice: msg, commitFilesCache: {} });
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
        notice: createNew
          ? `已创建并切换至分支 ${branch}`
          : `已切换至分支 ${branch}`,
      });
      await get().refresh();
      await useWorkspaceStore.getState().refreshDirectory();
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      set({ busyAction: null });
    }
  },

  fetch: async () => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "fetch", error: null, notice: null });
    try {
      const out = await gitFetch(repoRoot);
      set({ notice: out.trim() || "获取完成" });
      await get().refresh();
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

  sync: async () => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ busyAction: "sync", error: null, notice: null });
    try {
      const out = await gitSync(repoRoot);
      set({ notice: out.trim() || "同步完成" });
      await get().refresh();
      await useWorkspaceStore.getState().refreshDirectory();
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
        mode: diff.staged ? "staged" : "working",
        statusCode: item.statusCode,
        originalPath: item.originalPath,
        original: diff.original,
        modified: diff.modified,
        originalLabel: diff.originalLabel,
        modifiedLabel: diff.modifiedLabel,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  openWorkingFile: async (relativePath) => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    const normalizedRoot = repoRoot.replace(/[\\/]+$/, "");
    const fullPath = `${normalizedRoot}/${relativePath.replace(/^\/+/, "")}`;
    await useTabStore.getState().openFileTab(fullPath);
  },

  toggleCommitExpanded: async (commitHash) => {
    const { expandedCommitHashes, commitFilesCache, loadingCommitFiles, status } =
      get();
    const isCurrentlyExpanded = Boolean(expandedCommitHashes[commitHash]);

    if (isCurrentlyExpanded) {
      set({
        expandedCommitHashes: {
          ...expandedCommitHashes,
          [commitHash]: false,
        },
      });
      return;
    }

    set({
      expandedCommitHashes: {
        ...expandedCommitHashes,
        [commitHash]: true,
      },
    });

    const repoRoot = status?.repoRoot;
    if (!repoRoot || commitFilesCache[commitHash] || loadingCommitFiles[commitHash]) {
      return;
    }

    set((state) => ({
      loadingCommitFiles: { ...state.loadingCommitFiles, [commitHash]: true },
    }));
    try {
      const files = await gitGetCommitFiles(repoRoot, commitHash);
      set((state) => ({
        commitFilesCache: { ...state.commitFilesCache, [commitHash]: files },
        loadingCommitFiles: { ...state.loadingCommitFiles, [commitHash]: false },
      }));
    } catch (err) {
      set((state) => ({
        loadingCommitFiles: { ...state.loadingCommitFiles, [commitHash]: false },
        error: err instanceof Error ? err.message : String(err),
      }));
    }
  },

  openCommitFileDiff: async (commit, file) => {
    const repoRoot = get().status?.repoRoot;
    if (!repoRoot) return;
    set({ error: null });
    try {
      const diff = await gitGetCommitFileDiff(
        repoRoot,
        commit.hash,
        file.path,
        file.originalPath
      );
      useTabStore.getState().openDiffTab({
        repoRoot,
        relativePath: diff.relativePath,
        staged: false,
        mode: "commit",
        commitHash: commit.hash,
        commitShortHash: commit.shortHash,
        statusCode: file.statusCode,
        originalPath: file.originalPath,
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
