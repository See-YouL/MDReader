import { useEffect, useState } from "react";
import {
  Check,
  Download,
  FolderInput,
  Palette,
  Power,
  Puzzle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import {
  type InstalledPlugin,
  type OpenVsxExtensionItem,
  pickPluginPackageFile,
} from "../../core/platform/ipc";
import { BUILTIN_CALLOUT_PLUGIN_ID } from "../../core/plugins/builtin/calloutPlugin";
import {
  type MarketplaceSubTab,
  usePluginStore,
} from "../../stores/pluginStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useTabStore } from "../../stores/tabStore";

const POPULAR_THEMES = [
  "One Dark Pro",
  "Dracula",
  "Tokyo Night",
  "Nord",
  "GitHub Theme",
  "Catppuccin",
];

function formatDownloads(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function MarketplacePanel() {
  const {
    installed,
    builtinCalloutEnabled,
    registryUrl,
    proxyUrl,
    activeSubTab,
    searchQuery,
    categoryFilter,
    remoteResults,
    remoteTotal,
    searchingRemote,
    installingId,
    error,
    notice,
    setActiveSubTab,
    setSearchQuery,
    setCategoryFilter,
    setRegistryConfig,
    clearMessages,
    loadInstalled,
    searchRemote,
    installLocalFile,
    installRemoteExtension,
    togglePluginEnabled,
    uninstallPlugin,
    toggleBuiltinCallout,
  } = usePluginStore();

  const setManualThemeId = useSettingsStore((s) => s.setManualThemeId);
  const openExtensionDetailTab = useTabStore((s) => s.openExtensionDetailTab);

  const [showNetworkConfig, setShowNetworkConfig] = useState(false);
  const [draftRegistry, setDraftRegistry] = useState(registryUrl);
  const [draftProxy, setDraftProxy] = useState(proxyUrl);
  const [pendingUninstall, setPendingUninstall] =
    useState<InstalledPlugin | null>(null);

  useEffect(() => {
    void loadInstalled();
  }, [loadInstalled]);

  useEffect(() => {
    if (
      (activeSubTab === "themes" || activeSubTab === "browse") &&
      remoteResults.length === 0 &&
      !searchingRemote
    ) {
      void searchRemote();
    }
  }, [activeSubTab]);

  const installedById = new Map(installed.map((p) => [p.id.toLowerCase(), p]));

  const handleImportLocal = async () => {
    const path = await pickPluginPackageFile();
    if (path) {
      await installLocalFile(path);
    }
  };

  const openBuiltinCalloutDetail = () => {
    openExtensionDetailTab({
      id: BUILTIN_CALLOUT_PLUGIN_ID,
      source: "builtin",
      title: "Callout 提示框语法（内置示例插件）",
      publisher: "MDReader",
      version: "0.1.0",
      description:
        "基于 MDReaderPluginAPI 开发的官方示例 Markdown 语法扩展，支持 GitHub / Obsidian 风格提示框（> [!NOTE]、[!TIP]、[!IMPORTANT]、[!WARNING]、[!CAUTION]）以及第三方声明式 .zip 插件扩展自定义 Callout。",
      permissions: ["注册 markdown-it 块级语法规则（纯内置安全执行）"],
      readme: `# Callout 提示框语法扩展\n\n本插件通过 \`MDReaderPluginAPI.registerMarkdownPlugin\` 注册，演示 MDReader 轻量原生功能扩展机制。\n\n## 支持的语法示例\n\n> [!NOTE]\n> 说明提示框，适合补充背景信息。\n\n> [!TIP] 实用技巧\n> 支持在标记后自定义提示框标题。\n\n> [!WARNING]\n> 警告提示框，突出潜在风险或注意事项。\n`,
    });
  };

  const openInstalledDetail = (plugin: InstalledPlugin) => {
    openExtensionDetailTab({
      id: plugin.id,
      source: "installed",
      title: plugin.displayName,
      publisher: plugin.publisher,
      version: plugin.version,
      description: plugin.description,
      permissions: plugin.permissions,
      readme: plugin.readme ?? undefined,
      installedPlugin: plugin,
    });
  };

  const openRemoteDetail = (item: OpenVsxExtensionItem) => {
    const existing = installedById.get(item.id.toLowerCase());
    openExtensionDetailTab({
      id: item.id,
      source: "openvsx",
      title: item.displayName,
      publisher: item.namespace,
      version: item.version,
      description: item.description,
      permissions: [
        "声明式 .vsix 主题与 Markdown 预览样式（零 JS 脚本执行，自动过滤外部样式链接）",
      ],
      installedPlugin: existing,
      remoteItem: item,
    });
  };

  const tabs: { id: MarketplaceSubTab; label: string }[] = [
    { id: "installed", label: `已安装 (${installed.length + 1})` },
    { id: "themes", label: "主题市场" },
    { id: "browse", label: "浏览扩展" },
  ];

  const filteredInstalled = installed.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.displayName.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mdr-mkt-panel">
      {/* Sub-navigation Tabs */}
      <div className="mdr-mkt-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`mdr-mkt-tab ${activeSubTab === t.id ? "is-active" : ""}`}
            onClick={() => setActiveSubTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Search & Local Import Controls */}
      <div className="mdr-mkt-controls">
        <div className="mdr-search-box">
          <input
            type="text"
            className="mdr-search-input"
            placeholder={
              activeSubTab === "installed"
                ? "筛选已安装扩展..."
                : "在 Open VSX 搜索 VS Code 主题/扩展..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && activeSubTab !== "installed") {
                e.preventDefault();
                void searchRemote();
              }
            }}
          />
          {activeSubTab !== "installed" && (
            <button
              type="button"
              className="mdr-mini-btn"
              title="搜索 Open VSX"
              disabled={searchingRemote}
              onClick={() => void searchRemote()}
            >
              <Search size={13} />
            </button>
          )}
        </div>

        <div className="mdr-mkt-actions">
          <button
            type="button"
            className="mdr-filter-toggle"
            title="从本地导入 .vsix 或 .zip 插件包（也可直接拖入窗口）"
            disabled={installingId !== null}
            onClick={() => void handleImportLocal()}
          >
            <FolderInput size={12} />
            <span>导入 .vsix/.zip</span>
          </button>

          <button
            type="button"
            className={`mdr-filter-toggle ${showNetworkConfig ? "is-active" : ""}`}
            title="自定义 Open VSX 镜像源或代理"
            onClick={() => setShowNetworkConfig((v) => !v)}
          >
            <SlidersHorizontal size={12} />
            <span>源/代理</span>
          </button>

          {activeSubTab !== "installed" && (
            <button
              type="button"
              className="mdr-filter-toggle"
              disabled={searchingRemote}
              onClick={() => void searchRemote()}
            >
              <RefreshCw size={12} />
              <span>刷新</span>
            </button>
          )}
        </div>

        {activeSubTab === "browse" && (
          <div className="mdr-mkt-category-row">
            <select
              className="mdr-git-branch-select"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                window.setTimeout(() => void searchRemote(), 0);
              }}
            >
              <option value="">全部分类</option>
              <option value="Themes">配色主题 (Themes)</option>
              <option value="Programming Languages">Markdown / 语言样式</option>
              <option value="Other">其他扩展</option>
            </select>
          </div>
        )}

        {activeSubTab === "themes" && (
          <div className="mdr-mkt-chips">
            {POPULAR_THEMES.map((name) => (
              <button
                key={name}
                type="button"
                className="mdr-mkt-chip"
                onClick={() => void searchRemote(name)}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        {showNetworkConfig && (
          <div className="mdr-mkt-net-box">
            <input
              type="text"
              className="mdr-search-filter-input"
              placeholder="市场源地址（默认 https://open-vsx.org）"
              value={draftRegistry}
              onChange={(e) => setDraftRegistry(e.target.value)}
            />
            <input
              type="text"
              className="mdr-search-filter-input"
              placeholder="HTTP/SOCKS 代理（可选，如 http://127.0.0.1:7890）"
              value={draftProxy}
              onChange={(e) => setDraftProxy(e.target.value)}
            />
            <button
              type="button"
              className="mdr-btn-primary mdr-btn-compact"
              onClick={() => {
                setRegistryConfig(draftRegistry, draftProxy);
                setShowNetworkConfig(false);
              }}
            >
              保存源配置
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="mdr-inline-error">
          <span>{error}</span>
          <button type="button" className="mdr-mini-btn" onClick={clearMessages}>
            <X size={12} />
          </button>
        </div>
      )}

      {notice && (
        <div className="mdr-search-status-ok mdr-git-notice">
          <span>{notice}</span>
          <button type="button" className="mdr-mini-btn" onClick={clearMessages}>
            <X size={12} />
          </button>
        </div>
      )}

      {/* Results List */}
      <div className="mdr-mkt-list">
        {activeSubTab === "installed" ? (
          <>
            {/* Built-in Callout Example Plugin */}
            <div
              className="mdr-mkt-item"
              onClick={openBuiltinCalloutDetail}
            >
              <div className="mdr-mkt-item-top">
                <div className="mdr-mkt-item-title">
                  <Sparkles size={14} className="mdr-text-accent" />
                  <span>Callout 提示框语法</span>
                </div>
                <span className="mdr-panel-badge">内置示例</span>
              </div>
              <p className="mdr-mkt-item-desc">
                支持 &gt; [!NOTE] / [!TIP] / [!WARNING] 提示框渲染（MDReaderPluginAPI 示例）。
              </p>
              <div
                className="mdr-mkt-item-footer"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="mdr-mkt-meta">MDReader · v0.1.0</span>
                <button
                  type="button"
                  className={`mdr-btn-compact ${
                    builtinCalloutEnabled ? "mdr-btn-secondary" : "mdr-btn-primary"
                  }`}
                  onClick={() => toggleBuiltinCallout(!builtinCalloutEnabled)}
                >
                  <Power size={11} />
                  <span>{builtinCalloutEnabled ? "已启用" : "已禁用"}</span>
                </button>
              </div>
            </div>

            {filteredInstalled.length === 0 ? (
              <p className="mdr-empty-note">
                尚未安装第三方插件。可切换到「主题市场」一键安装热门 VS Code 主题，或直接将本地 <code>.vsix</code> / <code>.zip</code> 拖入窗口。
              </p>
            ) : (
              filteredInstalled.map((plugin) => (
                <div
                  key={plugin.id}
                  className={`mdr-mkt-item ${plugin.enabled ? "" : "is-disabled"}`}
                  onClick={() => openInstalledDetail(plugin)}
                >
                  <div className="mdr-mkt-item-top">
                    <div className="mdr-mkt-item-title">
                      {plugin.themes.length > 0 ? (
                        <Palette size={14} className="mdr-text-accent" />
                      ) : (
                        <Puzzle size={14} className="mdr-text-accent" />
                      )}
                      <span>{plugin.displayName}</span>
                    </div>
                    <span className="mdr-panel-badge">
                      {plugin.kind === "vsix" ? "VSIX" : "原生"}
                    </span>
                  </div>
                  <p className="mdr-mkt-item-desc">
                    {plugin.description || `${plugin.themes.length} 个主题 · ${plugin.previewStyles.length} 个样式`}
                  </p>
                  <div
                    className="mdr-mkt-item-footer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="mdr-mkt-meta">
                      {plugin.publisher} · v{plugin.version}
                    </span>
                    <div className="mdr-mkt-item-btns">
                      {plugin.enabled && plugin.themes.length > 0 && (
                        <button
                          type="button"
                          className="mdr-btn-primary mdr-btn-compact"
                          title={`立即应用主题：${plugin.themes[0].label}`}
                          onClick={() => setManualThemeId(plugin.themes[0].id)}
                        >
                          应用
                        </button>
                      )}
                      <button
                        type="button"
                        className="mdr-mini-btn"
                        title={plugin.enabled ? "禁用插件" : "启用插件"}
                        onClick={() =>
                          void togglePluginEnabled(plugin.id, !plugin.enabled)
                        }
                      >
                        <Power size={12} />
                      </button>
                      <button
                        type="button"
                        className="mdr-mini-btn"
                        title="卸载插件"
                        onClick={() => setPendingUninstall(plugin)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </>
        ) : (
          <>
            {searchingRemote && (
              <p className="mdr-empty-note">正在连接 Open VSX 检索扩展...</p>
            )}

            {!searchingRemote && remoteResults.length === 0 && !error && (
              <p className="mdr-empty-note">未找到匹配的扩展，可尝试更换关键词。</p>
            )}

            {!searchingRemote && remoteResults.length > 0 && (
              <div className="mdr-search-summary">
                <span>Open VSX 共 {remoteTotal} 项结果</span>
                <span>兼容声明式主题/样式</span>
              </div>
            )}

            {remoteResults.map((item) => {
              const existing = installedById.get(item.id.toLowerCase());
              const hasUpdate =
                existing && existing.version !== item.version;
              const isInstalling = installingId === item.id;

              return (
                <div
                  key={item.id}
                  className="mdr-mkt-item"
                  onClick={() => openRemoteDetail(item)}
                >
                  <div className="mdr-mkt-item-top">
                    <div className="mdr-mkt-item-title">
                      {item.iconUrl ? (
                        <img
                          src={item.iconUrl}
                          alt=""
                          className="mdr-mkt-icon"
                          loading="lazy"
                        />
                      ) : (
                        <Palette size={14} className="mdr-text-accent" />
                      )}
                      <span>{item.displayName}</span>
                    </div>
                    <span className="mdr-mkt-meta">
                      ↓ {formatDownloads(item.downloadCount)}
                    </span>
                  </div>
                  <p className="mdr-mkt-item-desc">
                    {item.description || item.id}
                  </p>
                  <div
                    className="mdr-mkt-item-footer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="mdr-mkt-meta">
                      {item.namespace} · v{item.version}
                    </span>

                    {existing && !hasUpdate ? (
                      <span className="mdr-mkt-installed-tag">
                        <Check size={12} />
                        <span>已安装</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="mdr-btn-primary mdr-btn-compact"
                        disabled={isInstalling || installingId !== null}
                        onClick={() => void installRemoteExtension(item)}
                      >
                        <Download size={11} />
                        <span>
                          {isInstalling
                            ? "安装中..."
                            : hasUpdate
                              ? "更新"
                              : "安装"}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingUninstall)}
        title="卸载插件"
        message={
          pendingUninstall
            ? `确定要卸载「${pendingUninstall.displayName}」并移除其主题与样式吗？`
            : ""
        }
        confirmLabel="确认卸载"
        danger
        onConfirm={() => {
          const target = pendingUninstall;
          setPendingUninstall(null);
          if (target) void uninstallPlugin(target.id);
        }}
        onCancel={() => setPendingUninstall(null)}
      />
    </div>
  );
}
