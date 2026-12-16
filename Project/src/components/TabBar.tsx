import { useEffect, useRef, useState } from "react";
import {
  Blocks,
  FilePlus2,
  FileText,
  FolderOpen,
  GitCompare,
  PanelLeftOpen,
  Settings,
  X,
} from "lucide-react";
import { revealInFileManager } from "../core/platform/ipc";
import type { TabItem } from "../stores/tabStore";

interface TabBarProps {
  tabs: TabItem[];
  activeTabId: string | null;
  sidebarVisible: boolean;
  onSelectTab: (tabId: string) => void;
  onRequestCloseTab: (tab: TabItem) => void;
  onCloseOtherTabs: (tabId: string) => void;
  onCloseTabsToRight: (tabId: string) => void;
  onOpenFileDialog: () => void;
  onCreateUntitled: () => void;
  onShowSidebar: () => void;
}

interface ContextMenuState {
  tab: TabItem;
  x: number;
  y: number;
}

export function TabBar({
  tabs,
  activeTabId,
  sidebarVisible,
  onSelectTab,
  onRequestCloseTab,
  onCloseOtherTabs,
  onCloseTabsToRight,
  onOpenFileDialog,
  onCreateUntitled,
  onShowSidebar,
}: TabBarProps) {
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [contextMenu]);

  const handleCopyPath = async (filePath: string) => {
    try {
      await navigator.clipboard.writeText(filePath);
    } catch {
      // Clipboard may be unavailable in non-focused states
    }
    setContextMenu(null);
  };

  return (
    <div className="mdr-tabbar">
      <div className="mdr-tabs" role="tablist" aria-label="已打开文档标签">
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

        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              title={tab.filePath ?? tab.title}
              className={`mdr-tab ${isActive ? "is-active" : ""}`}
              onClick={() => onSelectTab(tab.id)}
              onMouseDown={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  onRequestCloseTab(tab);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setContextMenu({ tab, x: e.clientX, y: e.clientY });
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
              <span className="mdr-tab-title">{tab.title}</span>
              {tab.isDirty && (
                <span className="mdr-tab-dirty" title="未保存更改" aria-label="未保存">
                  ●
                </span>
              )}
              <button
                type="button"
                className="mdr-tab-close"
                title="关闭标签 (Ctrl+W)"
                aria-label={`关闭 ${tab.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onRequestCloseTab(tab);
                }}
              >
                <X size={13} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="mdr-tabbar-actions">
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
          onClick={onCreateUntitled}
        >
          <FilePlus2 size={15} />
        </button>
      </div>

      {contextMenu && (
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
                在资源管理器中显示
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
