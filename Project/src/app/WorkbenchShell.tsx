import { UpdateNotice } from "../components/UpdateCard";
import { runCheck, scheduleUpdates } from "../stores/updateStore";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import appIcon from "../../src-tauri/icons/128x128.png";
import {
  Blocks,
  FileText,
  Files,
  FolderKanban,
  GitBranch,
  ListTree,
  Moon,
  PanelLeftClose,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import {
  ENABLE_MARKETPLACE_UI,
  ENABLE_SIDEBAR_SEARCH_UI,
} from "../core/config/featureFlags";
import { installAutoHideScrollbars } from "../core/layout/autoHideScrollbars";
import { isTargetInsideDocumentScope } from "../core/layout/fontScale";
import { useI18n } from "../core/i18n";
import {
  RELEASE_NOTES_VERSION,
  getBundledReleaseNotes,
  shouldShowReleaseNotesOnStartup,
} from "../core/releaseNotes";
import { ConfirmDialog } from "../components/ConfirmDialog";
import {
  DocumentWorkspaceView,
  OPEN_DOC_FIND_EVENT,
  OPEN_DOC_PDF_EXPORT_EVENT,
} from "../components/DocumentWorkspaceView";
import { ExtensionDetailView } from "../components/ExtensionDetailView";
import { GitDiffView } from "../components/GitDiffView";
import {
  SettingsMenuPopover,
  type SettingsSectionId,
} from "../components/SettingsMenuPopover";
import { SettingsView } from "../components/SettingsView";
import { TabBar } from "../components/TabBar";
import {
  OPEN_FILE_MENU_EVENT,
  OPEN_QUICK_OPEN_EVENT,
  TitleBar,
} from "../components/TitleBar";
import {
  broadcastPrefsChanged,
  getPathInfo,
  getRuntimeInfo,
  isTauriRuntime,
  listenFileChanged,
  listenFileDrop,
  listenOpenPaths,
  listenPrefsChanged,
  listenWindowCloseRequested,
  listenWindowThemeChange,
  openNewWindow,
  pickMarkdownFiles,
  pickWorkspaceFolder,
  pingBackend,
  takeStartupPaths,
} from "../core/platform/ipc";
import { resolveScheduledAppearance } from "../core/theme/schedule";
import { WorkspacesPanel } from "../features/workspaces/WorkspacesPanel";
import { ExplorerPanel } from "../features/explorer/ExplorerPanel";
import { OpenDocumentsPanel } from "../features/explorer/OpenDocumentsPanel";
import { OutlinePanel } from "../features/explorer/OutlinePanel";
import { GitPanel } from "../features/git/GitPanel";
import { MarketplacePanel } from "../features/marketplace/MarketplacePanel";
import { SearchPanel } from "../features/search/SearchPanel";
import { useGitStore } from "../stores/gitStore";
import { usePluginStore } from "../stores/pluginStore";
import { useSearchStore } from "../stores/searchStore";
import {
  hasLegacyInstallMarkers,
  useSettingsStore,
} from "../stores/settingsStore";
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

const ALL_ACTIVITY_ITEMS: ActivityItem[] = [
  { id: "explorer", title: "资源管理器", shortcut: "Ctrl+Shift+E", icon: Files },
  { id: "openDocuments", title: "已打开文档", shortcut: "Ctrl+Shift+D", icon: FileText },
  { id: "outline", title: "大纲", shortcut: "Ctrl+Shift+O", icon: ListTree },
  { id: "workspaces", title: "工作区管理器", shortcut: "Ctrl+Shift+M", icon: FolderKanban },
  { id: "search", title: "搜索与替换", shortcut: "Ctrl+Shift+F", icon: Search },
  { id: "git", title: "源代码管理", shortcut: "Ctrl+Shift+G", icon: GitBranch },
  { id: "marketplace", title: "插件市场", shortcut: "Ctrl+Shift+X", icon: Blocks },
];

const ACTIVITY_ITEM_MAP = new Map<ActivityViewId, ActivityItem>(
  ALL_ACTIVITY_ITEMS.map((item) => [item.id, item])
);

export function WorkbenchShell() {
  useEffect(scheduleUpdates, []);
  useEffect(() => installAutoHideScrollbars(), []);
  const {
    activeView,
    activityOrder,
    sidebarVisible,
    sidebarWidth,
    selectActivityView,
    reorderActivityView,
    reloadActivityOrder,
    toggleSidebar,
    setSidebarWidth,
    setIpcLoading,
    setRuntimeInfo,
    setLastPing,
    setIpcError,
  } = useWorkbenchStore();

  const orderedActivityItems = useMemo(
    () =>
      activityOrder
        .map((id) => ACTIVITY_ITEM_MAP.get(id))
        .filter((item): item is ActivityItem => Boolean(item)),
    [activityOrder]
  );

  const { locale, setLocale, messages, format } = useI18n();
  const {
    themePrefs,
    appliedTheme,
    setThemeMode,
    setManualAppearance,
    setActiveSettingsSection,
    stepDocFontSize,
    resetDocFontSize,
    stepUiFontScale,
    resetUiFontScale,
    quickToggleAppearance,
    syncAppliedTheme,
    reloadFromStorage,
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
    openReleaseNotesTab,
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
    folders: workspaceFolders,
    rootPath: workspaceRoot,
    rootName: workspaceName,
    activeGitRoot,
    openWorkspace,
    addFolderToWorkspace,
    reloadSavedWorkspaces,
    restoreLastWorkspace,
  } = useWorkspaceStore();
  const gitStatus = useGitStore((s) => s.status);
  const refreshGit = useGitStore((s) => s.refresh);
  const loadInstalledPlugins = usePluginStore((s) => s.loadInstalled);
  const installLocalPlugin = usePluginStore((s) => s.installLocalFile);

  const [isDraggingSash, setIsDraggingSash] = useState(false);
  const [activityDrag, setActivityDrag] = useState<{
    draggedId: ActivityViewId;
    insertSlot: number;
  } | null>(null);
  const activityGroupRef = useRef<HTMLDivElement | null>(null);
  const suppressActivityClickUntilRef = useRef(0);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [zoomToast, setZoomToast] = useState<string | null>(null);
  const zoomToastTimerRef = useRef<number | null>(null);
  const pointerInsideDocRef = useRef(false);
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
            if (ENABLE_MARKETPLACE_UI) {
              useWorkbenchStore.setState({
                activeView: "marketplace",
                sidebarVisible: true,
              });
              await installLocalPlugin(info.path);
            }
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

  // Initial startup: IPC check, restore workspace & tab session, consume CLI startup paths, show What's New on upgrade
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

      // On first launch after upgrading from an older version, show What's New
      const isSecondaryWindow =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).has("winId");
      if (!isSecondaryWindow) {
        const settings = useSettingsStore.getState();
        const shouldShow = shouldShowReleaseNotesOnStartup(
          RELEASE_NOTES_VERSION,
          settings.lastSeenAppVersion,
          hasLegacyInstallMarkers()
        );
        settings.markVersionSeen(RELEASE_NOTES_VERSION);
        if (shouldShow && startupPaths.length === 0) {
          const notes = getBundledReleaseNotes(settings.locale);
          openReleaseNotesTab(notes.title, notes.content);
        }
      }
    })();
  }, [
    handleIncomingPaths,
    loadInstalledPlugins,
    openReleaseNotesTab,
    restoreLastWorkspace,
    restoreSession,
    runIpcVerification,
  ]);

  // Allow opening Release Notes anytime from Settings menu or About section
  useEffect(() => {
    const onOpenReleaseNotes = () => {
      const currentLocale = useSettingsStore.getState().locale;
      const notes = getBundledReleaseNotes(currentLocale);
      openReleaseNotesTab(notes.title, notes.content);
    };
    window.addEventListener("mdreader:open-release-notes", onOpenReleaseNotes);
    return () =>
      window.removeEventListener(
        "mdreader:open-release-notes",
        onOpenReleaseNotes
      );
  }, [openReleaseNotesTab]);

  const showZoomToast = useCallback((text: string) => {
    setZoomToast(text);
    if (zoomToastTimerRef.current !== null) {
      window.clearTimeout(zoomToastTimerRef.current);
    }
    zoomToastTimerRef.current = window.setTimeout(() => {
      setZoomToast(null);
      zoomToastTimerRef.current = null;
    }, 1200);
  }, []);

  const openSettingsSection = useCallback(
    (section: SettingsSectionId) => {
      setActiveSettingsSection(section);
      openSettingsTab();
    },
    [openSettingsTab, setActiveSettingsSection]
  );

  // Sync shared preferences & saved workspaces across multi-window instances
  useEffect(() => {
    let unlistenPrefs: (() => void) | undefined;
    void (async () => {
      unlistenPrefs = await listenPrefsChanged(() => {
        reloadFromStorage();
        reloadSavedWorkspaces();
        reloadActivityOrder();
      });
    })();
    return () => {
      unlistenPrefs?.();
    };
  }, [reloadActivityOrder, reloadFromStorage, reloadSavedWorkspaces]);

  // Partitioned Ctrl+Wheel and pointer-scope tracking for document vs global font zoom
  useEffect(() => {
    const onPointerMove = (event: MouseEvent) => {
      pointerInsideDocRef.current = isTargetInsideDocumentScope(event.target);
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const dir: 1 | -1 = event.deltaY < 0 ? 1 : -1;
      if (isTargetInsideDocumentScope(event.target)) {
        const next = stepDocFontSize(dir);
        showZoomToast(format(messages.zoomToast.docFont, { size: next }));
      } else {
        const next = stepUiFontScale(dir);
        showZoomToast(
          format(messages.zoomToast.uiScale, { percent: Math.round(next * 100) })
        );
      }
      void broadcastPrefsChanged();
    };
    window.addEventListener("mousemove", onPointerMove, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("wheel", onWheel);
    };
  }, [format, messages.zoomToast.docFont, messages.zoomToast.uiScale, showZoomToast, stepDocFontSize, stepUiFontScale]);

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
  }, [workspaceRoot, activeGitRoot, refreshGit]);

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

  const handleAddFolderDialog = useCallback(async () => {
    const folder = await pickWorkspaceFolder();
    if (folder) {
      await addFolderToWorkspace(folder);
    }
  }, [addFolderToWorkspace]);

  const handleOpenFolderNewWindow = useCallback(async () => {
    const folder = await pickWorkspaceFolder();
    if (folder) {
      await openNewWindow({ folderPath: folder });
    }
  }, []);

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
        openSettingsSection("general");
        return;
      }

      // Partitioned Ctrl + =/+/−/0 font scaling
      if (
        !event.altKey &&
        (event.key === "=" ||
          event.key === "+" ||
          event.key === "-" ||
          event.key === "_" ||
          event.key === "0" ||
          event.code === "NumpadAdd" ||
          event.code === "NumpadSubtract" ||
          event.code === "Numpad0")
      ) {
        event.preventDefault();
        const inDoc =
          isTargetInsideDocumentScope(document.activeElement) ||
          pointerInsideDocRef.current;
        if (event.key === "0" || event.code === "Numpad0") {
          if (inDoc) {
            const next = resetDocFontSize();
            showZoomToast(format(messages.zoomToast.docFont, { size: next }));
          } else {
            const next = resetUiFontScale();
            showZoomToast(
              format(messages.zoomToast.uiScale, { percent: Math.round(next * 100) })
            );
          }
        } else {
          const dir: 1 | -1 =
            event.key === "=" || event.key === "+" || event.code === "NumpadAdd"
              ? 1
              : -1;
          if (inDoc) {
            const next = stepDocFontSize(dir);
            showZoomToast(format(messages.zoomToast.docFont, { size: next }));
          } else {
            const next = stepUiFontScale(dir);
            showZoomToast(
              format(messages.zoomToast.uiScale, { percent: Math.round(next * 100) })
            );
          }
        }
        void broadcastPrefsChanged();
        return;
      }

      if (event.shiftKey) {
        if (key === "m") {
          event.preventDefault();
          selectActivityView("workspaces");
        } else if (key === "e") {
          event.preventDefault();
          selectActivityView("explorer");
        } else if (key === "d") {
          event.preventDefault();
          selectActivityView("openDocuments");
        } else if (key === "o") {
          event.preventDefault();
          selectActivityView("outline");
        } else if (key === "f" && ENABLE_SIDEBAR_SEARCH_UI) {
          event.preventDefault();
          useWorkbenchStore.setState({ activeView: "search", sidebarVisible: true });
        } else if (key === "h" && ENABLE_SIDEBAR_SEARCH_UI) {
          event.preventDefault();
          useSearchStore.getState().setShowReplace(true);
          useWorkbenchStore.setState({ activeView: "search", sidebarVisible: true });
        } else if (key === "g") {
          event.preventDefault();
          selectActivityView("git");
        } else if (key === "x" && ENABLE_MARKETPLACE_UI) {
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
    format,
    handleOpenFilesDialog,
    messages.zoomToast.docFont,
    messages.zoomToast.uiScale,
    openSettingsSection,
    requestCloseTab,
    resetDocFontSize,
    resetUiFontScale,
    saveTab,
    saveTabAs,
    selectActivityView,
    showZoomToast,
    stepDocFontSize,
    stepUiFontScale,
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

  const startActivityDrag = useCallback(
    (id: ActivityViewId, startEvent: React.PointerEvent<HTMLButtonElement>) => {
      if (startEvent.button !== 0) return;
      const startY = startEvent.clientY;
      let activeDrag: { draggedId: ActivityViewId; insertSlot: number } | null = null;

      const computeInsertSlot = (clientY: number): number => {
        const groupEl = activityGroupRef.current;
        if (!groupEl) return 0;
        const buttons = Array.from(
          groupEl.querySelectorAll<HTMLButtonElement>("button[data-activity-id]")
        );
        for (let i = 0; i < buttons.length; i += 1) {
          const rect = buttons[i].getBoundingClientRect();
          if (clientY < rect.top + rect.height / 2) {
            return i;
          }
        }
        return buttons.length;
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("keydown", onKeyDown, true);
      };

      const onMove = (ev: PointerEvent) => {
        if (!activeDrag && Math.abs(ev.clientY - startY) < 5) return;
        const slot = computeInsertSlot(ev.clientY);
        activeDrag = { draggedId: id, insertSlot: slot };
        setActivityDrag(activeDrag);
      };

      const onCancel = () => {
        if (activeDrag) {
          suppressActivityClickUntilRef.current = performance.now() + 240;
        }
        activeDrag = null;
        setActivityDrag(null);
        cleanup();
      };

      const onKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === "Escape") {
          ev.preventDefault();
          ev.stopPropagation();
          onCancel();
        }
      };

      const onUp = () => {
        if (activeDrag) {
          suppressActivityClickUntilRef.current = performance.now() + 240;
          reorderActivityView(activeDrag.draggedId, activeDrag.insertSlot);
          void broadcastPrefsChanged();
        }
        activeDrag = null;
        setActivityDrag(null);
        cleanup();
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onKeyDown, true);
    },
    [reorderActivityView]
  );

  const activeMeta =
    orderedActivityItems.find((item) => item.id === activeView) ??
    orderedActivityItems[0] ??
    ALL_ACTIVITY_ITEMS[0];

  const renderSidebarPanel = () => {
    switch (activeView) {
      case "workspaces":
        return <WorkspacesPanel />;
      case "explorer":
        return <ExplorerPanel />;
      case "openDocuments":
        return <OpenDocumentsPanel onRequestCloseTab={requestCloseTab} />;
      case "outline":
        return <OutlinePanel />;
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
      ? messages.statusbar.modeSystem
      : themePrefs.mode === "schedule"
        ? `${messages.statusbar.modeSchedule} ${themePrefs.scheduleLightStart}/${themePrefs.scheduleDarkStart}`
        : messages.statusbar.modeManual;

  const handleOpenUpdateDetails = useCallback(() => {
    useUpdateStore.setState({ notify: false });
    openSettingsSection("updates");
  }, [openSettingsSection]);

  return (
    <div className={`mdr-workbench ${isDraggingSash ? "is-resizing" : ""}`}>
      <TitleBar
        tabs={tabs}
        groups={groups}
        activeTab={activeTab}
        workspaceRoot={workspaceRoot}
        workspaceName={workspaceName}
        workspaceFolders={workspaceFolders}
        sidebarVisible={sidebarVisible}
        onNewMarkdown={() => createUntitledTab(null)}
        onOpenFiles={() => void handleOpenFilesDialog()}
        onOpenWorkspace={() => void handleOpenWorkspaceDialog()}
        onAddFolderToWorkspace={() => void handleAddFolderDialog()}
        onNewWindow={() => void openNewWindow()}
        onOpenFolderInNewWindow={() => void handleOpenFolderNewWindow()}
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
          <div
            ref={activityGroupRef}
            className={`mdr-activity-group ${activityDrag ? "is-reordering" : ""}`}
          >
            {orderedActivityItems.map((item, idx) => {
              const Icon = item.icon;
              const isActive = sidebarVisible && activeView === item.id;
              const isDragging = activityDrag?.draggedId === item.id;
              const dropBefore =
                activityDrag !== null && activityDrag.insertSlot === idx;
              const dropAfter =
                activityDrag !== null &&
                idx === orderedActivityItems.length - 1 &&
                activityDrag.insertSlot === orderedActivityItems.length;
              const gitBadge =
                item.id === "git" && gitStatus?.isRepo && gitStatus.totalCount > 0
                  ? gitStatus.totalCount
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-activity-id={item.id}
                  className={`mdr-activity-btn ${isActive ? "is-active" : ""} ${
                    isDragging ? "is-dragging" : ""
                  } ${dropBefore ? "is-drop-before" : ""} ${
                    dropAfter ? "is-drop-after" : ""
                  }`}
                  title={`${messages.activity[item.id]} (${item.shortcut})`}
                  aria-label={messages.activity[item.id]}
                  aria-pressed={isActive}
                  onPointerDown={(e) => startActivityDrag(item.id, e)}
                  onClick={() => {
                    if (performance.now() < suppressActivityClickUntilRef.current) {
                      return;
                    }
                    selectActivityView(item.id);
                  }}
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

          <div className="mdr-activity-group mdr-activity-bottom">
            <button
              type="button"
              className="mdr-activity-btn"
              title={
                appliedTheme.appearance === "light"
                  ? messages.activity.quickToggleDark
                  : messages.activity.quickToggleLight
              }
              aria-label={messages.activity.quickToggleDark}
              onClick={() => {
                quickToggleAppearance();
                void broadcastPrefsChanged();
              }}
            >
              {appliedTheme.appearance === "light" ? (
                <Moon size={19} strokeWidth={1.8} />
              ) : (
                <Sun size={19} strokeWidth={1.8} />
              )}
            </button>
            <button
              type="button"
              data-settings-gear="true"
              className={`mdr-activity-btn ${
                settingsMenuOpen || activeTab?.kind === "settings" ? "is-active" : ""
              }`}
              title={`${messages.activity.settings} (Ctrl+,)`}
              aria-label={messages.activity.settings}
              aria-haspopup="menu"
              aria-expanded={settingsMenuOpen}
              onClick={() => setSettingsMenuOpen((v) => !v)}
            >
              <Settings size={19} strokeWidth={1.8} />
            </button>

            <SettingsMenuPopover
              open={settingsMenuOpen}
              locale={locale}
              themeMode={themePrefs.mode}
              appearance={appliedTheme.appearance}
              labels={messages.settingsMenu}
              onClose={() => setSettingsMenuOpen(false)}
              onOpenSettingsSection={openSettingsSection}
              onSelectThemeMode={(mode) => {
                setThemeMode(mode);
                void broadcastPrefsChanged();
              }}
              onSelectQuickAppearance={(app) => {
                setManualAppearance(app);
                void broadcastPrefsChanged();
              }}
              onSelectLocale={(nextLocale) => {
                setLocale(nextLocale);
                void broadcastPrefsChanged();
              }}
              onOpenReleaseNotes={() => {
                window.dispatchEvent(new CustomEvent("mdreader:open-release-notes"));
              }}
              onCheckUpdates={() => {
                openSettingsSection("updates");
                void runCheck(true);
              }}
            />
          </div>
        </aside>

        {/* Collapsible & Resizable Side Bar */}
        {sidebarVisible && (
          <>
            <aside
              className="mdr-sidebar"
              style={{ width: `${sidebarWidth}px` }}
              aria-label={messages.activity[activeMeta.id]}
            >
              <div className="mdr-sidebar-header">
                <span>{messages.activity[activeMeta.id]}</span>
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
                  activeView === "workspaces" ||
                  activeView === "explorer" ||
                  activeView === "openDocuments" ||
                  activeView === "outline" ||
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
            onOpenGroupRulesSettings={() => openSettingsSection("tabs")}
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
            <SettingsView
              onOpenReleaseNotes={version => {
                const notes = getBundledReleaseNotes(useSettingsStore.getState().locale, version);
                openReleaseNotesTab(notes.title, notes.content);
              }}
            />
          ) : (
            <div className="mdr-empty-stage" aria-label="MDReader">
              <img
                src={appIcon}
                alt=""
                className="mdr-empty-stage-logo"
                draggable={false}
              />
            </div>
          )}
        </main>
      </div>

      {/* Bottom Status Bar (Minimalist: Left Git status, Right Theme status) */}
      <footer className="mdr-statusbar">
        <div className="mdr-statusbar-group">
          {gitStatus?.isRepo && gitStatus.branch && (
            <button
              type="button"
              className="mdr-statusbar-item"
              onClick={() => selectActivityView("git")}
              title="打开 Git 版本管理面板 (Ctrl+Shift+G)"
            >
              <GitBranch size={12} />
              <span>
                {gitStatus.branch}
                {gitStatus.totalCount > 0 ? `* (${gitStatus.totalCount})` : ""}
              </span>
            </button>
          )}
        </div>

        <div className="mdr-statusbar-group">
          <button
            type="button"
            className="mdr-statusbar-item"
            onClick={() => openSettingsSection("appearance")}
            title={`${messages.settingsNav.appearance} (Ctrl+,)`}
          >
            <span>
              {messages.statusbar.themePrefix}
              {appliedTheme.theme.definition.name} ({modeLabel})
            </span>
          </button>
        </div>
      </footer>

      {zoomToast && (
        <div className="mdr-zoom-toast" role="status" aria-live="polite">
          {zoomToast}
        </div>
      )}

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
