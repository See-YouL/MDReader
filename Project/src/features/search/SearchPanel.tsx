import { useEffect, useRef, useState } from "react";
import {
  CaseSensitive,
  ChevronDown,
  ChevronRight,
  FileText,
  Filter,
  FolderOpen,
  Regex,
  Replace,
  ReplaceAll,
  Search,
  WholeWord,
} from "lucide-react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import {
  type FileSearchGroup,
  pickWorkspaceFolder,
} from "../../core/platform/ipc";
import { useSearchStore } from "../../stores/searchStore";
import { useTabStore } from "../../stores/tabStore";
import { useWorkspaceStore } from "../../stores/workspaceStore";

function renderHighlightedLine(
  lineText: string,
  start: number,
  end: number
) {
  const chars = Array.from(lineText);
  const safeStart = Math.max(0, Math.min(start, chars.length));
  const safeEnd = Math.max(safeStart, Math.min(end, chars.length));
  const before = chars.slice(0, safeStart).join("");
  const hit = chars.slice(safeStart, safeEnd).join("");
  const after = chars.slice(safeEnd).join("");
  return (
    <>
      <span>{before}</span>
      <mark className="mdr-search-hit">{hit}</mark>
      <span>{after}</span>
    </>
  );
}

export function SearchPanel() {
  const {
    query,
    replacement,
    showReplace,
    caseSensitive,
    wholeWord,
    useRegex,
    includeGlob,
    excludeGlob,
    showFilters,
    groups,
    collapsedFiles,
    totalMatches,
    totalFiles,
    truncated,
    elapsedMs,
    searching,
    replacing,
    error,
    statusMessage,
    setQuery,
    setReplacement,
    setShowReplace,
    toggleCaseSensitive,
    toggleWholeWord,
    toggleUseRegex,
    setIncludeGlob,
    setExcludeGlob,
    toggleShowFilters,
    toggleFileCollapsed,
    runSearch,
    replaceInFiles,
  } = useSearchStore();

  const { rootPath, openWorkspace } = useWorkspaceStore();
  const { jumpToFileLine } = useTabStore();

  const [pendingReplaceGroups, setPendingReplaceGroups] = useState<
    FileSearchGroup[] | null
  >(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Debounced auto-search when query/options change
  useEffect(() => {
    if (!rootPath) return;
    const timer = window.setTimeout(() => {
      void runSearch();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [
    rootPath,
    query,
    caseSensitive,
    wholeWord,
    useRegex,
    includeGlob,
    excludeGlob,
    runSearch,
  ]);

  const handlePickFolder = async () => {
    const folder = await pickWorkspaceFolder();
    if (folder) {
      await openWorkspace(folder);
    }
  };

  const pendingMatchCount =
    pendingReplaceGroups?.reduce((sum, g) => sum + g.matches.length, 0) ?? 0;

  return (
    <div className="mdr-search-panel">
      {!rootPath ? (
        <div className="mdr-empty-workspace">
          <p className="mdr-panel-hint">
            全局搜索替换需要先打开一个本地工作区文件夹（自动遵循 <code>.gitignore</code>）。
          </p>
          <button
            type="button"
            className="mdr-btn-primary"
            onClick={() => void handlePickFolder()}
          >
            <FolderOpen size={14} />
            <span>打开工作区文件夹</span>
          </button>
        </div>
      ) : (
        <>
          <div className="mdr-search-controls">
            <div className="mdr-search-input-row">
              <button
                type="button"
                className="mdr-mini-btn"
                title={showReplace ? "收起替换" : "展开替换 (Ctrl+Shift+H)"}
                onClick={() => setShowReplace(!showReplace)}
              >
                {showReplace ? (
                  <ChevronDown size={14} />
                ) : (
                  <ChevronRight size={14} />
                )}
              </button>
              <div className="mdr-search-box">
                <input
                  ref={searchInputRef}
                  type="text"
                  className="mdr-search-input"
                  placeholder="在工作区中搜索..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void runSearch();
                    }
                  }}
                />
                <div className="mdr-search-inline-toggles">
                  <button
                    type="button"
                    className={`mdr-toggle-btn ${caseSensitive ? "is-active" : ""}`}
                    title="区分大小写"
                    onClick={toggleCaseSensitive}
                  >
                    <CaseSensitive size={13} />
                  </button>
                  <button
                    type="button"
                    className={`mdr-toggle-btn ${wholeWord ? "is-active" : ""}`}
                    title="全词匹配"
                    onClick={toggleWholeWord}
                  >
                    <WholeWord size={13} />
                  </button>
                  <button
                    type="button"
                    className={`mdr-toggle-btn ${useRegex ? "is-active" : ""}`}
                    title="正则表达式"
                    onClick={toggleUseRegex}
                  >
                    <Regex size={13} />
                  </button>
                </div>
              </div>
            </div>

            {showReplace && (
              <div className="mdr-search-input-row mdr-replace-row">
                <div className="mdr-search-box">
                  <input
                    type="text"
                    className="mdr-search-input"
                    placeholder="替换为..."
                    value={replacement}
                    onChange={(e) => setReplacement(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="mdr-mini-btn"
                  title="全部替换"
                  disabled={groups.length === 0 || replacing}
                  onClick={() => setPendingReplaceGroups(groups)}
                >
                  <ReplaceAll size={14} />
                </button>
              </div>
            )}

            <div className="mdr-search-toolbar-meta">
              <button
                type="button"
                className={`mdr-filter-toggle ${showFilters ? "is-active" : ""}`}
                onClick={toggleShowFilters}
              >
                <Filter size={12} />
                <span>文件过滤</span>
              </button>
              <button
                type="button"
                className="mdr-filter-toggle"
                onClick={() => void runSearch()}
                disabled={searching}
              >
                <Search size={12} />
                <span>{searching ? "搜索中..." : "刷新"}</span>
              </button>
            </div>

            {showFilters && (
              <div className="mdr-search-filters">
                <input
                  type="text"
                  className="mdr-search-filter-input"
                  placeholder="包含文件（如 *.md, Docs/**）"
                  value={includeGlob}
                  onChange={(e) => setIncludeGlob(e.target.value)}
                />
                <input
                  type="text"
                  className="mdr-search-filter-input"
                  placeholder="排除文件（如 *.lock, dist/**）"
                  value={excludeGlob}
                  onChange={(e) => setExcludeGlob(e.target.value)}
                />
              </div>
            )}
          </div>

          {error && <div className="mdr-inline-error">{error}</div>}
          {statusMessage && (
            <div className="mdr-search-status-ok">{statusMessage}</div>
          )}

          {query && !error && (
            <div className="mdr-search-summary">
              <span>
                {totalFiles} 个文件共 {totalMatches} 处结果
                {truncated ? "（已达上限截断）" : ""}
              </span>
              {elapsedMs !== null && <span>{elapsedMs} ms</span>}
            </div>
          )}

          <div className="mdr-search-results">
            {groups.map((group) => {
              const collapsed = Boolean(collapsedFiles[group.normalizedKey]);
              return (
                <div key={group.normalizedKey} className="mdr-search-group">
                  <div
                    className="mdr-search-file-row"
                    title={group.relativePath}
                    onClick={() => toggleFileCollapsed(group.normalizedKey)}
                  >
                    <span className="mdr-tree-chevron">
                      {collapsed ? (
                        <ChevronRight size={13} />
                      ) : (
                        <ChevronDown size={13} />
                      )}
                    </span>
                    <FileText size={13} className="mdr-tree-icon" />
                    <span className="mdr-search-file-name">
                      {group.fileName}
                    </span>
                    <span className="mdr-search-file-rel">
                      {group.relativePath}
                    </span>
                    <span className="mdr-search-badge">
                      {group.matches.length}
                    </span>
                    {showReplace && (
                      <button
                        type="button"
                        className="mdr-mini-btn"
                        title={`替换此文件中的 ${group.matches.length} 处匹配`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingReplaceGroups([group]);
                        }}
                      >
                        <Replace size={12} />
                      </button>
                    )}
                  </div>

                  {!collapsed && (
                    <div className="mdr-search-match-list">
                      {group.matches.map((m, idx) => (
                        <button
                          key={`${group.normalizedKey}-${m.lineNumber}-${m.matchStart}-${idx}`}
                          type="button"
                          className="mdr-search-match-row"
                          onClick={() =>
                            void jumpToFileLine(group.path, m.lineNumber)
                          }
                        >
                          <span className="mdr-search-line-num">
                            {m.lineNumber}
                          </span>
                          <span className="mdr-search-line-text">
                            {renderHighlightedLine(
                              m.lineText,
                              m.matchStart,
                              m.matchEnd
                            )}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingReplaceGroups)}
        title="确认批量替换"
        message={
          pendingReplaceGroups
            ? `确定将 ${pendingReplaceGroups.length} 个文件中的 ${pendingMatchCount} 处「${query}」替换为「${replacement}」吗？（已打开的未保存标签将同步更新至内存缓冲区，不会覆盖您的未保存修改）`
            : ""
        }
        confirmLabel="执行替换"
        onConfirm={() => {
          const targets = pendingReplaceGroups;
          setPendingReplaceGroups(null);
          if (targets) void replaceInFiles(targets);
        }}
        onCancel={() => setPendingReplaceGroups(null)}
      />
    </div>
  );
}
