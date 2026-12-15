import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { RegisteredTheme } from "../theme/vscodeThemeAdapter";

function pickTokenColor(theme: RegisteredTheme, scopes: string[], fallback: string): string {
  const tokenColors = theme.definition.tokenColors ?? [];
  for (const target of scopes) {
    for (const rule of tokenColors) {
      if (!rule.settings?.foreground) continue;
      const ruleScopes = Array.isArray(rule.scope)
        ? rule.scope
        : typeof rule.scope === "string"
          ? rule.scope.split(",").map((s) => s.trim())
          : [];
      if (ruleScopes.some((s) => s === target || s.startsWith(`${target}.`))) {
        return rule.settings.foreground;
      }
    }
  }
  return fallback;
}

export function createCodeMirrorThemeExtension(theme: RegisteredTheme): Extension {
  const isDark = theme.appearance === "dark";
  const colors = theme.definition.colors ?? {};

  const bg = colors["editor.background"] ?? (isDark ? "#12151a" : "#ffffff");
  const fg = colors["editor.foreground"] ?? (isDark ? "#e6edf3" : "#1f2328");
  const muted = colors["descriptionForeground"] ?? (isDark ? "#8b949e" : "#57606a");
  const gutterBg = colors["sideBar.background"] ?? (isDark ? "#161b22" : "#f6f8fa");
  const border = colors["panel.border"] ?? (isDark ? "#30363d" : "#d0d7de");
  const accent = colors["focusBorder"] ?? (isDark ? "#58a6ff" : "#0969da");
  const selectionBg =
    colors["list.activeSelectionBackground"] ??
    (isDark ? "rgba(56, 139, 253, 0.28)" : "#ddf4ff");

  const headingColor = pickTokenColor(
    theme,
    ["markup.heading", "entity.name.section"],
    isDark ? "#79c0ff" : "#0550ae"
  );
  const keywordColor = pickTokenColor(
    theme,
    ["keyword", "storage.type"],
    isDark ? "#ff7b72" : "#cf222e"
  );
  const stringColor = pickTokenColor(
    theme,
    ["string"],
    isDark ? "#a5d6ff" : "#0a3069"
  );
  const funcColor = pickTokenColor(
    theme,
    ["entity.name.function", "support.function"],
    isDark ? "#d2a8ff" : "#6639ba"
  );
  const commentColor = pickTokenColor(
    theme,
    ["comment"],
    isDark ? "#8b949e" : "#57606a"
  );
  const numberColor = pickTokenColor(
    theme,
    ["constant.numeric"],
    isDark ? "#79c0ff" : "#0550ae"
  );

  const editorTheme = EditorView.theme(
    {
      "&": {
        height: "100%",
        backgroundColor: bg,
        color: fg,
        fontSize: "14px",
        fontFamily: '"Cascadia Code", Consolas, "Courier New", monospace',
      },
      ".cm-scroller": {
        overflow: "auto",
        lineHeight: "1.65",
        fontFamily: '"Cascadia Code", Consolas, "Courier New", monospace',
      },
      ".cm-content": {
        padding: "16px 0 48px",
        caretColor: accent,
      },
      ".cm-line": {
        padding: "0 18px",
      },
      ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: accent,
        borderLeftWidth: "2px",
      },
      "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
        {
          backgroundColor: selectionBg,
        },
      ".cm-activeLine": {
        backgroundColor: isDark
          ? "rgba(110, 118, 129, 0.12)"
          : "rgba(9, 105, 218, 0.05)",
      },
      ".cm-gutters": {
        backgroundColor: gutterBg,
        color: muted,
        borderRight: `1px solid ${border}`,
        userSelect: "none",
      },
      ".cm-activeLineGutter": {
        backgroundColor: isDark
          ? "rgba(110, 118, 129, 0.2)"
          : "rgba(9, 105, 218, 0.08)",
        color: fg,
      },
      ".cm-searchMatch": {
        backgroundColor: isDark
          ? "rgba(210, 153, 34, 0.32)"
          : "rgba(255, 211, 61, 0.45)",
        outline: `1px solid ${isDark ? "#d29922" : "#bf8700"}`,
        borderRadius: "2px",
      },
      ".cm-searchMatch.cm-searchMatch-selected": {
        backgroundColor: isDark
          ? "rgba(47, 129, 247, 0.45)"
          : "rgba(9, 105, 218, 0.25)",
        outline: `1.5px solid ${accent}`,
      },
    },
    { dark: isDark }
  );

  const highlightStyle = HighlightStyle.define([
    { tag: tags.heading, color: headingColor, fontWeight: "700" },
    { tag: tags.strong, fontWeight: "700" },
    { tag: tags.emphasis, fontStyle: "italic" },
    { tag: tags.strikethrough, textDecoration: "line-through", color: muted },
    { tag: [tags.link, tags.url], color: accent, textDecoration: "underline" },
    { tag: tags.quote, color: commentColor, fontStyle: "italic" },
    { tag: [tags.monospace, tags.processingInstruction], color: stringColor },
    { tag: [tags.keyword, tags.operatorKeyword], color: keywordColor },
    { tag: [tags.string, tags.special(tags.string)], color: stringColor },
    { tag: [tags.function(tags.variableName), tags.labelName], color: funcColor },
    { tag: [tags.number, tags.bool, tags.atom], color: numberColor },
    { tag: tags.comment, color: commentColor, fontStyle: "italic" },
  ]);

  return [editorTheme, syntaxHighlighting(highlightStyle)];
}
