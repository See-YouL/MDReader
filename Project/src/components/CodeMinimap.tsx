import { useEffect, useRef, useState } from "react";
import { EditorView } from "@codemirror/view";
import { pickTokenColor } from "../core/editor/codemirrorTheme";
import { dragRatio, indexLines, mapViewport, paintLine, ROW, tokenize } from "../core/editor/minimapRenderer";
import type { RegisteredTheme } from "../core/theme/vscodeThemeAdapter";

interface Props {
  content: string;
  theme: RegisteredTheme;
  tabSize: number;
  scrollElement: HTMLElement | null;
  onWheelScroll?: (event: WheelEvent) => void;
}

export function CodeMinimap({
  content,
  theme,
  tabSize,
  scrollElement: scroller,
  onWheelScroll,
}: Props) {
  const [source, setSource] = useState(content);
  useEffect(() => {
    if (content.length < 100_000) {
      setSource(content);
      return;
    }
    const timer = window.setTimeout(() => setSource(content), 65);
    return () => window.clearTimeout(timer);
  }, [content]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const onWheelScrollRef = useRef(onWheelScroll);
  onWheelScrollRef.current = onWheelScroll;

  useEffect(() => {
    const canvas = canvasRef.current;
    const slider = sliderRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    const view = scroller && EditorView.findFromDOM(scroller);
    if (!canvas || !host || !slider || !scroller || !ctx || !view) return;

    const token = (scope: string, dark: string, light: string) =>
      pickTokenColor(theme, [scope], theme.appearance === "dark" ? dark : light);
    const palette = {
      text: theme.definition.colors?.["editor.foreground"] ?? (theme.appearance === "dark" ? "#eee" : "#222"),
      heading: token("markup.heading", "#38e4ff", "#004578"),
      marker: token("punctuation", "#ff9977", "#b35900"),
      strong: token("markup.bold", "#ffd866", "#a34700"),
      emphasis: token("markup.italic", "#ff92df", "#8e1b99"),
      string: token("string", "#50fa7b", "#006428"),
      link: token("markup.underline.link", "#66d9ff", "#004e98"),
      url: token("string.other.link", "#bb89ff", "#663399"),
      comment: token("comment", "#aaa", "#555"),
      keyword: token("keyword", "#ff6e91", "#b5003e"),
      number: token("constant.numeric", "#ffa854", "#934700"),
      property: token("variable.other.property", "#80deff", "#005999"),
    };
    const lines = indexLines(source);
    const cache = new Map<number, ReturnType<typeof tokenize>>();
    let frame = 0;
    let last = "";
    let metrics = mapViewport(lines.length, host.clientHeight, 0, 1);
    const lineAt = (height: number) => {
      const block = view.lineBlockAtHeight(Math.max(0, height));
      const fraction = Math.min(1, Math.max(0, (height - block.top) / Math.max(1, block.height)));
      return view.state.doc.lineAt(block.from).number - 1 + fraction;
    };
    const draw = () => {
      frame = 0;
      const dpr = window.devicePixelRatio || 1;
      const width = Math.round(host.clientWidth * dpr);
      const height = Math.round(host.clientHeight * dpr);
      const top = scroller.scrollTop - view.documentPadding.top;
      metrics = mapViewport(lines.length, host.clientHeight, lineAt(top), lineAt(top + scroller.clientHeight));
      const { first, rows, size, y, ratio } = metrics;
      slider.style.top = y + "px";
      slider.style.height = size + "px";
      host.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
      const active = view.state.doc.lineAt(view.state.selection.main.head).number - 1;
      const key = [width, height, dpr, first, active].join("/");
      if (last === key) return;
      last = key;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.font = "600 " + (3.1 * dpr) + "px Consolas, monospace";
      if (cache.size > rows * 4) cache.clear();
      for (let i = first; i < Math.min(lines.length, first + rows); i++) {
        const offset = (i - first) * ROW;
        if (active === i) {
          ctx.fillStyle = "rgba(128,128,128,.25)";
          ctx.fillRect(0, Math.round(offset * dpr), width, Math.round(ROW * dpr));
        }
        const tokens = cache.get(i) ?? tokenize(lines[i].line, lines[i].code);
        cache.set(i, tokens);
        paintLine(ctx, offset, dpr, tokens, palette, tabSize);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    let media: MediaQueryList;
    function watchDpr() {
      media = matchMedia("(resolution: " + window.devicePixelRatio + "dppx)");
      media.addEventListener("change", watchDpr, { once: true });
      schedule();
    }
    watchDpr();
    const resize = new ResizeObserver(schedule);
    resize.observe(host);
    resize.observe(scroller);
    scroller.addEventListener("scroll", schedule);
    scroller.addEventListener("mdr-editor-layout", schedule);

    let drag: { start: number; ratio: number; track: number; size: number } | undefined;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const { first, track, size, y } = metrics;
      const pos = e.clientY - host.getBoundingClientRect().top;
      const max = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
      if (pos < y || pos > y + size) {
        const n = Math.min(view.state.doc.lines, first + Math.floor(Math.max(0, pos) / ROW) + 1);
        const block = view.lineBlockAt(view.state.doc.line(n).from);
        scroller.scrollTop = block.top + (block.height - scroller.clientHeight) / 2;
      }
      drag = { start: e.clientY, ratio: scroller.scrollTop / max, track, size };
      host.setPointerCapture(e.pointerId);
      host.classList.add("is-dragging");
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const ratio = dragRatio(drag.ratio, e.clientY - drag.start, drag.track, drag.size);
      scroller.scrollTop = ratio * (scroller.scrollHeight - scroller.clientHeight);
    };
    const end = () => { drag = undefined; host.classList.remove("is-dragging"); };
    const wheel = (e: WheelEvent) => {
      onWheelScrollRef.current?.(e);
    };
    host.addEventListener("pointerdown", down);
    host.addEventListener("pointermove", move);
    host.addEventListener("lostpointercapture", end);
    host.addEventListener("wheel", wheel, { passive: false });
    return () => {
      end();
      cancelAnimationFrame(frame);
      resize.disconnect();
      media.removeEventListener("change", watchDpr);
      scroller.removeEventListener("scroll", schedule);
      scroller.removeEventListener("mdr-editor-layout", schedule);
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("lostpointercapture", end);
      host.removeEventListener("wheel", wheel);
    };
  }, [source, theme, tabSize, scroller]);

  return (
    <div className="mdr-code-minimap" role="slider" aria-label="Minimap" aria-orientation="vertical"
      tabIndex={0} onKeyDown={e => {
        if (!scroller) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          scroller.scrollTop += e.key === "ArrowDown" ? 24 : -24;
        }
      }}>
      <canvas ref={canvasRef} className="mdr-code-minimap-canvas" />
      <div ref={sliderRef} className="mdr-code-minimap-viewport" />
    </div>
  );
}
