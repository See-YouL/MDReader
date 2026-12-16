import { Clock, Monitor, Palette, Sliders } from "lucide-react";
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
    setThemeMode,
    setManualThemeId,
    setPreferredLightThemeId,
    setPreferredDarkThemeId,
    setScheduleTimes,
  } = useSettingsStore();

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
      </section>
    </div>
  );
}
