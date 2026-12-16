import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  Palette,
  Power,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { renderMarkdownDocument } from "../core/markdown/renderer";
import {
  openExternalUrl,
  pluginGetOpenVsxDetail,
} from "../core/platform/ipc";
import { BUILTIN_CALLOUT_PLUGIN_ID } from "../core/plugins/builtin/calloutPlugin";
import { resolveThemeAppearance } from "../core/theme/vscodeThemeAdapter";
import { usePluginStore } from "../stores/pluginStore";
import { useSettingsStore } from "../stores/settingsStore";
import type { ExtensionDetailTabData } from "../stores/tabStore";

interface ExtensionDetailViewProps {
  detail: ExtensionDetailTabData;
}

export function ExtensionDetailView({ detail }: ExtensionDetailViewProps) {
  const {
    installed,
    builtinCalloutEnabled,
    registryUrl,
    proxyUrl,
    installingId,
    installRemoteExtension,
    togglePluginEnabled,
    uninstallPlugin,
    toggleBuiltinCallout,
  } = usePluginStore();

  const {
    setManualThemeId,
    setPreferredLightThemeId,
    setPreferredDarkThemeId,
  } = useSettingsStore();

  const [remoteReadme, setRemoteReadme] = useState<string | null>(null);
  const [loadingReadme, setLoadingReadme] = useState(false);

  const liveInstalled = useMemo(
    () =>
      installed.find((p) => p.id.toLowerCase() === detail.id.toLowerCase()) ??
      detail.installedPlugin ??
      null,
    [detail.id, detail.installedPlugin, installed]
  );

  useEffect(() => {
    setRemoteReadme(null);
    if (detail.source !== "openvsx" || !detail.remoteItem) return;
    if (liveInstalled?.readme) return;

    let cancelled = false;
    setLoadingReadme(true);
    void pluginGetOpenVsxDetail({
      namespace: detail.remoteItem.namespace,
      name: detail.remoteItem.name,
      registryUrl,
      proxyUrl,
    })
      .then((res) => {
        if (!cancelled) setRemoteReadme(res.readmeMarkdown);
      })
      .catch(() => {
        // Non-fatal if remote readme is unavailable
      })
      .finally(() => {
        if (!cancelled) setLoadingReadme(false);
      });

    return () => {
      cancelled = true;
    };
  }, [detail.id, detail.remoteItem, detail.source, liveInstalled?.readme, proxyUrl, registryUrl]);

  const effectiveReadme =
    liveInstalled?.readme ?? detail.readme ?? remoteReadme ?? null;

  const renderedReadme = useMemo(() => {
    if (!effectiveReadme) return null;
    return renderMarkdownDocument(effectiveReadme).html;
  }, [effectiveReadme]);

  const isBuiltinCallout = detail.id === BUILTIN_CALLOUT_PLUGIN_ID;
  const isInstalling = installingId === detail.id;

  return (
    <div className="mdr-content-scroll">
      <section className="mdr-ext-detail">
        <header className="mdr-ext-header">
          <div className="mdr-ext-header-main">
            <h1>{liveInstalled?.displayName ?? detail.title}</h1>
            <div className="mdr-ext-meta-row">
              <span>发布者：{liveInstalled?.publisher ?? detail.publisher}</span>
              <span>版本：v{liveInstalled?.version ?? detail.version}</span>
              <span>ID：{detail.id}</span>
            </div>
            <p>{liveInstalled?.description ?? detail.description}</p>
          </div>

          <div className="mdr-ext-header-actions">
            {isBuiltinCallout ? (
              <button
                type="button"
                className={
                  builtinCalloutEnabled ? "mdr-btn-secondary" : "mdr-btn-primary"
                }
                onClick={() => toggleBuiltinCallout(!builtinCalloutEnabled)}
              >
                <Power size={14} />
                <span>{builtinCalloutEnabled ? "禁用内置扩展" : "启用内置扩展"}</span>
              </button>
            ) : liveInstalled ? (
              <>
                <button
                  type="button"
                  className="mdr-btn-secondary"
                  onClick={() =>
                    void togglePluginEnabled(
                      liveInstalled.id,
                      !liveInstalled.enabled
                    )
                  }
                >
                  <Power size={14} />
                  <span>{liveInstalled.enabled ? "禁用" : "启用"}</span>
                </button>
                <button
                  type="button"
                  className="mdr-btn-danger"
                  onClick={() => void uninstallPlugin(liveInstalled.id)}
                >
                  <Trash2 size={14} />
                  <span>卸载</span>
                </button>
              </>
            ) : detail.remoteItem ? (
              <button
                type="button"
                className="mdr-btn-primary"
                disabled={isInstalling || installingId !== null}
                onClick={() => void installRemoteExtension(detail.remoteItem!)}
              >
                <Download size={14} />
                <span>{isInstalling ? "正在下载并安装..." : "一键安装"}</span>
              </button>
            ) : null}

            {(liveInstalled?.homepage ?? detail.remoteItem?.homepage) && (
              <button
                type="button"
                className="mdr-btn-secondary"
                onClick={() =>
                  void openExternalUrl(
                    (liveInstalled?.homepage ?? detail.remoteItem?.homepage)!
                  )
                }
              >
                <ExternalLink size={14} />
                <span>主页</span>
              </button>
            )}
          </div>
        </header>

        {/* Permissions Declaration */}
        <div className="mdr-card">
          <h2 className="mdr-card-title">
            <ShieldCheck size={16} className="mdr-text-accent" />
            <span>安全与权限声明</span>
          </h2>
          <ul className="mdr-ext-perm-list">
            {(liveInstalled?.permissions ?? detail.permissions).map((p) => (
              <li key={p}>
                <Check size={13} className="mdr-text-accent" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Contributed Themes Quick Apply & Preferred Binding */}
        {liveInstalled && liveInstalled.themes.length > 0 && (
          <div className="mdr-card">
            <h2 className="mdr-card-title">
              <Palette size={16} />
              <span>包含的配色主题（{liveInstalled.themes.length}）</span>
            </h2>
            <div className="mdr-ext-theme-list">
              {liveInstalled.themes.map((t) => {
                const appearance = resolveThemeAppearance(
                  t.definition.type as "light" | "dark" | "hcLight" | "hcDark" | undefined
                );
                return (
                  <div key={t.id} className="mdr-ext-theme-row">
                    <div>
                      <strong>{t.label}</strong>
                      <span className="mdr-panel-badge" style={{ marginLeft: 8 }}>
                        {appearance === "dark" ? "暗色主题" : "浅色主题"}
                      </span>
                    </div>
                    <div className="mdr-mkt-item-btns">
                      <button
                        type="button"
                        className="mdr-btn-primary mdr-btn-compact"
                        disabled={!liveInstalled.enabled}
                        onClick={() => setManualThemeId(t.id)}
                      >
                        立即应用
                      </button>
                      {appearance === "light" ? (
                        <button
                          type="button"
                          className="mdr-btn-secondary mdr-btn-compact"
                          disabled={!liveInstalled.enabled}
                          onClick={() => setPreferredLightThemeId(t.id)}
                        >
                          设为首选浅色
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="mdr-btn-secondary mdr-btn-compact"
                          disabled={!liveInstalled.enabled}
                          onClick={() => setPreferredDarkThemeId(t.id)}
                        >
                          设为首选暗色
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* README */}
        <div className="mdr-card">
          <h2 className="mdr-card-title">扩展说明（README）</h2>
          {loadingReadme ? (
            <p className="mdr-panel-hint">正在加载说明文档...</p>
          ) : renderedReadme ? (
            <article
              className="mdr-markdown-body mdr-ext-readme"
              dangerouslySetInnerHTML={{ __html: renderedReadme }}
            />
          ) : (
            <p className="mdr-panel-hint">该扩展暂未附带 README 说明文档。</p>
          )}
        </div>
      </section>
    </div>
  );
}
