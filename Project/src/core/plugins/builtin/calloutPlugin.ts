import type MarkdownIt from "markdown-it";
import type { PluginCalloutDefinition } from "../../platform/ipc";

export const BUILTIN_CALLOUT_PLUGIN_ID = "mdreader.builtin.callouts";

interface CalloutMeta {
  title: string;
  color: string;
}

const DEFAULT_CALLOUTS: Record<string, CalloutMeta> = {
  NOTE: { title: "说明", color: "#0969da" },
  TIP: { title: "提示", color: "#1a7f37" },
  IMPORTANT: { title: "重要", color: "#8250df" },
  WARNING: { title: "警告", color: "#9a6700" },
  CAUTION: { title: "注意", color: "#cf222e" },
};

const CALLOUT_HEADER_RE = /^\[!([A-Za-z0-9_-]+)\](?:[ \t]+(.*))?$/;

/**
 * Built-in MDReader Markdown extension plugin:
 * Transforms GitHub/Obsidian-style Callout blockquotes (`> [!NOTE]`, `> [!TIP]`,
 * `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`) as well as any custom
 * declarative callouts contributed by installed `.zip` plugins.
 */
export function createCalloutMarkdownPlugin(
  customCallouts: PluginCalloutDefinition[] = []
): (md: MarkdownIt) => void {
  const lookup = new Map<string, CalloutMeta>();
  for (const [k, v] of Object.entries(DEFAULT_CALLOUTS)) {
    lookup.set(k, v);
  }
  for (const custom of customCallouts) {
    const key = custom.keyword.trim().toUpperCase();
    if (key) {
      lookup.set(key, {
        title: custom.title.trim() || key,
        color: custom.color.trim() || "#0969da",
      });
    }
  }

  return (md: MarkdownIt) => {
    md.core.ruler.after("block", "mdreader_callouts", (state) => {
      const tokens = state.tokens;

      for (let i = 0; i < tokens.length; i += 1) {
        if (tokens[i].type !== "blockquote_open") continue;

        const openToken = tokens[i];
        const firstParagraph = tokens[i + 1];
        const inlineToken = tokens[i + 2];
        if (
          !firstParagraph ||
          firstParagraph.type !== "paragraph_open" ||
          !inlineToken ||
          inlineToken.type !== "inline"
        ) {
          continue;
        }

        const lines = inlineToken.content.split("\n");
        const firstLine = lines[0]?.trim() ?? "";
        const match = CALLOUT_HEADER_RE.exec(firstLine);
        if (!match) continue;

        const keyword = match[1].toUpperCase();
        const meta = lookup.get(keyword);
        if (!meta) continue;

        const customTitle = match[2]?.trim();
        const titleText = customTitle || meta.title;

        openToken.attrJoin("class", "mdr-callout");
        openToken.attrSet("data-callout", keyword.toLowerCase());
        openToken.attrSet("style", `--mdr-callout-color: ${meta.color};`);

        // Replace header marker line with a dedicated callout title token
        const restContent = lines.slice(1).join("\n").trimStart();
        inlineToken.content = restContent;

        const titleHtml = new state.Token("html_block", "", 0);
        const escapedTitle = titleText
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");
        titleHtml.content = `<div class="mdr-callout-title">${escapedTitle}</div>\n`;

        tokens.splice(i + 1, 0, titleHtml);
        i += 1;
      }
    });
  };
}
