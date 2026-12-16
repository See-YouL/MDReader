import { useEffect, useMemo, useRef, useState } from "react";
import {
  Blocks,
  ChevronDown,
  ChevronRight,
  FilePlus2,
  FileText,
  FolderKanban,
  FolderOpen,
  GitCompare,
  PanelLeftOpen,
  Settings,
  Shuffle,
  X,
} from "lucide-react";
import { revealInFileManager } from "../core/platform/ipc";
import {
  getGroupColorHex,
  TAB_GROUP_COLORS,
  type TabGroupColor,
} from "../core/tabs/groupColorAllocator";
import {
  getTabDisplayTitle,
  type TabGroup,
  type TabItem,
} from "../stores/tabStore";

interface TabBarProps {
  tabs: TabItem[];
  groups: TabGroup[];
  activeTabId: string | null;
  appearance: "light" | "dark";
  sidebarVisible: boolean;
  onSelectTab: (tabId: string) => void;
  onRequestCloseTab: (tab: TabItem) => void;
  onCloseOtherTabs: (tabId: string) => void;
  onCloseTabsToRight: (tabId: string) => void;
  onOpenFileDialog: () => void;
  onCreateUntitled: (targetGroupId?: string | null) => void;
  onShowSidebar: () => void;
  onRenameTabDisplayTitle: (tabId: string, customTitle: string | null) => void;
  onResetTabDisplayTitle: (tabId: string) => void;
  onCreateGroupWithTab: (tabId: string, name: string) => TabGroup;
  onRenameGroup: (groupId: string, nextName: string) => void;
  onSetGroupColor: (groupId: string, color: TabGroupColor) => void;
  onRandomizeGroupColor: (groupId: string) => void;
  onToggleGroupCollapsed: (groupId: string) => void;
  onSetAllGroupsCollapsed: (collapsed: boolean) => void;
  onAssignTabToGroup: (tabId: string, groupId: string | null) => void;
  onUngroupTabs: (groupId: string) => void;
  onUngroupAllTabs: () => void;
  onRequestCloseGroupTabs: (group: TabGroup) => void;
  onMoveTab: (tabId: string, targetIndex: number, targetGroupId: string | null) => void;
  onMoveGroup: (sourceGroupId: string, targetGroupId: string) => void;
  onAutoGroup: (mode: "ungrouped-only" | "reset-all") => void;
  onOpenGroupRulesSettings: () => void;
}

type ContextMenuState =
  | { kind: "tab"; tab: TabItem; x: number; y: number }
  | { kind: "group"; group: TabGroup; x: number; y: number };

type InlineEditState =
  | { kind: "tab"; tabId: string; draft: string }
  | { kind: "group"; groupId: string; draft: string };

type RenderSegment =
  | { kind: "group"; group: TabGroup; tabs: TabItem[] }
  | { kind: "tab"; tab: TabItem };

export function TabBar({
  tabs,
  groups,
  activeTabId,
  appearance,
  sidebarVisible,
  onSelectTab,
  onRequestCloseTab,
  onCloseOtherTabs,
  onCloseTabsToRight,
  onOpenFileDialog,
  onCreateUntitled,
  onShowSidebar,
  onRenameTabDisplayTitle,
  onResetTabDisplayTitle,
  onCreateGroupWithTab,
  onRenameGroup,
  onSetGroupColor,
  onRandomizeGroupColor,
  onToggleGroupCollapsed,
  onSetAllGroupsCollapsed,
  onAssignTabToGroup,
  onUngroupTabs,
  onUngroupAllTabs,
  onRequestCloseGroupTabs,
  onMoveTab,
  onMoveGroup,
  onAutoGroup,
  onOpenGroupRulesSettings,
}: TabBarProps) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [groupMenuOpen, setGroupMenuOpen] = useState(false);
  const [inlineEdit, setInlineEdit] = useState<InlineEditState | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const inlineInputRef = useRef<HTMLInputElement | null>(null);

  const groupMap = useMemo(() => {
    const map = new Map<string, TabGroup>();
    for (const g of groups) map.set(g.id, g);
    return map;
  }, [groups]);

  const segments = useMemo<RenderSegment[]>(() => {
    const result: RenderSegment[] = [];
    let currentGroupSeg: { kind: "group"; group: TabGroup; tabs: TabItem[] } | null = null;

    for (const tab of tabs) {
      const grp = tab.groupId ? groupMap.get(tab.groupId) ?? null : null;
      if (grp) {
        if (currentGroupSeg && currentGroupSeg.group.id === grp.id) {
          currentGroupSeg.tabs.push(tab);
        } else {
          currentGroupSeg = { kind: "group", group: grp, tabs: [tab] };
          result.push(currentGroupSeg);
        }
      } else {
        currentGroupSeg = null;
        result.push({ kind: "tab", tab });
      }
    }
    return result;
  }, [tabs, groupMap]);

  useEffect(() => {
    if (!contextMenu && !groupMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (contextMenu && menuRef.current && !menuRef.current.contains(target)) {
        setContextMenu(null);
      }
      if (groupMenuOpen && dropdownRef.current && !dropdownRef.current.contains(target)) {
        setGroupMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        setGroupMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [contextMenu, groupMenuOpen]);

  useEffect(() => {
    if (inlineEdit && inlineInputRef.current) {
      inlineInputRef.current.focus();
      inlineInputRef.current.select();
    }
  }, [inlineEdit]);

  const commitInlineEdit = () => {
    if (!inlineEdit) return;
    if (inlineEdit.kind === "tab") {
      onRenameTabDisplayTitle(inlineEdit.tabId, inlineEdit.draft);
    } else {
      onRenameGroup(inlineEdit.groupId, inlineEdit.draft);
    }
    setInlineEdit(null);
  };

  const handleCopyPath = async (filePath: string) => {
    try {
      await navigator.clipboard.writeText(filePath);
    } catch {
      // Clipboard may be unavailable in non-focused states
    }
    setContextMenu(null);
  };

  const handleCreateGroupFromTab = (tab: TabItem) => {
    const defaultName = `分组 ${groups.length + 1}`;
    const created = onCreateGroupWithTab(tab.id, defaultName);
    setContextMenu(null);
    setInlineEdit({ kind: "group", groupId: created.id, draft: created.name });
  };

  const formatTabTooltip = (tab: TabItem): string => {
    const display = getTabDisplayTitle(tab);
    const parts: string[] = [];
    if (tab.customTitle) {
      parts.push(`${display}（原文件名：${tab.title}）`);
    } else {
      parts.push(tab.title);
    }
    if (tab.filePath) {
      parts.push(tab.filePath);
    }
    return parts.join("\n");
  };

  const renderTabNode = (tab: TabItem) => {
    const isActive = tab.id === activeTabId;
    const displayTitle = getTabDisplayTitle(tab);
    const isEditingTab =
      inlineEdit?.kind === "tab" && inlineEdit.tabId === tab.id;
    const isDragOver = dragOverTarget === `tab:${tab.id}`;

    return (
      <div
        key={tab.id}
        role="tab"
        aria-selected={isActive}
        title={formatTabTooltip(tab)}
        draggable={!isEditingTab}
        className={`mdr-tab ${isActive ? "is-active" : ""} ${
          isDragOver ? "is-drag-over" : ""
        }`}
        onClick={() => onSelectTab(tab.id)}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setInlineEdit({
            kind: "tab",
            tabId: tab.id,
            draft: displayTitle,
          });
        }}
        onMouseDown={(e) => {
          if (e.button === 1) {
            e.preventDefault();
            onRequestCloseTab(tab);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setGroupMenuOpen(false);
          setContextMenu({ kind: "tab", tab, x: e.clientX, y: e.clientY });
        }}
        onDragStart={(e) => {
          e.dataTransfer.setData("application/x-mdreader-tab", tab.id);
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("application/x-mdreader-tab")) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            setDragOverTarget(`tab:${tab.id}`);
          }
        }}
        onDragLeave={() => {
          if (dragOverTarget === `tab:${tab.id}`) setDragOverTarget(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOverTarget(null);
          const draggedTabId = e.dataTransfer.getData("application/x-mdreader-tab");
          if (!draggedTabId || draggedTabId === tab.id) return;
          const targetIdx = tabs.findIndex((t) => t.id === tab.id);
          if (targetIdx !== -1) {
            onMoveTab(draggedTabId, targetIdx, tab.groupId);
          }
        }}
      >
        {tab.kind === "settings" ? (
          <Settings size={13} className="mdr-tab-icon" />
        ) : tab.kind === "diff" ? (
          <GitCompare size={13} className="mdr-tab-icon" />
        ) : tab.kind === "extension-detail" ? (
          <Blocks size={13} className="mdr-tab-icon" />
        ) : (
          <FileText size={13} className="mdr-tab-icon" />
        )}

        {isEditingTab ? (
          <input
            ref={inlineInputRef}
            type="text"
            className="mdr-tab-inline-input"
            value={inlineEdit.draft}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) =>
              setInlineEdit({ kind: "tab", tabId: tab.id, draft: e.target.value })
            }
            onBlur={commitInlineEdit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitInlineEdit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setInlineEdit(null);
              }
            }}
          />
        ) : (
          <span className={`mdr-tab-title ${tab.customTitle ? "is-custom-title" : ""}`}>
            {displayTitle}
          </span>
        )}

        {tab.isDirty && (
          <span className="mdr-tab-dirty" title="未保存更改" aria-label="未保存">
            ●
          </span>
        )}
        <button
          type="button"
          className="mdr-tab-close"
          title="关闭标签 (Ctrl+W)"
          aria-label={`关闭 ${displayTitle}`}
          onClick={(e) => {
            e.stopPropagation();
            onRequestCloseTab(tab);
          }}
        >
          <X size={13} />
        </button>
      </div>
    );
  };

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? null;

  return (
    <div className="mdr-tabbar">
      <div
        className="mdr-tabs"
        role="tablist"
        aria-label="已打开文档标签"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("application/x-mdreader-tab")) {
            e.preventDefault();
          }
        }}
        onDrop={(e) => {
          const draggedTabId = e.dataTransfer.getData("application/x-mdreader-tab");
          if (draggedTabId) {
            e.preventDefault();
            setDragOverTarget(null);
            onMoveTab(draggedTabId, tabs.length, null);
          }
        }}
      >
        {!sidebarVisible && (
          <button
            type="button"
            className="mdr-tabbar-expand-btn"
            title="展开侧边栏 (Ctrl+B)"
            aria-label="展开侧边栏"
            onClick={onShowSidebar}
          >
            <PanelLeftOpen size={15} />
          </button>
        )}

        {segments.map((seg) => {
          if (seg.kind === "tab") {
            return renderTabNode(seg.tab);
          }

          const { group, tabs: groupTabs } = seg;
          const colorHex = getGroupColorHex(group.color, appearance);
          const hasDirty = groupTabs.some((t) => t.isDirty);
          const hasActive = groupTabs.some((t) => t.id === activeTabId);
          const isEditingGroup =
            inlineEdit?.kind === "group" && inlineEdit.groupId === group.id;
          const isDragOverGroup = dragOverTarget === `group:${group.id}`;

          const groupTooltipLines = [
            group.name,
            group.source === "auto"
              ? `来源：${group.matchedRuleLabel ?? "自动工程识别"}`
              : "来源：手动分组",
          ];
          if (group.projectRoot) {
            groupTooltipLines.push(`路径：${group.projectRoot}`);
          }
          groupTooltipLines.push(`共 ${groupTabs.length} 个标签（点击折叠/展开，右键管理）`);

          return (
            <div
              key={group.id}
              className={`mdr-tab-group ${group.collapsed ? "is-collapsed" : "is-expanded"} ${
                hasActive ? "has-active" : ""
              } ${isDragOverGroup ? "is-drag-over" : ""}`}
              style={{ ["--mdr-group-color" as string]: colorHex }}
            >
              <div
                className="mdr-tab-group-pill"
                role="button"
                tabIndex={0}
                title={groupTooltipLines.join("\n")}
                draggable={!isEditingGroup}
                onClick={() => {
                  if (!isEditingGroup) {
                    onToggleGroupCollapsed(group.id);
                  }
                }}
                onKeyDown={(e) => {
                  if (!isEditingGroup && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onToggleGroupCollapsed(group.id);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setGroupMenuOpen(false);
                  setContextMenu({ kind: "group", group, x: e.clientX, y: e.clientY });
                }}
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-mdreader-group", group.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  if (
                    e.dataTransfer.types.includes("application/x-mdreader-tab") ||
                    e.dataTransfer.types.includes("application/x-mdreader-group")
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragOverTarget(`group:${group.id}`);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverTarget === `group:${group.id}`) setDragOverTarget(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverTarget(null);
                  const draggedGroupId = e.dataTransfer.getData(
                    "application/x-mdreader-group"
                  );
                  if (draggedGroupId && draggedGroupId !== group.id) {
                    onMoveGroup(draggedGroupId, group.id);
                    return;
                  }
                  const draggedTabId = e.dataTransfer.getData(
                    "application/x-mdreader-tab"
                  );
                  if (draggedTabId) {
                    onAssignTabToGroup(draggedTabId, group.id);
                  }
                }}
              >
                <span className="mdr-group-dot" />
                <span className="mdr-group-chevron">
                  {group.collapsed ? (
                    <ChevronRight size={12} />
                  ) : (
                    <ChevronDown size={12} />
                  )}
                </span>

                {isEditingGroup ? (
                  <input
                    ref={inlineInputRef}
                    type="text"
                    className="mdr-tab-inline-input"
                    value={inlineEdit.draft}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      setInlineEdit({
                        kind: "group",
                        groupId: group.id,
                        draft: e.target.value,
                      })
                    }
                    onBlur={commitInlineEdit}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitInlineEdit();
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        setInlineEdit(null);
                      }
                    }}
                  />
                ) : (
                  <span className="mdr-group-name">{group.name}</span>
                )}

                <span className="mdr-group-count">{groupTabs.length}</span>
                {group.collapsed && hasDirty && (
                  <span className="mdr-tab-dirty" title="组内存在未保存文档">
                    ●
                  </span>
                )}
              </div>

              {!group.collapsed && (
                <div className="mdr-tab-group-items">
                  {groupTabs.map((t) => renderTabNode(t))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mdr-tabbar-actions">
        {/* 一键工程分组组合按钮 */}
        <div className="mdr-split-action" ref={dropdownRef}>
          <button
            type="button"
            className="mdr-icon-btn mdr-split-main-btn"
            title="一键按工程目录分组（仅未分组标签）"
            aria-label="一键按工程目录分组"
            onClick={() => onAutoGroup("ungrouped-only")}
          >
            <FolderKanban size={15} />
          </button>
          <button
            type="button"
            className="mdr-icon-btn mdr-split-caret-btn"
            title="更多分组操作"
            aria-label="更多分组操作"
            aria-expanded={groupMenuOpen}
            onClick={() => {
              setContextMenu(null);
              setGroupMenuOpen((v) => !v);
            }}
          >
            <ChevronDown size={12} />
          </button>

          {groupMenuOpen && (
            <div className="mdr-dropdown-menu" role="menu">
              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => {
                  setGroupMenuOpen(false);
                  onAutoGroup("ungrouped-only");
                }}
              >
                仅对未分组标签一键分组
              </button>
              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => {
                  setGroupMenuOpen(false);
                  onAutoGroup("reset-all");
                }}
              >
                重置并重新按工程分组
              </button>
              {activeTab && (
                <button
                  type="button"
                  className="mdr-context-item"
                  role="menuitem"
                  onClick={() => {
                    setGroupMenuOpen(false);
                    handleCreateGroupFromTab(activeTab);
                  }}
                >
                  将当前标签新建分组…
                </button>
              )}
              {groups.length > 0 && (
                <>
                  <div className="mdr-context-sep" />
                  <button
                    type="button"
                    className="mdr-context-item"
                    role="menuitem"
                    onClick={() => {
                      setGroupMenuOpen(false);
                      onSetAllGroupsCollapsed(false);
                    }}
                  >
                    全部展开分组
                  </button>
                  <button
                    type="button"
                    className="mdr-context-item"
                    role="menuitem"
                    onClick={() => {
                      setGroupMenuOpen(false);
                      onSetAllGroupsCollapsed(true);
                    }}
                  >
                    全部折叠分组
                  </button>
                  <button
                    type="button"
                    className="mdr-context-item"
                    role="menuitem"
                    onClick={() => {
                      setGroupMenuOpen(false);
                      onUngroupAllTabs();
                    }}
                  >
                    解散所有分组
                  </button>
                </>
              )}
              <div className="mdr-context-sep" />
              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => {
                  setGroupMenuOpen(false);
                  onOpenGroupRulesSettings();
                }}
              >
                管理工程识别规则…
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="mdr-icon-btn"
          title="打开本地 Markdown 文件 (Ctrl+O)"
          aria-label="打开文件"
          onClick={onOpenFileDialog}
        >
          <FolderOpen size={15} />
        </button>
        <button
          type="button"
          className="mdr-icon-btn"
          title="新建未命名文档 (Ctrl+N)"
          aria-label="新建文档"
          onClick={() => onCreateUntitled(null)}
        >
          <FilePlus2 size={15} />
        </button>
      </div>

      {/* Tab Right-Click Context Menu */}
      {contextMenu?.kind === "tab" && (
        <div
          ref={menuRef}
          className="mdr-context-menu"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          role="menu"
        >
          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              const target = contextMenu.tab;
              setContextMenu(null);
              setInlineEdit({
                kind: "tab",
                tabId: target.id,
                draft: getTabDisplayTitle(target),
              });
            }}
          >
            重命名标签显示名…
          </button>
          {contextMenu.tab.customTitle && (
            <button
              type="button"
              className="mdr-context-item"
              role="menuitem"
              onClick={() => {
                const id = contextMenu.tab.id;
                setContextMenu(null);
                onResetTabDisplayTitle(id);
              }}
            >
              恢复默认文件名
            </button>
          )}

          <div className="mdr-context-sep" />

          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => handleCreateGroupFromTab(contextMenu.tab)}
          >
            添加到新分组…
          </button>

          {groups.length > 0 && (
            <div className="mdr-context-sublist">
              <div className="mdr-context-label">移动到已有分组</div>
              {groups.map((grp) => {
                const isCurrent = contextMenu.tab.groupId === grp.id;
                const dotColor = getGroupColorHex(grp.color, appearance);
                return (
                  <button
                    key={grp.id}
                    type="button"
                    className={`mdr-context-item ${isCurrent ? "is-checked" : ""}`}
                    role="menuitem"
                    disabled={isCurrent}
                    onClick={() => {
                      const tabId = contextMenu.tab.id;
                      setContextMenu(null);
                      onAssignTabToGroup(tabId, grp.id);
                    }}
                  >
                    <span
                      className="mdr-group-dot"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span className="mdr-truncate">{grp.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {contextMenu.tab.groupId && (
            <button
              type="button"
              className="mdr-context-item"
              role="menuitem"
              onClick={() => {
                const tabId = contextMenu.tab.id;
                setContextMenu(null);
                onAssignTabToGroup(tabId, null);
              }}
            >
              移出当前分组
            </button>
          )}

          <div className="mdr-context-sep" />

          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              const target = contextMenu.tab;
              setContextMenu(null);
              onRequestCloseTab(target);
            }}
          >
            关闭当前
          </button>
          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              const id = contextMenu.tab.id;
              setContextMenu(null);
              onCloseOtherTabs(id);
            }}
          >
            关闭其他未修改标签
          </button>
          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              const id = contextMenu.tab.id;
              setContextMenu(null);
              onCloseTabsToRight(id);
            }}
          >
            关闭右侧未修改标签
          </button>

          {contextMenu.tab.filePath && (
            <>
              <div className="mdr-context-sep" />
              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => void handleCopyPath(contextMenu.tab.filePath!)}
              >
                复制完整路径
              </button>
              <button
                type="button"
                className="mdr-context-item"
                role="menuitem"
                onClick={() => {
                  const p = contextMenu.tab.filePath!;
                  setContextMenu(null);
                  void revealInFileManager(p);
                }}
              >
                在文件管理器中显示
              </button>
            </>
          )}
        </div>
      )}

      {/* Group Pill Right-Click Context Menu */}
      {contextMenu?.kind === "group" && (
        <div
          ref={menuRef}
          className="mdr-context-menu mdr-group-context-menu"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          role="menu"
        >
          <div className="mdr-context-label">分组色标</div>
          <div className="mdr-color-swatch-grid">
            {TAB_GROUP_COLORS.map((spec) => {
              const hex = appearance === "dark" ? spec.dark : spec.light;
              const isSelected = contextMenu.group.color === spec.id;
              return (
                <button
                  key={spec.id}
                  type="button"
                  className={`mdr-color-swatch ${isSelected ? "is-selected" : ""}`}
                  style={{ backgroundColor: hex }}
                  title={spec.label}
                  aria-label={`设为${spec.label}`}
                  onClick={() => {
                    onSetGroupColor(contextMenu.group.id, spec.id);
                    setContextMenu({
                      ...contextMenu,
                      group: { ...contextMenu.group, color: spec.id },
                    });
                  }}
                />
              );
            })}
          </div>
          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              onRandomizeGroupColor(contextMenu.group.id);
              setContextMenu(null);
            }}
          >
            <Shuffle size={13} />
            <span>随机颜色（高区分度）</span>
          </button>

          <div className="mdr-context-sep" />

          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              const g = contextMenu.group;
              setContextMenu(null);
              setInlineEdit({ kind: "group", groupId: g.id, draft: g.name });
            }}
          >
            重命名分组…
          </button>
          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              const id = contextMenu.group.id;
              setContextMenu(null);
              onCreateUntitled(id);
            }}
          >
            在此分组新建文档
          </button>
          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              const id = contextMenu.group.id;
              setContextMenu(null);
              onToggleGroupCollapsed(id);
            }}
          >
            {contextMenu.group.collapsed ? "展开此分组" : "折叠此分组"}
          </button>
          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              setContextMenu(null);
              onSetAllGroupsCollapsed(false);
            }}
          >
            全部展开分组
          </button>
          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              setContextMenu(null);
              onSetAllGroupsCollapsed(true);
            }}
          >
            全部折叠分组
          </button>

          <div className="mdr-context-sep" />

          <button
            type="button"
            className="mdr-context-item"
            role="menuitem"
            onClick={() => {
              const id = contextMenu.group.id;
              setContextMenu(null);
              onUngroupTabs(id);
            }}
          >
            解散此分组
          </button>
          <button
            type="button"
            className="mdr-context-item is-danger"
            role="menuitem"
            onClick={() => {
              const g = contextMenu.group;
              setContextMenu(null);
              onRequestCloseGroupTabs(g);
            }}
          >
            关闭整组标签
          </button>
        </div>
      )}
    </div>
  );
}
