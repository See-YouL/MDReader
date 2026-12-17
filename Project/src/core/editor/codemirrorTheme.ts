import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { RegisteredTheme } from "../theme/vscodeThemeAdapter";

export function pickTokenColor(theme: RegisteredTheme, scopes: string[], fallback: string): string {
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

  const bg = colors["editor.background"] ?? (isDark ? "#000000" : "#ffffff");
  const fg = colors["editor.foreground"] ?? (isDark ? "#ffffff" : "#000000");
  const muted = colors["descriptionForeground"] ?? (isDark ? "#b8b8b8" : "#4a4a4a");
  const gutterBg = colors["sideBar.background"] ?? (isDark ? "#0a0a0a" : "#f5f5f5");
  const border = colors["panel.border"] ?? (isDark ? "#333333" : "#cccccc");
  const accent = colors["focusBorder"] ?? (isDark ? "#4da6ff" : "#005a9e");
  const selectionBg =
    colors["list.activeSelectionBackground"] ??
    (isDark ? "rgba(77, 166, 255, 0.34)" : "#cce4ff");

  // High-contrast, vivid semantic Markdown & code palette (WCAG AAA calibrated)
  const heading1Color = isDark ? "#38e4ff" : "#003d99";
  const headingColor = pickTokenColor(
    theme,
    ["markup.heading", "entity.name.section"],
    isDark ? "#5cc8ff" : "#004578"
  );
  const markerColor = isDark ? "#ff6e91" : "#c20049";
  const strongColor = pickTokenColor(
    theme,
    ["markup.bold"],
    isDark ? "#ffd866" : "#a34700"
  );
  const emphasisColor = pickTokenColor(
    theme,
    ["markup.italic"],
    isDark ? "#ff92df" : "#8e1b99"
  );
  const inlineCodeColor = pickTokenColor(
    theme,
    ["markup.inline.raw", "markup.fenced_code"],
    isDark ? "#50fa7b" : "#006e32"
  );
  const quoteColor = pickTokenColor(
    theme,
    ["markup.quote"],
    isDark ? "#8be9fd" : "#005c70"
  );
  const listColor = isDark ? "#ffb86c" : "#b35900";
  const linkColor = isDark ? "#66d9ff" : "#004e98";
  const urlColor = isDark ? "#4da6ff" : "#006699";
  const keywordColor = pickTokenColor(
    theme,
    ["keyword", "storage.type"],
    isDark ? "#ff6e91" : "#b5003e"
  );
  const stringColor = pickTokenColor(
    theme,
    ["string"],
    isDark ? "#50fa7b" : "#006428"
  );
  const funcColor = pickTokenColor(
    theme,
    ["entity.name.function", "support.function"],
    isDark ? "#d8a6ff" : "#6a1b9a"
  );
  const commentColor = pickTokenColor(
    theme,
    ["comment"],
    isDark ? "#a8a8a8" : "#4d4d4d"
  );
  const numberColor = pickTokenColor(
    theme,
    ["constant.numeric"],
    isDark ? "#ff9e64" : "#a84400"
  );

  const editorTheme = EditorView.theme(
    {
      "&": {
        height: "100%",
        backgroundColor: bg,
        color: fg,
        fontSize: "var(--mdr-editor-font-size, 14px)",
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
          ? "rgba(255, 255, 255, 0.06)"
          : "rgba(0, 90, 158, 0.06)",
      },
      ".cm-gutters": {
        backgroundColor: gutterBg,
        color: muted,
        borderRight: `1px solid ${border}`,
        userSelect: "none",
      },
      ".cm-activeLineGutter": {
        backgroundColor: isDark
          ? "rgba(255, 255, 255, 0.12)"
          : "rgba(0, 90, 158, 0.10)",
        color: fg,
        fontWeight: "600",
      },
      ".cm-searchMatch": {
        backgroundColor: isDark
          ? "rgba(255, 216, 102, 0.34)"
          : "rgba(255, 211, 61, 0.55)",
        outline: `1px solid ${isDark ? "#ffd866" : "#bf8700"}`,
        borderRadius: "2px",
      },
      ".cm-searchMatch.cm-searchMatch-selected": {
        backgroundColor: isDark
          ? "rgba(77, 166, 255, 0.48)"
          : "rgba(0, 90, 158, 0.28)",
        outline: `1.5px solid ${accent}`,
      },
    },
    { dark: isDark }
  );

  const highlightStyle = HighlightStyle.define([
    { tag: tags.heading1, color: heading1Color, fontWeight: "800", fontSize: "1.16em" },
    { tag: tags.heading2, color: headingColor, fontWeight: "700", fontSize: "1.08em" },
    { tag: [tags.heading3, tags.heading4, tags.heading5, tags.heading6, tags.heading], color: headingColor, fontWeight: "700" },
    { tag: tags.processingInstruction, color: markerColor, fontWeight: "700" },
    { tag: tags.strong, color: strongColor, fontWeight: "700" },
    { tag: tags.emphasis, color: emphasisColor, fontStyle: "italic" },
    { tag: tags.strikethrough, textDecoration: "line-through", color: muted },
    { tag: tags.link, color: linkColor, fontWeight: "600" },
    { tag: tags.url, color: urlColor, textDecoration: "underline" },
    { tag: tags.quote, color: quoteColor, fontStyle: "italic" },
    { tag: tags.list, color: listColor, fontWeight: "700" },
    { tag: tags.contentSeparator, color: markerColor, fontWeight: "700" },
    {
      tag: tags.monospace,
      color: inlineCodeColor,
      backgroundColor: isDark ? "rgba(80, 250, 123, 0.08)" : "rgba(0, 110, 50, 0.07)",
      borderRadius: "3px",
    },
    { tag: [tags.keyword, tags.operatorKeyword, tags.modifier], color: keywordColor, fontWeight: "600" },
    { tag: [tags.string, tags.special(tags.string)], color: stringColor },
    { tag: [tags.function(tags.variableName), tags.labelName], color: funcColor },
    { tag: [tags.number, tags.bool, tags.atom, tags.constant(tags.variableName)], color: numberColor },
    { tag: [tags.tagName, tags.typeName], color: keywordColor },
    { tag: [tags.attributeName, tags.propertyName], color: strongColor },
    { tag: tags.meta, color: listColor },
    { tag: tags.comment, color: commentColor, fontStyle: "italic" },
  ]);

  return [editorTheme, syntaxHighlighting(highlightStyle)];
}
