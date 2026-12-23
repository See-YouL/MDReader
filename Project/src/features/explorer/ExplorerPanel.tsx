import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  ExternalLink,
  FileCode2,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useMenuPosition } from "../../core/layout/useMenuPosition";
import { isSubtreeCollapsed } from "../../core/layout/treeCollapse";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { useI18n } from "../../core/i18n";
import {
  type DirEntryItem,
  openNewWindow,
  pickWorkspaceFolder,
  revealInFileManager,
} from "../../core/platform/ipc";
import { useTabStore } from "../../stores/tabStore";
import { useWorkspaceStore } from "../../stores/workspaceStore";

interface InlineActionState {
  mode: "create-file" | "create-folder" | "rename";
  parentDir: string;
  targetEntry?: DirEntryItem;
  draftName: string;
}

interface TreeContextMenuState {
  root?: boolean;
  entry: DirEntryItem;
  parentDir: string;
  x: number;
  y: number;
}

export function ExplorerPanel() {
  const { messages } = useI18n();
  const {
    folders,
    rootPath,
    saveWorkspaceFolder,
    isFolderSaved,
    entriesByDir,
    expandedDirs,
    selectedPath,
    error: workspaceError,
    openWorkspace,
    addFolderToWorkspace,
    removeFolderFromWorkspace,
    toggleDirExpanded,
    collapseWorkspaceSubtree,
    expandWorkspaceTopLevel,
    collapseAllWorkspaces,
    refreshDirectory,
    setSelectedPath,
    createFile,
    createFolder,
    renameEntry,
    deleteEntry,
    clearError,
  } = useWorkspaceStore();

  const { tabs, activeTabId, openFileTab, renameOpenFilePath } = useTabStore();

  const t = messages.explorer;

  const [inlineAction, setInlineAction] = useState<InlineActionState | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<TreeContextMenuState | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    entry: DirEntryItem;
    parentDir: string;
  } | null>(null);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeTab = useMemo(
    () => tabs.find((item) => item.id === activeTabId) ?? null,
    [tabs, activeTabId]
  );

  useEffect(() => {
    if (inlineAction) {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [inlineAction]);

  useEffect(() => {
    if (!contextMenu) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [contextMenu]);

  const handleOpenFolderDialog = async () => {
    const selected = await pickWorkspaceFolder();
    if (selected) {
      await openWorkspace(selected);
    }
  };

  const handleAddFolderDialog = async () => {
    const selected = await pickWorkspaceFolder();
    if (selected) {
      await addFolderToWorkspace(selected);
    }
  };

  const getCreationParentDir = (): string | null => {
    if (!rootPath) return null;
    if (!selectedPath) return rootPath;

    if (folders.some((f) => f.path === selectedPath)) return selectedPath;
    for (const [dir, entries] of Object.entries(entriesByDir)) {
      const match = entries.find((e) => e.path === selectedPath);
      if (match) {
        return match.isDir ? match.path : dir;
      }
    }
    return rootPath;
  };

  const startCreate = (mode: "create-file" | "create-folder", parentDir?: string) => {
    const targetParent = parentDir ?? getCreationParentDir();
    if (!targetParent) return;
    setInlineError(null);
    if (!expandedDirs[targetParent]) void toggleDirExpanded(targetParent);
    setInlineAction({
      mode,
      parentDir: targetParent,
      draftName: mode === "create-file" ? "新文档.md" : "新建文件夹",
    });
  };

  const startRename = (entry: DirEntryItem, parentDir: string) => {
    setInlineError(null);
    setInlineAction({
      mode: "rename",
      parentDir,
      targetEntry: entry,
      draftName: entry.name,
    });
  };

  const submitInlineAction = async () => {
    if (!inlineAction) return;
    const trimmed = inlineAction.draftName.trim();
    if (!trimmed) {
      setInlineAction(null);
      return;
    }

    try {
      setInlineError(null);
      if (inlineAction.mode === "create-file") {
        const created = await createFile(inlineAction.parentDir, trimmed);
        setInlineAction(null);
        await openFileTab(created.path);
      } else if (inlineAction.mode === "create-folder") {
        await createFolder(inlineAction.parentDir, trimmed);
        setInlineAction(null);
      } else if (inlineAction.mode === "rename" && inlineAction.targetEntry) {
        const oldKey = inlineAction.targetEntry.normalizedKey;
        const renamed = await renameEntry(
          inlineAction.targetEntry,
          inlineAction.parentDir,
          trimmed
        );
        if (!renamed.isDir) {
          renameOpenFilePath(oldKey, renamed.path, renamed.normalizedKey, renamed.name);
        }
        setInlineAction(null);
      }
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : String(err));
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteEntry(pendingDelete.entry, pendingDelete.parentDir);
    } finally {
      setPendingDelete(null);
    }
  };

  const renderInlineInput = (depth: number) => {
    if (!inlineAction) return null;
    return (
      <div
        className="mdr-tree-inline-row"
        style={{ paddingLeft: `${10 + depth * 14}px` }}
      >
        <input
          ref={inputRef}
          type="text"
          className="mdr-tree-input"
          value={inlineAction.draftName}
          onChange={(e) =>
            setInlineAction({ ...inlineAction, draftName: e.target.value })
          }
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void submitInlineAction();
            } else if (e.key === "Escape") {
              e.preventDefault();
              setInlineAction(null);
              setInlineError(null);
            }
          }}
          onBlur={() => {
            void submitInlineAction();
          }}
        />
      </div>
    );
  };

  const renderDirectory = (dirPath: string, depth: number) => {
    const entries = entriesByDir[dirPath] ?? [];
    const showCreateHere =
      inlineAction &&
      (inlineAction.mode === "create-file" ||
        inlineAction.mode === "create-folder") &&
      inlineAction.parentDir === dirPath;

    return (
      <>
        {showCreateHere && renderInlineInput(depth)}
        {entries.map((entry) => {
          const isExpanded = Boolean(expandedDirs[entry.path]);
          const isSelected = selectedPath === entry.path;
          const isRenamingThis =
            inlineAction?.mode === "rename" &&
            inlineAction.targetEntry?.path === entry.path;
          const isOpenedActive =
            activeTab?.kind === "markdown" &&
            activeTab.normalizedKey === entry.normalizedKey;

          if (isRenamingThis) {
            return <div key={entry.path}>{renderInlineInput(depth)}</div>;
          }

          return (
            <div key={entry.path}>
              <div
                className={`mdr-tree-row ${
                  isSelected || isOpenedActive ? "is-selected" : ""
                } ${entry.isMarkdown ? "is-markdown" : ""}`}
                style={{ paddingLeft: `${8 + depth * 14}px` }}
                title={entry.path}
                onClick={() => {
                  setSelectedPath(entry.path);
                  if (entry.isDir) {
                    void toggleDirExpanded(entry.path);
                  } else {
                    void openFileTab(entry.path);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setSelectedPath(entry.path);
                  setContextMenu({
                    entry,
                    parentDir: dirPath,
                    x: e.clientX,
                    y: e.clientY,
                  });
                }}
              >
                <span className="mdr-tree-chevron">
                  {entry.isDir ? (
                    isExpanded ? (
                      <ChevronDown size={13} />
                    ) : (
                      <ChevronRight size={13} />
                    )
                  ) : null}
                </span>
                <span className="mdr-tree-icon">
                  {entry.isDir ? (
                    isExpanded ? (
                      <FolderOpen size={14} />
                    ) : (
                      <Folder size={14} />
                    )
                  ) : entry.isMarkdown ? (
                    <FileText size={14} />
                  ) : (
                    <FileCode2 size={14} />
                  )}
                </span>
                <span className="mdr-tree-label">{entry.name}</span>
              </div>

              {entry.isDir && isExpanded && renderDirectory(entry.path, depth + 1)}
            </div>
          );
        })}
      </>
    );
  };

  const selectedRoot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    selectedRoot.current?.scrollIntoView({ block: "nearest" });
  }, [selectedPath, folders]);

  // Root rows by path, so collapsing a subtree can bring its root row back into
  // view instead of leaving the panel scrolled past the (now shorter) tree.
  const rootRowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const rootScrollRequest = useRef<string | null>(null);
  const collapseWorkspaceRow = (folderPath: string) => {
    rootScrollRequest.current = folderPath;
    collapseWorkspaceSubtree(folderPath);
    if (selectedPath !== folderPath) setSelectedPath(folderPath);
  };
  useEffect(() => {
    const target = rootScrollRequest.current;
    if (!target) return;
    rootScrollRequest.current = null;
    rootRowRefs.current[target]?.scrollIntoView({ block: "nearest" });
  }, [expandedDirs]);

  useMenuPosition(menuRef, contextMenu);

  return (
    <div className="mdr-explorer mdr-standalone-panel">
      <div className="mdr-standalone-panel-bar">
        <span className="mdr-standalone-panel-count mdr-truncate" title={rootPath ?? undefined}>
          {t.workspaceTree} ({folders.length})
        </span>
        <div className="mdr-accordion-actions">
          <button
            type="button"
            className="mdr-mini-btn mdr-ws-add"
            title={t.addFolder}
            onClick={() => void handleAddFolderDialog()}
          >
            <Plus size={14} />
            {t.addRoot}
          </button>
          <button
            type="button"
            className="mdr-mini-btn"
            title={messages.common.refresh}
            onClick={() => void refreshDirectory()}
          >
            <RefreshCw size={13} />
          </button>
          <button
            type="button"
            className="mdr-mini-btn"
            title={`${t.collapse} — ${t.collapseAllHint}`}
            aria-label={`${t.collapse} — ${t.collapseAllHint}`}
            onClick={() => collapseAllWorkspaces()}
          >
            <ChevronsDownUp size={13} />
          </button>
        </div>
      </div>

      <div className="mdr-standalone-panel-body mdr-tree-scroll">
        {(workspaceError || inlineError) && (
          <div className="mdr-inline-error">
            <span>{inlineError ?? workspaceError}</span>
            <button
              type="button"
              className="mdr-mini-btn"
              onClick={() => {
                setInlineError(null);
                clearError();
              }}
            >
              <X size={12} />
            </button>
          </div>
        )}

        {folders.length === 0 ? (
          <div className="mdr-empty-workspace">
            <p className="mdr-panel-hint">{messages.explorer.noWorkspaceOpen}</p>
            <button
              type="button"
              className="mdr-btn-primary"
              onClick={() => void handleOpenFolderDialog()}
            >
              <FolderOpen size={14} />
              <span>{messages.explorer.openFolderBtn}</span>
            </button>
          </div>
        ) : (
          <div className="mdr-multiroot-list">
            {folders.map((folder) => {
              const isExpanded = Boolean(expandedDirs[folder.path]);
              const subtreeCollapsed = isSubtreeCollapsed(
                folder.path,
                expandedDirs
              );
              const foldLabel = subtreeCollapsed
                ? `${t.expandWorkspace}：${folder.name}`
                : `${t.collapseWorkspace}：${folder.name}`;
              return (
                <div key={folder.id} className="mdr-multiroot-folder">
                  <div
                    ref={(node) => {
                      rootRowRefs.current[folder.path] = node;
                      if (selectedPath === folder.path) {
                        selectedRoot.current = node;
                      }
                    }}
                    className={
                      "mdr-tree-row mdr-multiroot-header" +
                      (subtreeCollapsed ? " is-folded" : "") +
                      (selectedPath === folder.path ? " is-selected" : "")
                    }
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter") void toggleDirExpanded(folder.path);
                      if (e.key === "Insert")
                        startCreate(
                          e.shiftKey ? "create-folder" : "create-file",
                          folder.path
                        );
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setSelectedPath(folder.path);
                      setContextMenu({
                        root: true,
                        x: e.clientX,
                        y: e.clientY,
                        parentDir: folder.path,
                        entry: {
                          ...folder,
                          normalizedKey: folder.id,
                          isDir: true,
                          isMarkdown: false,
                          extension: null,
                        },
                      });
                    }}
                    title={folder.path}
                    onClick={() => {
                      setSelectedPath(folder.path);
                      void toggleDirExpanded(folder.path);
                    }}
                  >
                    <span className="mdr-tree-chevron">
                      {isExpanded ? (
                        <ChevronDown size={13} />
                      ) : (
                        <ChevronRight size={13} />
                      )}
                    </span>
                    <FolderOpen size={13} className="mdr-tree-icon" />
                    <span className="mdr-tree-label mdr-multiroot-name">
                      {folder.name}
                    </span>
                    <button
                      type="button"
                      className={`mdr-mini-btn mdr-multiroot-fold${
                        subtreeCollapsed ? " is-folded" : ""
                      }`}
                      title={foldLabel}
                      aria-label={foldLabel}
                      aria-expanded={!subtreeCollapsed}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (subtreeCollapsed) {
                          void expandWorkspaceTopLevel(folder.path);
                        } else {
                          collapseWorkspaceRow(folder.path);
                        }
                      }}
                    >
                      {subtreeCollapsed ? (
                        <ChevronsUpDown size={13} />
                      ) : (
                        <ChevronsDownUp size={13} />
                      )}
                    </button>
                    <div
                      className="mdr-multiroot-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="mdr-mini-btn"
                        title={t.newFile}
                        onClick={() => startCreate("create-file", folder.path)}
                      >
                        <FilePlus2 size={13} />
                      </button>
                      <button
                        type="button"
                        className="mdr-mini-btn"
                        title={t.newFolder}
                        onClick={() => startCreate("create-folder", folder.path)}
                      >
                        <FolderPlus size={13} />
                      </button>
                      <button
                        type="button"
                        className="mdr-mini-btn"
                        title={isFolderSaved(folder.path) ? t.saved : t.favorite}
                        disabled={isFolderSaved(folder.path)}
                        onClick={() => saveWorkspaceFolder(folder.path)}
                      >
                        <Star
                          size={13}
                          fill={isFolderSaved(folder.path) ? "currentColor" : "none"}
                        />
                      </button>
                      <button
                        type="button"
                        className="mdr-mini-btn"
                        title={messages.common.refresh}
                        onClick={() => void refreshDirectory(folder.path)}
                      >
                        <RefreshCw size={13} />
                      </button>
                      <button
                        type="button"
                        className="mdr-mini-btn"
                        title={messages.explorer.removeFolder}
                        onClick={() => removeFolderFromWorkspace(folder.path)}
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </div>
                  {isExpanded && renderDirectory(folder.path, 1)}
                </div>
              );
            })}
            <button
              type="button"
              className="mdr-ws-another"
              title={t.addFolder}
              onClick={() => void handleAddFolderDialog()}
            >
              <Plus size={14} />
              {t.another}
            </button>
          </div>
        )}
      </div>

      {/* Tree Context Menu */}
      {contextMenu && (
        <div
          ref={menuRef}
          className="mdr-context-menu"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          role="menu"
        >
          {contextMenu.entry.isDir && (
            <>
              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => {
                  const dir = contextMenu.entry.path;
                  setContextMenu(null);
                  startCreate("create-file", dir);
                }}
              >
                <FilePlus2 size={13} />
                <span>{t.newFile}</span>
              </button>
              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => {
                  const dir = contextMenu.entry.path;
                  setContextMenu(null);
                  startCreate("create-folder", dir);
                }}
              >
                <FolderPlus size={13} />
                <span>{t.newFolder}</span>
              </button>
              <div className="mdr-context-sep" />
            </>
          )}

          {contextMenu.root ? (
            <div className="mdr-root-menu" onClick={() => setContextMenu(null)}>
              <button
                type="button"
                className="mdr-context-item"
                disabled={isFolderSaved(contextMenu.entry.path)}
                onClick={() => saveWorkspaceFolder(contextMenu.entry.path)}
              >
                <Star size={13} />
                {isFolderSaved(contextMenu.entry.path) ? t.saved : t.favorite}
              </button>
              <button
                type="button"
                className="mdr-context-item"
                onClick={() => void revealInFileManager(contextMenu.entry.path)}
              >
                <FolderOpen size={13} />
                {messages.titlebar.revealInExplorer}
              </button>
              <button
                type="button"
                className="mdr-context-item"
                onClick={() =>
                  void openNewWindow({ folderPath: contextMenu.entry.path })
                }
              >
                <ExternalLink size={13} />
                {t.openNewWindow}
              </button>
              <button
                type="button"
                className="mdr-context-item"
                onClick={() => removeFolderFromWorkspace(contextMenu.entry.path)}
              >
                <X size={13} />
                {t.removeFolder}
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => {
                  const { entry, parentDir } = contextMenu;
                  setContextMenu(null);
                  startRename(entry, parentDir);
                }}
              >
                <Pencil size={13} />
                <span>重命名</span>
              </button>

              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => {
                  const p = contextMenu.entry.path;
                  setContextMenu(null);
                  void navigator.clipboard?.writeText(p);
                }}
              >
                <Copy size={13} />
                <span>复制路径</span>
              </button>

              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => {
                  const p = contextMenu.entry.path;
                  setContextMenu(null);
                  void revealInFileManager(p);
                }}
              >
                <FolderOpen size={13} />
                <span>在资源管理器中显示</span>
              </button>

              <div className="mdr-context-sep" />
              <button
                type="button"
                className="mdr-context-item is-danger"
                role="menuitem"
                onClick={() => {
                  const target = {
                    entry: contextMenu.entry,
                    parentDir: contextMenu.parentDir,
                  };
                  setContextMenu(null);
                  setPendingDelete(target);
                }}
              >
                <Trash2 size={13} />
                <span>删除（移入回收站）</span>
              </button>
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="移入回收站"
        message={
          pendingDelete
            ? `确定要将「${pendingDelete.entry.name}」移入系统回收站吗？`
            : ""
        }
        confirmLabel="移入回收站"
        danger
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
