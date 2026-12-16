import { UpdateCard } from "./UpdateCard";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Code2,
  FolderKanban,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Trash2,
} from "lucide-react";
import {
  type DetectedProjectResult,
  type VsCodeIntegrationStatus,
  detectProjectsForFiles,
  disableVsCodeIntegration,
  enableVsCodeIntegration,
  getVsCodeIntegrationStatus,
  isTauriRuntime,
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
import { useSettingsStore } from "../stores/settingsStore";

function formatNextSwitch(date: Date | null): string {
  if (!date) return "—";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function SettingsView() {
  const {
    themePrefs,
    appliedTheme,
    tabGrouping,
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
  } = useSettingsStore();

  const [newRuleName, setNewRuleName] = useState("");
  const [newRulePattern, setNewRulePattern] = useState("");
  const [newRuleTargetType, setNewRuleTargetType] = useState<"file" | "dir" | "any">("file");
  const [newRulePriority, setNewRulePriority] = useState<1 | 2 | 3>(2);
  const [testPathInput, setTestPathInput] = useState("");
  const [testResult, setTestResult] = useState<DetectedProjectResult | null>(null);
  const [testRan, setTestRan] = useState(false);

  // VS Code default opener integration state
  const isDesktop = isTauriRuntime();
  const [vscodeStatus, setVscodeStatus] = useState<VsCodeIntegrationStatus | null>(
    null
  );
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
    void refreshVsCodeStatus();
  }, [refreshVsCodeStatus]);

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

  // Re-evaluate theme list whenever external .vsix/.zip plugins change
  const themeCatalogVersion = usePluginStore((s) => s.themeCatalogVersion);
  void themeCatalogVersion;
  const allThemes = themeEngine.listThemes();
  const lightThemes = allThemes.filter((t) => t.appearance === "light");
  const darkThemes = allThemes.filter((t) => t.appearance === "dark");

  const modes: { id: ThemeSwitchMode; label: string; desc: string; icon: typeof Monitor }[] = [
    {
      id: "system",
      label: "跟随系统",
      desc: "监听系统明暗模式并同步 Windows 原生标题栏",
      icon: Monitor,
    },
    {
      id: "schedule",
      label: "自定义时间段",
      desc: "按设定时刻精准自动切换（支持跨午夜区间，零轮询耗电）",
      icon: Clock,
    },
    {
      id: "manual",
      label: "手动固定",
      desc: "始终使用手动指定的主题，不随系统或时间变化",
      icon: Sliders,
    },
  ];

  return (
    <div className="mdr-content-scroll">
      <section className="mdr-settings">
        <UpdateCard />
        <header className="mdr-welcome-hero">
          <h1>主题与外观设置</h1>
          <p>
            内置基于 VS Code 标准主题 JSON 格式的 WCAG Light / WCAG Dark 高对比度双主题，兼容后续 `.vsix` 第三方主题绑定。
          </p>
        </header>

        <div className="mdr-card">
          <div className="mdr-card-header">
            <h2 className="mdr-card-title">
              <Palette size={16} />
              <span>明暗切换模式</span>
            </h2>
            <span className="mdr-panel-badge">
              当前生效：{appliedTheme.theme.label}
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
                  onClick={() => setThemeMode(m.id)}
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
              <span>自定义自动切换时间表</span>
            </h2>
            <div className="mdr-form-row">
              <label className="mdr-field">
                <span>浅色模式开始时间</span>
                <input
                  type="time"
                  value={themePrefs.scheduleLightStart}
                  onChange={(e) =>
                    setScheduleTimes(e.target.value, themePrefs.scheduleDarkStart)
                  }
                />
              </label>
              <label className="mdr-field">
                <span>暗色模式开始时间</span>
                <input
                  type="time"
                  value={themePrefs.scheduleDarkStart}
                  onChange={(e) =>
                    setScheduleTimes(themePrefs.scheduleLightStart, e.target.value)
                  }
                />
              </label>
            </div>
            <p className="mdr-panel-hint">
              下一次计划切换时间：<strong>{formatNextSwitch(appliedTheme.nextSwitchAt)}</strong>（窗口重新激活或系统休眠唤醒时会自动校时）。
            </p>
          </div>
        )}

        {themePrefs.mode === "manual" && (
          <div className="mdr-card">
            <h2 className="mdr-card-title">手动固定主题</h2>
            <label className="mdr-field">
              <span>选择当前使用的主题</span>
              <select
                value={themePrefs.manualThemeId}
                onChange={(e) => setManualThemeId(e.target.value)}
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
          <h2 className="mdr-card-title">首选浅色 / 暗色主题绑定</h2>
          <p className="mdr-panel-hint">
            当切换模式为「跟随系统」或「自定义时间段」时，将自动在下方绑定的首选主题间切换。
          </p>
          <div className="mdr-form-row">
            <label className="mdr-field">
              <span>首选浅色主题</span>
              <select
                value={themePrefs.preferredLightThemeId}
                onChange={(e) => setPreferredLightThemeId(e.target.value)}
              >
                {lightThemes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="mdr-field">
              <span>首选暗色主题</span>
              <select
                value={themePrefs.preferredDarkThemeId}
                onChange={(e) => setPreferredDarkThemeId(e.target.value)}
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

        {/* 标签页分组与工程目录识别设置 */}
        <div className="mdr-card" id="mdr-settings-tab-grouping">
          <h2 className="mdr-card-title">
            <FolderKanban size={16} />
            <span>标签页分组与工程目录识别</span>
          </h2>
          <p className="mdr-panel-hint">
            配置重启会话恢复、一键分组的兜底策略，以及 VS Code、Altium Designer、Keil MDK5、IAR 等工程目录识别规则。
          </p>

          <div className="mdr-checkbox-list">
            <label className="mdr-checkbox-row">
              <input
                type="checkbox"
                checked={tabGrouping.restoreSessionOnStartup}
                onChange={(e) => setRestoreSessionOnStartup(e.target.checked)}
              />
              <span>启动时自动恢复上次打开的本地标签页、自定义别名与分组折叠状态</span>
            </label>
            <label className="mdr-checkbox-row">
              <input
                type="checkbox"
                checked={tabGrouping.fallbackToParentDir}
                onChange={(e) => setFallbackToParentDir(e.target.checked)}
              />
              <span>一键分组未命中任何工程标记时，按文件所在直接父目录名称自动归组</span>
            </label>
          </div>

          <h3 className="mdr-sub-heading">内置工作区与工程识别规则</h3>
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

          <h3 className="mdr-sub-heading">自定义工程识别规则</h3>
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
              <span>添加</span>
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

          <h3 className="mdr-sub-heading">规则路径测试</h3>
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
      </section>

      <section className="mdr-settings-section">
        <div className="mdr-settings-section-title">
          <Code2 size={16} />
          <span>外部编辑器集成（VS Code）</span>
        </div>

        <div className="mdr-settings-card">
          <div className="mdr-vscode-header">
            <div>
              <h3 className="mdr-sub-heading" style={{ marginTop: 0 }}>
                VS Code 默认使用 MDReader 打开 Markdown
              </h3>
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
                vscodeStateKind === "incomplete") && (
                <AlertTriangle size={13} />
              )}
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
              {vscodeStatus.exePathMismatch && vscodeStatus.configuredExePath && (
                <div className="mdr-vscode-meta-row is-warn">
                  <span className="mdr-vscode-meta-label">已记录路径</span>
                  <code className="mdr-vscode-meta-value">
                    {vscodeStatus.configuredExePath}
                  </code>
                </div>
              )}
            </div>
          )}

          {vscodeStatus?.isDevBuild && (
            <p className="mdr-panel-hint" style={{ marginTop: 10 }}>
              提示：当前运行于开发调试构建目录（<code>target/debug</code>），安装正式版后可再次点击「更新路径」同步至安装目录。
            </p>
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
                  执行 <strong>Developer: Reload Window</strong> 或重启 VS Code
                  一次使更改生效。需要临时在 VS Code 内编辑源码时，右键{" "}
                  <code>.md</code> 文件选择「打开方式 → 文本编辑器」即可。
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
