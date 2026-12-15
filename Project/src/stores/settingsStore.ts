import { create } from "zustand";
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

interface SettingsState {
  themePrefs: ThemePreferences;
  appliedTheme: AppliedThemeSnapshot;

  setThemeMode: (mode: ThemeSwitchMode) => void;
  setManualThemeId: (themeId: string) => void;
  setPreferredLightThemeId: (themeId: string) => void;
  setPreferredDarkThemeId: (themeId: string) => void;
  setScheduleTimes: (lightStart: string, darkStart: string) => void;
  quickToggleAppearance: () => void;
  syncAppliedTheme: (systemAppearanceOverride?: ResolvedAppearance) => AppliedThemeSnapshot;
}

const initialPrefs = loadPreferences();
const initialSnapshot = themeEngine.resolveTheme(initialPrefs);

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

  return {
    themePrefs: initialPrefs,
    appliedTheme: initialSnapshot,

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
  };
});
