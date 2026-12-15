import katex from "katex";
import type MarkdownIt from "markdown-it";
import type StateBlock from "markdown-it/lib/rules_block/state_block.mjs";
import type StateInline from "markdown-it/lib/rules_inline/state_inline.mjs";

function isWhitespace(code: number): boolean {
  return code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;
}

function isAsciiDigit(code: number): boolean {
  return code >= 0x30 && code <= 0x39;
}

export function renderKatexExpression(
  expression: string,
  displayMode: boolean
): string {
  const trimmed = expression.trim();
  if (!trimmed) return "";
  try {
    return katex.renderToString(trimmed, {
      displayMode,
      throwOnError: false,
      strict: "ignore",
      trust: false,
      output: "htmlAndMathml",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return `<span class="mdr-math-error" title="${msg.replace(/"/g, "&quot;")}">${trimmed}</span>`;
  }
}

/**
 * Strict inline math `$...$` rule:
 * - Opening `$` cannot be followed by whitespace
 * - Closing `$` cannot be preceded by whitespace, cannot be escaped, and cannot be followed by a digit
 * - Avoids misparsing currency text like `$100` or `$50 - $80`
 */
function inlineMathRule(state: StateInline, silent: boolean): boolean {
  const src = state.src;
  const start = state.pos;
  const max = state.posMax;

  if (src.charCodeAt(start) !== 0x24 /* $ */) return false;

  // Reject escaped `\$` (already handled by escape rule) or `$$`
  if (start + 1 >= max || src.charCodeAt(start + 1) === 0x24) return false;

  // Opening `$` must not be preceded by alphanumeric or followed by whitespace
  if (start > 0 && isAsciiDigit(src.charCodeAt(start - 1))) return false;
  if (isWhitespace(src.charCodeAt(start + 1))) return false;

  let pos = start + 1;
  let found = -1;

  while (pos < max) {
    const ch = src.charCodeAt(pos);
    if (ch === 0x5c /* \ */) {
      pos += 2;
      continue;
    }
    if (ch === 0x0a /* \n */) {
      // Do not span inline math across blank lines
      if (pos + 1 < max && src.charCodeAt(pos + 1) === 0x0a) break;
    }
    if (ch === 0x24 /* $ */) {
      const prevChar = src.charCodeAt(pos - 1);
      const nextChar = pos + 1 < max ? src.charCodeAt(pos + 1) : 0;
      const validClose =
        !isWhitespace(prevChar) &&
        nextChar !== 0x24 &&
        !isAsciiDigit(nextChar);
      if (validClose) {
        found = pos;
        break;
      }
      // If followed by digit, this `$` belongs to another currency token -> abort
      if (isAsciiDigit(nextChar)) return false;
    }
    pos += 1;
  }

  if (found === -1) return false;

  const content = src.slice(start + 1, found);
  if (!content.trim()) return false;

  if (!silent) {
    const token = state.push("math_inline", "math", 0);
    token.markup = "$";
    token.content = content;
  }

  state.pos = found + 1;
  return true;
}

/**
 * Block math `$$ ... $$` rule (supports both single-line and multi-line blocks).
 */
function blockMathRule(
  state: StateBlock,
  startLine: number,
  endLine: number,
  silent: boolean
): boolean {
  const startPos = state.bMarks[startLine] + state.tShift[startLine];
  const maxPos = state.eMarks[startLine];

  if (startPos + 2 > maxPos) return false;
  if (state.src.slice(startPos, startPos + 2) !== "$$") return false;

  const firstLineRest = state.src.slice(startPos + 2, maxPos).trim();

  // Single-line `$$ expression $$`
  if (firstLineRest.endsWith("$$") && firstLineRest.length >= 2) {
    const expr = firstLineRest.slice(0, -2).trim();
    if (!silent) {
      const token = state.push("math_block", "math", 0);
      token.block = true;
      token.markup = "$$";
      token.content = expr;
      token.map = [startLine, startLine + 1];
    }
    state.line = startLine + 1;
    return true;
  }

  let nextLine = startLine + 1;
  let foundClosing = false;
  const lines: string[] = [];
  if (firstLineRest.length > 0) {
    lines.push(firstLineRest);
  }

  while (nextLine < endLine) {
    const lineStart = state.bMarks[nextLine] + state.tShift[nextLine];
    const lineEnd = state.eMarks[nextLine];
    const lineText = state.src.slice(lineStart, lineEnd);
    const trimmed = lineText.trim();

    if (trimmed.endsWith("$$")) {
      const beforeClose = trimmed.slice(0, -2).trim();
      if (beforeClose.length > 0) {
        lines.push(beforeClose);
      }
      foundClosing = true;
      break;
    }

    lines.push(lineText);
    nextLine += 1;
  }

  if (!foundClosing) return false;

  if (!silent) {
    const token = state.push("math_block", "math", 0);
    token.block = true;
    token.markup = "$$";
    token.content = lines.join("\n").trim();
    token.map = [startLine, nextLine + 1];
  }

  state.line = nextLine + 1;
  return true;
}

export function mathPlugin(md: MarkdownIt): void {
  md.inline.ruler.after("escape", "math_inline", inlineMathRule);
  md.block.ruler.after("blockquote", "math_block", blockMathRule, {
    alt: ["paragraph", "reference", "blockquote", "list"],
  });

  md.renderer.rules.math_inline = (tokens, idx) => {
    const expr = tokens[idx].content;
    return `<span class="mdr-math-inline">${renderKatexExpression(expr, false)}</span>`;
  };

  md.renderer.rules.math_block = (tokens, idx) => {
    const token = tokens[idx];
    const lineAttr = token.map ? ` data-source-line="${token.map[0]}"` : "";
    return `<div class="mdr-math-block"${lineAttr}>${renderKatexExpression(token.content, true)}</div>\n`;
  };
}
