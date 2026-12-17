import DOMPurify from "dompurify";
import MarkdownIt from "markdown-it";
import footnotePlugin from "markdown-it-footnote";
import taskListsPlugin from "markdown-it-task-lists";
import { mathPlugin, renderKatexExpression } from "./mathPlugin";

export type DynamicMarkdownPlugin = (md: MarkdownIt) => void;

const dynamicMarkdownPlugins = new Map<string, DynamicMarkdownPlugin>();

export interface TocItem {
  id: string;
  level: number;
  text: string;
  line: number;
}

export interface RenderedMarkdown {
  html: string;
  toc: TocItem[];
}

function slugifyHeading(text: string): string {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "section";
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function encodePayload(text: string): string {
  return encodeURIComponent(text);
}

export function decodePayload(encoded: string): string {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return encoded;
  }
}

export function isBundledImage(src: string): boolean {
  return /^\/(?:src\/)?assets\//.test(src.trim());
}

export function isDirectlyLoadableImageSrc(src: string): boolean {
  return isBundledImage(src) || /^(https?:|data:|blob:|asset:|tauri:)/i.test(src.trim());
}

function createMarkdownPipeline() {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    breaks: false,
  });

  md.use(taskListsPlugin, { enabled: false, label: true, labelAfter: true });
  md.use(footnotePlugin);
  md.use(mathPlugin);

  for (const pluginFn of dynamicMarkdownPlugins.values()) {
    try {
      md.use(pluginFn);
    } catch {
      // Ignore faulty plugin registrations safely
    }
  }

  // Inject data-source-line on top-level block elements for scroll sync
  const lineTrackedRules = [
    "paragraph_open",
    "blockquote_open",
    "bullet_list_open",
    "ordered_list_open",
    "table_open",
  ] as const;

  for (const ruleName of lineTrackedRules) {
    const prev =
      md.renderer.rules[ruleName] ??
      ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
    md.renderer.rules[ruleName] = (tokens, idx, options, env, self) => {
      const token = tokens[idx];
      if (token.map && token.level === 0) {
        token.attrSet("data-source-line", String(token.map[0]));
      }
      return prev(tokens, idx, options, env, self);
    };
  }

  // Headings: stable unique IDs + TOC collection + source line
  const defaultHeadingOpen =
    md.renderer.rules.heading_open ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

  md.renderer.rules.heading_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const inlineToken = tokens[idx + 1];
    const headingText = inlineToken ? inlineToken.content.trim() : "";
    const level = Number(token.tag.slice(1)) || 1;
    const line = token.map ? token.map[0] : 0;

    const renderEnv = env as {
      toc: TocItem[];
      slugCounts: Map<string, number>;
    };

    const baseSlug = slugifyHeading(headingText);
    const count = renderEnv.slugCounts.get(baseSlug) ?? 0;
    renderEnv.slugCounts.set(baseSlug, count + 1);
    const uniqueId = count === 0 ? baseSlug : `${baseSlug}-${count}`;

    token.attrSet("id", uniqueId);
    token.attrSet("data-heading-id", uniqueId);
    token.attrSet("data-source-line", String(line));

    renderEnv.toc.push({
      id: uniqueId,
      level,
      text: headingText || `标题 ${renderEnv.toc.length + 1}`,
      line,
    });

    return defaultHeadingOpen(tokens, idx, options, env, self);
  };

  // Fenced code blocks: dispatch mermaid, math/latex, and Shiki-ready code blocks with copy button
  md.renderer.rules.fence = (tokens, idx, _options, env) => {
    const token = tokens[idx];
    const rawInfo = token.info.trim();
    const lang = rawInfo.split(/\s+/)[0]?.toLowerCase() ?? "";
    const code = token.content;
    const lineAttr = token.map ? ` data-source-line="${token.map[0]}"` : "";

    if (lang === "math" || lang === "latex" || lang === "katex") {
      return `<div class="mdr-math-block"${lineAttr}>${renderKatexExpression(code, true)}</div>\n`;
    }

    if (lang === "mermaid") {
      const renderEnv = env as { mermaidCounter: number };
      const mermaidIndex = renderEnv.mermaidCounter;
      renderEnv.mermaidCounter += 1;
      const encoded = escapeHtmlAttr(encodePayload(code));
      return (
        `<div class="mdr-mermaid-card"${lineAttr} data-mermaid-index="${mermaidIndex}" data-mermaid-code="${encoded}">` +
        `<div class="mdr-mermaid-header"><span>Mermaid 图表</span></div>` +
        `<div class="mdr-mermaid-stage"><span class="mdr-mermaid-loading">正在离线渲染图表...</span></div>` +
        `</div>\n`
      );
    }

    const displayLang = lang || "text";
    const encodedRaw = escapeHtmlAttr(encodePayload(code));
    const escapedLang = escapeHtmlAttr(displayLang);
    const escapedCode = escapeHtmlText(code);

    return (
      `<div class="mdr-code-block"${lineAttr} data-code-lang="${escapedLang}" data-code-raw="${encodedRaw}">` +
      `<div class="mdr-code-header">` +
      `<span class="mdr-code-lang">${escapeHtmlText(displayLang)}</span>` +
      `<button type="button" class="mdr-code-copy-btn" data-copy-code="true">复制</button>` +
      `</div>` +
      `<div class="mdr-code-body"><pre class="mdr-code-fallback"><code>${escapedCode}</code></pre></div>` +
      `</div>\n`
    );
  };

  // Images: preserve raw relative path in data-raw-src for Rust + convertFileSrc resolution
  const defaultImageRule =
    md.renderer.rules.image ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const src = token.attrGet("src") ?? "";
    if (src && !isDirectlyLoadableImageSrc(src)) {
      token.attrSet("data-raw-src", src);
      // Clear src temporarily to prevent broken relative fetch before Tauri asset mapping
      token.attrSet("src", "");
    }
    token.attrSet("loading", "lazy");
    return defaultImageRule(tokens, idx, options, env, self);
  };

  return md;
}

let markdownEngine = createMarkdownPipeline();

export function registerDynamicMarkdownPlugin(
  id: string,
  pluginFn: DynamicMarkdownPlugin
): void {
  dynamicMarkdownPlugins.set(id, pluginFn);
  markdownEngine = createMarkdownPipeline();
}

export function unregisterDynamicMarkdownPlugin(id: string): void {
  if (dynamicMarkdownPlugins.delete(id)) {
    markdownEngine = createMarkdownPipeline();
  }
}

export function renderMarkdownDocument(source: string): RenderedMarkdown {
  const env = {
    toc: [] as TocItem[],
    slugCounts: new Map<string, number>(),
    mermaidCounter: 0,
  };

  const rawHtml = markdownEngine.render(source, env);
  const safeHtml = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true, mathMl: true, svg: true },
    ADD_TAGS: ["input", "button"],
    ADD_ATTR: [
      "data-heading-id",
      "data-source-line",
      "data-code-lang",
      "data-code-raw",
      "data-copy-code",
      "data-mermaid-index",
      "data-mermaid-code",
      "data-raw-src",
      "data-callout",
      "style",
      "target",
      "rel",
      "type",
      "checked",
      "disabled",
      "aria-hidden",
      "loading",
    ],
  });

  return {
    html: safeHtml,
    toc: env.toc,
  };
}
