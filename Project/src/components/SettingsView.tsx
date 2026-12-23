import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Code2,
  FolderKanban,
  GitBranch,
  Globe,
  Languages,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useI18n } from "../core/i18n";
import type { BundledReleaseNotesVersion } from "../core/releaseNotes";
import {
  DOC_FONT_SIZE_MAX,
  DOC_FONT_SIZE_MIN,
  UI_ZOOM_MAX,
  UI_ZOOM_MIN,
} from "../core/layout/fontScale";
import {
  type DetectedProjectResult,
  type ProxyTestResult,
  type SystemProxyStatus,
  type VsCodeIntegrationStatus,
  broadcastPrefsChanged,
  detectProjectsForFiles,
  disableVsCodeIntegration,
  enableVsCodeIntegration,
  getSystemProxyStatus,
  getVsCodeIntegrationStatus,
  isTauriRuntime,
  testProxyConnection,
} from "../core/platform/ipc";
import {
  BUILTIN_PROJECT_RULES,
  buildEffectiveProjectRules,
} from "../core/tabs/projectRules";
import {
  themeEngine,
  type ThemeSwitchMode,
} from "../core/theme/themeEngine";
import { usePluginStore } from "../stores/pluginStore";
import {
  type ProxyMode,
  useSettingsStore,
} from "../stores/settingsStore";
import type { SettingsSectionId } from "./SettingsMenuPopover";
import { UpdateCard } from "./UpdateCard";

interface SettingsViewProps {
  onOpenReleaseNotes?: (version?: BundledReleaseNotesVersion) => void;
}

function formatNextSwitch(date: Date | null): string {
  if (!date) return "—";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function SettingsView({ onOpenReleaseNotes }: SettingsViewProps) {
  const { locale, setLocale, messages } = useI18n();
  const {
    activeSettingsSection,
    setActiveSettingsSection,
    themePrefs,
    appliedTheme,
    tabGrouping,
    proxySettings,
    docFontSize,
    uiFontScale,
    editorVisual,
    gitSmartCommit,
    setThemeMode,
    setManualThemeId,
    setPreferredLightThemeId,
    setPreferredDarkThemeId,
    setScheduleTimes,
    setRestoreSessionOnStartup,
    setFallbackToParentDir,
    toggleBuiltinProjectRule,
    addCustomProjectRule,
    toggleCustomProjectRule,
    removeCustomProjectRule,
    setProxySettings,
    setDocFontSize,
    resetDocFontSize,
    setUiFontScale,
    resetUiFontScale,
    setEditorVisual,
    setGitSmartCommit,
  } = useSettingsStore();

  const [newRuleName, setNewRuleName] = useState("");
  const [newRulePattern, setNewRulePattern] = useState("");
  const [newRuleTargetType, setNewRuleTargetType] = useState<"file" | "dir" | "any">("file");
  const [newRulePriority, setNewRulePriority] = useState<1 | 2 | 3>(2);
  const [testPathInput, setTestPathInput] = useState("");
  const [testResult, setTestResult] = useState<DetectedProjectResult | null>(null);
  const [testRan, setTestRan] = useState(false);

  // Proxy state
  const isDesktop = isTauriRuntime();
  const [systemProxy, setSystemProxy] = useState<SystemProxyStatus | null>(null);
  const [proxyTesting, setProxyTesting] = useState(false);
  const [proxyTestResult, setProxyTestResult] = useState<ProxyTestResult | null>(null);

  const refreshSystemProxy = useCallback(async () => {
    try {
      const status = await getSystemProxyStatus();
      setSystemProxy(status);
    } catch {
      setSystemProxy(null);
    }
  }, []);

  useEffect(() => {
    if (activeSettingsSection === "proxy") {
      void refreshSystemProxy();
    }
  }, [activeSettingsSection, refreshSystemProxy]);

  const handleTestProxy = async () => {
    setProxyTesting(true);
    setProxyTestResult(null);
    try {
      const res = await testProxyConnection({
        proxyMode: proxySettings.mode,
        proxyUrl: proxySettings.customUrl,
      });
      setProxyTestResult(res);
    } catch (err) {
      setProxyTestResult({
        ok: false,
        statusCode: null,
        latencyMs: 0,
        resolvedProxy: null,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setProxyTesting(false);
    }
  };

  // VS Code default opener integration state
  const [vscodeStatus, setVscodeStatus] = useState<VsCodeIntegrationStatus | null>(null);
  const [vscodeLoading, setVscodeLoading] = useState(false);
  const [vscodeBusy, setVscodeBusy] = useState(false);
  const [vscodeIncludeMarkdownExt, setVscodeIncludeMarkdownExt] = useState(true);
  const [vscodeAutoCloseTab, setVscodeAutoCloseTab] = useState(true);
  const [vscodeNotice, setVscodeNotice] = useState<{
    kind: "success" | "error";
    text: string;
    needsReload?: boolean;
  } | null>(null);

  const refreshVsCodeStatus = useCallback(async () => {
    if (!isDesktop) return;
    setVscodeLoading(true);
    try {
      const next = await getVsCodeIntegrationStatus();
      setVscodeStatus(next);
      if (next && next.associationEnabled) {
        setVscodeIncludeMarkdownExt(next.markdownExtEnabled);
        setVscodeAutoCloseTab(next.autoClosePlaceholderTab);
      }
    } catch (err) {
      setVscodeNotice({
        kind: "error",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setVscodeLoading(false);
    }
  }, [isDesktop]);

  useEffect(() => {
    if (activeSettingsSection === "vscode") {
      void refreshVsCodeStatus();
    }
  }, [activeSettingsSection, refreshVsCodeStatus]);

  const handleEnableVsCode = async () => {
    setVscodeBusy(true);
    setVscodeNotice(null);
    try {
      const res = await enableVsCodeIntegration({
        includeMarkdownExt: vscodeIncludeMarkdownExt,
        autoCloseTab: vscodeAutoCloseTab,
      });
      setVscodeStatus(res.status);
      setVscodeNotice({
        kind: "success",
        text: res.backupPath
          ? `${res.message}（原配置已备份至 ${res.backupPath}）`
          : res.message,
        needsReload: res.needsReload,
      });
    } catch (err) {
      setVscodeNotice({
        kind: "error",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setVscodeBusy(false);
    }
  };

  const handleDisableVsCode = async () => {
    setVscodeBusy(true);
    setVscodeNotice(null);
    try {
      const res = await disableVsCodeIntegration({ uninstallExtension: true });
      setVscodeStatus(res.status);
      setVscodeNotice({
        kind: "success",
        text: res.backupPath
          ? `${res.message}（原配置已备份至 ${res.backupPath}）`
          : res.message,
        needsReload: res.needsReload,
      });
    } catch (err) {
      setVscodeNotice({
        kind: "error",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setVscodeBusy(false);
    }
  };

  const vscodeStateKind = useMemo(() => {
    if (!isDesktop) return "not-desktop" as const;
    if (!vscodeStatus) return "loading" as const;
    if (!vscodeStatus.vscodeDetected) return "not-detected" as const;
    if (
      vscodeStatus.extensionInstalled &&
      vscodeStatus.associationEnabled &&
      !vscodeStatus.exePathMismatch
    ) {
      return "enabled" as const;
    }
    if (
      vscodeStatus.extensionInstalled &&
      vscodeStatus.associationEnabled &&
      vscodeStatus.exePathMismatch
    ) {
      return "mismatch" as const;
    }
    if (vscodeStatus.extensionInstalled || vscodeStatus.associationEnabled) {
      return "incomplete" as const;
    }
    return "disabled" as const;
  }, [isDesktop, vscodeStatus]);

  const disabledSet = useMemo(
    () => new Set(tabGrouping.disabledBuiltinRuleIds),
    [tabGrouping.disabledBuiltinRuleIds]
  );

  const handleAddRule = () => {
    const pattern = newRulePattern.trim();
    if (!pattern) return;
    addCustomProjectRule({
      name: newRuleName.trim() || pattern,
      pattern,
      targetType: newRuleTargetType,
      priority: newRulePriority,
      enabled: true,
    });
    setNewRuleName("");
    setNewRulePattern("");
    void broadcastPrefsChanged();
  };

  const handleRunRuleTest = async () => {
    const target = testPathInput.trim();
    if (!target) return;
    const effective = buildEffectiveProjectRules(
      tabGrouping.disabledBuiltinRuleIds,
      tabGrouping.customRules
    );
    const list = await detectProjectsForFiles(
      [target],
      effective,
      tabGrouping.fallbackToParentDir
    );
    setTestResult(list[0] ?? null);
    setTestRan(true);
  };

  const themeCatalogVersion = usePluginStore((s) => s.themeCatalogVersion);
  void themeCatalogVersion;
  const allThemes = themeEngine.listThemes();
  const lightThemes = allThemes.filter((t) => t.appearance === "light");
  const darkThemes = allThemes.filter((t) => t.appearance === "dark");

  const navItems: {
    id: SettingsSectionId;
    label: string;
    icon: typeof Languages;
  }[] = [
    { id: "general", label: messages.settingsNav.general, icon: Languages },
    { id: "appearance", label: messages.settingsNav.appearance, icon: Palette },
    { id: "tabs", label: messages.settingsNav.tabs, icon: FolderKanban },
    { id: "vscode", label: messages.settingsNav.vscode, icon: Code2 },
    { id: "proxy", label: messages.settingsNav.proxy, icon: Globe },
    { id: "git", label: messages.settingsNav.git, icon: GitBranch },
    { id: "updates", label: messages.settingsNav.updates, icon: RefreshCw },
  ];

  const modes: {
    id: ThemeSwitchMode;
    label: string;
    desc: string;
    icon: typeof Monitor;
  }[] = [
    {
      id: "system",
      label: locale === "en-US" ? "Follow System" : "跟随系统",
      desc:
        locale === "en-US"
          ? "Follow OS dark/light mode automatically"
          : "监听系统明暗模式并自动同步界面与主题",
      icon: Monitor,
    },
    {
      id: "schedule",
      label: locale === "en-US" ? "Scheduled" : "自定义时间段",
      desc:
        locale === "en-US"
          ? "Switch light/dark automatically by time (supports midnight wrap)"
          : "按设定时刻精准自动切换（支持跨午夜区间，零轮询耗电）",
      icon: Clock,
    },
    {
      id: "manual",
      label: locale === "en-US" ? "Manual" : "手动固定",
      desc:
        locale === "en-US"
          ? "Always use your chosen theme regardless of system or time"
          : "始终使用手动指定的主题，不随系统或时间变化",
      icon: Sliders,
    },
  ];

  return (
    <div className="mdr-settings-layout">
      <aside className="mdr-settings-nav" aria-label={messages.settingsNav.title}>
        <div className="mdr-settings-nav-title">{messages.settingsNav.title}</div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSettingsSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`mdr-settings-nav-item ${active ? "is-active" : ""}`}
              title={item.label}
              aria-label={item.label}
              onClick={() => setActiveSettingsSection(item.id)}
            >
              <Icon size={15} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      <div className="mdr-settings-content">
        <section className="mdr-settings">
          {/* 1. General & Language */}
          {activeSettingsSection === "general" && (
            <>
              <div className="mdr-card">
                <h2 className="mdr-card-title">
                  <Languages size={16} />
                  <span>{messages.settings.languageTitle}</span>
                </h2>
                <p className="mdr-panel-hint">{messages.settings.languageDesc}</p>
                <div className="mdr-form-row">
                  <label className="mdr-field">
                    <span>{messages.settingsMenu.language}</span>
                    <select
                      value={locale}
                      onChange={(e) => {
                        setLocale(e.target.value as "zh-CN" | "en-US");
                        void broadcastPrefsChanged();
                      }}
                    >
                      <option value="zh-CN">简体中文 (Simplified Chinese)</option>
                      <option value="en-US">English</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="mdr-card">
                <h2 className="mdr-card-title">
                  <Sliders size={16} />
                  <span>{messages.settings.fontScaleTitle}</span>
                </h2>
                <p className="mdr-panel-hint">{messages.settings.fontScaleDesc}</p>
                <div className="mdr-form-row">
                  <label className="mdr-field">
                    <span>
                      {messages.settings.docFontLabel}：{docFontSize}px
                    </span>
                    <div className="mdr-range-row">
                      <input
                        type="range"
                        min={DOC_FONT_SIZE_MIN}
                        max={DOC_FONT_SIZE_MAX}
                        step={1}
                        value={docFontSize}
                        onChange={(e) => {
                          setDocFontSize(Number(e.target.value));
                          void broadcastPrefsChanged();
                        }}
                      />
                      <button
                        type="button"
                        className="mdr-btn-secondary mdr-btn-compact"
                        onClick={() => {
                          resetDocFontSize();
                          void broadcastPrefsChanged();
                        }}
                      >
                        {messages.common.reset}
                      </button>
                    </div>
                  </label>

                  <label className="mdr-field">
                    <span>
                      {messages.settings.uiScaleLabel}：{Math.round(uiFontScale * 100)}%
                    </span>
                    <div className="mdr-range-row">
                      <input
                        type="range"
                        min={Math.round(UI_ZOOM_MIN * 100)}
                        max={Math.round(UI_ZOOM_MAX * 100)}
                        step={10}
                        value={Math.round(uiFontScale * 100)}
                        onChange={(e) => {
                          setUiFontScale(Number(e.target.value) / 100);
                          void broadcastPrefsChanged();
                        }}
                      />
                      <button
                        type="button"
                        className="mdr-btn-secondary mdr-btn-compact"
                        onClick={() => {
                          resetUiFontScale();
                          void broadcastPrefsChanged();
                        }}
                      >
                        {messages.common.reset}
                      </button>
                    </div>
                  </label>
                </div>
              </div>

              <div className="mdr-card">
                <h2 className="mdr-card-title">
                  <Code2 size={16} />
                  <span>{messages.settings.editorVisualTitle}</span>
                </h2>
                <div className="mdr-checkbox-list">
                  <label className="mdr-checkbox-row">
                    <input
                      type="checkbox"
                      checked={editorVisual.minimapEnabled}
                      onChange={(e) => {
                        setEditorVisual({ minimapEnabled: e.target.checked });
                        void broadcastPrefsChanged();
                      }}
                    />
                    <span>{messages.settings.minimapLabel}</span>
                  </label>
                  <label className="mdr-checkbox-row">
                    <input
                      type="checkbox"
                      checked={editorVisual.indentRainbowEnabled}
                      onChange={(e) => {
                        setEditorVisual({ indentRainbowEnabled: e.target.checked });
                        void broadcastPrefsChanged();
                      }}
                    />
                    <span>{messages.settings.indentRainbowLabel}</span>
                  </label>
                </div>
                {editorVisual.indentRainbowEnabled && (
                  <div className="mdr-form-row" style={{ marginTop: 10 }}>
                    <label className="mdr-field">
                      <span>{messages.settings.indentWidthLabel}</span>
                      <select
                        value={editorVisual.indentWidth}
                        onChange={(e) => {
                          setEditorVisual({
                            indentWidth: Number(e.target.value) === 4 ? 4 : 2,
                          });
                          void broadcastPrefsChanged();
                        }}
                      >
                        <option value={2}>2 Spaces</option>
                        <option value={4}>4 Spaces</option>
                      </select>
                    </label>
                  </div>
                )}
              </div>
            </>
          )}

          {/* 2. Appearance & Theme */}
          {activeSettingsSection === "appearance" && (
            <>
              <div className="mdr-card">
                <div className="mdr-card-header">
                  <h2 className="mdr-card-title">
                    <Palette size={16} />
                    <span>{locale === "en-US" ? "Theme Switch Mode" : "明暗切换模式"}</span>
                  </h2>
                  <span className="mdr-panel-badge">
                    {locale === "en-US" ? "Active: " : "当前生效："}
                    {appliedTheme.theme.label}
                  </span>
                </div>

                <div className="mdr-mode-grid">
                  {modes.map((m) => {
                    const Icon = m.icon;
                    const selected = themePrefs.mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className={`mdr-mode-card ${selected ? "is-selected" : ""}`}
                        onClick={() => {
                          setThemeMode(m.id);
                          void broadcastPrefsChanged();
                        }}
                      >
                        <div className="mdr-mode-card-title">
                          <Icon size={16} />
                          <span>{m.label}</span>
                        </div>
                        <p>{m.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {themePrefs.mode === "schedule" && (
                <div className="mdr-card">
                  <h2 className="mdr-card-title">
                    <Clock size={16} />
                    <span>
                      {locale === "en-US"
                        ? "Auto Switch Schedule"
                        : "自定义自动切换时间表"}
                    </span>
                  </h2>
                  <div className="mdr-form-row">
                    <label className="mdr-field">
                      <span>{locale === "en-US" ? "Light starts at" : "浅色模式开始时间"}</span>
                      <input
                        type="time"
                        value={themePrefs.scheduleLightStart}
                        onChange={(e) => {
                          setScheduleTimes(e.target.value, themePrefs.scheduleDarkStart);
                          void broadcastPrefsChanged();
                        }}
                      />
                    </label>
                    <label className="mdr-field">
                      <span>{locale === "en-US" ? "Dark starts at" : "暗色模式开始时间"}</span>
                      <input
                        type="time"
                        value={themePrefs.scheduleDarkStart}
                        onChange={(e) => {
                          setScheduleTimes(themePrefs.scheduleLightStart, e.target.value);
                          void broadcastPrefsChanged();
                        }}
                      />
                    </label>
                  </div>
                  <p className="mdr-panel-hint">
                    {locale === "en-US" ? "Next switch: " : "下一次计划切换时间："}
                    <strong>{formatNextSwitch(appliedTheme.nextSwitchAt)}</strong>
                  </p>
                </div>
              )}

              {themePrefs.mode === "manual" && (
                <div className="mdr-card">
                  <h2 className="mdr-card-title">
                    {locale === "en-US" ? "Manual Theme" : "手动固定主题"}
                  </h2>
                  <label className="mdr-field">
                    <span>{locale === "en-US" ? "Active Theme" : "选择当前使用的主题"}</span>
                    <select
                      value={themePrefs.manualThemeId}
                      onChange={(e) => {
                        setManualThemeId(e.target.value);
                        void broadcastPrefsChanged();
                      }}
                    >
                      {allThemes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <div className="mdr-card">
                <h2 className="mdr-card-title">
                  {locale === "en-US"
                    ? "Preferred Light & Dark Themes"
                    : "首选浅色 / 暗色主题绑定"}
                </h2>
                <p className="mdr-panel-hint">
                  {locale === "en-US"
                    ? "Used when switching automatically via System or Schedule mode. Built-in WCAG Light/Dark themes are calibrated to VS Code WCAG Themes."
                    : "当切换模式为「跟随系统」或「自定义时间段」时，将自动在下方首选主题间切换（内置 WCAG Light / Dark 已对齐 VS Code WCAG Themes 色感）。"}
                </p>
                <div className="mdr-form-row">
                  <label className="mdr-field">
                    <span>{locale === "en-US" ? "Preferred Light Theme" : "首选浅色主题"}</span>
                    <select
                      value={themePrefs.preferredLightThemeId}
                      onChange={(e) => {
                        setPreferredLightThemeId(e.target.value);
                        void broadcastPrefsChanged();
                      }}
                    >
                      {lightThemes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="mdr-field">
                    <span>{locale === "en-US" ? "Preferred Dark Theme" : "首选暗色主题"}</span>
                    <select
                      value={themePrefs.preferredDarkThemeId}
                      onChange={(e) => {
                        setPreferredDarkThemeId(e.target.value);
                        void broadcastPrefsChanged();
                      }}
                    >
                      {darkThemes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            </>
          )}

          {/* 3. Tab Grouping & Project Rules */}
          {activeSettingsSection === "tabs" && (
            <div className="mdr-card" id="mdr-settings-tab-grouping">
              <h2 className="mdr-card-title">
                <FolderKanban size={16} />
                <span>
                  {locale === "en-US"
                    ? "Tab Grouping & Project Detection"
                    : "标签页分组与工程目录识别"}
                </span>
              </h2>
              <p className="mdr-panel-hint">
                {locale === "en-US"
                  ? "Configure session restore, fallback grouping, and built-in/custom project marker rules."
                  : "配置重启会话恢复、一键分组的兜底策略，以及 VS Code、Altium Designer、Keil MDK5、IAR 等工程目录识别规则。"}
              </p>

              <div className="mdr-checkbox-list">
                <label className="mdr-checkbox-row">
                  <input
                    type="checkbox"
                    checked={tabGrouping.restoreSessionOnStartup}
                    onChange={(e) => setRestoreSessionOnStartup(e.target.checked)}
                  />
                  <span>
                    {locale === "en-US"
                      ? "Restore open tabs, custom titles, and collapsed group states on startup"
                      : "启动时自动恢复上次打开的本地标签页、自定义别名与分组折叠状态"}
                  </span>
                </label>
                <label className="mdr-checkbox-row">
                  <input
                    type="checkbox"
                    checked={tabGrouping.fallbackToParentDir}
                    onChange={(e) => setFallbackToParentDir(e.target.checked)}
                  />
                  <span>
                    {locale === "en-US"
                      ? "Group by immediate parent directory when no project marker matches"
                      : "一键分组未命中任何工程标记时，按文件所在直接父目录名称自动归组"}
                  </span>
                </label>
              </div>

              <h3 className="mdr-sub-heading">
                {locale === "en-US" ? "Built-in Project Rules" : "内置工作区与工程识别规则"}
              </h3>
              <div className="mdr-rules-grid">
                {BUILTIN_PROJECT_RULES.map((rule) => {
                  const enabled = !disabledSet.has(rule.id);
                  const priorityText =
                    rule.priority === 1
                      ? "P1 工作区"
                      : rule.priority === 2
                        ? "P2 工程"
                        : "P3 版本/构建";
                  return (
                    <label
                      key={rule.id}
                      className={`mdr-rule-chip ${enabled ? "is-enabled" : "is-disabled"}`}
                      title={`${rule.description}（匹配：${rule.pattern}）`}
                    >
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(e) =>
                          toggleBuiltinProjectRule(rule.id, e.target.checked)
                        }
                      />
                      <span className="mdr-rule-name">{rule.name}</span>
                      <code className="mdr-rule-pattern">{rule.pattern}</code>
                      <span className="mdr-rule-priority">{priorityText}</span>
                    </label>
                  );
                })}
              </div>

              <h3 className="mdr-sub-heading">
                {locale === "en-US" ? "Custom Project Rules" : "自定义工程识别规则"}
              </h3>
              <div className="mdr-custom-rule-form">
                <input
                  type="text"
                  className="mdr-input"
                  placeholder="规则名称（如 自研硬件工程）"
                  value={newRuleName}
                  onChange={(e) => setNewRuleName(e.target.value)}
                />
                <input
                  type="text"
                  className="mdr-input"
                  placeholder="匹配模式（如 *.myproj 或 .myide）"
                  value={newRulePattern}
                  onChange={(e) => setNewRulePattern(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddRule();
                  }}
                />
                <select
                  className="mdr-select-inline"
                  value={newRuleTargetType}
                  onChange={(e) =>
                    setNewRuleTargetType(e.target.value as "file" | "dir" | "any")
                  }
                >
                  <option value="file">文件</option>
                  <option value="dir">目录</option>
                  <option value="any">文件或目录</option>
                </select>
                <select
                  className="mdr-select-inline"
                  value={newRulePriority}
                  onChange={(e) =>
                    setNewRulePriority(Number(e.target.value) as 1 | 2 | 3)
                  }
                >
                  <option value={1}>P1 工作区级</option>
                  <option value={2}>P2 单工程级</option>
                  <option value={3}>P3 通用/构建级</option>
                </select>
                <button
                  type="button"
                  className="mdr-btn-primary"
                  disabled={!newRulePattern.trim()}
                  onClick={handleAddRule}
                >
                  <Plus size={14} />
                  <span>{messages.common.add}</span>
                </button>
              </div>

              {tabGrouping.customRules.length > 0 && (
                <div className="mdr-custom-rules-list">
                  {tabGrouping.customRules.map((rule) => (
                    <div key={rule.id} className="mdr-custom-rule-row">
                      <label className="mdr-checkbox-row">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          onChange={(e) =>
                            toggleCustomProjectRule(rule.id, e.target.checked)
                          }
                        />
                        <span className="mdr-rule-name">{rule.name}</span>
                      </label>
                      <code className="mdr-rule-pattern">{rule.pattern}</code>
                      <span className="mdr-rule-priority">
                        {rule.priority === 1
                          ? "P1 工作区"
                          : rule.priority === 2
                            ? "P2 工程"
                            : "P3 通用"}
                      </span>
                      <button
                        type="button"
                        className="mdr-mini-btn"
                        title="删除自定义规则"
                        onClick={() => removeCustomProjectRule(rule.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <h3 className="mdr-sub-heading">
                {locale === "en-US" ? "Test Detection Path" : "规则路径测试"}
              </h3>
              <div className="mdr-rule-test-row">
                <input
                  type="text"
                  className="mdr-input"
                  placeholder="输入任意本地 Markdown 文件完整路径，测试命中的工程分组…"
                  value={testPathInput}
                  onChange={(e) => setTestPathInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleRunRuleTest();
                  }}
                />
                <button
                  type="button"
                  className="mdr-btn-secondary"
                  disabled={!testPathInput.trim()}
                  onClick={() => void handleRunRuleTest()}
                >
                  测试识别
                </button>
              </div>
              {testRan && (
                <p className="mdr-panel-hint">
                  {testResult
                    ? `命中分组「${testResult.projectName}」（规则：${testResult.ruleLabel}${
                        testResult.matchedMarker ? ` · 标记 ${testResult.matchedMarker}` : ""
                      } · 根目录：${testResult.projectRoot}）`
                    : "未命中任何规则（且已关闭父目录兜底，或当前为非桌面预览环境）。"}
                </p>
              )}
            </div>
          )}

          {/* 4. External Editor Integration (VS Code) */}
          {activeSettingsSection === "vscode" && (
            <div className="mdr-card">
              <div className="mdr-vscode-header">
                <div>
                  <h2 className="mdr-card-title" style={{ marginBottom: 4 }}>
                    <Code2 size={16} />
                    <span>VS Code 默认使用 MDReader 打开 Markdown</span>
                  </h2>
                  <p className="mdr-panel-hint" style={{ margin: "4px 0 0 0" }}>
                    一键安装内置离线桥接插件并增量更新 VS Code 用户配置，在 VS Code 点击
                    <code>.md</code> 文件时自动跳转至 MDReader。
                  </p>
                </div>
                <span
                  className={`mdr-vscode-badge ${
                    vscodeStateKind === "enabled"
                      ? "is-enabled"
                      : vscodeStateKind === "mismatch" ||
                          vscodeStateKind === "incomplete"
                        ? "is-warning"
                        : "is-neutral"
                  }`}
                >
                  {vscodeStateKind === "enabled" && <CheckCircle2 size={13} />}
                  {(vscodeStateKind === "mismatch" ||
                    vscodeStateKind === "incomplete") && <AlertTriangle size={13} />}
                  <span>
                    {vscodeStateKind === "not-desktop"
                      ? "仅桌面端可用"
                      : vscodeStateKind === "loading"
                        ? "检测中…"
                        : vscodeStateKind === "not-detected"
                          ? "未检测到 VS Code"
                          : vscodeStateKind === "enabled"
                            ? "已启用"
                            : vscodeStateKind === "mismatch"
                              ? "路径需更新"
                              : vscodeStateKind === "incomplete"
                                ? "配置不完整"
                                : "未配置"}
                  </span>
                </span>
              </div>

              {vscodeStatus && (
                <div className="mdr-vscode-meta-grid">
                  <div className="mdr-vscode-meta-row">
                    <span className="mdr-vscode-meta-label">当前 MDReader</span>
                    <code className="mdr-vscode-meta-value">
                      {vscodeStatus.currentExePath}
                    </code>
                  </div>
                  <div className="mdr-vscode-meta-row">
                    <span className="mdr-vscode-meta-label">VS Code CLI</span>
                    <code className="mdr-vscode-meta-value">
                      {vscodeStatus.codeCliPath ?? "未找到 code.cmd"}
                    </code>
                  </div>
                  <div className="mdr-vscode-meta-row">
                    <span className="mdr-vscode-meta-label">VS Code 配置</span>
                    <code className="mdr-vscode-meta-value">
                      {vscodeStatus.settingsJsonPath ?? "未定位"}
                    </code>
                  </div>
                  <div className="mdr-vscode-meta-row">
                    <span className="mdr-vscode-meta-label">桥接插件</span>
                    <span className="mdr-vscode-meta-value">
                      {vscodeStatus.extensionInstalled
                        ? `已安装（v${vscodeStatus.extensionVersion ?? "0.1.0"}）`
                        : "未安装"}
                    </span>
                  </div>
                </div>
              )}

              <div className="mdr-settings-toggles" style={{ marginTop: 12 }}>
                <label className="mdr-checkbox-row">
                  <input
                    type="checkbox"
                    checked={vscodeIncludeMarkdownExt}
                    disabled={vscodeBusy || !isDesktop}
                    onChange={(e) => setVscodeIncludeMarkdownExt(e.target.checked)}
                  />
                  <span>同时设为 *.markdown 文件默认打开方式</span>
                </label>
                <label className="mdr-checkbox-row">
                  <input
                    type="checkbox"
                    checked={vscodeAutoCloseTab}
                    disabled={vscodeBusy || !isDesktop}
                    onChange={(e) => setVscodeAutoCloseTab(e.target.checked)}
                  />
                  <span>跳转到 MDReader 后自动关闭 VS Code 占位标签页</span>
                </label>
              </div>

              <div className="mdr-vscode-actions">
                <button
                  type="button"
                  className="mdr-btn-primary"
                  disabled={
                    !isDesktop ||
                    vscodeBusy ||
                    vscodeLoading ||
                    !vscodeStatus?.codeCliPath
                  }
                  onClick={() => void handleEnableVsCode()}
                >
                  <Code2 size={14} />
                  <span>
                    {vscodeBusy
                      ? "正在配置…"
                      : vscodeStateKind === "mismatch"
                        ? "更新为当前 MDReader 路径"
                        : vscodeStateKind === "incomplete"
                          ? "一键修复集成"
                          : vscodeStateKind === "enabled"
                            ? "重新应用配置"
                            : "一键设为 VS Code 默认打开方式"}
                  </span>
                </button>

                {(vscodeStatus?.associationEnabled ||
                  vscodeStatus?.extensionInstalled) && (
                  <button
                    type="button"
                    className="mdr-btn-secondary"
                    disabled={!isDesktop || vscodeBusy}
                    onClick={() => void handleDisableVsCode()}
                  >
                    <RotateCcw size={14} />
                    <span>恢复 VS Code 默认设置</span>
                  </button>
                )}

                <button
                  type="button"
                  className="mdr-btn-secondary"
                  disabled={!isDesktop || vscodeBusy || vscodeLoading}
                  onClick={() => void refreshVsCodeStatus()}
                >
                  <RefreshCw size={14} />
                  <span>重新检测</span>
                </button>
              </div>

              {vscodeNotice && (
                <div
                  className={`mdr-vscode-notice ${
                    vscodeNotice.kind === "error" ? "is-error" : "is-success"
                  }`}
                >
                  <div>{vscodeNotice.text}</div>
                  {vscodeNotice.needsReload && vscodeNotice.kind === "success" && (
                    <div className="mdr-vscode-notice-sub">
                      如果 VS Code 当前正在运行，请按 <code>Ctrl+Shift+P</code>{" "}
                      执行 <strong>Developer: Reload Window</strong> 或重启 VS Code 一次使更改生效。
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 5. Network & Proxy */}
          {activeSettingsSection === "proxy" && (
            <div className="mdr-card">
              <h2 className="mdr-card-title">
                <Globe size={16} />
                <span>{messages.settings.proxyTitle}</span>
              </h2>
              <p className="mdr-panel-hint">{messages.settings.proxyDesc}</p>

              <div className="mdr-radio-list">
                {(
                  [
                    ["system", messages.settings.proxySystem],
                    ["custom", messages.settings.proxyCustom],
                    ["direct", messages.settings.proxyDirect],
                  ] as [ProxyMode, string][]
                ).map(([mode, label]) => (
                  <label key={mode} className="mdr-checkbox-row">
                    <input
                      type="radio"
                      name="mdr-proxy-mode"
                      checked={proxySettings.mode === mode}
                      onChange={() => {
                        setProxySettings({ mode });
                        setProxyTestResult(null);
                        void broadcastPrefsChanged();
                      }}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              {proxySettings.mode === "system" && (
                <div className="mdr-proxy-status-box">
                  <span>{messages.settings.proxyDetected}：</span>
                  <code>
                    {systemProxy?.enabled && systemProxy.proxySummary
                      ? systemProxy.proxySummary
                      : messages.settings.proxyNoneDetected}
                  </code>
                  <button
                    type="button"
                    className="mdr-mini-btn"
                    title={messages.common.refresh}
                    onClick={() => void refreshSystemProxy()}
                  >
                    <RefreshCw size={12} />
                  </button>
                </div>
              )}

              {proxySettings.mode === "custom" && (
                <label className="mdr-field" style={{ marginTop: 10 }}>
                  <span>{messages.settings.proxyCustom}</span>
                  <input
                    type="text"
                    className="mdr-input"
                    placeholder={messages.settings.proxyCustomPlaceholder}
                    value={proxySettings.customUrl}
                    onChange={(e) => {
                      setProxySettings({ customUrl: e.target.value });
                      void broadcastPrefsChanged();
                    }}
                  />
                </label>
              )}

              <div className="mdr-vscode-actions" style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="mdr-btn-secondary"
                  disabled={proxyTesting || !isDesktop}
                  onClick={() => void handleTestProxy()}
                >
                  <RefreshCw size={13} />
                  <span>
                    {proxyTesting
                      ? messages.settings.proxyTesting
                      : messages.settings.proxyTestBtn}
                  </span>
                </button>
              </div>

              {proxyTestResult && (
                <div
                  className={`mdr-vscode-notice ${
                    proxyTestResult.ok ? "is-success" : "is-error"
                  }`}
                >
                  {proxyTestResult.message}
                  {proxyTestResult.latencyMs > 0
                    ? ` (${proxyTestResult.latencyMs}ms)`
                    : ""}
                  {proxyTestResult.resolvedProxy
                    ? ` · ${proxyTestResult.resolvedProxy}`
                    : ""}
                </div>
              )}
            </div>
          )}

          {/* 6. Source Control (Git) */}
          {activeSettingsSection === "git" && (
            <div className="mdr-card">
              <h2 className="mdr-card-title">
                <GitBranch size={16} />
                <span>{messages.settings.gitTitle}</span>
              </h2>
              <p className="mdr-panel-hint">{messages.settings.gitSmartCommitLabel}</p>
              <div className="mdr-radio-list">
                <label className="mdr-checkbox-row">
                  <input
                    type="radio"
                    name="mdr-git-smart-commit"
                    checked={gitSmartCommit === "ask"}
                    onChange={() => {
                      setGitSmartCommit("ask");
                      void broadcastPrefsChanged();
                    }}
                  />
                  <span>{messages.settings.gitSmartCommitAsk}</span>
                </label>
                <label className="mdr-checkbox-row">
                  <input
                    type="radio"
                    name="mdr-git-smart-commit"
                    checked={gitSmartCommit === "always"}
                    onChange={() => {
                      setGitSmartCommit("always");
                      void broadcastPrefsChanged();
                    }}
                  />
                  <span>{messages.settings.gitSmartCommitAlways}</span>
                </label>
              </div>
            </div>
          )}

          {/* 7. About & Updates */}
          {activeSettingsSection === "updates" && (
            <>
              <UpdateCard />
              {onOpenReleaseNotes && (
                <div className="mdr-card">
                  <button
                    type="button"
                    className="mdr-btn-secondary"
                    onClick={() => onOpenReleaseNotes()}
                  >
                    <Sparkles size={14} />
                    <span>{messages.settings.releaseNotesBtn}</span>
                  </button>
                  <button
                    type="button"
                    className="mdr-btn-secondary"
                    onClick={() => onOpenReleaseNotes("1.1.2")}
                  >
                    {locale === "zh-CN" ? "查看 v1.1.2 更新说明" : "What’s new in v1.1.2"}
                  </button>
                  <button
                    type="button"
                    className="mdr-btn-secondary"
                    onClick={() => onOpenReleaseNotes("1.1.1")}
                  >
                    {locale === "zh-CN" ? "查看 v1.1.1 更新说明" : "What’s new in v1.1.1"}
                  </button>
                  <button
                    type="button"
                    className="mdr-btn-secondary"
                    onClick={() => onOpenReleaseNotes("1.1.0")}
                  >
                    {locale === "zh-CN" ? "查看 v1.1.0 更新说明" : "What’s new in v1.1.0"}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
