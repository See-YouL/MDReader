import wcagDarkJson from "./builtins/wcag-dark.json";
import wcagLightJson from "./builtins/wcag-light.json";
import { setWindowTheme } from "../platform/ipc";
import { resolveScheduledAppearance } from "./schedule";
import {
  applyThemeToDocument,
  type RegisteredTheme,
  type ResolvedAppearance,
  type VSCodeThemeDefinition,
} from "./vscodeThemeAdapter";

export const WCAG_LIGHT_THEME_ID = "mdreader.theme.wcag-light";
export const WCAG_DARK_THEME_ID = "mdreader.theme.wcag-dark";

export type ThemeSwitchMode = "system" | "schedule" | "manual";

export interface ThemePreferences {
  mode: ThemeSwitchMode;
  manualThemeId: string;
  preferredLightThemeId: string;
  preferredDarkThemeId: string;
  scheduleLightStart: string; // "HH:MM"
  scheduleDarkStart: string; // "HH:MM"
}

export interface AppliedThemeSnapshot {
  theme: RegisteredTheme;
  appearance: ResolvedAppearance;
  nextSwitchAt: Date | null;
}

const BUILTIN_THEMES: RegisteredTheme[] = [
  {
    id: WCAG_LIGHT_THEME_ID,
    label: "WCAG Light（内置高对比浅色）",
    appearance: "light",
    source: "builtin",
    definition: wcagLightJson as VSCodeThemeDefinition,
  },
  {
    id: WCAG_DARK_THEME_ID,
    label: "WCAG Dark（内置高对比暗色）",
    appearance: "dark",
    source: "builtin",
    definition: wcagDarkJson as VSCodeThemeDefinition,
  },
];

class ThemeEngine {
  private registry = new Map<string, RegisteredTheme>();

  constructor() {
    for (const theme of BUILTIN_THEMES) {
      this.registry.set(theme.id, theme);
    }
  }

  listThemes(): RegisteredTheme[] {
    return Array.from(this.registry.values());
  }

  getTheme(id: string): RegisteredTheme | undefined {
    return this.registry.get(id);
  }

  registerTheme(theme: RegisteredTheme): void {
    this.registry.set(theme.id, theme);
  }

  replaceExternalThemes(themes: RegisteredTheme[]): void {
    for (const [id, existing] of this.registry.entries()) {
      if (existing.source !== "builtin") {
        this.registry.delete(id);
      }
    }
    for (const theme of themes) {
      this.registry.set(theme.id, theme);
    }
  }

  getSystemAppearance(): ResolvedAppearance {
    if (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
    return "light";
  }

  resolveTheme(
    prefs: ThemePreferences,
    systemAppearanceOverride?: ResolvedAppearance,
    now: Date = new Date()
  ): AppliedThemeSnapshot {
    let targetAppearance: ResolvedAppearance;
    let nextSwitchAt: Date | null = null;
    let selectedTheme: RegisteredTheme | undefined;

    if (prefs.mode === "manual") {
      selectedTheme = this.registry.get(prefs.manualThemeId);
      targetAppearance = selectedTheme?.appearance ?? "light";
    } else if (prefs.mode === "schedule") {
      const resolved = resolveScheduledAppearance(
        now,
        prefs.scheduleLightStart,
        prefs.scheduleDarkStart
      );
      targetAppearance = resolved.appearance;
      nextSwitchAt = resolved.nextSwitchAt;
      const targetId =
        targetAppearance === "dark"
          ? prefs.preferredDarkThemeId
          : prefs.preferredLightThemeId;
      selectedTheme = this.registry.get(targetId);
    } else {
      targetAppearance = systemAppearanceOverride ?? this.getSystemAppearance();
      const targetId =
        targetAppearance === "dark"
          ? prefs.preferredDarkThemeId
          : prefs.preferredLightThemeId;
      selectedTheme = this.registry.get(targetId);
    }

    if (!selectedTheme) {
      selectedTheme =
        targetAppearance === "dark"
          ? this.registry.get(WCAG_DARK_THEME_ID)!
          : this.registry.get(WCAG_LIGHT_THEME_ID)!;
    }

    return {
      theme: selectedTheme,
      appearance: selectedTheme.appearance,
      nextSwitchAt,
    };
  }

  apply(
    prefs: ThemePreferences,
    systemAppearanceOverride?: ResolvedAppearance
  ): AppliedThemeSnapshot {
    const snapshot = this.resolveTheme(prefs, systemAppearanceOverride);
    applyThemeToDocument(snapshot.theme);
    void setWindowTheme(prefs.mode === "system" ? "system" : snapshot.appearance);
    return snapshot;
  }
}

export const themeEngine = new ThemeEngine();
