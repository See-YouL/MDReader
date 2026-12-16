import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ExternalLink,
  FileDown,
  FilePlus2,
  FileText,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  FolderSearch,
  LogOut,
  PanelLeft,
  Pin,
  PinOff,
  RefreshCw,
  Save,
  SaveAll,
  Search,
  X,
} from "lucide-react";
import appIcon from "../../src-tauri/icons/32x32.png";
import { useI18n } from "../core/i18n";
import {
  isTauriRuntime,
  listWorkspaceMarkdownFiles,
  revealInFileManager,
  type WorkspaceMarkdownFile,
} from "../core/platform/ipc";
import {
  buildQuickOpenCandidates,
  resolveActiveWorkspaceDisplay,
  type QuickOpenCandidate,
} from "../core/titlebar/quickOpen";
import { ENABLE_SIDEBAR_SEARCH_UI } from "../core/config/featureFlags";
import { useSettingsStore } from "../stores/settingsStore";
import type { TabGroup, TabItem } from "../stores/tabStore";
import { useUpdateStore } from "../stores/updateStore";

export const OPEN_QUICK_OPEN_EVENT = "mdreader:open-quick-open";
export const OPEN_FILE_MENU_EVENT = "mdreader:open-file-menu";

interface FileMenuItem {
  id: string;
  kind?: "item" | "sep";
  label?: string;
  shortcut?: string;
  disabled?: boolean;
  icon?: typeof FilePlus2;
  onSelect?: () => void;
}

export interface TitleBarProps {
  tabs: TabItem[];
  groups: TabGroup[];
  activeTab: TabItem | null;
  workspaceRoot: string | null;
  workspaceName: string | null;
  workspaceFolders?: { id: string; path: string; name: string }[];
  sidebarVisible: boolean;
  onNewMarkdown: () => void;
  onOpenFiles: () => void;
  onOpenWorkspace: () => void;
  onAddFolderToWorkspace?: () => void;
  onNewWindow?: () => void;
  onOpenFolderInNewWindow?: () => void;
  onSaveActive: () => void;
  onSaveAsActive: () => void;
  onReloadActive: () => void;
  onExportPdfActive: () => void;
  onCloseActiveTab: () => void;
  onCloseOtherTabs: () => void;
  onSelectTab: (tabId: string) => void;
  onOpenFilePath: (filePath: string) => void;
  onSearchInWorkspace: (query: string) => void;
  onToggleSidebar: () => void;
  onOpenUpdateDetails: () => void;
}

export function TitleBar({
  tabs,
  groups,
  activeTab,
  workspaceRoot,
  workspaceName,
  workspaceFolders,
  sidebarVisible,
  onNewMarkdown,
  onOpenFiles,
  onOpenWorkspace,
  onAddFolderToWorkspace,
  onNewWindow,
  onOpenFolderInNewWindow,
  onSaveActive,
  onSaveAsActive,
  onReloadActive,
  onExportPdfActive,
  onCloseActiveTab,
  onCloseOtherTabs,
  onSelectTab,
  onOpenFilePath,
  onSearchInWorkspace,
  onToggleSidebar,
  onOpenUpdateDetails,
}: TitleBarProps) {
  const { messages } = useI18n();
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [fileMenuHighlight, setFileMenuHighlight] = useState(-1);
  const [quickOpenVisible, setQuickOpenVisible] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [quickSelectedIdx, setQuickSelectedIdx] = useState(0);
  const [workspaceFiles, setWorkspaceFiles] = useState<WorkspaceMarkdownFile[]>([]);
  const [loadingWorkspaceFiles, setLoadingWorkspaceFiles] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [isWindowFocused, setIsWindowFocused] = useState(true);

  const fileMenuContainerRef = useRef<HTMLDivElement | null>(null);
  const quickOpenContainerRef = useRef<HTMLDivElement | null>(null);
  const quickInputRef = useRef<HTMLInputElement | null>(null);

  const updateResult = useUpdateStore((s) => s.result);
  const ignoredUpdateVersion = useSettingsStore((s) => s.ignoredUpdateVersion);
  const hasVisibleUpdate = Boolean(
    updateResult?.hasUpdate &&
      updateResult.latestVersion &&
      updateResult.latestVersion !== ignoredUpdateVersion
  );

  const workspaceDisplay = useMemo(
    () =>
      resolveActiveWorkspaceDisplay({
        activeTab,
        groups,
        workspaceRoot,
        workspaceName,
      }),
    [activeTab, groups, workspaceRoot, workspaceName]
  );

  const candidates = useMemo(
    () =>
      buildQuickOpenCandidates({
        query: quickQuery,
        tabs,
        groups,
        workspaceFiles,
        workspaceRoot,
        workspaceName,
      }),
    [quickQuery, tabs, groups, workspaceFiles, workspaceRoot, workspaceName]
  );

  const showWorkspaceFullTextFallback = Boolean(
    ENABLE_SIDEBAR_SEARCH_UI && workspaceRoot && quickQuery.trim().length > 0
  );
  const totalQuickItems = candidates.length + (showWorkspaceFullTextFallback ? 1 : 0);

  // Keep Tauri window state (maximized / alwaysOnTop / focus) in sync
  useEffect(() => {
    const onBrowserFocus = () => setIsWindowFocused(true);
    const onBrowserBlur = () => setIsWindowFocused(false);
    window.addEventListener("focus", onBrowserFocus);
    window.addEventListener("blur", onBrowserBlur);

    if (!isTauriRuntime()) {
      return () => {
        window.removeEventListener("focus", onBrowserFocus);
        window.removeEventListener("blur", onBrowserBlur);
      };
    }

    const appWindow = getCurrentWindow();
    let unlistenResize: (() => void) | undefined;
    let unlistenFocus: (() => void) | undefined;

    void (async () => {
      try {
        setIsMaximized(await appWindow.isMaximized());
      } catch {
        // Ignore
      }
      try {
        setIsPinned(await appWindow.isAlwaysOnTop());
      } catch {
        // Ignore
      }
      try {
        unlistenResize = await appWindow.onResized(async () => {
          try {
            setIsMaximized(await appWindow.isMaximized());
          } catch {
            // Ignore
          }
        });
      } catch {
        // Ignore
      }
      try {
        unlistenFocus = await appWindow.onFocusChanged(({ payload }) => {
          setIsWindowFocused(payload);
        });
      } catch {
        // Ignore
      }
    })();

    return () => {
      window.removeEventListener("focus", onBrowserFocus);
      window.removeEventListener("blur", onBrowserBlur);
      unlistenResize?.();
      unlistenFocus?.();
    };
  }, []);

  const refreshWorkspaceIndex = useCallback(async () => {
    const folderPaths =
      workspaceFolders && workspaceFolders.length > 0
        ? workspaceFolders.map((f) => f.path)
        : workspaceRoot
          ? [workspaceRoot]
          : [];
    if (folderPaths.length === 0 || !isTauriRuntime()) {
      setWorkspaceFiles([]);
      return;
    }
    setLoadingWorkspaceFiles(true);
    try {
      const perFolderLimit = Math.max(300, Math.floor(1500 / folderPaths.length));
      const lists = await Promise.all(
        folderPaths.map(async (fp) => {
          const folderLabel = fp.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || fp;
          try {
            const items = await listWorkspaceMarkdownFiles(fp, perFolderLimit);
            if (folderPaths.length > 1) {
              return items.map((item) => ({
                ...item,
                relativePath: `${folderLabel}/${item.relativePath}`,
              }));
            }
            return items;
          } catch {
            return [] as WorkspaceMarkdownFile[];
          }
        })
      );
      const seen = new Set<string>();
      const merged: WorkspaceMarkdownFile[] = [];
      for (const list of lists) {
        for (const item of list) {
          if (!seen.has(item.normalizedKey)) {
            seen.add(item.normalizedKey);
            merged.push(item);
          }
        }
      }
      setWorkspaceFiles(merged);
    } catch {
      setWorkspaceFiles([]);
    } finally {
      setLoadingWorkspaceFiles(false);
    }
  }, [workspaceFolders, workspaceRoot]);

  // Refresh markdown file index whenever workspace changes
  useEffect(() => {
    void refreshWorkspaceIndex();
  }, [refreshWorkspaceIndex]);

  const openQuickOpen = useCallback(() => {
    setFileMenuOpen(false);
    setQuickOpenVisible(true);
    setQuickQuery("");
    setQuickSelectedIdx(0);
    void refreshWorkspaceIndex();
  }, [refreshWorkspaceIndex]);

  // Listen to global shortcuts dispatched by WorkbenchShell (Ctrl+P / Alt+F)
  useEffect(() => {
    const onOpenQuick = () => openQuickOpen();
    const onOpenFileMenu = () => {
      setQuickOpenVisible(false);
      setFileMenuOpen((v) => !v);
      setFileMenuHighlight(0);
    };
    window.addEventListener(OPEN_QUICK_OPEN_EVENT, onOpenQuick);
    window.addEventListener(OPEN_FILE_MENU_EVENT, onOpenFileMenu);
    return () => {
      window.removeEventListener(OPEN_QUICK_OPEN_EVENT, onOpenQuick);
      window.removeEventListener(OPEN_FILE_MENU_EVENT, onOpenFileMenu);
    };
  }, [openQuickOpen]);

  // Auto-focus quick open input when opened
  useEffect(() => {
    if (quickOpenVisible) {
      requestAnimationFrame(() => {
        quickInputRef.current?.focus();
        quickInputRef.current?.select();
      });
    }
  }, [quickOpenVisible]);

  // Clamp selected index when candidates shrink
  useEffect(() => {
    setQuickSelectedIdx((prev) => {
      if (totalQuickItems <= 0) return 0;
      return Math.min(prev, totalQuickItems - 1);
    });
  }, [totalQuickItems]);

  // Outside click / Escape dismissal for File Menu and Quick Open
  useEffect(() => {
    if (!fileMenuOpen && !quickOpenVisible) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        fileMenuOpen &&
        fileMenuContainerRef.current &&
        !fileMenuContainerRef.current.contains(target)
      ) {
        setFileMenuOpen(false);
      }
      if (
        quickOpenVisible &&
        quickOpenContainerRef.current &&
        !quickOpenContainerRef.current.contains(target)
      ) {
        setQuickOpenVisible(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFileMenuOpen(false);
        setQuickOpenVisible(false);
      }
    };

    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [fileMenuOpen, quickOpenVisible]);

  const handleMinimize = async () => {
    if (!isTauriRuntime()) return;
    await getCurrentWindow().minimize();
  };

  const handleToggleMaximize = async () => {
    if (!isTauriRuntime()) return;
    const appWindow = getCurrentWindow();
    await appWindow.toggleMaximize();
    try {
      setIsMaximized(await appWindow.isMaximized());
    } catch {
      // Ignore
    }
  };

  const handleCloseWindow = async () => {
    if (!isTauriRuntime()) return;
    await getCurrentWindow().close();
  };

  const handleTogglePin = async () => {
    const next = !isPinned;
    setIsPinned(next);
    if (!isTauriRuntime()) return;
    try {
      await getCurrentWindow().setAlwaysOnTop(next);
    } catch {
      setIsPinned(!next);
    }
  };

  const isMarkdownActive = activeTab?.kind === "markdown";
  const hasActiveFilePath = Boolean(activeTab?.filePath);
  const canRevealActive = hasActiveFilePath && isTauriRuntime();

  const fileMenuItems: FileMenuItem[] = useMemo(
    () => [
      {
        id: "new-md",
        label: messages.titlebar.newMarkdown,
        shortcut: "Ctrl+N",
        icon: FilePlus2,
        onSelect: onNewMarkdown,
      },
      {
        id: "open-md",
        label: messages.titlebar.openFiles,
        shortcut: "Ctrl+O",
        icon: FolderOpen,
        onSelect: onOpenFiles,
      },
      {
        id: "open-workspace",
        label: messages.titlebar.openWorkspace,
        icon: FolderKanban,
        onSelect: onOpenWorkspace,
      },
      ...(onAddFolderToWorkspace
        ? [
            {
              id: "add-folder",
              label: messages.titlebar.addFolderToWorkspace,
              icon: FolderPlus,
              onSelect: onAddFolderToWorkspace,
            } as FileMenuItem,
          ]
        : []),
      ...(onNewWindow
        ? [
            {
              id: "new-window",
              label: messages.titlebar.newWindow,
              icon: ExternalLink,
              onSelect: onNewWindow,
            } as FileMenuItem,
          ]
        : []),
      ...(onOpenFolderInNewWindow
        ? [
            {
              id: "open-folder-new-window",
              label: messages.titlebar.openFolderNewWindow,
              icon: ExternalLink,
              onSelect: onOpenFolderInNewWindow,
            } as FileMenuItem,
          ]
        : []),
      { id: "sep-1", kind: "sep" },
      {
        id: "save",
        label: messages.titlebar.save,
        shortcut: "Ctrl+S",
        icon: Save,
        disabled: !isMarkdownActive,
        onSelect: onSaveActive,
      },
      {
        id: "save-as",
        label: messages.titlebar.saveAs,
        shortcut: "Ctrl+Shift+S",
        icon: SaveAll,
        disabled: !isMarkdownActive,
        onSelect: onSaveAsActive,
      },
      {
        id: "reload",
        label: messages.titlebar.reloadFromDisk,
        icon: RefreshCw,
        disabled: !(isMarkdownActive && hasActiveFilePath),
        onSelect: onReloadActive,
      },
      { id: "sep-2", kind: "sep" },
      {
        id: "export-pdf",
        label: messages.titlebar.exportPdf,
        icon: FileDown,
        disabled: !isMarkdownActive,
        onSelect: onExportPdfActive,
      },
      {
        id: "reveal-fs",
        label: messages.titlebar.revealInExplorer,
        icon: FolderSearch,
        disabled: !canRevealActive,
        onSelect: () => {
          if (activeTab?.filePath) {
            void revealInFileManager(activeTab.filePath);
          }
        },
      },
      { id: "sep-3", kind: "sep" },
      {
        id: "close-tab",
        label: messages.titlebar.closeTab,
        shortcut: "Ctrl+W",
        icon: X,
        disabled: !activeTab,
        onSelect: onCloseActiveTab,
      },
      {
        id: "close-others",
        label: messages.titlebar.closeOtherTabs,
        disabled: tabs.length <= 1 || !activeTab,
        onSelect: onCloseOtherTabs,
      },
      { id: "sep-4", kind: "sep" },
      {
        id: "exit",
        label: messages.titlebar.exit,
        shortcut: "Alt+F4",
        icon: LogOut,
        onSelect: () => void handleCloseWindow(),
      },
    ],
    [
      activeTab,
      canRevealActive,
      hasActiveFilePath,
      isMarkdownActive,
      messages.titlebar,
      onAddFolderToWorkspace,
      onCloseActiveTab,
      onCloseOtherTabs,
      onExportPdfActive,
      onNewMarkdown,
      onNewWindow,
      onOpenFiles,
      onOpenFolderInNewWindow,
      onOpenWorkspace,
      onReloadActive,
      onSaveActive,
      onSaveAsActive,
      tabs.length,
    ]
  );

  const actionableFileIndices = useMemo(
    () =>
      fileMenuItems
        .map((item, idx) => (item.kind !== "sep" && !item.disabled ? idx : -1))
        .filter((idx) => idx >= 0),
    [fileMenuItems]
  );

  const handleFileMenuKeyDown = (event: React.KeyboardEvent) => {
    if (!fileMenuOpen || actionableFileIndices.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const pos = actionableFileIndices.indexOf(fileMenuHighlight);
      const next = actionableFileIndices[(pos + 1) % actionableFileIndices.length];
      setFileMenuHighlight(next);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const pos = actionableFileIndices.indexOf(fileMenuHighlight);
      const prev =
        pos <= 0
          ? actionableFileIndices[actionableFileIndices.length - 1]
          : actionableFileIndices[pos - 1];
      setFileMenuHighlight(prev);
    } else if (event.key === "Enter") {
      const target = fileMenuItems[fileMenuHighlight];
      if (target && target.kind !== "sep" && !target.disabled && target.onSelect) {
        event.preventDefault();
        setFileMenuOpen(false);
        target.onSelect();
      }
    }
  };

  const activateQuickCandidate = (candidate: QuickOpenCandidate) => {
    setQuickOpenVisible(false);
    if (candidate.kind === "tab" && candidate.tabId) {
      onSelectTab(candidate.tabId);
    } else if (candidate.filePath) {
      onOpenFilePath(candidate.filePath);
    }
  };

  const handleQuickInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (totalQuickItems > 0) {
        setQuickSelectedIdx((prev) => (prev + 1) % totalQuickItems);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (totalQuickItems > 0) {
        setQuickSelectedIdx((prev) => (prev - 1 + totalQuickItems) % totalQuickItems);
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (quickSelectedIdx < candidates.length) {
        const chosen = candidates[quickSelectedIdx];
        if (chosen) activateQuickCandidate(chosen);
      } else if (showWorkspaceFullTextFallback) {
        const q = quickQuery.trim();
        setQuickOpenVisible(false);
        onSearchInWorkspace(q);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      setQuickOpenVisible(false);
    }
  };

  const centerTooltip = useMemo(() => {
    const lines = [`工作区：${workspaceDisplay.name}`];
    if (workspaceDisplay.path) lines.push(workspaceDisplay.path);
    if (activeTab?.kind === "markdown") {
      lines.push(`当前文档：${activeTab.customTitle?.trim() || activeTab.title}`);
    }
    lines.push("点击或按 Ctrl+P 搜索文档 / 工作区名");
    return lines.join("\n");
  }, [activeTab, workspaceDisplay]);

  return (
    <header
      className={`mdr-titlebar ${isWindowFocused ? "" : "is-window-blurred"}`}
      role="banner"
    >
      {/* Left: Logo + File Menu Only + Drag Fill */}
      <div className="mdr-titlebar-left">
        <div
          className="mdr-titlebar-logo"
          data-tauri-drag-region
          title="MDReader"
          onDoubleClick={() => void handleToggleMaximize()}
        >
          <img src={appIcon} width={16} height={16} alt="MDReader" draggable={false} />
        </div>

        <div
          className="mdr-menubar"
          ref={fileMenuContainerRef}
          onKeyDown={handleFileMenuKeyDown}
        >
          <button
            type="button"
            className={`mdr-menubar-trigger ${fileMenuOpen ? "is-open" : ""}`}
            aria-haspopup="menu"
            aria-expanded={fileMenuOpen}
            title="文件菜单 (Alt+F)"
            onClick={() => {
              setQuickOpenVisible(false);
              setFileMenuOpen((v) => !v);
              setFileMenuHighlight(0);
            }}
          >
            文件(F)
          </button>

          {fileMenuOpen && (
            <div className="mdr-titlebar-menu" role="menu" aria-label="文件菜单">
              {fileMenuItems.map((item, idx) => {
                if (item.kind === "sep") {
                  return <div key={item.id} className="mdr-titlebar-menu-sep" role="separator" />;
                }
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    className={`mdr-titlebar-menu-item ${
                      fileMenuHighlight === idx ? "is-highlighted" : ""
                    }`}
                    onMouseEnter={() => setFileMenuHighlight(idx)}
                    onClick={() => {
                      setFileMenuOpen(false);
                      item.onSelect?.();
                    }}
                  >
                    <span className="mdr-titlebar-menu-item-main">
                      {Icon ? <Icon size={13} /> : <span style={{ width: 13 }} />}
                      <span>{item.label}</span>
                    </span>
                    {item.shortcut && (
                      <span className="mdr-titlebar-menu-shortcut">{item.shortcut}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          className="mdr-titlebar-drag-fill"
          data-tauri-drag-region
          onDoubleClick={() => void handleToggleMaximize()}
        />
      </div>

      {/* Center: Workspace Name & Quick Search Capsule */}
      <div className="mdr-titlebar-center" ref={quickOpenContainerRef}>
        <button
          type="button"
          className="mdr-titlebar-search-btn"
          title={centerTooltip}
          aria-label="搜索文档或工作区名称"
          aria-expanded={quickOpenVisible}
          onClick={openQuickOpen}
        >
          <Search size={13} className="mdr-titlebar-search-icon" />
          <span className="mdr-titlebar-search-label">{workspaceDisplay.name}</span>
          <span className="mdr-titlebar-search-hint">Ctrl+P</span>
        </button>

        {quickOpenVisible && (
          <div
            className="mdr-quick-open-popover"
            role="dialog"
            aria-label="搜索文档与工作区"
          >
            <div className="mdr-quick-open-input-row">
              <Search size={14} className="mdr-titlebar-search-icon" />
              <input
                ref={quickInputRef}
                type="text"
                className="mdr-quick-open-input"
                placeholder="输入文档名、路径或工作区名称进行搜索…"
                value={quickQuery}
                onChange={(e) => {
                  setQuickQuery(e.target.value);
                  setQuickSelectedIdx(0);
                }}
                onKeyDown={handleQuickInputKeyDown}
              />
              {quickQuery && (
                <button
                  type="button"
                  className="mdr-mini-btn"
                  title="清空搜索"
                  aria-label="清空搜索"
                  onClick={() => {
                    setQuickQuery("");
                    setQuickSelectedIdx(0);
                    quickInputRef.current?.focus();
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="mdr-quick-open-list" role="listbox">
              {loadingWorkspaceFiles && candidates.length === 0 ? (
                <div className="mdr-quick-open-empty">正在索引工作区 Markdown 文档…</div>
              ) : totalQuickItems === 0 ? (
                <div className="mdr-quick-open-empty">
                  未找到匹配的文档或工作区
                </div>
              ) : (
                <>
                  {candidates.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={quickSelectedIdx === idx}
                      className={`mdr-quick-open-item ${
                        quickSelectedIdx === idx ? "is-selected" : ""
                      }`}
                      onMouseEnter={() => setQuickSelectedIdx(idx)}
                      onClick={() => activateQuickCandidate(item)}
                    >
                      <span className="mdr-quick-open-item-main">
                        <FileText size={14} className="mdr-tab-icon" />
                        <span className="mdr-quick-open-item-text">
                          <span className="mdr-quick-open-item-title">{item.title}</span>
                          {item.subtitle && (
                            <span className="mdr-quick-open-item-sub">{item.subtitle}</span>
                          )}
                        </span>
                      </span>
                      <span className="mdr-quick-open-badge">{item.badge}</span>
                    </button>
                  ))}

                  {showWorkspaceFullTextFallback && (
                    <button
                      type="button"
                      role="option"
                      aria-selected={quickSelectedIdx === candidates.length}
                      className={`mdr-quick-open-item ${
                        quickSelectedIdx === candidates.length ? "is-selected" : ""
                      }`}
                      onMouseEnter={() => setQuickSelectedIdx(candidates.length)}
                      onClick={() => {
                        const q = quickQuery.trim();
                        setQuickOpenVisible(false);
                        onSearchInWorkspace(q);
                      }}
                    >
                      <span className="mdr-quick-open-item-main">
                        <Search size={14} className="mdr-tab-icon" />
                        <span className="mdr-quick-open-item-text">
                          <span className="mdr-quick-open-item-title">
                            在工作区全文中搜索「{quickQuery.trim()}」
                          </span>
                          <span className="mdr-quick-open-item-sub">
                            打开左侧搜索与替换面板 (Ctrl+Shift+F)
                          </span>
                        </span>
                      </span>
                      <span className="mdr-quick-open-badge">全文搜索</span>
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="mdr-quick-open-footer">
              <span>当前工作区：{workspaceDisplay.name}</span>
              <span>↑↓ 选择 · Enter 打开 · Esc 关闭</span>
            </div>
          </div>
        )}
      </div>

      {/* Right: Drag Fill + Update Badge + Always-on-Top Pin + Sidebar Toggle + Window Controls */}
      <div className="mdr-titlebar-right">
        <div
          className="mdr-titlebar-drag-fill"
          data-tauri-drag-region
          onDoubleClick={() => void handleToggleMaximize()}
        />

        <div className="mdr-titlebar-actions">
          {hasVisibleUpdate && updateResult && (
            <button
              type="button"
              className="mdr-titlebar-update-pill"
              title={`发现新版本 v${updateResult.latestVersion}，点击查看更新详情`}
              aria-label={`发现新版本 v${updateResult.latestVersion}`}
              onClick={onOpenUpdateDetails}
            >
              <span className="mdr-titlebar-update-dot" />
              <span>v{updateResult.latestVersion} 更新</span>
            </button>
          )}

          <button
            type="button"
            className={`mdr-titlebar-icon-btn ${isPinned ? "is-active" : ""}`}
            title={isPinned ? "取消窗口置顶" : "窗口置顶"}
            aria-label={isPinned ? "取消窗口置顶" : "窗口置顶"}
            aria-pressed={isPinned}
            onClick={() => void handleTogglePin()}
          >
            {isPinned ? <PinOff size={14} /> : <Pin size={14} />}
          </button>

          <button
            type="button"
            className={`mdr-titlebar-icon-btn ${sidebarVisible ? "is-active" : ""}`}
            title={sidebarVisible ? "隐藏侧边栏 (Ctrl+B)" : "显示侧边栏 (Ctrl+B)"}
            aria-label="切换侧边栏显示"
            aria-pressed={sidebarVisible}
            onClick={onToggleSidebar}
          >
            <PanelLeft size={15} />
          </button>
        </div>

        <div className="mdr-window-controls" aria-label="窗口控制">
          <button
            type="button"
            className="mdr-window-btn"
            title="最小化"
            aria-label="最小化"
            onClick={() => void handleMinimize()}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <path d="M1 5h8" stroke="currentColor" strokeWidth="1" fill="none" />
            </svg>
          </button>
          <button
            type="button"
            className="mdr-window-btn"
            title={isMaximized ? "向下还原" : "最大化"}
            aria-label={isMaximized ? "向下还原" : "最大化"}
            onClick={() => void handleToggleMaximize()}
          >
            {isMaximized ? (
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <path
                  d="M2.5 3.5h5v5h-5zM3.5 3.5V2h5v5H7.5"
                  stroke="currentColor"
                  strokeWidth="1"
                  fill="none"
                />
              </svg>
            ) : (
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <rect
                  x="1.5"
                  y="1.5"
                  width="7"
                  height="7"
                  stroke="currentColor"
                  strokeWidth="1"
                  fill="none"
                />
              </svg>
            )}
          </button>
          <button
            type="button"
            className="mdr-window-btn is-close"
            title="关闭"
            aria-label="关闭"
            onClick={() => void handleCloseWindow()}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <path
                d="M1.5 1.5l7 7M8.5 1.5l-7 7"
                stroke="currentColor"
                strokeWidth="1.1"
                fill="none"
              />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
