import { create } from "zustand";
import type { GitSmartCommitPreference } from "../core/git/commitActionState";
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
        ? parsed.disabledBuiltinRuleIds.filter((id): id is string => typeof id === "string")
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
                r.targetType === "file" || r.targetType === "dir" || r.targetType === "any"
                  ? r.targetType
                  : "file",
              priority: r.priority === 1 || r.priority === 2 || r.priority === 3 ? r.priority : 2,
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

const UPDATE_KEY = "mdreader.settings.updates.v1";
const GIT_SETTINGS_KEY = "mdreader.settings.git.v1";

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
  const defaults = { autoCheckUpdates: true, ignoredUpdateVersion: null, lastUpdateCheckAt: null };
  try {
    const data = JSON.parse(localStorage.getItem(UPDATE_KEY) || "{}");
    return {
      autoCheckUpdates: data.autoCheckUpdates !== false,
      ignoredUpdateVersion: typeof data.ignoredUpdateVersion === "string" ? data.ignoredUpdateVersion : null,
      lastUpdateCheckAt: typeof data.lastUpdateCheckAt === "number" ? data.lastUpdateCheckAt : null,
    };
  } catch {
    return defaults;
  }
}

interface SettingsState extends UpdateSettings {
  saveUpdateSettings: (change: Partial<UpdateSettings>) => void;
  gitSmartCommit: GitSmartCommitPreference;
  setGitSmartCommit: (pref: GitSmartCommitPreference) => void;
  themePrefs: ThemePreferences;
  appliedTheme: AppliedThemeSnapshot;
  tabGrouping: TabGroupingSettings;

  setThemeMode: (mode: ThemeSwitchMode) => void;
  setManualThemeId: (themeId: string) => void;
  setPreferredLightThemeId: (themeId: string) => void;
  setPreferredDarkThemeId: (themeId: string) => void;
  setScheduleTimes: (lightStart: string, darkStart: string) => void;
  quickToggleAppearance: () => void;
  syncAppliedTheme: (systemAppearanceOverride?: ResolvedAppearance) => AppliedThemeSnapshot;

  setRestoreSessionOnStartup: (enabled: boolean) => void;
  setFallbackToParentDir: (enabled: boolean) => void;
  toggleBuiltinProjectRule: (ruleId: string, enabled: boolean) => void;
  addCustomProjectRule: (rule: Omit<CustomProjectRule, "id" | "category">) => void;
  toggleCustomProjectRule: (ruleId: string, enabled: boolean) => void;
  removeCustomProjectRule: (ruleId: string) => void;
}

const initialPrefs = loadPreferences();
const initialSnapshot = themeEngine.resolveTheme(initialPrefs);
const initialTabGrouping = loadTabGroupingSettings();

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
      const next = { autoCheckUpdates, ignoredUpdateVersion, lastUpdateCheckAt, ...change };
      try {
        localStorage.setItem(UPDATE_KEY, JSON.stringify(next));
      } catch {
        // Keep preferences in memory when storage is unavailable.
      }
      set(next);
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
  };
});
