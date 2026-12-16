import wcagDarkJson from "./builtins/wcag-dark.json";
import wcagLightJson from "./builtins/wcag-light.json";

export type VSCodeThemeType = "light" | "dark" | "hcLight" | "hcDark";
export type ResolvedAppearance = "light" | "dark";

export interface VSCodeTokenColor {
  scope?: string | string[];
  settings?: {
    foreground?: string;
    background?: string;
    fontStyle?: string;
  };
}

export interface VSCodeThemeDefinition {
  name?: string;
  type?: VSCodeThemeType;
  include?: string;
  colors?: Record<string, string>;
  tokenColors?: VSCodeTokenColor[];
}

export interface RegisteredTheme {
  id: string;
  label: string;
  appearance: ResolvedAppearance;
  source: "builtin" | "vsix" | "plugin";
  definition: VSCodeThemeDefinition;
}

/**
 * Strip single-line comments, block comments, and trailing commas from JSONC
 * so third-party VS Code .vsix themes parse reliably without dynamic eval.
 */
export function parseJsonc<T = unknown>(raw: string): T {
  let out = "";
  let inString = false;
  let escaped = false;
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];
    const next = raw[i + 1];

    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      i += 1;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === "/" && next === "/") {
      i += 2;
      while (i < raw.length && raw[i] !== "\n") {
        i += 1;
      }
      continue;
    }

    if (ch === "/" && next === "*") {
      i += 2;
      while (i < raw.length && !(raw[i] === "*" && raw[i + 1] === "/")) {
        i += 1;
      }
      i += 2;
      continue;
    }

    out += ch;
    i += 1;
  }

  // Remove trailing commas before } or ]
  const withoutTrailingCommas = out.replace(/,\s*([}\]])/g, "$1");
  return JSON.parse(withoutTrailingCommas) as T;
}

export function resolveThemeAppearance(type?: VSCodeThemeType): ResolvedAppearance {
  if (type === "dark" || type === "hcDark") {
    return "dark";
  }
  return "light";
}

function getFallbackColors(appearance: ResolvedAppearance): Record<string, string> {
  return appearance === "dark"
    ? (wcagDarkJson.colors as Record<string, string>)
    : (wcagLightJson.colors as Record<string, string>);
}

function ensureTranslucentDiffBg(color: string, maxAlpha: number): string {
  const trimmed = color.trim();
  const hex6 = /^#([0-9a-f]{6})$/i.exec(trimmed);
  if (hex6) {
    const num = parseInt(hex6[1], 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${maxAlpha})`;
  }
  const hex8 = /^#([0-9a-f]{8})$/i.exec(trimmed);
  if (hex8) {
    const r = parseInt(hex8[1].slice(0, 2), 16);
    const g = parseInt(hex8[1].slice(2, 4), 16);
    const b = parseInt(hex8[1].slice(4, 6), 16);
    const a = parseInt(hex8[1].slice(6, 8), 16) / 255;
    if (a > 0.65) {
      return `rgba(${r}, ${g}, ${b}, ${maxAlpha})`;
    }
  }
  return trimmed;
}

export function adaptVSCodeThemeToCssVars(
  definition: VSCodeThemeDefinition
): { appearance: ResolvedAppearance; cssVars: Record<string, string> } {
  const appearance = resolveThemeAppearance(definition.type);
  const fallback = getFallbackColors(appearance);
  const colors = definition.colors ?? {};

  const pick = (...keys: string[]): string => {
    for (const key of keys) {
      const value = colors[key];
      if (typeof value === "string" && value.trim().length > 0) {
        return value.trim();
      }
    }
    for (const key of keys) {
      const fb = fallback[key];
      if (fb) return fb;
    }
    return appearance === "dark" ? "#e6edf3" : "#1f2328";
  };

  const isDark = appearance === "dark";

  const cssVars: Record<string, string> = {
    "--mdr-ui-bg": pick("editor.background"),
    "--mdr-ui-fg": pick("editor.foreground"),
    "--mdr-ui-fg-muted": pick("descriptionForeground", "tab.inactiveForeground"),
    "--mdr-ui-border": pick("panel.border", "sideBar.border", "tab.border"),
    "--mdr-ui-focus": pick("focusBorder", "button.background"),

    "--mdr-ui-titlebar-bg": pick(
      "titleBar.activeBackground",
      "activityBar.background",
      "editorGroupHeader.tabsBackground"
    ),
    "--mdr-ui-titlebar-fg": pick("titleBar.activeForeground", "editor.foreground"),
    "--mdr-ui-titlebar-inactive-bg": pick(
      "titleBar.inactiveBackground",
      "titleBar.activeBackground",
      "activityBar.background"
    ),
    "--mdr-ui-titlebar-inactive-fg": pick(
      "titleBar.inactiveForeground",
      "descriptionForeground"
    ),
    "--mdr-ui-titlebar-border": pick("titleBar.border", "panel.border", "sideBar.border"),
    "--mdr-ui-menubar-hover-bg": pick("menubar.selectionBackground", "list.hoverBackground"),
    "--mdr-ui-menu-bg": pick("menu.background", "sideBar.background", "editor.background"),
    "--mdr-ui-menu-fg": pick("menu.foreground", "editor.foreground"),
    "--mdr-ui-menu-border": pick("menu.border", "panel.border", "sideBar.border"),
    "--mdr-ui-bg-elevated": pick("menu.background", "sideBar.background", "editor.background"),
    "--mdr-ui-scrollbar-thumb": pick("scrollbarSlider.background") || (isDark ? "rgba(180, 180, 180, 0.38)" : "rgba(90, 90, 90, 0.34)"),
    "--mdr-ui-scrollbar-thumb-hover": pick("scrollbarSlider.hoverBackground") || (isDark ? "rgba(215, 215, 215, 0.58)" : "rgba(70, 70, 70, 0.56)"),

    "--mdr-ui-activity-bg": pick("activityBar.background"),
    "--mdr-ui-activity-fg": pick("activityBar.inactiveForeground", "descriptionForeground"),
    "--mdr-ui-activity-fg-active": pick("activityBar.foreground", "focusBorder"),
    "--mdr-ui-activity-indicator": pick("activityBar.activeBorder", "focusBorder"),

    "--mdr-ui-sidebar-bg": pick("sideBar.background"),
    "--mdr-ui-sidebar-header-fg": pick("sideBarTitle.foreground", "sideBar.foreground"),

    "--mdr-ui-tabbar-bg": pick("editorGroupHeader.tabsBackground", "tab.inactiveBackground"),
    "--mdr-ui-tab-active-bg": pick("tab.activeBackground", "editor.background"),
    "--mdr-ui-tab-active-fg": pick("tab.activeForeground", "editor.foreground"),
    "--mdr-ui-tab-inactive-fg": pick("tab.inactiveForeground", "descriptionForeground"),

    "--mdr-ui-statusbar-bg": pick("statusBar.background", "button.background"),
    "--mdr-ui-statusbar-fg": pick("statusBar.foreground", "button.foreground"),

    "--mdr-ui-surface": pick("sideBar.background"),
    "--mdr-ui-surface-hover": pick("list.hoverBackground"),
    "--mdr-ui-selection-bg": pick("list.activeSelectionBackground"),
    "--mdr-ui-selection-fg": pick("list.activeSelectionForeground"),
    "--mdr-ui-input-bg": pick("input.background", "editor.background"),
    "--mdr-ui-input-border": pick("input.border", "panel.border"),

    "--mdr-ui-accent": pick("button.background", "focusBorder"),
    "--mdr-ui-accent-hover": pick("button.hoverBackground", "focusBorder"),
    "--mdr-ui-accent-fg": pick("button.foreground"),
    "--mdr-ui-success": pick("gitDecoration.addedResourceForeground"),
    "--mdr-ui-success-bg": isDark ? "rgba(46, 160, 67, 0.18)" : "#dafbe1",
    "--mdr-ui-danger": pick("gitDecoration.deletedResourceForeground"),
    "--mdr-ui-danger-bg": isDark ? "rgba(248, 81, 73, 0.18)" : "#ffebe9",
    "--mdr-ui-warning": pick("gitDecoration.modifiedResourceForeground"),

    /* Diff Editor layer (VS Code diffEditor.* compatible) */
    "--mdr-diff-inserted-line-bg": ensureTranslucentDiffBg(
      pick("diffEditor.insertedLineBackground", "diffEditor.insertedTextBackground"),
      isDark ? 0.24 : 0.18
    ),
    "--mdr-diff-inserted-text-bg": ensureTranslucentDiffBg(
      pick("diffEditor.insertedTextBackground", "diffEditor.insertedLineBackground"),
      isDark ? 0.42 : 0.34
    ),
    "--mdr-diff-removed-line-bg": ensureTranslucentDiffBg(
      pick("diffEditor.removedLineBackground", "diffEditor.removedTextBackground"),
      isDark ? 0.24 : 0.18
    ),
    "--mdr-diff-removed-text-bg": ensureTranslucentDiffBg(
      pick("diffEditor.removedTextBackground", "diffEditor.removedLineBackground"),
      isDark ? 0.42 : 0.34
    ),
    "--mdr-diff-diagonal-fill": pick("diffEditor.diagonalFill"),
    "--mdr-diff-gutter-inserted-bg": ensureTranslucentDiffBg(
      pick("diffEditorGutter.insertedLineBackground", "diffEditor.insertedLineBackground"),
      isDark ? 0.32 : 0.24
    ),
    "--mdr-diff-gutter-removed-bg": ensureTranslucentDiffBg(
      pick("diffEditorGutter.removedLineBackground", "diffEditor.removedLineBackground"),
      isDark ? 0.32 : 0.24
    ),
    "--mdr-diff-overview-added": pick(
      "diffEditorOverview.insertedForeground",
      "editorOverviewRuler.addedForeground",
      "gitDecoration.addedResourceForeground"
    ),
    "--mdr-diff-overview-deleted": pick(
      "diffEditorOverview.removedForeground",
      "editorOverviewRuler.deletedForeground",
      "gitDecoration.deletedResourceForeground"
    ),
    "--mdr-diff-overview-modified": pick(
      "editorOverviewRuler.modifiedForeground",
      "gitDecoration.modifiedResourceForeground"
    ),

    /* Document layer */
    "--mdr-doc-bg": pick("editor.background"),
    "--mdr-doc-fg": pick("editor.foreground"),
    "--mdr-doc-code-bg": pick("textCodeBlock.background", "sideBar.background"),
    "--mdr-doc-quote-bg": pick("textBlockQuote.background", "sideBar.background"),
    "--mdr-doc-quote-border": pick("textBlockQuote.border", "focusBorder"),
    "--mdr-doc-link": pick("textLink.foreground", "focusBorder"),
    "--mdr-doc-link-hover": pick("textLink.activeForeground", "textLink.foreground"),
  };

  return { appearance, cssVars };
}

export function applyThemeToDocument(theme: RegisteredTheme): ResolvedAppearance {
  const { appearance, cssVars } = adaptVSCodeThemeToCssVars(theme.definition);
  const root = document.documentElement;
  root.setAttribute("data-theme", theme.id);
  root.setAttribute("data-appearance", appearance);
  root.style.colorScheme = appearance;

  for (const [key, value] of Object.entries(cssVars)) {
    root.style.setProperty(key, value);
  }

  return appearance;
}
