import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  ExternalLink,
  FileCode2,
  FileText,
  FolderGit2,
  FolderOpen,
  GitBranch,
  Minus,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  Tag,
  Undo2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import {
  resolvePrimaryGitAction,
  resolveSmartCommitStep,
} from "../../core/git/commitActionState";
import {
  type GitChangeItem,
  type GitCommitFileItem,
  type GitCommitLogItem,
  openExternalUrl,
  pickWorkspaceFolder,
} from "../../core/platform/ipc";
import { type CommitPostAction, useGitStore } from "../../stores/gitStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useWorkspaceStore } from "../../stores/workspaceStore";

function statusBadgeClass(code: string): string {
  if (code === "A" || code === "U") return "is-added";
  if (code === "D") return "is-deleted";
  if (code === "R" || code === "C") return "is-renamed";
  return "is-modified";
}

function splitFilePath(relPath: string): { fileName: string; dirPath: string } {
  const normalized = relPath.replace(/\\/g, "/");
  const idx = normalized.lastIndexOf("/");
  if (idx === -1) {
    return { fileName: normalized, dirPath: "" };
  }
  return {
    fileName: normalized.slice(idx + 1),
    dirPath: normalized.slice(0, idx),
  };
}

function getRepoFolderName(repoRoot: string | null): string {
  if (!repoRoot) return "Repository";
  const cleaned = repoRoot.replace(/[\\/]+$/, "");
  const parts = cleaned.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || cleaned;
}

export function GitPanel() {
  const { rootPath, openWorkspace } = useWorkspaceStore();
  const gitSmartCommit = useSettingsStore((s) => s.gitSmartCommit);
  const setGitSmartCommit = useSettingsStore((s) => s.setGitSmartCommit);

  const {
    status,
    branches,
    commits,
    hasMoreCommits,
    expandedCommitHashes,
    commitFilesCache,
    loadingCommitFiles,
    commitMessage,
    loading,
    loadingMoreCommits,
    busyAction,
    error,
    notice,
    setCommitMessage,
    refresh,
    loadMoreCommits,
    stageFile,
    stageAll,
    unstageFile,
    unstageAll,
    discardFile,
    discardAll,
    commit,
    commitAmend,
    undoLastCommit,
    checkoutBranch,
    fetch,
    pull,
    push,
    sync,
    openDiff,
    openWorkingFile,
    toggleCommitExpanded,
    openCommitFileDiff,
    clearMessages,
  } = useGitStore();

  const [repoExpanded, setRepoExpanded] = useState(true);
  const [changesRootExpanded, setChangesRootExpanded] = useState(true);
  const [stagedExpanded, setStagedExpanded] = useState(true);
  const [workingExpanded, setWorkingExpanded] = useState(true);
  const [timelineExpanded, setTimelineExpanded] = useState(true);

  const [creatingBranch, setCreatingBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState("");
  const [commitMenuOpen, setCommitMenuOpen] = useState(false);
  const [repoMenuOpen, setRepoMenuOpen] = useState(false);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const [pendingDiscard, setPendingDiscard] = useState<GitChangeItem | null>(
    null
  );
  const [pendingDiscardAll, setPendingDiscardAll] = useState(false);
  const [pendingUndoCommit, setPendingUndoCommit] = useState(false);
  const [pendingSmartCommit, setPendingSmartCommit] = useState<{
    postAction: CommitPostAction;
  } | null>(null);
  const [rememberAutoStage, setRememberAutoStage] = useState(false);

  const commitInputRef = useRef<HTMLTextAreaElement | null>(null);
  const commitMenuRef = useRef<HTMLDivElement | null>(null);
  const repoMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void refresh();
  }, [rootPath, refresh]);

  // Close floating dropdown menus on outside click / Escape
  useEffect(() => {
    if (!commitMenuOpen && !repoMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        commitMenuOpen &&
        commitMenuRef.current &&
        target &&
        !commitMenuRef.current.contains(target)
      ) {
        setCommitMenuOpen(false);
      }
      if (
        repoMenuOpen &&
        repoMenuRef.current &&
        target &&
        !repoMenuRef.current.contains(target)
      ) {
        setRepoMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCommitMenuOpen(false);
        setRepoMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [commitMenuOpen, repoMenuOpen]);

  const workingItems = useMemo(() => {
    if (!status) return [] as GitChangeItem[];
    return [...status.changes, ...status.untracked].sort((a, b) =>
      a.path.localeCompare(b.path, undefined, { sensitivity: "base" })
    );
  }, [status]);

  const statusSnapshot = useMemo(() => {
    if (!status) return null;
    return {
      branch: status.branch,
      hasUpstream: status.hasUpstream,
      ahead: status.ahead,
      behind: status.behind,
      stagedCount: status.staged.length,
      changesCount: status.changes.length,
      untrackedCount: status.untracked.length,
    };
  }, [status]);

  const primaryAction = useMemo(
    () => resolvePrimaryGitAction(statusSnapshot, commitMessage, busyAction),
    [statusSnapshot, commitMessage, busyAction]
  );

  const handleOpenFolder = async () => {
    const folder = await pickWorkspaceFolder();
    if (folder) {
      await openWorkspace(folder);
    }
  };

  const handleCreateBranch = async () => {
    const trimmed = newBranchName.trim();
    if (!trimmed) {
      setCreatingBranch(false);
      return;
    }
    await checkoutBranch(trimmed, true);
    setNewBranchName("");
    setCreatingBranch(false);
  };

  const triggerCommitFlow = async (
    postAction: CommitPostAction = "none",
    forceStageAll = false
  ) => {
    setCommitMenuOpen(false);

    if (forceStageAll) {
      if (!commitMessage.trim()) {
        commitInputRef.current?.focus();
        await commit({ stageAllFirst: true, postAction });
        return;
      }
      await commit({ stageAllFirst: true, postAction });
      return;
    }

    const step = resolveSmartCommitStep(
      statusSnapshot,
      commitMessage,
      gitSmartCommit
    );
    if (step === "nothing-to-commit") {
      return;
    }
    if (step === "need-message") {
      commitInputRef.current?.focus();
      await commit({ postAction });
      return;
    }
    if (step === "commit-staged") {
      await commit({ stageAllFirst: false, postAction });
      return;
    }
    if (step === "auto-stage-and-commit") {
      await commit({ stageAllFirst: true, postAction });
      return;
    }
    // step === "ask-auto-stage"
    setRememberAutoStage(false);
    setPendingSmartCommit({ postAction });
  };

  const handlePrimaryButtonClick = async () => {
    if (primaryAction.kind === "publish" || primaryAction.kind === "sync") {
      await sync();
      return;
    }
    await triggerCommitFlow("none", false);
  };

  const handleCopyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      window.setTimeout(() => {
        setCopiedHash((cur) => (cur === hash ? null : cur));
      }, 1400);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  if (!rootPath) {
    return (
      <div className="mdr-empty-workspace">
        <p className="mdr-panel-hint">
          打开一个本地文件夹后，MDReader 将自动检测 Git 仓库并展示源代码管理、Diff 对比与提交时间线。
        </p>
        <button
          type="button"
          className="mdr-btn-primary"
          onClick={() => void handleOpenFolder()}
        >
          <FolderOpen size={14} />
          <span>打开工作区文件夹</span>
        </button>
      </div>
    );
  }

  if (status && !status.gitInstalled) {
    return (
      <div className="mdr-empty-workspace">
        <span className="mdr-panel-badge">未检测到本机 Git</span>
        <p className="mdr-panel-hint">
          当前系统未检测到可用的 <code>git</code> 命令行工具。请安装 Git for Windows 并重新打开应用后即可直接复用您的 SSH 密钥与凭据配置。
        </p>
        <button
          type="button"
          className="mdr-btn-secondary"
          onClick={() =>
            void openExternalUrl("https://git-scm.com/downloads/win")
          }
        >
          <ExternalLink size={13} />
          <span>前往下载 Git for Windows</span>
        </button>
      </div>
    );
  }

  if (status && !status.isRepo) {
    return (
      <div className="mdr-empty-workspace">
        <span className="mdr-panel-badge">非 Git 仓库</span>
        <p className="mdr-panel-hint">
          当前打开的工作区文件夹尚未初始化为 Git 仓库。您可以打开已有的 Git 项目目录，或在终端中运行 <code>git init</code>。
        </p>
        <button
          type="button"
          className="mdr-btn-secondary"
          onClick={() => void refresh()}
          disabled={loading}
        >
          <RefreshCw size={13} />
          <span>重新检测</span>
        </button>
      </div>
    );
  }

  const branchLabel = status?.branch ?? "main";
  const repoName = getRepoFolderName(status?.repoRoot ?? rootPath);
  const stagedCount = status?.staged.length ?? 0;
  const workingCount = workingItems.length;
  const hasAnyChanges = stagedCount + workingCount > 0;

  const renderChangeRow = (item: GitChangeItem) => {
    const { fileName, dirPath } = splitFilePath(item.path);
    return (
      <div
        key={`${item.staged ? "s" : item.untracked ? "u" : "c"}:${item.path}`}
        className="mdr-git-row"
        title={`${item.path}（点击查看 Diff 对比）`}
        onClick={() => void openDiff(item)}
      >
        <FileText size={13} className="mdr-git-file-icon" />
        <span className="mdr-git-file-name">{fileName}</span>
        {dirPath && <span className="mdr-git-file-dir">{dirPath}</span>}
        <div
          className="mdr-git-row-actions"
          onClick={(e) => e.stopPropagation()}
        >
          {item.statusCode !== "D" && (
            <button
              type="button"
              className="mdr-mini-btn"
              title="打开文件"
              onClick={() => void openWorkingFile(item.path)}
            >
              <FileCode2 size={12} />
            </button>
          )}
          {item.staged ? (
            <button
              type="button"
              className="mdr-mini-btn"
              title="取消暂存更改 (Unstage)"
              disabled={Boolean(busyAction)}
              onClick={() => void unstageFile(item.path)}
            >
              <Minus size={12} />
            </button>
          ) : (
            <>
              <button
                type="button"
                className="mdr-mini-btn"
                title={
                  item.untracked
                    ? "删除未跟踪文件（移入回收站）"
                    : "放弃更改 (Discard)"
                }
                disabled={Boolean(busyAction)}
                onClick={() => setPendingDiscard(item)}
              >
                <Undo2 size={12} />
              </button>
              <button
                type="button"
                className="mdr-mini-btn"
                title="暂存更改 (Stage)"
                disabled={Boolean(busyAction)}
                onClick={() => void stageFile(item.path)}
              >
                <Plus size={12} />
              </button>
            </>
          )}
        </div>
        <span className={`mdr-git-code ${statusBadgeClass(item.statusCode)}`}>
          {item.statusCode}
        </span>
      </div>
    );
  };

  const renderCommitFileRow = (
    commitItem: GitCommitLogItem,
    file: GitCommitFileItem
  ) => {
    const { fileName, dirPath } = splitFilePath(file.path);
    const renameHint = file.originalPath
      ? `${file.originalPath} → ${file.path}`
      : file.path;

    return (
      <div
        key={`${commitItem.hash}:${file.statusCode}:${file.path}`}
        className="mdr-git-timeline-file-row"
        title={`${renameHint}（点击查看提交 ${commitItem.shortHash} 的更改对比）`}
        onClick={() => void openCommitFileDiff(commitItem, file)}
      >
        <FileText size={12} className="mdr-git-file-icon" />
        <span className="mdr-git-file-name">{fileName}</span>
        {dirPath && <span className="mdr-git-file-dir">{dirPath}</span>}
        <div
          className="mdr-git-row-actions"
          onClick={(e) => e.stopPropagation()}
        >
          {file.statusCode !== "D" && (
            <button
              type="button"
              className="mdr-mini-btn"
              title="打开当前工作区文件"
              onClick={() => void openWorkingFile(file.path)}
            >
              <FileCode2 size={11} />
            </button>
          )}
        </div>
        <span className={`mdr-git-code ${statusBadgeClass(file.statusCode)}`}>
          {file.statusCode}
        </span>
      </div>
    );
  };

  return (
    <div className="mdr-git-panel">
      {/* Scrollable VS Code Source Control Layout */}
      <div className="mdr-git-scroll">
        {/* 1. Repository Section */}
        <section className="mdr-accordion">
          <div
            className="mdr-accordion-header"
            onClick={() => setRepoExpanded((v) => !v)}
          >
            <span className="mdr-accordion-title">
              {repoExpanded ? (
                <ChevronDown size={13} />
              ) : (
                <ChevronRight size={13} />
              )}
              <span>存储库</span>
            </span>
          </div>
          {repoExpanded && (
            <div className="mdr-git-repo-body">
              <div className="mdr-git-repo-row">
                <FolderGit2 size={13} className="mdr-tree-icon" />
                <span className="mdr-git-repo-name" title={status?.repoRoot ?? ""}>
                  {repoName}
                </span>

                <div className="mdr-git-branch-inline">
                  <GitBranch size={12} className="mdr-tree-icon" />
                  <select
                    className="mdr-git-branch-select"
                    value={branchLabel}
                    disabled={Boolean(busyAction) || branches.length === 0}
                    aria-label="切换本地分支"
                    title={`当前分支：${branchLabel}${hasAnyChanges ? "（有未提交更改）" : ""}`}
                    onChange={(e) => {
                      if (e.target.value) {
                        void checkoutBranch(e.target.value, false);
                      }
                    }}
                  >
                    {branches.length === 0 && (
                      <option value={branchLabel}>{branchLabel}</option>
                    )}
                    {branches.map((b) => (
                      <option key={b.name} value={b.name}>
                        {b.name}
                        {b.isCurrent && hasAnyChanges ? "*" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  className="mdr-mini-btn"
                  title={
                    status?.hasUpstream
                      ? `同步更改（拉取并推送）${
                          status.behind || status.ahead
                            ? ` · ${status.behind}↓ ${status.ahead}↑`
                            : ""
                        }`
                      : `发布分支 ${branchLabel}`
                  }
                  disabled={Boolean(busyAction)}
                  onClick={() => void sync()}
                >
                  <RefreshCw
                    size={12}
                    className={
                      loading || busyAction === "sync" ? "mdr-spin" : ""
                    }
                  />
                </button>

                <div className="mdr-git-menu-anchor" ref={repoMenuRef}>
                  <button
                    type="button"
                    className="mdr-mini-btn"
                    title="更多 Git 操作"
                    onClick={() => setRepoMenuOpen((v) => !v)}
                  >
                    <MoreHorizontal size={13} />
                  </button>
                  {repoMenuOpen && (
                    <div className="mdr-git-dropdown" role="menu">
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        onClick={() => {
                          setRepoMenuOpen(false);
                          setCreatingBranch(true);
                        }}
                      >
                        <Plus size={12} />
                        <span>新建本地分支…</span>
                      </button>
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={Boolean(busyAction)}
                        onClick={() => {
                          setRepoMenuOpen(false);
                          void fetch();
                        }}
                      >
                        <CloudDownload size={12} />
                        <span>获取 (Fetch)</span>
                      </button>
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={Boolean(busyAction)}
                        onClick={() => {
                          setRepoMenuOpen(false);
                          void pull();
                        }}
                      >
                        <ArrowDownToLine size={12} />
                        <span>拉取 (Pull)</span>
                      </button>
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={Boolean(busyAction)}
                        onClick={() => {
                          setRepoMenuOpen(false);
                          void push();
                        }}
                      >
                        <ArrowUpFromLine size={12} />
                        <span>推送 (Push)</span>
                      </button>
                      <div className="mdr-git-dropdown-sep" />
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={Boolean(busyAction) || commits.length <= 1}
                        onClick={() => {
                          setRepoMenuOpen(false);
                          setPendingUndoCommit(true);
                        }}
                      >
                        <RotateCcw size={12} />
                        <span>撤销上次提交</span>
                      </button>
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={loading}
                        onClick={() => {
                          setRepoMenuOpen(false);
                          void refresh();
                        }}
                      >
                        <RefreshCw size={12} />
                        <span>刷新状态</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {creatingBranch && (
                <div className="mdr-git-new-branch">
                  <input
                    type="text"
                    className="mdr-search-filter-input"
                    placeholder="输入新分支名后回车创建并切换..."
                    value={newBranchName}
                    onChange={(e) => setNewBranchName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleCreateBranch();
                      } else if (e.key === "Escape") {
                        setCreatingBranch(false);
                        setNewBranchName("");
                      }
                    }}
                    autoFocus
                  />
                </div>
              )}
            </div>
          )}
        </section>

        {/* 2. Changes & Unified Commit Section */}
        <section className="mdr-accordion">
          <div
            className="mdr-accordion-header"
            onClick={() => setChangesRootExpanded((v) => !v)}
          >
            <span className="mdr-accordion-title">
              {changesRootExpanded ? (
                <ChevronDown size={13} />
              ) : (
                <ChevronRight size={13} />
              )}
              <span>更改</span>
              {hasAnyChanges && (
                <span className="mdr-git-count-pill">
                  {stagedCount + workingCount}
                </span>
              )}
            </span>
            <div
              className="mdr-accordion-actions"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="mdr-mini-btn"
                title="提交 (Ctrl+Enter)"
                disabled={Boolean(busyAction) || !hasAnyChanges}
                onClick={() => void triggerCommitFlow("none", false)}
              >
                <Check size={12} />
              </button>
              <button
                type="button"
                className="mdr-mini-btn"
                title="刷新 Git 状态"
                disabled={loading}
                onClick={() => void refresh()}
              >
                <RefreshCw size={12} />
              </button>
            </div>
          </div>

          {changesRootExpanded && (
            <div className="mdr-git-changes-body">
              {/* Commit Message + Unified Split Commit Button */}
              <div className="mdr-git-commit-box">
                <textarea
                  ref={commitInputRef}
                  className="mdr-git-commit-input"
                  rows={2}
                  placeholder={`消息 (Ctrl+Enter 在“${branchLabel}”提交)`}
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      void triggerCommitFlow("none", false);
                    }
                  }}
                />

                <div className="mdr-git-split-btn-wrap" ref={commitMenuRef}>
                  <div className="mdr-git-split-btn">
                    <button
                      type="button"
                      className="mdr-btn-primary mdr-git-split-main"
                      disabled={primaryAction.disabled}
                      title={primaryAction.tooltip}
                      onClick={() => void handlePrimaryButtonClick()}
                    >
                      {primaryAction.kind === "publish" ? (
                        <CloudUpload size={14} />
                      ) : primaryAction.kind === "sync" ? (
                        <RefreshCw size={13} />
                      ) : (
                        <Check size={14} />
                      )}
                      <span>{primaryAction.label}</span>
                    </button>
                    <button
                      type="button"
                      className="mdr-btn-primary mdr-git-split-caret"
                      aria-label="更多提交操作"
                      aria-expanded={commitMenuOpen}
                      title="更多提交操作"
                      disabled={Boolean(busyAction)}
                      onClick={() => setCommitMenuOpen((v) => !v)}
                    >
                      <ChevronDown size={13} />
                    </button>
                  </div>

                  {commitMenuOpen && (
                    <div
                      className="mdr-git-dropdown mdr-git-commit-dropdown"
                      role="menu"
                    >
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={!hasAnyChanges}
                        onClick={() => void triggerCommitFlow("none", false)}
                      >
                        <Check size={12} />
                        <span>提交</span>
                        <kbd>Ctrl+Enter</kbd>
                      </button>
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={!hasAnyChanges}
                        onClick={() => void triggerCommitFlow("push", false)}
                      >
                        <ArrowUpFromLine size={12} />
                        <span>提交并推送</span>
                      </button>
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={!hasAnyChanges}
                        onClick={() => void triggerCommitFlow("sync", false)}
                      >
                        <RefreshCw size={12} />
                        <span>提交并同步</span>
                      </button>
                      <div className="mdr-git-dropdown-sep" />
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={!hasAnyChanges}
                        onClick={() => void triggerCommitFlow("none", true)}
                      >
                        <Plus size={12} />
                        <span>提交（全部暂存）</span>
                      </button>
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={commits.length === 0}
                        onClick={() => {
                          setCommitMenuOpen(false);
                          void commitAmend();
                        }}
                      >
                        <RotateCcw size={12} />
                        <span>提交（修改上次提交 Amend）</span>
                      </button>
                      <div className="mdr-git-dropdown-sep" />
                      <button
                        type="button"
                        className="mdr-git-dropdown-item"
                        disabled={commits.length <= 1}
                        onClick={() => {
                          setCommitMenuOpen(false);
                          setPendingUndoCommit(true);
                        }}
                      >
                        <Undo2 size={12} />
                        <span>撤销上次提交</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {error && (
                <div className="mdr-inline-error mdr-git-inline-msg">
                  <span>{error}</span>
                  <button
                    type="button"
                    className="mdr-mini-btn"
                    onClick={clearMessages}
                  >
                    <X size={12} />
                  </button>
                </div>
              )}

              {notice && (
                <div className="mdr-search-status-ok mdr-git-notice mdr-git-inline-msg">
                  <span>{notice}</span>
                  <button
                    type="button"
                    className="mdr-mini-btn"
                    onClick={clearMessages}
                  >
                    <X size={12} />
                  </button>
                </div>
              )}

              {/* Staged Changes — only rendered when non-empty, just like VS Code */}
              {stagedCount > 0 && (
                <div className="mdr-git-subgroup">
                  <div
                    className="mdr-git-subgroup-header"
                    onClick={() => setStagedExpanded((v) => !v)}
                  >
                    <span className="mdr-accordion-title">
                      {stagedExpanded ? (
                        <ChevronDown size={12} />
                      ) : (
                        <ChevronRight size={12} />
                      )}
                      <span>暂存的更改</span>
                    </span>
                    <div className="mdr-git-subgroup-right">
                      <div
                        className="mdr-accordion-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="mdr-mini-btn"
                          title="取消暂存所有更改"
                          disabled={Boolean(busyAction)}
                          onClick={() => void unstageAll()}
                        >
                          <Minus size={12} />
                        </button>
                      </div>
                      <span className="mdr-git-count-pill">{stagedCount}</span>
                    </div>
                  </div>
                  {stagedExpanded && (
                    <div className="mdr-accordion-body">
                      {status!.staged.map(renderChangeRow)}
                    </div>
                  )}
                </div>
              )}

              {/* Unified Working Changes (Tracked Changes + Untracked) */}
              <div className="mdr-git-subgroup">
                <div
                  className="mdr-git-subgroup-header"
                  onClick={() => setWorkingExpanded((v) => !v)}
                >
                  <span className="mdr-accordion-title">
                    {workingExpanded ? (
                      <ChevronDown size={12} />
                    ) : (
                      <ChevronRight size={12} />
                    )}
                    <span>更改</span>
                  </span>
                  <div className="mdr-git-subgroup-right">
                    {workingCount > 0 && (
                      <div
                        className="mdr-accordion-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="mdr-mini-btn"
                          title="放弃所有更改"
                          disabled={Boolean(busyAction)}
                          onClick={() => setPendingDiscardAll(true)}
                        >
                          <Undo2 size={12} />
                        </button>
                        <button
                          type="button"
                          className="mdr-mini-btn"
                          title="暂存所有更改"
                          disabled={Boolean(busyAction)}
                          onClick={() => void stageAll()}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    )}
                    <span className="mdr-git-count-pill">{workingCount}</span>
                  </div>
                </div>
                {workingExpanded && (
                  <div className="mdr-accordion-body">
                    {workingCount === 0 ? (
                      <p className="mdr-empty-note">当前工作区无未暂存更改</p>
                    ) : (
                      workingItems.map(renderChangeRow)
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* 3. Interactive Timeline / Commit Graph Section */}
        <section className="mdr-accordion mdr-git-timeline-section">
          <div
            className="mdr-accordion-header"
            onClick={() => setTimelineExpanded((v) => !v)}
          >
            <span className="mdr-accordion-title">
              {timelineExpanded ? (
                <ChevronDown size={13} />
              ) : (
                <ChevronRight size={13} />
              )}
              <span>时间线</span>
            </span>
            <div
              className="mdr-accordion-actions"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="mdr-mini-btn"
                title="获取 (Fetch)"
                disabled={Boolean(busyAction)}
                onClick={() => void fetch()}
              >
                <CloudDownload size={12} />
              </button>
              <button
                type="button"
                className="mdr-mini-btn"
                title="拉取 (Pull)"
                disabled={Boolean(busyAction)}
                onClick={() => void pull()}
              >
                <ArrowDownToLine size={12} />
              </button>
              <button
                type="button"
                className="mdr-mini-btn"
                title={`推送 (Push)${status?.ahead ? ` · 领先 ${status.ahead}` : ""}`}
                disabled={Boolean(busyAction)}
                onClick={() => void push()}
              >
                <ArrowUpFromLine size={12} />
              </button>
              <button
                type="button"
                className="mdr-mini-btn"
                title="刷新时间线"
                disabled={loading}
                onClick={() => void refresh()}
              >
                <RefreshCw size={12} />
              </button>
            </div>
          </div>

          {timelineExpanded && (
            <div className="mdr-git-timeline-list">
              {commits.length === 0 ? (
                <p className="mdr-empty-note">暂无提交记录</p>
              ) : (
                <>
                  {commits.map((c, idx) => {
                    const isExpanded = Boolean(expandedCommitHashes[c.hash]);
                    const isLoadingFiles = Boolean(loadingCommitFiles[c.hash]);
                    const files = commitFilesCache[c.hash];
                    const localRefs = c.refs.filter((r) => r.kind === "local");
                    const remoteRefs = c.refs.filter((r) => r.kind === "remote");
                    const tagRefs = c.refs.filter((r) => r.kind === "tag");
                    const isLast = idx === commits.length - 1;

                    return (
                      <div
                        key={c.hash}
                        className={`mdr-git-timeline-item ${
                          isExpanded ? "is-expanded" : ""
                        }`}
                      >
                        <div
                          className={`mdr-git-timeline-row ${
                            c.isHead ? "is-head" : ""
                          } ${isExpanded ? "is-selected" : ""}`}
                          role="button"
                          tabIndex={0}
                          aria-expanded={isExpanded}
                          title={`${c.shortHash} · ${c.author} · ${c.relativeTime}\n${c.subject}\n（点击展开该次提交修改的文件）`}
                          onClick={() => void toggleCommitExpanded(c.hash)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              void toggleCommitExpanded(c.hash);
                            }
                          }}
                        >
                          <span
                            className={`mdr-git-rail ${
                              idx === 0 ? "is-first" : ""
                            } ${isLast && !isExpanded ? "is-last" : ""}`}
                            aria-hidden="true"
                          >
                            <span
                              className={`mdr-git-rail-dot ${
                                c.isHead ? "is-head" : ""
                              }`}
                            />
                          </span>

                          <span className="mdr-git-timeline-main">
                            <span className="mdr-git-timeline-subject">
                              {c.subject}
                            </span>
                            <span className="mdr-git-timeline-author">
                              {c.author}
                            </span>
                          </span>

                          <span className="mdr-git-timeline-badges">
                            {localRefs.slice(0, 1).map((r) => (
                              <span
                                key={`local-${r.name}`}
                                className="mdr-git-ref-pill is-local"
                                title={`本地分支 ${r.name}`}
                              >
                                {r.name}
                              </span>
                            ))}
                            {remoteRefs.length > 0 && (
                              <span
                                className="mdr-git-ref-cloud"
                                title={`远程引用：${remoteRefs.map((r) => r.name).join(", ")}`}
                              >
                                <Cloud size={11} />
                              </span>
                            )}
                            {tagRefs.slice(0, 1).map((r) => (
                              <span
                                key={`tag-${r.name}`}
                                className="mdr-git-ref-pill is-tag"
                                title={`标签 ${r.name}`}
                              >
                                <Tag size={10} />
                                <span>{r.name}</span>
                              </span>
                            ))}
                          </span>

                          <span
                            className="mdr-git-timeline-hover-actions"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="mdr-mini-btn"
                              title={
                                copiedHash === c.hash
                                  ? `已复制 ${c.shortHash}`
                                  : `复制提交哈希 (${c.shortHash})`
                              }
                              onClick={() => void handleCopyHash(c.hash)}
                            >
                              {copiedHash === c.hash ? (
                                <Check size={11} />
                              ) : (
                                <Copy size={11} />
                              )}
                            </button>
                          </span>
                        </div>

                        {isExpanded && (
                          <div
                            className={`mdr-git-timeline-files ${
                              isLast ? "is-last" : ""
                            }`}
                          >
                            <div className="mdr-git-timeline-meta-bar">
                              <code>{c.shortHash}</code>
                              <span>{c.relativeTime}</span>
                              {files && <span>· {files.length} 个文件</span>}
                            </div>
                            {isLoadingFiles ? (
                              <p className="mdr-empty-note mdr-git-timeline-note">
                                正在加载变更文件列表…
                              </p>
                            ) : !files || files.length === 0 ? (
                              <p className="mdr-empty-note mdr-git-timeline-note">
                                该提交无文件变更记录
                              </p>
                            ) : (
                              files.map((file) => renderCommitFileRow(c, file))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {hasMoreCommits && (
                    <div className="mdr-git-load-more">
                      <button
                        type="button"
                        className="mdr-btn-secondary mdr-git-load-more-btn"
                        disabled={loadingMoreCommits}
                        onClick={() => void loadMoreCommits()}
                      >
                        {loadingMoreCommits ? "正在加载…" : "加载更多提交"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Discard single file confirmation */}
      <ConfirmDialog
        open={Boolean(pendingDiscard)}
        title={pendingDiscard?.untracked ? "删除未跟踪文件" : "放弃工作区更改"}
        message={
          pendingDiscard
            ? pendingDiscard.untracked
              ? `确定要将未跟踪文件「${pendingDiscard.path}」移入系统回收站吗？`
              : `确定要放弃「${pendingDiscard.path}」的所有未暂存更改吗？此操作无法撤销。`
            : ""
        }
        confirmLabel={pendingDiscard?.untracked ? "移入回收站" : "确认放弃"}
        danger
        onConfirm={() => {
          const item = pendingDiscard;
          setPendingDiscard(null);
          if (item) void discardFile(item);
        }}
        onCancel={() => setPendingDiscard(null)}
      />

      {/* Discard all working changes confirmation */}
      <ConfirmDialog
        open={pendingDiscardAll}
        title="放弃所有未暂存更改"
        message={`确定要放弃全部 ${workingCount} 项未暂存更改吗？已修改的跟踪文件将还原，未跟踪文件将移入系统回收站。`}
        confirmLabel="全部放弃"
        danger
        onConfirm={() => {
          setPendingDiscardAll(false);
          void discardAll();
        }}
        onCancel={() => setPendingDiscardAll(false)}
      />

      {/* Smart Commit auto-stage confirmation (VS Code style) */}
      <ConfirmDialog
        open={Boolean(pendingSmartCommit)}
        title="自动暂存所有更改并提交"
        message={`当前没有已暂存的更改。是否自动暂存全部 ${workingCount} 项工作区更改并直接提交到「${branchLabel}」？`}
        confirmLabel="暂存并提交"
        checkboxLabel="总是自动暂存所有更改并直接提交，不再询问"
        checkboxChecked={rememberAutoStage}
        onCheckboxChange={setRememberAutoStage}
        onConfirm={() => {
          const target = pendingSmartCommit;
          setPendingSmartCommit(null);
          if (rememberAutoStage) {
            setGitSmartCommit("always");
          }
          if (target) {
            void commit({ stageAllFirst: true, postAction: target.postAction });
          }
        }}
        onCancel={() => setPendingSmartCommit(null)}
      />

      {/* Undo last commit confirmation */}
      <ConfirmDialog
        open={pendingUndoCommit}
        title="撤销上次提交"
        message="将执行 git reset --soft HEAD~1：上次提交的更改会安全保留在暂存区，不会丢失文件内容。"
        confirmLabel="确认撤销"
        onConfirm={() => {
          setPendingUndoCommit(false);
          void undoLastCommit();
        }}
        onCancel={() => setPendingUndoCommit(false)}
      />
    </div>
  );
}
