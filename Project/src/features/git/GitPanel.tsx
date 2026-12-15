import { useEffect, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FolderOpen,
  GitBranch,
  GitCommitHorizontal,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import {
  type GitChangeItem,
  openExternalUrl,
  pickWorkspaceFolder,
} from "../../core/platform/ipc";
import { useGitStore } from "../../stores/gitStore";
import { useWorkspaceStore } from "../../stores/workspaceStore";

function statusBadgeClass(code: string): string {
  if (code === "A" || code === "U") return "is-added";
  if (code === "D") return "is-deleted";
  return "is-modified";
}

export function GitPanel() {
  const { rootPath, openWorkspace } = useWorkspaceStore();
  const {
    status,
    branches,
    commits,
    commitMessage,
    loading,
    busyAction,
    error,
    notice,
    setCommitMessage,
    refresh,
    stageFile,
    stageAll,
    unstageFile,
    unstageAll,
    discardFile,
    commit,
    checkoutBranch,
    pull,
    push,
    openDiff,
    clearMessages,
  } = useGitStore();

  const [stagedExpanded, setStagedExpanded] = useState(true);
  const [changesExpanded, setChangesExpanded] = useState(true);
  const [untrackedExpanded, setUntrackedExpanded] = useState(true);
  const [logExpanded, setLogExpanded] = useState(true);

  const [creatingBranch, setCreatingBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState("");
  const [pendingDiscard, setPendingDiscard] = useState<GitChangeItem | null>(
    null
  );

  useEffect(() => {
    void refresh();
  }, [rootPath, refresh]);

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

  if (!rootPath) {
    return (
      <div className="mdr-empty-workspace">
        <p className="mdr-panel-hint">
          打开一个本地文件夹后，MDReader 将自动检测 Git 仓库并展示文件变更、Diff 对比与提交管理。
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
          onClick={() => void openExternalUrl("https://git-scm.com/downloads/win")}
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

  const renderChangeRow = (item: GitChangeItem) => {
    const fileName = item.path.split("/").pop() ?? item.path;
    return (
      <div
        key={`${item.staged ? "s" : item.untracked ? "u" : "c"}:${item.path}`}
        className="mdr-git-row"
        title={`${item.path}（点击查看 Diff 对比）`}
        onClick={() => void openDiff(item)}
      >
        <span className="mdr-git-file-name">{fileName}</span>
        <span className="mdr-git-file-dir">{item.path}</span>
        <div
          className="mdr-git-row-actions"
          onClick={(e) => e.stopPropagation()}
        >
          {item.staged ? (
            <button
              type="button"
              className="mdr-mini-btn"
              title="取消暂存 (Unstage)"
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
                    : "放弃工作区更改 (Discard)"
                }
                disabled={Boolean(busyAction)}
                onClick={() => setPendingDiscard(item)}
              >
                <RotateCcw size={12} />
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

  return (
    <div className="mdr-git-panel">
      {/* Branch & Remote Controls */}
      <div className="mdr-git-top">
        <div className="mdr-git-branch-bar">
          <GitBranch size={13} className="mdr-tree-icon" />
          <select
            className="mdr-git-branch-select"
            value={status?.branch ?? ""}
            disabled={Boolean(busyAction) || branches.length === 0}
            aria-label="切换本地分支"
            onChange={(e) => {
              if (e.target.value) void checkoutBranch(e.target.value, false);
            }}
          >
            {branches.length === 0 && (
              <option value={status?.branch ?? ""}>
                {status?.branch ?? "main"}
              </option>
            )}
            {branches.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="mdr-mini-btn"
            title="新建本地分支"
            onClick={() => setCreatingBranch((v) => !v)}
          >
            <Plus size={13} />
          </button>
          <button
            type="button"
            className="mdr-mini-btn"
            title="拉取远程更新 (Pull)"
            disabled={Boolean(busyAction)}
            onClick={() => void pull()}
          >
            <ArrowDownToLine size={13} />
          </button>
          <button
            type="button"
            className="mdr-mini-btn"
            title={`推送至远程 (Push)${status?.ahead ? ` · 领先 ${status.ahead}` : ""}`}
            disabled={Boolean(busyAction)}
            onClick={() => void push()}
          >
            <ArrowUpFromLine size={13} />
          </button>
          <button
            type="button"
            className="mdr-mini-btn"
            title="刷新 Git 状态"
            disabled={loading}
            onClick={() => void refresh()}
          >
            <RefreshCw size={13} />
          </button>
        </div>

        {creatingBranch && (
          <div className="mdr-git-new-branch">
            <input
              type="text"
              className="mdr-search-filter-input"
              placeholder="输入新分支名后回车..."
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

        {/* Commit Box */}
        <div className="mdr-git-commit-box">
          <textarea
            className="mdr-git-commit-input"
            rows={2}
            placeholder="输入提交说明（Ctrl+Enter 提交）..."
            value={commitMessage}
            onChange={(e) => setCommitMessage(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                void commit();
              }
            }}
          />
          <button
            type="button"
            className="mdr-btn-primary mdr-git-commit-btn"
            disabled={
              Boolean(busyAction) ||
              !commitMessage.trim() ||
              (status?.staged.length ?? 0) === 0
            }
            onClick={() => void commit()}
          >
            <Check size={14} />
            <span>
              {busyAction === "commit"
                ? "提交中..."
                : `提交 (${status?.staged.length ?? 0} 个已暂存)`}
            </span>
          </button>
        </div>

        {error && (
          <div className="mdr-inline-error">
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
          <div className="mdr-search-status-ok mdr-git-notice">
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
      </div>

      {/* Scrollable Change Groups & Commit Log */}
      <div className="mdr-git-scroll">
        {/* Staged */}
        <section className="mdr-accordion">
          <div
            className="mdr-accordion-header"
            onClick={() => setStagedExpanded((v) => !v)}
          >
            <span className="mdr-accordion-title">
              {stagedExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>已暂存 ({status?.staged.length ?? 0})</span>
            </span>
            {(status?.staged.length ?? 0) > 0 && (
              <div
                className="mdr-accordion-actions"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="mdr-mini-btn"
                  title="全部取消暂存"
                  onClick={() => void unstageAll()}
                >
                  <Minus size={12} />
                </button>
              </div>
            )}
          </div>
          {stagedExpanded && (
            <div className="mdr-accordion-body">
              {(status?.staged.length ?? 0) === 0 ? (
                <p className="mdr-empty-note">暂无已暂存更改</p>
              ) : (
                status!.staged.map(renderChangeRow)
              )}
            </div>
          )}
        </section>

        {/* Working Changes */}
        <section className="mdr-accordion">
          <div
            className="mdr-accordion-header"
            onClick={() => setChangesExpanded((v) => !v)}
          >
            <span className="mdr-accordion-title">
              {changesExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>更改 ({status?.changes.length ?? 0})</span>
            </span>
            {((status?.changes.length ?? 0) + (status?.untracked.length ?? 0)) > 0 && (
              <div
                className="mdr-accordion-actions"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="mdr-mini-btn"
                  title="全部暂存"
                  onClick={() => void stageAll()}
                >
                  <Plus size={12} />
                </button>
              </div>
            )}
          </div>
          {changesExpanded && (
            <div className="mdr-accordion-body">
              {(status?.changes.length ?? 0) === 0 ? (
                <p className="mdr-empty-note">工作区无未暂存修改</p>
              ) : (
                status!.changes.map(renderChangeRow)
              )}
            </div>
          )}
        </section>

        {/* Untracked */}
        <section className="mdr-accordion">
          <div
            className="mdr-accordion-header"
            onClick={() => setUntrackedExpanded((v) => !v)}
          >
            <span className="mdr-accordion-title">
              {untrackedExpanded ? (
                <ChevronDown size={13} />
              ) : (
                <ChevronRight size={13} />
              )}
              <span>未跟踪 ({status?.untracked.length ?? 0})</span>
            </span>
          </div>
          {untrackedExpanded && (
            <div className="mdr-accordion-body">
              {(status?.untracked.length ?? 0) === 0 ? (
                <p className="mdr-empty-note">暂无未跟踪文件</p>
              ) : (
                status!.untracked.map(renderChangeRow)
              )}
            </div>
          )}
        </section>

        {/* Commit Log */}
        <section className="mdr-accordion">
          <div
            className="mdr-accordion-header"
            onClick={() => setLogExpanded((v) => !v)}
          >
            <span className="mdr-accordion-title">
              {logExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <GitCommitHorizontal size={13} />
              <span>提交历史 ({commits.length})</span>
            </span>
          </div>
          {logExpanded && (
            <div className="mdr-accordion-body">
              {commits.length === 0 ? (
                <p className="mdr-empty-note">暂无提交记录</p>
              ) : (
                commits.map((c) => (
                  <div
                    key={c.hash}
                    className="mdr-git-log-row"
                    title={`${c.hash}\n${c.author} · ${c.relativeTime}\n${c.subject}`}
                  >
                    <div className="mdr-git-log-subject">{c.subject}</div>
                    <div className="mdr-git-log-meta">
                      <code>{c.shortHash}</code>
                      <span>{c.author}</span>
                      <span>{c.relativeTime}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </div>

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
    </div>
  );
}
