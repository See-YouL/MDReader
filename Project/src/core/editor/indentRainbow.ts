import { RangeSetBuilder, type Extension } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";

export interface IndentSpan {
  from: number;
  to: number;
  level: number;
}

/**
 * Compute per-level leading whitespace spans for a single line of text.
 * Supports spaces (grouped by indentWidth) and TAB characters (each = 1 level).
 */
export function computeIndentSpans(
  lineText: string,
  indentWidth: 2 | 4 = 2
): IndentSpan[] {
  const spans: IndentSpan[] = [];
  const step = indentWidth === 4 ? 4 : 2;
  let i = 0;
  let level = 0;

  while (i < lineText.length) {
    const ch = lineText[i];
    if (ch === "\t") {
      spans.push({ from: i, to: i + 1, level });
      i += 1;
      level += 1;
    } else if (ch === " ") {
      const start = i;
      while (i < lineText.length && lineText[i] === " " && i - start < step) {
        i += 1;
      }
      spans.push({ from: start, to: i, level });
      level += 1;
    } else {
      break;
    }
  }

  return spans;
}

const LEVEL_DECORATIONS = Array.from({ length: 6 }, (_, idx) =>
  Decoration.mark({
    class: `cm-indent-rainbow cm-indent-level-${idx}`,
  })
);

function buildDecorations(view: EditorView, indentWidth: 2 | 4): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const doc = view.state.doc;
  const visitedLines = new Set<number>();

  for (const range of view.visibleRanges) {
    const startLine = doc.lineAt(range.from).number;
    const endLine = doc.lineAt(range.to).number;
    for (let ln = startLine; ln <= endLine; ln += 1) {
      if (visitedLines.has(ln)) continue;
      visitedLines.add(ln);
      const line = doc.line(ln);
      if (line.length === 0) continue;
      const spans = computeIndentSpans(line.text, indentWidth);
      for (const span of spans) {
        builder.add(
          line.from + span.from,
          line.from + span.to,
          LEVEL_DECORATIONS[span.level % LEVEL_DECORATIONS.length]
        );
      }
    }
  }

  return builder.finish();
}

export function createIndentRainbowExtension(
  enabled: boolean,
  indentWidth: 2 | 4,
  isDark: boolean
): Extension {
  if (!enabled) return [];

  const plugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = buildDecorations(view, indentWidth);
      }
      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged) {
          this.decorations = buildDecorations(update.view, indentWidth);
        }
      }
    },
    {
      decorations: (v) => v.decorations,
    }
  );

  const theme = EditorView.theme(
    isDark
      ? {
          ".cm-indent-rainbow": {
            display: "inline",
            borderLeft: "1px solid rgba(255, 255, 255, 0.08)",
          },
          ".cm-indent-level-0": { backgroundColor: "rgba(255, 216, 102, 0.13)" },
          ".cm-indent-level-1": { backgroundColor: "rgba(80, 250, 123, 0.12)" },
          ".cm-indent-level-2": { backgroundColor: "rgba(189, 147, 249, 0.14)" },
          ".cm-indent-level-3": { backgroundColor: "rgba(139, 233, 253, 0.13)" },
          ".cm-indent-level-4": { backgroundColor: "rgba(255, 158, 100, 0.13)" },
          ".cm-indent-level-5": { backgroundColor: "rgba(255, 121, 198, 0.13)" },
        }
      : {
          ".cm-indent-rainbow": {
            display: "inline",
            borderLeft: "1px solid rgba(0, 0, 0, 0.08)",
          },
          ".cm-indent-level-0": { backgroundColor: "rgba(255, 214, 102, 0.24)" },
          ".cm-indent-level-1": { backgroundColor: "rgba(82, 196, 26, 0.16)" },
          ".cm-indent-level-2": { backgroundColor: "rgba(154, 92, 230, 0.15)" },
          ".cm-indent-level-3": { backgroundColor: "rgba(24, 160, 220, 0.16)" },
          ".cm-indent-level-4": { backgroundColor: "rgba(250, 140, 22, 0.17)" },
          ".cm-indent-level-5": { backgroundColor: "rgba(235, 47, 150, 0.14)" },
        },
    { dark: isDark }
  );

  return [plugin, theme];
}
