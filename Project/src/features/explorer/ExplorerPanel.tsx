import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FileCode2,
  FilePlus2,
  FileText,
  Folder,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  ListTree,
  Pencil,
  RefreshCw,
  Star,
  Plus,
  ChevronsDownUp,
  Trash2,
  X,
} from "lucide-react";
import { useMenuPosition } from "../../core/layout/useMenuPosition";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { SCROLL_TO_HEADING_EVENT } from "../../components/MarkdownReaderView";
import { ResizablePaneStack } from "../../components/ResizablePaneStack";
import { useI18n } from "../../core/i18n";
import {
  type DirEntryItem,
  openNewWindow,
  pickWorkspaceFolder,
  revealInFileManager,
} from "../../core/platform/ipc";
import { getGroupColorHex } from "../../core/tabs/groupColorAllocator";
import { useSettingsStore } from "../../stores/settingsStore";
import {
  getTabDisplayTitle,
  type TabItem,
  useTabStore,
} from "../../stores/tabStore";
import { useWorkspaceStore } from "../../stores/workspaceStore";

interface ExplorerPanelProps {
  onRequestCloseTab: (tab: TabItem) => void;
}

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

export function ExplorerPanel({ onRequestCloseTab }: ExplorerPanelProps) {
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
    refreshDirectory,
    setSelectedPath,
    createFile,
    createFolder,
    renameEntry,
    deleteEntry,
    clearError,
  } = useWorkspaceStore();

  const {
    tabs,
    groups,
    activeTabId,
    openFileTab,
    setActiveTab,
    renameOpenFilePath,
    toggleGroupCollapsed,
    autoGroupTabsByProject,
  } = useTabStore();

  const appearance = useSettingsStore((s) => s.appliedTheme.appearance);

  const t = messages.explorer;
  const [openEditorsExpanded, setOpenEditorsExpanded] = useState(true);
  const [workspaceExpanded, setWorkspaceExpanded] = useState(true);
  const [outlineExpanded, setOutlineExpanded] = useState(true);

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
    () => tabs.find((t) => t.id === activeTabId) ?? null,
    [tabs, activeTabId]
  );

  const minTocLevel = useMemo(() => {
    if (!activeTab || activeTab.toc.length === 0) return 1;
    return Math.min(...activeTab.toc.map((item) => item.level));
  }, [activeTab]);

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

    if (folders.some(f => f.path === selectedPath)) return selectedPath;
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
    setWorkspaceExpanded(true);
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

  const jumpToHeading = (headingId: string) => {
    if (!activeTab) return;
    window.dispatchEvent(
      new CustomEvent(SCROLL_TO_HEADING_EVENT, {
        detail: { tabId: activeTab.id, headingId },
      })
    );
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

  useMenuPosition(menuRef, contextMenu);

  return (
    <div className="mdr-explorer">
      <ResizablePaneStack
        panelId="explorer-v2"
        panes={[
          {
            id: "open-editors",
            title: `${messages.explorer.openEditors} (${tabs.length})`,
            defaultWeight: 0.75,
            minHeight: 76,
            expanded: openEditorsExpanded,
            onExpandedChange: setOpenEditorsExpanded,
            headerActions:
              tabs.length > 0 ? (
                <button
                  type="button"
                  className="mdr-mini-btn"
                  title="一键按工程目录分组（仅未分组标签）"
                  onClick={() => void autoGroupTabsByProject("ungrouped-only")}
                >
                  <FolderKanban size={13} />
                </button>
              ) : undefined,
            bodyClassName: "mdr-open-editors-body",
            renderBody: () =>
              tabs.length === 0 ? (
                <p className="mdr-empty-note">暂无已打开文档</p>
              ) : (
                (() => {
                  const groupMap = new Map(groups.map((g) => [g.id, g]));
                  const renderedGroups = new Set<string>();
                  const nodes: ReactNode[] = [];

                  const renderEditorRow = (tab: TabItem, indentPx: number) => {
                    const displayTitle = getTabDisplayTitle(tab);
                    const tooltip = tab.customTitle
                      ? `${displayTitle}（原文件名：${tab.title}）${
                          tab.filePath ? `\n${tab.filePath}` : ""
                        }`
                      : tab.filePath ?? tab.title;
                    return (
                      <div
                        key={tab.id}
                        className={`mdr-tree-row ${
                          tab.id === activeTabId ? "is-selected" : ""
                        }`}
                        style={{ paddingLeft: `${indentPx}px` }}
                        title={tooltip}
                        onClick={() => setActiveTab(tab.id)}
                      >
                        <FileText size={13} className="mdr-tree-icon" />
                        <span
                          className={`mdr-tree-label ${
                            tab.customTitle ? "is-custom-title" : ""
                          }`}
                        >
                          {displayTitle}
                        </span>
                        {tab.isDirty && <span className="mdr-tab-dirty">●</span>}
                        <button
                          type="button"
                          className="mdr-row-close-btn"
                          title={messages.common.close}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRequestCloseTab(tab);
                          }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    );
                  };

                  for (const tab of tabs) {
                    const grp = tab.groupId ? groupMap.get(tab.groupId) : undefined;
                    if (grp) {
                      if (renderedGroups.has(grp.id)) continue;
                      renderedGroups.add(grp.id);
                      const members = tabs.filter((t) => t.groupId === grp.id);
                      const colorHex = getGroupColorHex(grp.color, appearance);
                      const hasDirty = members.some((t) => t.isDirty);
                      nodes.push(
                        <div key={`grp-${grp.id}`} className="mdr-explorer-tab-group">
                          <div
                            className="mdr-tree-row mdr-explorer-group-row"
                            style={{ paddingLeft: "8px" }}
                            title={
                              grp.projectRoot
                                ? `${grp.name}\n${grp.projectRoot}`
                                : grp.name
                            }
                            onClick={() => toggleGroupCollapsed(grp.id)}
                          >
                            <span className="mdr-tree-chevron">
                              {grp.collapsed ? (
                                <ChevronRight size={12} />
                              ) : (
                                <ChevronDown size={12} />
                              )}
                            </span>
                            <span
                              className="mdr-group-dot"
                              style={{ backgroundColor: colorHex }}
                            />
                            <span className="mdr-tree-label mdr-explorer-group-name">
                              {grp.name}
                            </span>
                            <span className="mdr-group-count">{members.length}</span>
                            {grp.collapsed && hasDirty && (
                              <span className="mdr-tab-dirty">●</span>
                            )}
                          </div>
                          {!grp.collapsed &&
                            members.map((m) => renderEditorRow(m, 24))}
                        </div>
                      );
                    } else {
                      nodes.push(renderEditorRow(tab, 10));
                    }
                  }
                  return nodes;
                })()
              ),
          },
          {
            id: "workspace-tree",
            title: (
              <span className="mdr-truncate" title={rootPath ?? undefined}>
                {t.workspaceTree} ({folders.length})
              </span>
            ),
            defaultWeight: 1.85,
            minHeight: 110,
            expanded: workspaceExpanded,
            onExpandedChange: setWorkspaceExpanded,
            headerActions: (
              <>
                <button className="mdr-mini-btn mdr-ws-add" title={t.addFolder}
                  onClick={() => { setWorkspaceExpanded(true); void handleAddFolderDialog(); }}>
                  <Plus size={14} />{t.addRoot}
                </button>
                <button className="mdr-mini-btn" title={messages.common.refresh}
                  onClick={() => void refreshDirectory()}><RefreshCw size={13} /></button>
                <button className="mdr-mini-btn" title={t.collapse}
                  onClick={() => useWorkspaceStore.setState({ expandedDirs: {}, selectedPath: null })}>
                  <ChevronsDownUp size={13} />
                </button>
              </>
            ),
            bodyClassName: "mdr-tree-scroll",
            renderBody: () => (
              <>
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
                    <p className="mdr-panel-hint">
                      {messages.explorer.noWorkspaceOpen}
                    </p>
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
                      return (
                        <div key={folder.id} className="mdr-multiroot-folder">
                          <div
                            ref={selectedPath === folder.path ? selectedRoot : undefined}
                            className={"mdr-tree-row mdr-multiroot-header" + (selectedPath === folder.path ? " is-selected" : "")}
                            tabIndex={0}
                            onKeyDown={e => {
                              if (e.target !== e.currentTarget) return;
                              if (e.key === "Enter") void toggleDirExpanded(folder.path);
                              if (e.key === "Insert") startCreate(e.shiftKey ? "create-folder" : "create-file", folder.path);
                            }}
                            onContextMenu={e => {
                              e.preventDefault();
                              setSelectedPath(folder.path);
                              setContextMenu({
                                root: true, x: e.clientX, y: e.clientY, parentDir: folder.path,
                                entry: { ...folder, normalizedKey: folder.id, isDir: true, isMarkdown: false, extension: null },
                              });
                            }}
                            title={folder.path}
                            onClick={() => { setSelectedPath(folder.path); void toggleDirExpanded(folder.path); }}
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
                              <button className="mdr-mini-btn" title={t.newFolder}
                                onClick={() => startCreate("create-folder", folder.path)}><FolderPlus size={13} /></button>
                              <button className="mdr-mini-btn" title={isFolderSaved(folder.path) ? t.saved : t.favorite}
                                disabled={isFolderSaved(folder.path)} onClick={() => saveWorkspaceFolder(folder.path)}>
                                <Star size={13} fill={isFolderSaved(folder.path) ? "currentColor" : "none"} />
                              </button>
                              <button className="mdr-mini-btn" title={messages.common.refresh}
                                onClick={() => void refreshDirectory(folder.path)}><RefreshCw size={13} /></button>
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
                    <button className="mdr-ws-another" title={t.addFolder} onClick={() => void handleAddFolderDialog()}>
                      <Plus size={14} />{t.another}
                    </button>
                  </div>
                )}
              </>
            ),
          },
          {
            id: "outline",
            title: messages.explorer.outline,
            icon: <ListTree size={13} />,
            defaultWeight: 0.9,
            minHeight: 76,
            expanded: outlineExpanded,
            onExpandedChange: setOutlineExpanded,
            bodyClassName: "mdr-outline-body",
            renderBody: () =>
              !activeTab || activeTab.kind !== "markdown" ? (
                <p className="mdr-empty-note">打开 Markdown 文档后显示标题大纲</p>
              ) : activeTab.toc.length === 0 ? (
                <p className="mdr-empty-note">当前文档暂无标题</p>
              ) : (
                activeTab.toc.map((item) => {
                  const isCurrent = activeTab.activeHeadingId === item.id;
                  const indent = Math.max(0, item.level - minTocLevel) * 12;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`mdr-outline-item ${isCurrent ? "is-active" : ""}`}
                      style={{ paddingLeft: `${10 + indent}px` }}
                      title={item.text}
                      onClick={() => jumpToHeading(item.id)}
                    >
                      <span className="mdr-outline-level">H{item.level}</span>
                      <span className="mdr-tree-label">{item.text}</span>
                    </button>
                  );
                })
              ),
          },
        ]}
      />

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

          {contextMenu.root ? <div className="mdr-root-menu" onClick={() => setContextMenu(null)}>
            <button className="mdr-context-item" disabled={isFolderSaved(contextMenu.entry.path)}
              onClick={() => saveWorkspaceFolder(contextMenu.entry.path)}>
              <Star size={13} />{isFolderSaved(contextMenu.entry.path) ? t.saved : t.favorite}
            </button>
            <button className="mdr-context-item" onClick={() => void revealInFileManager(contextMenu.entry.path)}>
              <FolderOpen size={13} />{messages.titlebar.revealInExplorer}
            </button>
            <button className="mdr-context-item" onClick={() => void openNewWindow({ folderPath: contextMenu.entry.path })}>
              <ExternalLink size={13} />{t.openNewWindow}
            </button>
            <button className="mdr-context-item" onClick={() => removeFolderFromWorkspace(contextMenu.entry.path)}>
              <X size={13} />{t.removeFolder}
            </button>
          </div> : <>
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
          </>}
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
