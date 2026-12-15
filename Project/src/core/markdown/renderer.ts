import DOMPurify from "dompurify";
import MarkdownIt from "markdown-it";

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

function createMarkdownPipeline() {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    breaks: false,
  });

  // Preserve source line markers on block tokens for scroll sync & outline mapping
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

  return md;
}

const markdownEngine = createMarkdownPipeline();

export function renderMarkdownDocument(source: string): RenderedMarkdown {
  const env = {
    toc: [] as TocItem[],
    slugCounts: new Map<string, number>(),
  };

  const rawHtml = markdownEngine.render(source, env);
  const safeHtml = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["data-heading-id", "data-source-line", "target", "rel"],
  });

  return {
    html: safeHtml,
    toc: env.toc,
  };
}
