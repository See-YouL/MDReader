import {
  bundledLanguages,
  createHighlighter,
  createJavaScriptRegexEngine,
  type BundledLanguage,
  type Highlighter,
  type ThemeRegistrationRaw,
} from "shiki";
import type { RegisteredTheme } from "../theme/vscodeThemeAdapter";

const LANG_ALIAS_MAP: Record<string, BundledLanguage> = {
  ts: "typescript",
  tsx: "tsx",
  js: "javascript",
  jsx: "jsx",
  mjs: "javascript",
  cjs: "javascript",
  rs: "rust",
  py: "python",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  ps1: "powershell",
  pwsh: "powershell",
  yml: "yaml",
  md: "markdown",
  "c++": "cpp",
  "c#": "csharp",
  cs: "csharp",
  kt: "kotlin",
  rb: "ruby",
  dockerfile: "docker",
};

const MAX_CACHE_ENTRIES = 500;

let highlighterPromise: Promise<Highlighter> | null = null;
const loadedThemeIds = new Set<string>();
const loadedLangs = new Set<string>();
const highlightCache = new Map<string, string>();

function hashString(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: [],
      langs: [],
      engine: createJavaScriptRegexEngine(),
    });
  }
  return highlighterPromise;
}

function resolveBundledLanguage(rawLang: string): BundledLanguage | "text" {
  const normalized = rawLang.trim().toLowerCase();
  if (!normalized || normalized === "text" || normalized === "txt" || normalized === "plaintext") {
    return "text";
  }
  const aliased = LANG_ALIAS_MAP[normalized] ?? (normalized as BundledLanguage);
  if (Object.prototype.hasOwnProperty.call(bundledLanguages, aliased)) {
    return aliased;
  }
  return "text";
}

function buildShikiThemeRegistration(theme: RegisteredTheme): ThemeRegistrationRaw {
  const fg =
    theme.definition.colors?.["editor.foreground"] ??
    (theme.appearance === "dark" ? "#e6edf3" : "#1f2328");
  const bg =
    theme.definition.colors?.["textCodeBlock.background"] ??
    theme.definition.colors?.["editor.background"] ??
    (theme.appearance === "dark" ? "#1c2128" : "#f6f8fa");

  const tokenColors = (theme.definition.tokenColors ?? []).map((item) => ({
    scope: item.scope,
    settings: item.settings ?? {},
  }));

  return {
    name: theme.id,
    type: theme.appearance,
    fg,
    bg,
    colors: theme.definition.colors ?? {},
    settings: tokenColors,
    tokenColors,
  };
}

function setCacheEntry(key: string, value: string): void {
  if (highlightCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = highlightCache.keys().next().value;
    if (oldest !== undefined) {
      highlightCache.delete(oldest);
    }
  }
  highlightCache.set(key, value);
}

/**
 * Highlight a code block fully offline using Shiki (JS Regex engine) and
 * the currently active VS Code theme JSON `tokenColors`.
 */
export async function highlightCodeWithTheme(
  code: string,
  rawLang: string,
  theme: RegisteredTheme
): Promise<string> {
  const resolvedLang = resolveBundledLanguage(rawLang);
  const cacheKey = `${theme.id}::${resolvedLang}::${hashString(code)}`;
  const cached = highlightCache.get(cacheKey);
  if (cached) return cached;

  const highlighter = await getHighlighter();

  if (!loadedThemeIds.has(theme.id)) {
    await highlighter.loadTheme(buildShikiThemeRegistration(theme));
    loadedThemeIds.add(theme.id);
  }

  let effectiveLang: BundledLanguage | "text" = resolvedLang;
  if (resolvedLang !== "text" && !loadedLangs.has(resolvedLang)) {
    try {
      await highlighter.loadLanguage(resolvedLang);
      loadedLangs.add(resolvedLang);
    } catch {
      effectiveLang = "text";
    }
  }

  const html = highlighter.codeToHtml(code, {
    lang: effectiveLang,
    theme: theme.id,
  });

  setCacheEntry(cacheKey, html);
  return html;
}
