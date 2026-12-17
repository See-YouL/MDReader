import { setWindowZoom } from "../core/platform/ipc";
import { create } from "zustand";
import type { SettingsSectionId } from "../components/SettingsMenuPopover";
import type { GitSmartCommitPreference } from "../core/git/commitActionState";
import {
  DOC_FONT_SIZE_DEFAULT,
  DOC_FONT_SIZE_STEP,
  UI_ZOOM_DEFAULT,
  UI_ZOOM_STEP,
  applyFontScaleToDocument,
  clampDocFontSize,
  clampUiFontScale,
} from "../core/layout/fontScale";
import type { CustomProjectRule } from "../core/tabs/projectRules";
import {
  type AppliedThemeSnapshot,
  type ThemePreferences,
  type ThemeSwitchMode,
  WCAG_DARK_THEME_ID,
  WCAG_LIGHT_THEME_ID,
  themeEngine,
} from "../core/theme/themeEngine";
import type { ResolvedAppearance } from "../core/theme/vscodeThemeAdapter";

const STORAGE_KEY = "mdreader.settings.theme.v1";
const TAB_GROUPING_STORAGE_KEY = "mdreader.settings.tabGrouping.v1";
const UPDATE_KEY = "mdreader.settings.updates.v1";
const GIT_SETTINGS_KEY = "mdreader.settings.git.v1";
const LOCALE_KEY = "mdreader.settings.locale.v1";
const PROXY_KEY = "mdreader.settings.proxy.v1";
const FONT_SCALE_KEY = "mdreader.settings.fontScale.v1";
const EDITOR_VISUAL_KEY = "mdreader.settings.editorVisual.v1";
const READER_WIDTH_KEY = "mdreader.settings.readerWidth.v1";
const LAST_SEEN_VERSION_KEY = "mdreader.app.lastSeenVersion.v1";
const LEGACY_PLUGIN_PROXY_KEY = "mdreader.plugins.proxyUrl.v1";

export type AppLocale = "zh-CN" | "en-US";
export type ProxyMode = "system" | "custom" | "direct";
export type ReaderWidthMode = "centered" | "full";

export interface ProxySettings {
  mode: ProxyMode;
  customUrl: string;
}

export interface EditorVisualSettings {
  minimapEnabled: boolean;
  indentRainbowEnabled: boolean;
  indentWidth: 2 | 4;
}

export interface TabGroupingSettings {
  restoreSessionOnStartup: boolean;
  fallbackToParentDir: boolean;
  disabledBuiltinRuleIds: string[];
  customRules: CustomProjectRule[];
}

const DEFAULT_TAB_GROUPING_SETTINGS: TabGroupingSettings = {
  restoreSessionOnStartup: true,
  fallbackToParentDir: true,
  disabledBuiltinRuleIds: [],
  customRules: [],
};

function loadTabGroupingSettings(): TabGroupingSettings {
  try {
    const raw = localStorage.getItem(TAB_GROUPING_STORAGE_KEY);
    if (!raw) return DEFAULT_TAB_GROUPING_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<TabGroupingSettings>;
    return {
      restoreSessionOnStartup:
        typeof parsed.restoreSessionOnStartup === "boolean"
          ? parsed.restoreSessionOnStartup
          : DEFAULT_TAB_GROUPING_SETTINGS.restoreSessionOnStartup,
      fallbackToParentDir:
        typeof parsed.fallbackToParentDir === "boolean"
          ? parsed.fallbackToParentDir
          : DEFAULT_TAB_GROUPING_SETTINGS.fallbackToParentDir,
      disabledBuiltinRuleIds: Array.isArray(parsed.disabledBuiltinRuleIds)
        ? parsed.disabledBuiltinRuleIds.filter(
            (id): id is string => typeof id === "string"
          )
        : [],
      customRules: Array.isArray(parsed.customRules)
        ? parsed.customRules
            .filter(
              (r): r is CustomProjectRule =>
                Boolean(r) &&
                typeof r.id === "string" &&
                typeof r.pattern === "string"
            )
            .map((r) => ({
              id: r.id,
              name: typeof r.name === "string" ? r.name : r.pattern,
              pattern: r.pattern,
              targetType:
                r.targetType === "file" ||
                r.targetType === "dir" ||
                r.targetType === "any"
                  ? r.targetType
                  : "file",
              priority:
                r.priority === 1 || r.priority === 2 || r.priority === 3
                  ? r.priority
                  : 2,
              enabled: typeof r.enabled === "boolean" ? r.enabled : true,
              category: "custom",
            }))
        : [],
    };
  } catch {
    return DEFAULT_TAB_GROUPING_SETTINGS;
  }
}

function saveTabGroupingSettings(settings: TabGroupingSettings): void {
  try {
    localStorage.setItem(TAB_GROUPING_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

const DEFAULT_PREFERENCES: ThemePreferences = {
  mode: "system",
  manualThemeId: WCAG_LIGHT_THEME_ID,
  preferredLightThemeId: WCAG_LIGHT_THEME_ID,
  preferredDarkThemeId: WCAG_DARK_THEME_ID,
  scheduleLightStart: "07:00",
  scheduleDarkStart: "19:00",
};

function loadPreferences(): ThemePreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<ThemePreferences>;
    return {
      mode:
        parsed.mode === "system" ||
        parsed.mode === "schedule" ||
        parsed.mode === "manual"
          ? parsed.mode
          : DEFAULT_PREFERENCES.mode,
      manualThemeId: parsed.manualThemeId || DEFAULT_PREFERENCES.manualThemeId,
      preferredLightThemeId:
        parsed.preferredLightThemeId || DEFAULT_PREFERENCES.preferredLightThemeId,
      preferredDarkThemeId:
        parsed.preferredDarkThemeId || DEFAULT_PREFERENCES.preferredDarkThemeId,
      scheduleLightStart:
        parsed.scheduleLightStart || DEFAULT_PREFERENCES.scheduleLightStart,
      scheduleDarkStart:
        parsed.scheduleDarkStart || DEFAULT_PREFERENCES.scheduleDarkStart,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function savePreferences(prefs: ThemePreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

interface UpdateSettings {
  autoCheckUpdates: boolean;
  ignoredUpdateVersion: string | null;
  lastUpdateCheckAt: number | null;
}

function loadGitSmartCommit(): GitSmartCommitPreference {
  try {
    const raw = localStorage.getItem(GIT_SETTINGS_KEY);
    if (!raw) return "ask";
    const parsed = JSON.parse(raw) as { gitSmartCommit?: unknown };
    return parsed.gitSmartCommit === "always" ? "always" : "ask";
  } catch {
    return "ask";
  }
}

function saveGitSmartCommit(pref: GitSmartCommitPreference): void {
  try {
    localStorage.setItem(GIT_SETTINGS_KEY, JSON.stringify({ gitSmartCommit: pref }));
  } catch {
    // Ignore storage quota errors
  }
}

function loadUpdateSettings(): UpdateSettings {
  const defaults = {
    autoCheckUpdates: true,
    ignoredUpdateVersion: null,
    lastUpdateCheckAt: null,
  };
  try {
    const data = JSON.parse(localStorage.getItem(UPDATE_KEY) || "{}");
    return {
      autoCheckUpdates: data.autoCheckUpdates !== false,
      ignoredUpdateVersion:
        typeof data.ignoredUpdateVersion === "string"
          ? data.ignoredUpdateVersion
          : null,
      lastUpdateCheckAt:
        typeof data.lastUpdateCheckAt === "number" ? data.lastUpdateCheckAt : null,
    };
  } catch {
    return defaults;
  }
}

function loadLocale(): AppLocale {
  try {
    const raw = localStorage.getItem(LOCALE_KEY);
    if (raw === "en-US" || raw === "zh-CN") return raw;
  } catch {
    // Ignore
  }
  return "zh-CN";
}

function saveLocale(locale: AppLocale): void {
  try {
    localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    // Ignore
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
}

function loadProxySettings(): ProxySettings {
  try {
    const raw = localStorage.getItem(PROXY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProxySettings>;
      const mode: ProxyMode =
        parsed.mode === "system" ||
        parsed.mode === "custom" ||
        parsed.mode === "direct"
          ? parsed.mode
          : "system";
      return {
        mode,
        customUrl: typeof parsed.customUrl === "string" ? parsed.customUrl : "",
      };
    }
    const legacy = localStorage.getItem(LEGACY_PLUGIN_PROXY_KEY)?.trim();
    if (legacy) {
      return { mode: "custom", customUrl: legacy };
    }
  } catch {
    // Ignore
  }
  return { mode: "system", customUrl: "" };
}

function saveProxySettings(settings: ProxySettings): void {
  try {
    localStorage.setItem(PROXY_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

function loadFontScale(): { docFontSize: number; uiFontScale: number } {
  try {
    const raw = localStorage.getItem(FONT_SCALE_KEY);
    if (!raw) {
      return {
        docFontSize: DOC_FONT_SIZE_DEFAULT,
        uiFontScale: UI_ZOOM_DEFAULT,
      };
    }
    const parsed = JSON.parse(raw) as {
      docFontSize?: unknown;
      uiFontScale?: unknown;
    };
    return {
      docFontSize:
        typeof parsed.docFontSize === "number"
          ? clampDocFontSize(parsed.docFontSize)
          : DOC_FONT_SIZE_DEFAULT,
      uiFontScale:
        typeof parsed.uiFontScale === "number"
          ? clampUiFontScale(parsed.uiFontScale)
          : UI_ZOOM_DEFAULT,
    };
  } catch {
    return {
      docFontSize: DOC_FONT_SIZE_DEFAULT,
      uiFontScale: UI_ZOOM_DEFAULT,
    };
  }
}

function saveFontScale(docFontSize: number, uiFontScale: number): void {
  try {
    localStorage.setItem(
      FONT_SCALE_KEY,
      JSON.stringify({ docFontSize, uiFontScale })
    );
  } catch {
    // Ignore
  }
}

function loadEditorVisualSettings(): EditorVisualSettings {
  try {
    const raw = localStorage.getItem(EDITOR_VISUAL_KEY);
    if (!raw) {
      return {
        minimapEnabled: true,
        indentRainbowEnabled: true,
        indentWidth: 2,
      };
    }
    const parsed = JSON.parse(raw) as Partial<EditorVisualSettings>;
    return {
      minimapEnabled: parsed.minimapEnabled !== false,
      indentRainbowEnabled: parsed.indentRainbowEnabled !== false,
      indentWidth: parsed.indentWidth === 4 ? 4 : 2,
    };
  } catch {
    return {
      minimapEnabled: true,
      indentRainbowEnabled: true,
      indentWidth: 2,
    };
  }
}

function saveEditorVisualSettings(settings: EditorVisualSettings): void {
  try {
    localStorage.setItem(EDITOR_VISUAL_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

function loadReaderWidthMode(): ReaderWidthMode {
  try {
    const raw = localStorage.getItem(READER_WIDTH_KEY);
    if (raw === "full" || raw === "centered") return raw;
  } catch {
    // Ignore
  }
  return "centered";
}

function saveReaderWidthMode(mode: ReaderWidthMode): void {
  try {
    localStorage.setItem(READER_WIDTH_KEY, mode);
  } catch {
    // Ignore
  }
}

function loadLastSeenVersion(): string | null {
  try {
    return localStorage.getItem(LAST_SEEN_VERSION_KEY);
  } catch {
    return null;
  }
}

function saveLastSeenVersion(ver: string): void {
  try {
    localStorage.setItem(LAST_SEEN_VERSION_KEY, ver);
  } catch {
    // Ignore
  }
}

export function hasLegacyInstallMarkers(): boolean {
  try {
    return Boolean(
      localStorage.getItem(STORAGE_KEY) ||
        localStorage.getItem(TAB_GROUPING_STORAGE_KEY) ||
        localStorage.getItem(UPDATE_KEY) ||
        localStorage.getItem("mdreader.workspace.lastRoot.v1")
    );
  } catch {
    return false;
  }
}

interface SettingsState extends UpdateSettings {
  saveUpdateSettings: (change: Partial<UpdateSettings>) => void;
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  activeSettingsSection: SettingsSectionId;
  setActiveSettingsSection: (section: SettingsSectionId) => void;
  proxySettings: ProxySettings;
  setProxySettings: (patch: Partial<ProxySettings>) => void;
  docFontSize: number;
  uiFontScale: number;
  setDocFontSize: (px: number) => void;
  stepDocFontSize: (direction: 1 | -1) => number;
  resetDocFontSize: () => number;
  setUiFontScale: (scale: number) => void;
  stepUiFontScale: (direction: 1 | -1) => number;
  resetUiFontScale: () => number;
  editorVisual: EditorVisualSettings;
  setEditorVisual: (patch: Partial<EditorVisualSettings>) => void;
  readerWidthMode: ReaderWidthMode;
  setReaderWidthMode: (mode: ReaderWidthMode) => void;
  toggleReaderWidthMode: () => ReaderWidthMode;
  lastSeenAppVersion: string | null;
  markVersionSeen: (ver: string) => void;

  gitSmartCommit: GitSmartCommitPreference;
  setGitSmartCommit: (pref: GitSmartCommitPreference) => void;
  themePrefs: ThemePreferences;
  appliedTheme: AppliedThemeSnapshot;
  tabGrouping: TabGroupingSettings;

  setThemeMode: (mode: ThemeSwitchMode) => void;
  setManualThemeId: (themeId: string) => void;
  setManualAppearance: (appearance: ResolvedAppearance) => void;
  setPreferredLightThemeId: (themeId: string) => void;
  setPreferredDarkThemeId: (themeId: string) => void;
  setScheduleTimes: (lightStart: string, darkStart: string) => void;
  quickToggleAppearance: () => void;
  syncAppliedTheme: (
    systemAppearanceOverride?: ResolvedAppearance
  ) => AppliedThemeSnapshot;

  setRestoreSessionOnStartup: (enabled: boolean) => void;
  setFallbackToParentDir: (enabled: boolean) => void;
  toggleBuiltinProjectRule: (ruleId: string, enabled: boolean) => void;
  addCustomProjectRule: (
    rule: Omit<CustomProjectRule, "id" | "category">
  ) => void;
  toggleCustomProjectRule: (ruleId: string, enabled: boolean) => void;
  removeCustomProjectRule: (ruleId: string) => void;
  reloadFromStorage: () => void;
}

const initialPrefs = loadPreferences();
const initialSnapshot = themeEngine.resolveTheme(initialPrefs);
const initialTabGrouping = loadTabGroupingSettings();
const initialLocale = loadLocale();
const initialProxy = loadProxySettings();
const initialFontScale = loadFontScale();
const initialEditorVisual = loadEditorVisualSettings();
const initialReaderWidthMode = loadReaderWidthMode();
const initialLastSeenVersion = loadLastSeenVersion();

let appliedZoom: number | undefined;
function applyFontScale(doc: number, scale: number) {
  applyFontScaleToDocument(doc);
  if (scale !== appliedZoom) {
    appliedZoom = scale;
    void setWindowZoom(clampUiFontScale(scale)).catch(error => {
      appliedZoom = undefined;
      console.error(error);
    });
  }
}

applyFontScale(initialFontScale.docFontSize, initialFontScale.uiFontScale);
if (typeof document !== "undefined") {
  document.documentElement.lang = initialLocale;
}

export const useSettingsStore = create<SettingsState>((set, get) => {
  const applyAndSave = (
    nextPrefs: ThemePreferences,
    systemOverride?: ResolvedAppearance
  ) => {
    savePreferences(nextPrefs);
    const snapshot = themeEngine.apply(nextPrefs, systemOverride);
    set({ themePrefs: nextPrefs, appliedTheme: snapshot });
    return snapshot;
  };

  const updateTabGrouping = (
    updater: (prev: TabGroupingSettings) => TabGroupingSettings
  ) => {
    const next = updater(get().tabGrouping);
    saveTabGroupingSettings(next);
    set({ tabGrouping: next });
  };

  return {
    ...loadUpdateSettings(),
    saveUpdateSettings: (change) => {
      const { autoCheckUpdates, ignoredUpdateVersion, lastUpdateCheckAt } = get();
      const next = {
        autoCheckUpdates,
        ignoredUpdateVersion,
        lastUpdateCheckAt,
        ...change,
      };
      try {
        localStorage.setItem(UPDATE_KEY, JSON.stringify(next));
      } catch {
        // Keep preferences in memory when storage is unavailable.
      }
      set(next);
    },
    locale: initialLocale,
    setLocale: (locale) => {
      saveLocale(locale);
      set({ locale });
    },
    activeSettingsSection: "general",
    setActiveSettingsSection: (activeSettingsSection) =>
      set({ activeSettingsSection }),
    proxySettings: initialProxy,
    setProxySettings: (patch) => {
      const next: ProxySettings = {
        ...get().proxySettings,
        ...patch,
      };
      saveProxySettings(next);
      set({ proxySettings: next });
    },
    docFontSize: initialFontScale.docFontSize,
    uiFontScale: initialFontScale.uiFontScale,
    setDocFontSize: (px) => {
      const safe = clampDocFontSize(px);
      saveFontScale(safe, get().uiFontScale);
      applyFontScale(safe, get().uiFontScale);
      set({ docFontSize: safe });
    },
    stepDocFontSize: (direction) => {
      const next = clampDocFontSize(get().docFontSize + direction * DOC_FONT_SIZE_STEP);
      saveFontScale(next, get().uiFontScale);
      applyFontScale(next, get().uiFontScale);
      set({ docFontSize: next });
      return next;
    },
    resetDocFontSize: () => {
      saveFontScale(DOC_FONT_SIZE_DEFAULT, get().uiFontScale);
      applyFontScale(DOC_FONT_SIZE_DEFAULT, get().uiFontScale);
      set({ docFontSize: DOC_FONT_SIZE_DEFAULT });
      return DOC_FONT_SIZE_DEFAULT;
    },
    setUiFontScale: (scale) => {
      const safe = clampUiFontScale(scale);
      saveFontScale(get().docFontSize, safe);
      applyFontScale(get().docFontSize, safe);
      set({ uiFontScale: safe });
    },
    stepUiFontScale: (direction) => {
      const next = clampUiFontScale(get().uiFontScale + direction * UI_ZOOM_STEP);
      saveFontScale(get().docFontSize, next);
      applyFontScale(get().docFontSize, next);
      set({ uiFontScale: next });
      return next;
    },
    resetUiFontScale: () => {
      saveFontScale(get().docFontSize, UI_ZOOM_DEFAULT);
      applyFontScale(get().docFontSize, UI_ZOOM_DEFAULT);
      set({ uiFontScale: UI_ZOOM_DEFAULT });
      return UI_ZOOM_DEFAULT;
    },
    editorVisual: initialEditorVisual,
    setEditorVisual: (patch) => {
      const next: EditorVisualSettings = { ...get().editorVisual, ...patch };
      saveEditorVisualSettings(next);
      set({ editorVisual: next });
    },
    readerWidthMode: initialReaderWidthMode,
    setReaderWidthMode: (readerWidthMode) => {
      saveReaderWidthMode(readerWidthMode);
      set({ readerWidthMode });
    },
    toggleReaderWidthMode: () => {
      const next: ReaderWidthMode =
        get().readerWidthMode === "full" ? "centered" : "full";
      saveReaderWidthMode(next);
      set({ readerWidthMode: next });
      return next;
    },
    lastSeenAppVersion: initialLastSeenVersion,
    markVersionSeen: (ver) => {
      saveLastSeenVersion(ver);
      set({ lastSeenAppVersion: ver });
    },

    themePrefs: initialPrefs,
    appliedTheme: initialSnapshot,
    tabGrouping: initialTabGrouping,
    gitSmartCommit: loadGitSmartCommit(),

    setGitSmartCommit: (gitSmartCommit) => {
      saveGitSmartCommit(gitSmartCommit);
      set({ gitSmartCommit });
    },

    setThemeMode: (mode) => {
      const nextPrefs = { ...get().themePrefs, mode };
      applyAndSave(nextPrefs);
    },

    setManualThemeId: (manualThemeId) => {
      const nextPrefs: ThemePreferences = {
        ...get().themePrefs,
        mode: "manual",
        manualThemeId,
      };
      applyAndSave(nextPrefs);
    },

    setManualAppearance: (appearance) => {
      const { themePrefs } = get();
      const targetThemeId =
        appearance === "dark"
          ? themePrefs.preferredDarkThemeId
          : themePrefs.preferredLightThemeId;
      applyAndSave({
        ...themePrefs,
        mode: "manual",
        manualThemeId: targetThemeId,
      });
    },

    setPreferredLightThemeId: (preferredLightThemeId) => {
      const nextPrefs = { ...get().themePrefs, preferredLightThemeId };
      applyAndSave(nextPrefs);
    },

    setPreferredDarkThemeId: (preferredDarkThemeId) => {
      const nextPrefs = { ...get().themePrefs, preferredDarkThemeId };
      applyAndSave(nextPrefs);
    },

    setScheduleTimes: (scheduleLightStart, scheduleDarkStart) => {
      const nextPrefs = {
        ...get().themePrefs,
        scheduleLightStart,
        scheduleDarkStart,
      };
      applyAndSave(nextPrefs);
    },

    quickToggleAppearance: () => {
      const { themePrefs, appliedTheme } = get();
      const targetThemeId =
        appliedTheme.appearance === "dark"
          ? themePrefs.preferredLightThemeId
          : themePrefs.preferredDarkThemeId;
      const nextPrefs: ThemePreferences = {
        ...themePrefs,
        mode: "manual",
        manualThemeId: targetThemeId,
      };
      applyAndSave(nextPrefs);
    },

    syncAppliedTheme: (systemAppearanceOverride) => {
      const snapshot = themeEngine.apply(
        get().themePrefs,
        systemAppearanceOverride
      );
      set({ appliedTheme: snapshot });
      return snapshot;
    },

    setRestoreSessionOnStartup: (restoreSessionOnStartup) =>
      updateTabGrouping((prev) => ({ ...prev, restoreSessionOnStartup })),

    setFallbackToParentDir: (fallbackToParentDir) =>
      updateTabGrouping((prev) => ({ ...prev, fallbackToParentDir })),

    toggleBuiltinProjectRule: (ruleId, enabled) =>
      updateTabGrouping((prev) => {
        const nextSet = new Set(prev.disabledBuiltinRuleIds);
        if (enabled) {
          nextSet.delete(ruleId);
        } else {
          nextSet.add(ruleId);
        }
        return { ...prev, disabledBuiltinRuleIds: Array.from(nextSet) };
      }),

    addCustomProjectRule: (rule) =>
      updateTabGrouping((prev) => ({
        ...prev,
        customRules: [
          ...prev.customRules,
          {
            ...rule,
            id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            category: "custom",
          },
        ],
      })),

    toggleCustomProjectRule: (ruleId, enabled) =>
      updateTabGrouping((prev) => ({
        ...prev,
        customRules: prev.customRules.map((r) =>
          r.id === ruleId ? { ...r, enabled } : r
        ),
      })),

    removeCustomProjectRule: (ruleId) =>
      updateTabGrouping((prev) => ({
        ...prev,
        customRules: prev.customRules.filter((r) => r.id !== ruleId),
      })),

    reloadFromStorage: () => {
      const nextPrefs = loadPreferences();
      const snapshot = themeEngine.apply(nextPrefs);
      const nextFont = loadFontScale();
      const nextLocale = loadLocale();
      applyFontScale(nextFont.docFontSize, nextFont.uiFontScale);
      if (typeof document !== "undefined") {
        document.documentElement.lang = nextLocale;
      }
      set({
        ...loadUpdateSettings(),
        locale: nextLocale,
        proxySettings: loadProxySettings(),
        docFontSize: nextFont.docFontSize,
        uiFontScale: nextFont.uiFontScale,
        editorVisual: loadEditorVisualSettings(),
        readerWidthMode: loadReaderWidthMode(),
        gitSmartCommit: loadGitSmartCommit(),
        themePrefs: nextPrefs,
        appliedTheme: snapshot,
        tabGrouping: loadTabGroupingSettings(),
      });
    },
  };
});
