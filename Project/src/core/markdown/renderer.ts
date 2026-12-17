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

  md.use(taskListsPlugin, { enabled: false, label: false });
  md.use(footnotePlugin);
  md.use(mathPlugin);

  // Enhance task list checkboxes with accessible names derived from rendered inline text
  // without duplicating content or exposing raw Markdown syntax (avoids labelAfter bug).
  md.core.ruler.after("github-task-lists", "mdreader-task-list-a11y", (state) => {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i += 1) {
      const inlineToken = tokens[i];
      if (
        inlineToken.type !== "inline" ||
        !inlineToken.children ||
        inlineToken.children.length === 0
      ) {
        continue;
      }
      const listItem = tokens[i - 2];
      if (
        listItem.type !== "list_item_open" ||
        !(listItem.attrGet("class") ?? "").includes("task-list-item")
      ) {
        continue;
      }
      const firstChild = inlineToken.children[0];
      if (
        firstChild.type !== "html_inline" ||
        !firstChild.content.includes("task-list-item-checkbox")
      ) {
        continue;
      }

      // Trim the single leading space left by markdown-it-task-lists (.slice(3) on "[ ] ")
      const secondChild = inlineToken.children[1];
      if (secondChild && secondChild.type === "text" && secondChild.content.startsWith(" ")) {
        secondChild.content = secondChild.content.slice(1);
      }

      // Extract plain accessible text from inline children (skipping the checkbox itself)
      const textParts: string[] = [];
      for (let j = 1; j < inlineToken.children.length; j += 1) {
        const child = inlineToken.children[j];
        if (child.type === "text" || child.type === "code_inline") {
          textParts.push(child.content);
        } else if (child.type === "softbreak" || child.type === "hardbreak") {
          textParts.push(" ");
        }
      }
      const plainLabel = textParts.join("").replace(/\s+/g, " ").trim();
      const isChecked = firstChild.content.includes("checked=");
      const ariaLabel = plainLabel || (isChecked ? "已完成任务" : "未完成任务");
      if (!firstChild.content.includes("aria-label=")) {
        firstChild.content = firstChild.content.replace(
          />$/,
          ` aria-label="${escapeHtmlAttr(ariaLabel)}">`
        );
      }
    }
  });

  // Classify short table header cells and short numeric/ID cells so they never squeeze into 1-char vertical columns
  md.core.ruler.after("mdreader-task-list-a11y", "mdreader-table-cell-classes", (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length - 1; i += 1) {
      const open = tokens[i];
      if (open.type !== "th_open" && open.type !== "td_open") continue;
      const inlineToken = tokens[i + 1];
      if (!inlineToken || inlineToken.type !== "inline") continue;

      const textParts: string[] = [];
      for (const child of inlineToken.children ?? []) {
        if (child.type === "text" || child.type === "code_inline") {
          textParts.push(child.content);
        }
      }
      const text = textParts.join("").replace(/\s+/g, " ").trim();
      if (!text) continue;

      // Estimate visual column width (CJK chars count as 2, ASCII as 1)
      let visualLen = 0;
      for (const ch of text) {
        visualLen += ch.charCodeAt(0) > 0xff ? 2 : 1;
      }

      const isShortHeader = open.type === "th_open" && visualLen <= 24;
      const isShortIdCell =
        open.type === "td_open" &&
        visualLen <= 10 &&
        /^[#vV]?\d+(?:[.\-_]\d+)*%?$|^[\w./+-]{1,8}$/.test(text);

      if (isShortHeader || isShortIdCell) {
        const existing = open.attrGet("class");
        open.attrSet("class", existing ? `${existing} mdr-cell-nowrap` : "mdr-cell-nowrap");
      }
    }
  });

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

  // Wrap tables in a dedicated horizontal scroll container so wide tables never overflow the page
  const defaultTableOpen =
    md.renderer.rules.table_open ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
  const defaultTableClose =
    md.renderer.rules.table_close ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

  md.renderer.rules.table_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const lineAttr =
      token.map && token.level === 0 ? ` data-source-line="${token.map[0]}"` : "";
    return `<div class="mdr-table-wrap"${lineAttr}>${defaultTableOpen(tokens, idx, options, env, self)}`;
  };
  md.renderer.rules.table_close = (tokens, idx, options, env, self) => {
    return `${defaultTableClose(tokens, idx, options, env, self)}</div>\n`;
  };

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
      "aria-label",
      "loading",
    ],
  });

  return {
    html: safeHtml,
    toc: env.toc,
  };
}
