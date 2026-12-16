import { UpdateNotice } from "../components/UpdateCard";
import { scheduleUpdates } from "../stores/updateStore";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import appIcon from "../../src-tauri/icons/128x128.png";
import { version as appVersion } from "../../package.json";
import {
  Activity,
  Blocks,
  CheckCircle2,
  FilePlus2,
  Files,
  FolderOpen,
  GitBranch,
  Moon,
  PanelLeftClose,
  RefreshCw,
  Search,
  Settings,
  Sun,
  XCircle,
} from "lucide-react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import {
  DocumentWorkspaceView,
  OPEN_DOC_FIND_EVENT,
  OPEN_DOC_PDF_EXPORT_EVENT,
} from "../components/DocumentWorkspaceView";
import { ExtensionDetailView } from "../components/ExtensionDetailView";
import { GitDiffView } from "../components/GitDiffView";
import { SettingsView } from "../components/SettingsView";
import { TabBar } from "../components/TabBar";
import {
  OPEN_FILE_MENU_EVENT,
  OPEN_QUICK_OPEN_EVENT,
  TitleBar,
} from "../components/TitleBar";
import {
  getPathInfo,
  getRuntimeInfo,
  isTauriRuntime,
  listenFileChanged,
  listenFileDrop,
  listenOpenPaths,
  listenWindowCloseRequested,
  listenWindowThemeChange,
  pickMarkdownFiles,
  pickWorkspaceFolder,
  pingBackend,
  takeStartupPaths,
} from "../core/platform/ipc";
import { resolveScheduledAppearance } from "../core/theme/schedule";
import { ExplorerPanel } from "../features/explorer/ExplorerPanel";
import { GitPanel } from "../features/git/GitPanel";
import { MarketplacePanel } from "../features/marketplace/MarketplacePanel";
import { SearchPanel } from "../features/search/SearchPanel";
import { useGitStore } from "../stores/gitStore";
import { usePluginStore } from "../stores/pluginStore";
import { useSearchStore } from "../stores/searchStore";
import { useSettingsStore } from "../stores/settingsStore";
import { type TabGroup, type TabItem, useTabStore } from "../stores/tabStore";
import { useUpdateStore } from "../stores/updateStore";
import {
  type ActivityViewId,
  useWorkbenchStore,
} from "../stores/workbenchStore";
import { useWorkspaceStore } from "../stores/workspaceStore";

interface ActivityItem {
  id: ActivityViewId;
  title: string;
  shortcut: string;
  icon: typeof Files;
}

const ACTIVITY_ITEMS: ActivityItem[] = [
  { id: "explorer", title: "资源管理器", shortcut: "Ctrl+Shift+E", icon: Files },
  { id: "search", title: "搜索与替换", shortcut: "Ctrl+Shift+F", icon: Search },
  { id: "git", title: "Git 版本管理", shortcut: "Ctrl+Shift+G", icon: GitBranch },
  { id: "marketplace", title: "插件市场", shortcut: "Ctrl+Shift+X", icon: Blocks },
];

export function WorkbenchShell() {
  useEffect(scheduleUpdates, []);
  const {
    activeView,
    sidebarVisible,
    sidebarWidth,
    runtimeInfo,
    lastPing,
    ipcError,
    ipcLoading,
    selectActivityView,
    toggleSidebar,
    setSidebarWidth,
    setIpcLoading,
    setRuntimeInfo,
    setLastPing,
    setIpcError,
  } = useWorkbenchStore();

  const {
    themePrefs,
    appliedTheme,
    quickToggleAppearance,
    syncAppliedTheme,
  } = useSettingsStore();

  const {
    tabs,
    groups,
    activeTabId,
    lastError: tabError,
    statusMessage: tabStatusMessage,
    openFileTab,
    createUntitledTab,
    openSettingsTab,
    setActiveTab,
    setTabViewMode,
    toggleTabEditMode,
    updateTabContentFromEditor,
    syncTabRenderedPreview,
    saveTab,
    saveTabAs,
    handleExternalFileChanged,
    reloadTabFromDisk,
    dismissExternalConflict,
    closeTab,
    closeOtherTabs,
    closeTabsToRight,
    cycleTab,
    updateTabScroll,
    renameTabDisplayTitle,
    resetTabDisplayTitle,
    createGroup,
    renameGroup,
    setGroupColor,
    randomizeGroupColor,
    toggleGroupCollapsed,
    setAllGroupsCollapsed,
    assignTabToGroup,
    ungroupTabs,
    ungroupAllTabs,
    closeGroupTabs,
    moveTab,
    moveGroup,
    autoGroupTabsByProject,
    restoreSession,
    clearError: clearTabError,
    clearStatusMessage: clearTabStatusMessage,
  } = useTabStore();

  const {
    rootPath: workspaceRoot,
    rootName: workspaceName,
    openWorkspace,
    restoreLastWorkspace,
  } = useWorkspaceStore();
  const gitStatus = useGitStore((s) => s.status);
  const refreshGit = useGitStore((s) => s.refresh);
  const loadInstalledPlugins = usePluginStore((s) => s.loadInstalled);
  const installLocalPlugin = usePluginStore((s) => s.installLocalFile);

  const [isDraggingSash, setIsDraggingSash] = useState(false);
  const [pendingCloseTab, setPendingCloseTab] = useState<TabItem | null>(null);
  const [pendingCloseGroup, setPendingCloseGroup] = useState<TabGroup | null>(null);
  const [pendingWindowClose, setPendingWindowClose] = useState(false);
  const allowCloseWindowRef = useRef(false);

  const dragStartXRef = useRef(0);
  const dragStartWidthRef = useRef(sidebarWidth);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? null,
    [tabs, activeTabId]
  );

  const handleIncomingPaths = useCallback(
    async (paths: string[]) => {
      for (const p of paths) {
        try {
          const info = await getPathInfo(p);
          if (!info.exists) continue;
          if (info.isDir) {
            await openWorkspace(info.path);
          } else if (/\.(vsix|zip)$/i.test(info.path)) {
            useWorkbenchStore.setState({
              activeView: "marketplace",
              sidebarVisible: true,
            });
            await installLocalPlugin(info.path);
          } else {
            await openFileTab(info.path);
          }
        } catch {
          // Ignore unreadable paths
        }
      }
    },
    [installLocalPlugin, openFileTab, openWorkspace]
  );

  const runIpcVerification = useCallback(async () => {
    setIpcLoading(true);
    setIpcError(null);
    try {
      const [info, ping] = await Promise.all([
        getRuntimeInfo(),
        pingBackend("M5 marketplace & plugins ready"),
      ]);
      setRuntimeInfo(info);
      setLastPing(ping);
    } catch (err) {
      setIpcError(err instanceof Error ? err.message : String(err));
    } finally {
      setIpcLoading(false);
    }
  }, [setIpcError, setIpcLoading, setLastPing, setRuntimeInfo]);

  // Initial startup: IPC check, restore workspace & tab session, consume CLI startup paths
  useEffect(() => {
    void runIpcVerification();
    void loadInstalledPlugins();
    void restoreLastWorkspace();
    void (async () => {
      await restoreSession();
      const startupPaths = await takeStartupPaths();
      if (startupPaths.length > 0) {
        await handleIncomingPaths(startupPaths);
      }
    })();
  }, [handleIncomingPaths, loadInstalledPlugins, restoreLastWorkspace, restoreSession, runIpcVerification]);

  // Auto-dismiss transient tab group status message
  useEffect(() => {
    if (!tabStatusMessage) return;
    const timer = window.setTimeout(() => {
      clearTabStatusMessage();
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [tabStatusMessage, clearTabStatusMessage]);

  // Listen to single-instance open-paths, file drag-drop, and local file watcher hot-reload
  useEffect(() => {
    let unlistenOpen: (() => void) | undefined;
    let unlistenDrop: (() => void) | undefined;
    let unlistenChanged: (() => void) | undefined;

    void (async () => {
      unlistenOpen = await listenOpenPaths((paths) => {
        void handleIncomingPaths(paths);
      });
      unlistenDrop = await listenFileDrop((paths) => {
        void handleIncomingPaths(paths);
      });
      unlistenChanged = await listenFileChanged((payload) => {
        void handleExternalFileChanged(payload.normalizedKey);
      });
    })();

    return () => {
      unlistenOpen?.();
      unlistenDrop?.();
      unlistenChanged?.();
    };
  }, [handleExternalFileChanged, handleIncomingPaths]);

  // Keep Git status badge synced when workspace changes or window regains focus
  useEffect(() => {
    void refreshGit();
    const onFocus = () => {
      void refreshGit();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [workspaceRoot, refreshGit]);

  // Theme engine lifecycle
  useEffect(() => {
    syncAppliedTheme();

    if (themePrefs.mode === "system") {
      const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
      const onMediaChange = (e: MediaQueryListEvent) => {
        syncAppliedTheme(e.matches ? "dark" : "light");
      };
      mq?.addEventListener("change", onMediaChange);

      let unlistenWinTheme: (() => void) | undefined;
      void (async () => {
        unlistenWinTheme = await listenWindowThemeChange((appearance) => {
          syncAppliedTheme(appearance);
        });
      })();

      return () => {
        mq?.removeEventListener("change", onMediaChange);
        unlistenWinTheme?.();
      };
    }

    if (themePrefs.mode === "schedule") {
      let timerId: number | undefined;

      const scheduleNext = () => {
        if (timerId !== undefined) window.clearTimeout(timerId);
        const { delayMs } = resolveScheduledAppearance(
          new Date(),
          themePrefs.scheduleLightStart,
          themePrefs.scheduleDarkStart
        );
        const safeDelay = Math.min(delayMs, 2147483640);
        timerId = window.setTimeout(() => {
          syncAppliedTheme();
          scheduleNext();
        }, safeDelay);
      };

      const resyncOnWake = () => {
        if (document.visibilityState !== "hidden") {
          syncAppliedTheme();
          scheduleNext();
        }
      };

      scheduleNext();
      window.addEventListener("focus", resyncOnWake);
      document.addEventListener("visibilitychange", resyncOnWake);

      return () => {
        if (timerId !== undefined) window.clearTimeout(timerId);
        window.removeEventListener("focus", resyncOnWake);
        document.removeEventListener("visibilitychange", resyncOnWake);
      };
    }

    return undefined;
  }, [
    syncAppliedTheme,
    themePrefs.mode,
    themePrefs.manualThemeId,
    themePrefs.preferredDarkThemeId,
    themePrefs.preferredLightThemeId,
    themePrefs.scheduleDarkStart,
    themePrefs.scheduleLightStart,
  ]);

  // Main window close guard if any tab has unsaved changes
  useEffect(() => {
    let unlistenClose: (() => void) | undefined;

    void (async () => {
      unlistenClose = await listenWindowCloseRequested(async () => {
        if (allowCloseWindowRef.current) return false;
        const hasDirty = useTabStore.getState().tabs.some((t) => t.isDirty);
        if (hasDirty) {
          setPendingWindowClose(true);
          return true;
        }
        return false;
      });
    })();

    return () => {
      unlistenClose?.();
    };
  }, []);

  const handleOpenFilesDialog = useCallback(async () => {
    const paths = await pickMarkdownFiles();
    if (paths.length > 0) {
      await handleIncomingPaths(paths);
    }
  }, [handleIncomingPaths]);

  const handleOpenWorkspaceDialog = useCallback(async () => {
    const folder = await pickWorkspaceFolder();
    if (folder) {
      await openWorkspace(folder);
    }
  }, [openWorkspace]);

  const requestCloseTab = useCallback(
    (tab: TabItem) => {
      if (tab.isDirty) {
        setPendingCloseTab(tab);
      } else {
        closeTab(tab.id);
      }
    },
    [closeTab]
  );

  // Global workbench keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent(OPEN_FILE_MENU_EVENT));
        return;
      }

      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;

      const key = event.key.toLowerCase();

      if (!event.shiftKey && key === "p") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent(OPEN_QUICK_OPEN_EVENT));
        return;
      }

      if (key === "tab") {
        event.preventDefault();
        cycleTab(event.shiftKey ? -1 : 1);
        return;
      }

      if (!event.shiftKey && key === "b") {
        event.preventDefault();
        toggleSidebar();
        return;
      }

      if (!event.shiftKey && key === "o") {
        event.preventDefault();
        void handleOpenFilesDialog();
        return;
      }

      if (!event.shiftKey && key === "n") {
        event.preventDefault();
        createUntitledTab();
        return;
      }

      if (!event.shiftKey && key === "s") {
        event.preventDefault();
        const currentId = useTabStore.getState().activeTabId;
        if (currentId) void saveTab(currentId);
        return;
      }

      if (event.shiftKey && key === "s") {
        event.preventDefault();
        const currentId = useTabStore.getState().activeTabId;
        if (currentId) void saveTabAs(currentId);
        return;
      }

      if (!event.shiftKey && key === "e") {
        event.preventDefault();
        const currentId = useTabStore.getState().activeTabId;
        if (currentId) toggleTabEditMode(currentId);
        return;
      }

      if (!event.shiftKey && (key === "f" || key === "h")) {
        const current = useTabStore
          .getState()
          .tabs.find((t) => t.id === useTabStore.getState().activeTabId);
        if (current?.kind === "markdown") {
          event.preventDefault();
          window.dispatchEvent(
            new CustomEvent(OPEN_DOC_FIND_EVENT, {
              detail: { replace: key === "h" },
            })
          );
        }
        return;
      }

      if (!event.shiftKey && key === "w") {
        event.preventDefault();
        const current = useTabStore
          .getState()
          .tabs.find((t) => t.id === useTabStore.getState().activeTabId);
        if (current) requestCloseTab(current);
        return;
      }

      if (!event.shiftKey && key === ",") {
        event.preventDefault();
        openSettingsTab();
        return;
      }

      if (event.shiftKey) {
        if (key === "e") {
          event.preventDefault();
          selectActivityView("explorer");
        } else if (key === "f") {
          event.preventDefault();
          useWorkbenchStore.setState({ activeView: "search", sidebarVisible: true });
        } else if (key === "h") {
          event.preventDefault();
          useSearchStore.getState().setShowReplace(true);
          useWorkbenchStore.setState({ activeView: "search", sidebarVisible: true });
        } else if (key === "g") {
          event.preventDefault();
          selectActivityView("git");
        } else if (key === "x") {
          event.preventDefault();
          selectActivityView("marketplace");
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    createUntitledTab,
    cycleTab,
    handleOpenFilesDialog,
    openSettingsTab,
    requestCloseTab,
    saveTab,
    saveTabAs,
    selectActivityView,
    toggleSidebar,
    toggleTabEditMode,
  ]);

  // Sidebar sash resizing
  useEffect(() => {
    if (!isDraggingSash) return;

    const handleMouseMove = (event: MouseEvent) => {
      const delta = event.clientX - dragStartXRef.current;
      setSidebarWidth(dragStartWidthRef.current + delta);
    };
    const handleMouseUp = () => setIsDraggingSash(false);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDraggingSash, setSidebarWidth]);

  const startResize = (event: React.MouseEvent) => {
    event.preventDefault();
    dragStartXRef.current = event.clientX;
    dragStartWidthRef.current = sidebarWidth;
    setIsDraggingSash(true);
  };

  const confirmWindowClose = async () => {
    setPendingWindowClose(false);
    allowCloseWindowRef.current = true;
    if (isTauriRuntime()) {
      await getCurrentWindow().destroy();
    }
  };

  const activeMeta =
    ACTIVITY_ITEMS.find((item) => item.id === activeView) ?? ACTIVITY_ITEMS[0];

  const renderSidebarPanel = () => {
    switch (activeView) {
      case "explorer":
        return <ExplorerPanel onRequestCloseTab={requestCloseTab} />;
      case "search":
        return <SearchPanel />;
      case "git":
        return <GitPanel />;
      case "marketplace":
        return <MarketplacePanel />;
    }
  };

  const modeLabel =
    themePrefs.mode === "system"
      ? "跟随系统"
      : themePrefs.mode === "schedule"
        ? `定时 ${themePrefs.scheduleLightStart}/${themePrefs.scheduleDarkStart}`
        : "手动";

  const viewModeLabel =
    activeTab?.kind === "markdown"
      ? activeTab.viewMode === "read"
        ? "纯阅读"
        : activeTab.viewMode === "split"
          ? "分屏预览"
          : "纯源码"
      : null;

  const handleOpenUpdateDetails = useCallback(() => {
    useUpdateStore.setState({ notify: false });
    openSettingsTab();
    requestAnimationFrame(() => {
      document.getElementById("mdr-updates")?.scrollIntoView({ behavior: "smooth" });
    });
  }, [openSettingsTab]);

  return (
    <div className={`mdr-workbench ${isDraggingSash ? "is-resizing" : ""}`}>
      <TitleBar
        tabs={tabs}
        groups={groups}
        activeTab={activeTab}
        workspaceRoot={workspaceRoot}
        workspaceName={workspaceName}
        sidebarVisible={sidebarVisible}
        onNewMarkdown={() => createUntitledTab(null)}
        onOpenFiles={() => void handleOpenFilesDialog()}
        onOpenWorkspace={() => void handleOpenWorkspaceDialog()}
        onSaveActive={() => {
          if (activeTab?.kind === "markdown") {
            void saveTab(activeTab.id).then((ok) => {
              if (ok) void refreshGit();
            });
          }
        }}
        onSaveAsActive={() => {
          if (activeTab?.kind === "markdown") {
            void saveTabAs(activeTab.id).then((ok) => {
              if (ok) void refreshGit();
            });
          }
        }}
        onReloadActive={() => {
          if (activeTab?.kind === "markdown" && activeTab.filePath) {
            void reloadTabFromDisk(activeTab.id);
          }
        }}
        onExportPdfActive={() => {
          if (activeTab?.kind === "markdown") {
            window.dispatchEvent(new CustomEvent(OPEN_DOC_PDF_EXPORT_EVENT));
          }
        }}
        onCloseActiveTab={() => {
          if (activeTab) requestCloseTab(activeTab);
        }}
        onCloseOtherTabs={() => {
          if (activeTab) closeOtherTabs(activeTab.id);
        }}
        onSelectTab={setActiveTab}
        onOpenFilePath={(filePath) => void openFileTab(filePath)}
        onSearchInWorkspace={(query) => {
          useSearchStore.getState().setQuery(query);
          useWorkbenchStore.setState({ activeView: "search", sidebarVisible: true });
          if (workspaceRoot) {
            void useSearchStore.getState().runSearch();
          }
        }}
        onToggleSidebar={toggleSidebar}
        onOpenUpdateDetails={handleOpenUpdateDetails}
      />
      <UpdateNotice onShow={openSettingsTab} />
      <div className="mdr-workbench-body">
        {/* Left Activity Bar */}
        <aside className="mdr-activity-bar" aria-label="活动栏">
          <div className="mdr-activity-group">
            {ACTIVITY_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = sidebarVisible && activeView === item.id;
              const gitBadge =
                item.id === "git" && gitStatus?.isRepo && gitStatus.totalCount > 0
                  ? gitStatus.totalCount
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`mdr-activity-btn ${isActive ? "is-active" : ""}`}
                  title={`${item.title} (${item.shortcut})`}
                  aria-label={item.title}
                  aria-pressed={isActive}
                  onClick={() => selectActivityView(item.id)}
                >
                  <Icon size={20} strokeWidth={1.8} />
                  {gitBadge > 0 && (
                    <span className="mdr-activity-badge" aria-label={`${gitBadge} 处变更`}>
                      {gitBadge > 99 ? "99+" : gitBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mdr-activity-group">
            <button
              type="button"
              className="mdr-activity-btn"
              title={
                appliedTheme.appearance === "light"
                  ? "快速切换至首选暗色主题"
                  : "快速切换至首选浅色主题"
              }
              aria-label="快速切换明暗主题"
              onClick={quickToggleAppearance}
            >
              {appliedTheme.appearance === "light" ? (
                <Moon size={19} strokeWidth={1.8} />
              ) : (
                <Sun size={19} strokeWidth={1.8} />
              )}
            </button>
            <button
              type="button"
              className={`mdr-activity-btn ${
                activeTab?.kind === "settings" ? "is-active" : ""
              }`}
              title="主题与外观设置 (Ctrl+,)"
              aria-label="打开设置"
              onClick={openSettingsTab}
            >
              <Settings size={19} strokeWidth={1.8} />
            </button>
          </div>
        </aside>

        {/* Collapsible & Resizable Side Bar */}
        {sidebarVisible && (
          <>
            <aside
              className="mdr-sidebar"
              style={{ width: `${sidebarWidth}px` }}
              aria-label={activeMeta.title}
            >
              <div className="mdr-sidebar-header">
                <span>{activeMeta.title}</span>
                <button
                  type="button"
                  className="mdr-icon-btn"
                  title="折叠侧边栏 (Ctrl+B)"
                  aria-label="折叠侧边栏"
                  onClick={toggleSidebar}
                >
                  <PanelLeftClose size={15} />
                </button>
              </div>
              <div
                className={
                  activeView === "explorer" ||
                  activeView === "search" ||
                  activeView === "git" ||
                  activeView === "marketplace"
                    ? "mdr-sidebar-content is-flush"
                    : "mdr-sidebar-content"
                }
              >
                {renderSidebarPanel()}
              </div>
            </aside>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="调整侧边栏宽度"
              className={`mdr-sash ${isDraggingSash ? "is-dragging" : ""}`}
              onMouseDown={startResize}
            />
          </>
        )}

        {/* Main Multi-Tab Content Area */}
        <main className="mdr-main-area">
          <TabBar
            tabs={tabs}
            groups={groups}
            activeTabId={activeTabId}
            appearance={appliedTheme.appearance}
            sidebarVisible={sidebarVisible}
            onSelectTab={setActiveTab}
            onRequestCloseTab={requestCloseTab}
            onCloseOtherTabs={closeOtherTabs}
            onCloseTabsToRight={closeTabsToRight}
            onCreateUntitled={(groupId) => createUntitledTab(groupId ?? null)}
            onShowSidebar={toggleSidebar}
            onRenameTabDisplayTitle={renameTabDisplayTitle}
            onResetTabDisplayTitle={resetTabDisplayTitle}
            onCreateGroupWithTab={(tabId, name) =>
              createGroup({ name, initialTabIds: [tabId], source: "manual" })
            }
            onRenameGroup={renameGroup}
            onSetGroupColor={setGroupColor}
            onRandomizeGroupColor={randomizeGroupColor}
            onToggleGroupCollapsed={toggleGroupCollapsed}
            onSetAllGroupsCollapsed={setAllGroupsCollapsed}
            onAssignTabToGroup={assignTabToGroup}
            onUngroupTabs={ungroupTabs}
            onUngroupAllTabs={ungroupAllTabs}
            onRequestCloseGroupTabs={(group) => {
              const hasDirty = tabs.some((t) => t.groupId === group.id && t.isDirty);
              if (hasDirty) {
                setPendingCloseGroup(group);
              } else {
                closeGroupTabs(group.id, true);
              }
            }}
            onMoveTab={moveTab}
            onMoveGroup={moveGroup}
            onAutoGroup={(mode) => void autoGroupTabsByProject(mode)}
            onOpenGroupRulesSettings={() => {
              openSettingsTab();
              window.setTimeout(() => {
                document
                  .getElementById("mdr-settings-tab-grouping")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }, 60);
            }}
          />

          {tabError && (
            <div className="mdr-banner-error">
              <span>{tabError}</span>
              <button
                type="button"
                className="mdr-mini-btn"
                onClick={clearTabError}
              >
                关闭
              </button>
            </div>
          )}

          {tabStatusMessage && (
            <div className="mdr-banner-info">
              <span>{tabStatusMessage}</span>
              <button
                type="button"
                className="mdr-mini-btn"
                onClick={clearTabStatusMessage}
              >
                关闭
              </button>
            </div>
          )}

          {activeTab?.kind === "markdown" ? (
            <DocumentWorkspaceView
              tab={activeTab}
              onSetViewMode={setTabViewMode}
              onContentChange={updateTabContentFromEditor}
              onSyncPreview={syncTabRenderedPreview}
              onSave={async (id) => {
                const ok = await saveTab(id);
                if (ok) void refreshGit();
                return ok;
              }}
              onSaveAs={async (id) => {
                const ok = await saveTabAs(id);
                if (ok) void refreshGit();
                return ok;
              }}
              onReloadFromDisk={reloadTabFromDisk}
              onDismissConflict={dismissExternalConflict}
              onUpdateScroll={updateTabScroll}
              onOpenRelativeMarkdown={(resolvedPath) => {
                void openFileTab(resolvedPath);
              }}
            />
          ) : activeTab?.kind === "diff" && activeTab.diffData ? (
            <GitDiffView
              diffData={activeTab.diffData}
              contentVersion={activeTab.contentVersion}
              onOpenOriginalFile={(fullPath) => {
                void openFileTab(fullPath);
              }}
            />
          ) : activeTab?.kind === "extension-detail" &&
            activeTab.extensionDetail ? (
            <ExtensionDetailView detail={activeTab.extensionDetail} />
          ) : activeTab?.kind === "settings" ? (
            <SettingsView />
          ) : (
            <div className="mdr-content-scroll">
              <section className="mdr-welcome">
                <header className="mdr-welcome-hero">
                  <h1>
                    <img src={appIcon} width={48} height={48} alt="" />
                    MDReader · 轻量纯本地 Markdown 阅读与编辑器
                  </h1>
                  <p>
                    打开本地 `.md` 默认进入无干扰阅读模式，按 <code>Ctrl+E</code> 一键切入 CodeMirror 6 分屏实时预览，支持全局搜索替换与外部修改热重载。
                  </p>
                </header>

                <div className="mdr-quick-actions">
                  <button
                    type="button"
                    className="mdr-btn-primary"
                    onClick={() => void handleOpenFilesDialog()}
                  >
                    <FolderOpen size={15} />
                    <span>打开 Markdown 文件 (Ctrl+O)</span>
                  </button>
                  <button
                    type="button"
                    className="mdr-btn-secondary"
                    onClick={() => void handleOpenWorkspaceDialog()}
                  >
                    <Files size={15} />
                    <span>打开工作区文件夹</span>
                  </button>
                  <button
                    type="button"
                    className="mdr-btn-secondary"
                    onClick={() => createUntitledTab(null)}
                  >
                    <FilePlus2 size={15} />
                    <span>新建分屏示例文档 (Ctrl+N)</span>
                  </button>
                  <button
                    type="button"
                    className="mdr-btn-secondary"
                    onClick={openSettingsTab}
                  >
                    <Settings size={15} />
                    <span>主题与定时切换 (Ctrl+,)</span>
                  </button>
                </div>

                <div className="mdr-card">
                  <div className="mdr-card-header">
                    <h2 className="mdr-card-title">
                      <Activity size={16} />
                      <span>运行时与 Rust IPC 状态</span>
                    </h2>
                    <button
                      type="button"
                      className="mdr-btn-secondary"
                      disabled={ipcLoading}
                      onClick={() => void runIpcVerification()}
                    >
                      <RefreshCw size={13} />
                      <span>{ipcLoading ? "检测中..." : "重新检测"}</span>
                    </button>
                  </div>

                  {lastPing && !ipcError && (
                    <div className="mdr-status-pill is-ok">
                      <CheckCircle2 size={15} />
                      <span>
                        {lastPing.reply} (ts: {lastPing.serverTimestampMs})
                      </span>
                    </div>
                  )}

                  {ipcError && (
                    <div className="mdr-status-pill is-error">
                      <XCircle size={15} />
                      <span>{ipcError}</span>
                    </div>
                  )}

                  {runtimeInfo && (
                    <div className="mdr-ipc-grid">
                      <div className="mdr-kv">
                        <span className="mdr-kv-label">应用版本</span>
                        <span className="mdr-kv-value">
                          {runtimeInfo.appName} v{runtimeInfo.appVersion}
                        </span>
                      </div>
                      <div className="mdr-kv">
                        <span className="mdr-kv-label">运行平台</span>
                        <span className="mdr-kv-value">
                          {runtimeInfo.os} / {runtimeInfo.arch}
                        </span>
                      </div>
                      <div className="mdr-kv">
                        <span className="mdr-kv-label">当前主题</span>
                        <span className="mdr-kv-value">
                          {appliedTheme.theme.definition.name}
                        </span>
                      </div>
                      <div className="mdr-kv">
                        <span className="mdr-kv-label">单实例支持</span>
                        <span className="mdr-kv-value">
                          {runtimeInfo.capabilities.singleInstance ? "ON" : "OFF"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mdr-card">
                  <h2 className="mdr-card-title">常用快捷键</h2>
                  <div className="mdr-shortcuts-grid">
                    <div className="mdr-shortcut-row">
                      <span>阅读 / 分屏编辑切换</span>
                      <kbd>Ctrl + E</kbd>
                    </div>
                    <div className="mdr-shortcut-row">
                      <span>保存 / 另存为</span>
                      <kbd>Ctrl + S / Shift+S</kbd>
                    </div>
                    <div className="mdr-shortcut-row">
                      <span>当前文档查找 / 替换</span>
                      <kbd>Ctrl + F / H</kbd>
                    </div>
                    <div className="mdr-shortcut-row">
                      <span>工作区全局搜索 / 替换</span>
                      <kbd>Ctrl + Shift + F / H</kbd>
                    </div>
                    <div className="mdr-shortcut-row">
                      <span>打开 / 新建 / 关闭标签</span>
                      <kbd>Ctrl + O / N / W</kbd>
                    </div>
                    <div className="mdr-shortcut-row">
                      <span>折叠侧边栏 / 打开设置</span>
                      <kbd>Ctrl + B / ,</kbd>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Bottom Status Bar */}
      <footer className="mdr-statusbar">
        <div className="mdr-statusbar-group">
          <button
            type="button"
            className="mdr-statusbar-item"
            onClick={toggleSidebar}
            title="切换侧边栏显示 (Ctrl+B)"
          >
            <span>侧边栏：{sidebarVisible ? `${sidebarWidth}px` : "已折叠"}</span>
          </button>
          {gitStatus?.isRepo && gitStatus.branch && (
            <button
              type="button"
              className="mdr-statusbar-item"
              onClick={() => selectActivityView("git")}
              title="打开 Git 版本管理面板 (Ctrl+Shift+G)"
            >
              <GitBranch size={12} />
              <span>{gitStatus.branch}</span>
            </button>
          )}
          <span className="mdr-statusbar-item">
            标签：{tabs.length}
            {groups.length > 0 ? ` · 分组：${groups.length}` : ""}
          </span>
          {activeTab?.kind === "markdown" && (
            <>
              <button
                type="button"
                className="mdr-statusbar-item"
                onClick={() => toggleTabEditMode(activeTab.id)}
                title="切换阅读 / 分屏编辑 (Ctrl+E)"
              >
                <span>视图：{viewModeLabel}</span>
              </button>
              <span className="mdr-statusbar-item">
                标题：{activeTab.toc.length}
              </span>
            </>
          )}
        </div>

        <div className="mdr-statusbar-group">
          <button
            type="button"
            className="mdr-statusbar-item"
            onClick={openSettingsTab}
            title="打开主题与定时切换设置 (Ctrl+,)"
          >
            <span>
              主题：{appliedTheme.theme.definition.name} ({modeLabel})
            </span>
          </button>
          <span className="mdr-statusbar-item">
            {isTauriRuntime() ? "Tauri 2" : "Web Preview"}
          </span>
          <span className="mdr-statusbar-item">M5 · v{runtimeInfo?.appVersion ?? appVersion}</span>
        </div>
      </footer>

      {/* Dirty Tab Close Confirm */}
      <ConfirmDialog
        open={Boolean(pendingCloseTab)}
        title="未保存的文档"
        message={
          pendingCloseTab
            ? `「${pendingCloseTab.title}」包含尚未保存的内容，确定直接关闭并放弃更改吗？`
            : ""
        }
        confirmLabel="放弃并关闭"
        danger
        onConfirm={() => {
          if (pendingCloseTab) {
            closeTab(pendingCloseTab.id);
          }
          setPendingCloseTab(null);
        }}
        onCancel={() => setPendingCloseTab(null)}
      />

      {/* Dirty Group Close Confirm */}
      <ConfirmDialog
        open={Boolean(pendingCloseGroup)}
        title="关闭包含未保存文档的分组"
        message={
          pendingCloseGroup
            ? `分组「${pendingCloseGroup.name}」中包含尚未保存的文档，确定关闭整组并放弃更改吗？`
            : ""
        }
        confirmLabel="放弃并关闭整组"
        danger
        onConfirm={() => {
          if (pendingCloseGroup) {
            closeGroupTabs(pendingCloseGroup.id, true);
          }
          setPendingCloseGroup(null);
        }}
        onCancel={() => setPendingCloseGroup(null)}
      />

      {/* Dirty Window Close Confirm */}
      <ConfirmDialog
        open={pendingWindowClose}
        title="存在未保存的标签页"
        message="当前仍有未保存的文档标签，确定要退出 MDReader 吗？"
        confirmLabel="直接退出"
        danger
        onConfirm={() => void confirmWindowClose()}
        onCancel={() => setPendingWindowClose(false)}
      />
    </div>
  );
}
