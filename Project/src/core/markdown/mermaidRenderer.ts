import mermaid from "mermaid";
import type { RegisteredTheme } from "../theme/vscodeThemeAdapter";

const MAX_SVG_CACHE = 200;

const svgCache = new Map<string, string>();
const lastValidBySlot = new Map<string, string>();
let activeThemeSignature = "";
let renderCounter = 0;

function hashString(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function ensureMermaidTheme(theme: RegisteredTheme): void {
  const colors = theme.definition.colors ?? {};
  const isDark = theme.appearance === "dark";
  const bg = colors["editor.background"] ?? (isDark ? "#12151a" : "#ffffff");
  const surface = colors["sideBar.background"] ?? (isDark ? "#161b22" : "#f6f8fa");
  const fg = colors["editor.foreground"] ?? (isDark ? "#e6edf3" : "#1f2328");
  const border = colors["panel.border"] ?? (isDark ? "#30363d" : "#d0d7de");
  const accent = colors["focusBorder"] ?? (isDark ? "#58a6ff" : "#0969da");

  const signature = `${theme.id}:${theme.appearance}:${bg}:${surface}:${fg}:${border}:${accent}`;
  if (signature === activeThemeSignature) return;

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    fontFamily:
      '"Segoe UI", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    themeVariables: {
      darkMode: isDark,
      background: bg,
      primaryColor: surface,
      primaryTextColor: fg,
      primaryBorderColor: accent,
      secondaryColor: surface,
      secondaryTextColor: fg,
      secondaryBorderColor: border,
      tertiaryColor: bg,
      tertiaryTextColor: fg,
      tertiaryBorderColor: border,
      lineColor: fg,
      textColor: fg,
      mainBkg: surface,
      nodeBorder: accent,
      clusterBkg: bg,
      clusterBorder: border,
      edgeLabelBackground: bg,
    },
  });

  activeThemeSignature = signature;
}

function cacheSvg(key: string, svg: string): void {
  if (svgCache.size >= MAX_SVG_CACHE) {
    const oldest = svgCache.keys().next().value;
    if (oldest !== undefined) svgCache.delete(oldest);
  }
  svgCache.set(key, svg);
}

export interface MermaidRenderResult {
  svg: string | null;
  error: string | null;
  fallbackFromPrevious: boolean;
}

/**
 * Render Mermaid diagram offline with (theme + code) hash cache and
 * graceful fallback to last valid SVG on syntax errors.
 */
export async function renderMermaidDiagram(
  code: string,
  theme: RegisteredTheme,
  slotKey: string
): Promise<MermaidRenderResult> {
  const trimmed = code.trim();
  if (!trimmed) {
    return {
      svg: null,
      error: "Mermaid 代码块为空",
      fallbackFromPrevious: false,
    };
  }

  const cacheKey = `${theme.id}::${theme.appearance}::${hashString(trimmed)}`;
  const cached = svgCache.get(cacheKey);
  if (cached) {
    lastValidBySlot.set(slotKey, cached);
    return { svg: cached, error: null, fallbackFromPrevious: false };
  }

  ensureMermaidTheme(theme);
  renderCounter += 1;
  const renderId = `mdr-mermaid-${renderCounter}-${hashString(slotKey)}`;

  try {
    const { svg } = await mermaid.render(renderId, trimmed);
    cacheSvg(cacheKey, svg);
    lastValidBySlot.set(slotKey, svg);
    return { svg, error: null, fallbackFromPrevious: false };
  } catch (err) {
    // Clean up any detached temporary error DOM node mermaid may leave behind
    const stray = document.getElementById(`d${renderId}`) ?? document.getElementById(renderId);
    stray?.remove();

    const message =
      err instanceof Error ? err.message : String(err ?? "Mermaid 语法解析失败");
    const previousValid = lastValidBySlot.get(slotKey) ?? null;

    return {
      svg: previousValid,
      error: message,
      fallbackFromPrevious: Boolean(previousValid),
    };
  }
}
