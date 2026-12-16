import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import type { DiffOverviewMarker } from "../core/git/diffOverview";
import {
  type RenderedDiffChunk,
  computeRenderedDiffChunks,
  findMatchingChunkForLineSpan,
} from "../core/git/renderedDiff";
import { renderMermaidDiagram } from "../core/markdown/mermaidRenderer";
import {
  decodePayload,
  renderMarkdownDocument,
} from "../core/markdown/renderer";
import { highlightCodeWithTheme } from "../core/markdown/shikiHighlighter";
import { useSettingsStore } from "../stores/settingsStore";

export interface MarkdownRenderedDiffHandle {
  jumpToChunk: (chunkIndex: number) => void;
  getScrollElement: () => HTMLElement | null;
}

interface MarkdownRenderedDiffViewProps {
  original: string;
  modified: string;
  originalLabel: string;
  modifiedLabel: string;
  onMarkersChange: (markers: DiffOverviewMarker[]) => void;
  onScrollElementChange: (el: HTMLElement | null) => void;
}

function hydrateRichBlocks(
  root: HTMLElement,
  theme: ReturnType<typeof useSettingsStore.getState>["appliedTheme"]["theme"],
  cancelled: () => boolean
) {
  const codeBlocks = Array.from(
    root.querySelectorAll<HTMLElement>(".mdr-code-block[data-code-raw]")
  );
  for (const block of codeBlocks) {
    const raw = decodePayload(block.getAttribute("data-code-raw") || "");
    const lang = block.getAttribute("data-code-lang") || "text";
    const body = block.querySelector<HTMLElement>(".mdr-code-body");
    if (!body) continue;
    void highlightCodeWithTheme(raw, lang, theme).then((html: string) => {
      if (cancelled()) return;
      body.innerHTML = html;
    });
  }

  const mermaidNodes = Array.from(
    root.querySelectorAll<HTMLElement>(".mdr-mermaid-block[data-mermaid-code]")
  );
  for (const node of mermaidNodes) {
    const code = decodePayload(node.getAttribute("data-mermaid-code") || "");
    const idx = node.getAttribute("data-mermaid-index") || "0";
    void renderMermaidDiagram(code, theme, `rdiff-${idx}`).then((res) => {
      if (cancelled()) return;
      if (res.svg) {
        node.innerHTML = res.svg;
      }
    });
  }
}

function decorateRenderedBlocks(
  container: HTMLElement,
  chunks: RenderedDiffChunk[],
  side: "a" | "b"
): Map<number, HTMLElement> {
  const chunkAnchorMap = new Map<number, HTMLElement>();
  const elements = Array.from(
    container.querySelectorAll<HTMLElement>("[data-source-line]")
  );

  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i];
    el.classList.remove("mdr-rdiff-add", "mdr-rdiff-del", "mdr-rdiff-mod");
    el.removeAttribute("data-diff-chunk");

    const lineStart = Number(el.getAttribute("data-source-line"));
    if (!Number.isFinite(lineStart)) continue;

    // Infer block end line from the next top-level source-line element
    let lineEnd = lineStart;
    for (let j = i + 1; j < elements.length; j += 1) {
      const nextLine = Number(elements[j].getAttribute("data-source-line"));
      if (Number.isFinite(nextLine) && nextLine > lineStart) {
        lineEnd = Math.max(lineStart, nextLine - 1);
        break;
      }
    }

    const match = findMatchingChunkForLineSpan(lineStart, lineEnd, chunks, side);
    if (match) {
      if (side === "a") {
        el.classList.add(match.kind === "modified" ? "mdr-rdiff-del" : "mdr-rdiff-del");
      } else {
        el.classList.add(match.kind === "modified" ? "mdr-rdiff-add" : "mdr-rdiff-add");
      }
      el.setAttribute("data-diff-chunk", String(match.chunkIndex));
      if (!chunkAnchorMap.has(match.chunkIndex)) {
        chunkAnchorMap.set(match.chunkIndex, el);
      }
    }
  }

  return chunkAnchorMap;
}

export const MarkdownRenderedDiffView = forwardRef<
  MarkdownRenderedDiffHandle,
  MarkdownRenderedDiffViewProps
>(function MarkdownRenderedDiffView(
  {
    original,
    modified,
    onMarkersChange,
    onScrollElementChange,
  },
  ref
) {
  const leftScrollRef = useRef<HTMLDivElement | null>(null);
  const rightScrollRef = useRef<HTMLDivElement | null>(null);
  const leftBodyRef = useRef<HTMLDivElement | null>(null);
  const rightBodyRef = useRef<HTMLDivElement | null>(null);
  const leftAnchorsRef = useRef<Map<number, HTMLElement>>(new Map());
  const rightAnchorsRef = useRef<Map<number, HTMLElement>>(new Map());
  const syncingFromRef = useRef<"left" | "right" | null>(null);
  const syncUnlockTimerRef = useRef<number | null>(null);

  const appliedTheme = useSettingsStore((s) => s.appliedTheme);

  const chunks = useMemo(
    () => computeRenderedDiffChunks(original, modified),
    [original, modified]
  );

  const leftRendered = useMemo(() => renderMarkdownDocument(original), [original]);
  const rightRendered = useMemo(() => renderMarkdownDocument(modified), [modified]);

  const computeMarkers = useCallback(() => {
    const scrollEl = rightScrollRef.current ?? leftScrollRef.current;
    if (!scrollEl) {
      onMarkersChange([]);
      return;
    }
    const scrollHeight = Math.max(1, scrollEl.scrollHeight);
    const markers: DiffOverviewMarker[] = [];

    for (const chunk of chunks) {
      const anchor =
        rightAnchorsRef.current.get(chunk.chunkIndex) ??
        leftAnchorsRef.current.get(chunk.chunkIndex);
      let topPx = 0;
      let heightPx = 28;
      if (anchor) {
        const pane = rightAnchorsRef.current.has(chunk.chunkIndex)
          ? rightScrollRef.current
          : leftScrollRef.current;
        if (pane) {
          const anchorRect = anchor.getBoundingClientRect();
          const paneRect = pane.getBoundingClientRect();
          topPx = Math.max(0, anchorRect.top - paneRect.top + pane.scrollTop);
          heightPx = Math.max(18, anchorRect.height);
        }
      } else {
        // Fallback proportional estimate by line number
        const refLine = chunk.startLineB ?? chunk.startLineA ?? 0;
        const totalLines = Math.max(1, modified.split("\n").length);
        topPx = (refLine / totalLines) * scrollHeight;
      }

      const topPercent = Math.min(99, Math.max(0, (topPx / scrollHeight) * 100));
      const heightPercent = Math.min(
        100 - topPercent,
        Math.max(1.2, (heightPx / scrollHeight) * 100)
      );
      const labelPrefix =
        chunk.kind === "added" ? "新增" : chunk.kind === "deleted" ? "删除" : "修改";
      markers.push({
        chunkIndex: chunk.chunkIndex,
        kind: chunk.kind,
        topPercent,
        heightPercent,
        targetPosA: 0,
        targetPosB: 0,
        startLineA: (chunk.startLineA ?? 0) + 1,
        endLineA: (chunk.endLineA ?? 0) + 1,
        startLineB: (chunk.startLineB ?? 0) + 1,
        endLineB: (chunk.endLineB ?? 0) + 1,
        tooltip: `${labelPrefix} · 渲染区块 #${chunk.chunkIndex + 1}`,
      });
    }

    onMarkersChange(markers);
  }, [chunks, modified, onMarkersChange]);

  // Apply diff highlights & hydrate code/mermaid blocks
  useEffect(() => {
    let isCancelled = false;
    const cancelled = () => isCancelled;

    if (leftBodyRef.current) {
      leftAnchorsRef.current = decorateRenderedBlocks(
        leftBodyRef.current,
        chunks,
        "a"
      );
      hydrateRichBlocks(leftBodyRef.current, appliedTheme.theme, cancelled);
    }
    if (rightBodyRef.current) {
      rightAnchorsRef.current = decorateRenderedBlocks(
        rightBodyRef.current,
        chunks,
        "b"
      );
      hydrateRichBlocks(rightBodyRef.current, appliedTheme.theme, cancelled);
    }

    onScrollElementChange(rightScrollRef.current);
    const raf = requestAnimationFrame(computeMarkers);
    const timer = window.setTimeout(computeMarkers, 300);

    return () => {
      isCancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [
    leftRendered.html,
    rightRendered.html,
    chunks,
    appliedTheme.theme,
    computeMarkers,
    onScrollElementChange,
  ]);

  // Bidirectional proportional / anchor scroll sync
  const handlePaneScroll = useCallback((source: "left" | "right") => {
    if (syncingFromRef.current && syncingFromRef.current !== source) return;
    const fromEl = source === "left" ? leftScrollRef.current : rightScrollRef.current;
    const toEl = source === "left" ? rightScrollRef.current : leftScrollRef.current;
    if (!fromEl || !toEl) return;

    syncingFromRef.current = source;
    const maxFrom = Math.max(1, fromEl.scrollHeight - fromEl.clientHeight);
    const ratio = fromEl.scrollTop / maxFrom;
    const maxTo = Math.max(0, toEl.scrollHeight - toEl.clientHeight);
    toEl.scrollTop = ratio * maxTo;

    if (syncUnlockTimerRef.current !== null) {
      window.clearTimeout(syncUnlockTimerRef.current);
    }
    syncUnlockTimerRef.current = window.setTimeout(() => {
      syncingFromRef.current = null;
      syncUnlockTimerRef.current = null;
    }, 60);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      jumpToChunk: (chunkIndex: number) => {
        const rightAnchor = rightAnchorsRef.current.get(chunkIndex);
        const leftAnchor = leftAnchorsRef.current.get(chunkIndex);
        if (rightAnchor && rightScrollRef.current) {
          rightAnchor.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (leftAnchor && leftScrollRef.current) {
          leftAnchor.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      },
      getScrollElement: () => rightScrollRef.current ?? leftScrollRef.current,
    }),
    []
  );

  return (
    <div className="mdr-rdiff-container">
      <div
        ref={leftScrollRef}
        className="mdr-rdiff-pane mdr-rdiff-pane-left"
        onScroll={() => handlePaneScroll("left")}
      >
        <article
          ref={leftBodyRef}
          className="mdr-markdown-body mdr-rdiff-article"
          dangerouslySetInnerHTML={{ __html: leftRendered.html }}
        />
      </div>
      <div className="mdr-rdiff-divider" />
      <div
        ref={rightScrollRef}
        className="mdr-rdiff-pane mdr-rdiff-pane-right"
        onScroll={() => handlePaneScroll("right")}
      >
        <article
          ref={rightBodyRef}
          className="mdr-markdown-body mdr-rdiff-article"
          dangerouslySetInnerHTML={{ __html: rightRendered.html }}
        />
      </div>
    </div>
  );
});
