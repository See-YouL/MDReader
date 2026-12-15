import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Blocks,
  BookOpen,
  CheckCircle2,
  Files,
  GitBranch,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Sun,
  XCircle,
} from "lucide-react";
import { ExplorerPanel } from "../features/explorer/ExplorerPanel";
import { GitPanel } from "../features/git/GitPanel";
import { MarketplacePanel } from "../features/marketplace/MarketplacePanel";
import { SearchPanel } from "../features/search/SearchPanel";
import {
  getRuntimeInfo,
  isTauriRuntime,
  pingBackend,
} from "../core/platform/ipc";
import {
  type ActivityViewId,
  useWorkbenchStore,
} from "../stores/workbenchStore";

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
  const {
    activeView,
    sidebarVisible,
    sidebarWidth,
    theme,
    runtimeInfo,
    lastPing,
    ipcError,
    ipcLoading,
    selectActivityView,
    toggleSidebar,
    setSidebarWidth,
    toggleTheme,
    setIpcLoading,
    setRuntimeInfo,
    setLastPing,
    setIpcError,
  } = useWorkbenchStore();

  const [isDraggingSash, setIsDraggingSash] = useState(false);
  const dragStartXRef = useRef(0);
  const dragStartWidthRef = useRef(sidebarWidth);

  const runIpcVerification = useCallback(async () => {
    setIpcLoading(true);
    setIpcError(null);
    try {
      const [info, ping] = await Promise.all([
        getRuntimeInfo(),
        pingBackend("M0 workbench ready"),
      ]);
      setRuntimeInfo(info);
      setLastPing(ping);
    } catch (err) {
      setIpcError(err instanceof Error ? err.message : String(err));
    } finally {
      setIpcLoading(false);
    }
  }, [setIpcError, setIpcLoading, setLastPing, setRuntimeInfo]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    void runIpcVerification();
  }, [runIpcVerification]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;

      const key = event.key.toLowerCase();
      if (!event.shiftKey && key === "b") {
        event.preventDefault();
        toggleSidebar();
        return;
      }

      if (event.shiftKey) {
        if (key === "e") {
          event.preventDefault();
          selectActivityView("explorer");
        } else if (key === "f") {
          event.preventDefault();
          selectActivityView("search");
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
  }, [selectActivityView, toggleSidebar]);

  useEffect(() => {
    if (!isDraggingSash) return;

    const handleMouseMove = (event: MouseEvent) => {
      const delta = event.clientX - dragStartXRef.current;
      setSidebarWidth(dragStartWidthRef.current + delta);
    };

    const handleMouseUp = () => {
      setIsDraggingSash(false);
    };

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

  const activeMeta =
    ACTIVITY_ITEMS.find((item) => item.id === activeView) ?? ACTIVITY_ITEMS[0];

  const renderSidebarPanel = () => {
    switch (activeView) {
      case "explorer":
        return <ExplorerPanel />;
      case "search":
        return <SearchPanel />;
      case "git":
        return <GitPanel />;
      case "marketplace":
        return <MarketplacePanel />;
    }
  };

  return (
    <div className={`mdr-workbench ${isDraggingSash ? "is-resizing" : ""}`}>
      <div className="mdr-workbench-body">
        {/* Left Activity Bar */}
        <aside className="mdr-activity-bar" aria-label="活动栏">
          <div className="mdr-activity-group">
            {ACTIVITY_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = sidebarVisible && activeView === item.id;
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
                </button>
              );
            })}
          </div>

          <div className="mdr-activity-group">
            <button
              type="button"
              className="mdr-activity-btn"
              title={
                theme === "wcag-light"
                  ? "切换为 WCAG Dark 暗色主题"
                  : "切换为 WCAG Light 浅色主题"
              }
              aria-label="切换明暗主题"
              onClick={toggleTheme}
            >
              {theme === "wcag-light" ? (
                <Moon size={19} strokeWidth={1.8} />
              ) : (
                <Sun size={19} strokeWidth={1.8} />
              )}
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
              <div className="mdr-sidebar-content">{renderSidebarPanel()}</div>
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

        {/* Main Tab & Content Area */}
        <main className="mdr-main-area">
          <div className="mdr-tabbar">
            <div className="mdr-tabs" role="tablist">
              <div className="mdr-tab is-active" role="tab" aria-selected="true">
                <BookOpen size={14} />
                <span>欢迎使用 MDReader (M0)</span>
              </div>
            </div>
            <div className="mdr-tabbar-actions">
              {!sidebarVisible && (
                <button
                  type="button"
                  className="mdr-icon-btn"
                  title="展开侧边栏 (Ctrl+B)"
                  aria-label="展开侧边栏"
                  onClick={toggleSidebar}
                >
                  <PanelLeftOpen size={15} />
                </button>
              )}
            </div>
          </div>

          <div className="mdr-content-scroll">
            <section className="mdr-welcome">
              <header className="mdr-welcome-hero">
                <h1>MDReader 工作台骨架已就绪（M0）</h1>
                <p>
                  基于 Tauri 2 + React + TypeScript + Vite 构建的类 VS Code 轻量级纯本地 Markdown 阅读与编辑工作台。
                </p>
              </header>

              <div className="mdr-card">
                <div className="mdr-card-header">
                  <h2 className="mdr-card-title">
                    <Activity size={16} />
                    <span>Rust / Tauri IPC 连通性验收</span>
                  </h2>
                  <button
                    type="button"
                    className="mdr-btn-primary"
                    disabled={ipcLoading}
                    onClick={() => void runIpcVerification()}
                  >
                    <RefreshCw size={14} />
                    <span>{ipcLoading ? "检测中..." : "重新测试 IPC"}</span>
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
                      <span className="mdr-kv-label">构建模式</span>
                      <span className="mdr-kv-value">
                        {runtimeInfo.debug ? "Debug (Dev)" : "Release"}
                      </span>
                    </div>
                    <div className="mdr-kv">
                      <span className="mdr-kv-label">平台原生能力</span>
                      <span className="mdr-kv-value">
                        PDF:{runtimeInfo.capabilities.nativePdfExport ? "ON" : "OFF"} ·
                        Git:{runtimeInfo.capabilities.gitCli ? "ON" : "OFF"}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="mdr-card">
                <h2 className="mdr-card-title">工作台交互快捷键（M0 已启用）</h2>
                <div className="mdr-shortcuts-grid">
                  <div className="mdr-shortcut-row">
                    <span>折叠 / 展开侧边栏</span>
                    <kbd>Ctrl + B</kbd>
                  </div>
                  <div className="mdr-shortcut-row">
                    <span>切换资源管理器</span>
                    <kbd>Ctrl + Shift + E</kbd>
                  </div>
                  <div className="mdr-shortcut-row">
                    <span>切换搜索与替换</span>
                    <kbd>Ctrl + Shift + F</kbd>
                  </div>
                  <div className="mdr-shortcut-row">
                    <span>切换 Git 版本管理</span>
                    <kbd>Ctrl + Shift + G</kbd>
                  </div>
                  <div className="mdr-shortcut-row">
                    <span>切换插件市场</span>
                    <kbd>Ctrl + Shift + X</kbd>
                  </div>
                  <div className="mdr-shortcut-row">
                    <span>调整侧边栏宽度</span>
                    <kbd>拖拽侧栏右边界</kbd>
                  </div>
                </div>
              </div>
            </section>
          </div>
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
          <span className="mdr-statusbar-item">
            运行时：{isTauriRuntime() ? "Tauri 2 Desktop" : "Web Preview"}
          </span>
        </div>

        <div className="mdr-statusbar-group">
          <button
            type="button"
            className="mdr-statusbar-item"
            onClick={toggleTheme}
            title="点击切换浅色 / 暗色预览"
          >
            <span>主题：{theme === "wcag-light" ? "WCAG Light" : "WCAG Dark"}</span>
          </button>
          <span className="mdr-statusbar-item">
            IPC：{lastPing && !ipcError ? "已连通" : ipcLoading ? "检测中" : "未连通"}
          </span>
          <span className="mdr-statusbar-item">M0 · v0.1.0</span>
        </div>
      </footer>
    </div>
  );
}
