export const ROW = 4;
export type Ink = "text" | "marker" | "heading" | "strong" | "emphasis" | "string"
  | "link" | "url" | "comment" | "number" | "keyword" | "property";

const markdown = /^\s*(?:#{1,6}|>+|[-+*]|\d+\.)(?=\s)|\[[ xX]\]|`[^`]+`|\*\*.+?\*\*|__.+?__|\*[^*]+\*|_[^_]+_|\[[^\]]+\](?=\()|\([^)]+\)/g;
const script = /\/\/.*|\/\*.*?\*\/|# .*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\w+(?=\s*:)|\b\d+(?:\.\d+)?\b|\b(?:const|let|var|fn|function|pub|mut|if|else|for|in|while|return|async|await|class|import|export|from|true|false|null|use|struct|match|impl|type|new)\b|[{}()[\]:,;=]/g;

export function tokenize(line: string, code = false) {
  const tokens: { text: string; ink: Ink }[] = [];
  const base = !code && /^\s*#+\s/.test(line) ? "heading" : "text";
  let pos = 0;
  for (const match of line.matchAll(code ? script : markdown)) {
    const text = match[0];
    const at = match.index!;
    if (at > pos) tokens.push({ text: line.slice(pos, at), ink: base });
    pos = at + text.length;
    let ink: Ink = "marker";
    if (code) {
      if (/^[\/#]/.test(text)) ink = "comment";
      else if (/^["'\w]/.test(text) && /^\s*:/.test(line.slice(pos))) ink = "property";
      else if (/^["']/.test(text)) ink = "string";
      else if (/^\d/.test(text)) ink = "number";
      else if (/^\w/.test(text)) ink = "keyword";
    } else if (text.startsWith("`")) ink = "string";
    else if (text.startsWith("(")) ink = "url";
    else if (text.startsWith("[") && line[pos] === "(") ink = "link";
    else if (/^(\*\*|__)/.test(text)) ink = "strong";
    else if (/^[*_].+/.test(text)) ink = "emphasis";
    tokens.push({ text, ink });
  }
  if (pos < line.length) tokens.push({ text: line.slice(pos), ink: base });
  return tokens;
}

export function indexLines(content: string) {
  let fence = "";
  return content.split("\n").map(line => {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    const code = !!fence;
    if (marker && (!fence || marker.startsWith(fence))) fence = fence ? "" : marker;
    return { line: line.slice(0, 160), code: code || !!marker };
  });
}

const clamp = (n: number, max: number) => Math.max(0, Math.min(n, max));

export function mapViewport(count: number, height: number, top: number, bottom: number) {
  const rows = Math.max(1, Math.floor(height / ROW));
  const visible = clamp(bottom - top, rows);
  const ratio = clamp(top / Math.max(1, count - visible), 1);
  const first = Math.round(Math.max(0, count - rows) * ratio);
  const track = Math.min(count, rows) * ROW;
  const size = Math.min(track, Math.max(ROW, visible * ROW));
  return { first, rows, size, y: clamp((top - first) * ROW, track - size), ratio, track };
}

export function dragRatio(start: number, delta: number, track: number, size: number) {
  return clamp(start + delta / Math.max(1, track - size), 1);
}

export function paintLine(ctx: CanvasRenderingContext2D, y: number, dpr: number,
  tokens: ReturnType<typeof tokenize>, palette: Record<Ink, string>, tabSize: number) {
  let col = 0;
  for (const { text, ink } of tokens) {
    ctx.fillStyle = palette[ink];
    for (const c of text) {
      const x = Math.round((4 + col * 1.85) * dpr);
      if (x >= ctx.canvas.width) return;
      if (!/\s/.test(c)) ctx.fillText(c, x, Math.round((y + 3) * dpr));
      col += c === "\t" ? tabSize - col % tabSize : c.codePointAt(0)! >= 0x2e80 ? 2 : 1;
    }
  }
}
