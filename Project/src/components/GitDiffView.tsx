import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { markdown } from "@codemirror/lang-markdown";
import {
  type Chunk,
  MergeView,
  getChunks,
  unifiedMergeView,
} from "@codemirror/merge";
import { EditorState, RangeSetBuilder } from "@codemirror/state";
import {
  EditorView,
  GutterMarker,
  gutter,
  lineNumbers,
} from "@codemirror/view";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Columns2,
  FileText,
  FoldVertical,
  GitCompare,
  Rows2,
  UnfoldVertical,
} from "lucide-react";
import { createCodeMirrorThemeExtension } from "../core/editor/codemirrorTheme";
import {
  type DiffChunkVisualSpan,
  type DiffOverviewMarker,
  buildDiffOverviewMarkers,
} from "../core/git/diffOverview";
import { isMarkdownDiffPath } from "../core/git/renderedDiff";
import { useI18n } from "../core/i18n";
import { useSettingsStore } from "../stores/settingsStore";
import type { DiffTabData } from "../stores/tabStore";
import { DiffOverviewRuler, type DiffOverviewSide } from "./DiffOverviewRuler";
import {
  MarkdownRenderedDiffView,
  type MarkdownRenderedDiffHandle,
} from "./MarkdownRenderedDiffView";

interface GitDiffViewProps {
  diffData: DiffTabData;
  contentVersion: number;
  onOpenOriginalFile: (fullPath: string) => void;
}

class DiffSignMarker extends GutterMarker {
  readonly sign: "+" | "-";
  readonly cls: string;

  constructor(sign: "+" | "-", cls: string) {
    super();
    this.sign = sign;
    this.cls = cls;
  }

  eq(other: DiffSignMarker) {
    return this.sign === other.sign && this.cls === other.cls;
  }

  toDOM() {
    const span = document.createElement("span");
    span.className = this.cls;
    span.textContent = this.sign;
    return span;
  }
}

const ADDED_SIGN_MARKER = new DiffSignMarker("+", "mdr-diff-sign is-add");
const REMOVED_SIGN_MARKER = new DiffSignMarker("-", "mdr-diff-sign is-del");

function createDiffSignGutter(side: "a" | "b") {
  return gutter({
    class: "mdr-diff-sign-gutter",
    markers(view) {
      const builder = new RangeSetBuilder<GutterMarker>();
      const info = getChunks(view.state);
      if (!info || info.chunks.length === 0) {
        return builder.finish();
      }
      const doc = view.state.doc;
      const markedLines = new Set<number>();

      for (const chunk of info.chunks) {
        if (side === "a") {
          if (chunk.toA <= chunk.fromA) continue;
          const startPos = Math.min(chunk.fromA, doc.length);
          const endPos = Math.min(Math.max(chunk.fromA, chunk.endA), doc.length);
          const firstLine = doc.lineAt(startPos).number;
          const lastLine = doc.lineAt(endPos).number;
          for (let ln = firstLine; ln <= lastLine; ln += 1) {
            if (markedLines.has(ln)) continue;
            markedLines.add(ln);
            builder.add(doc.line(ln).from, doc.line(ln).from, REMOVED_SIGN_MARKER);
          }
        } else {
          if (chunk.toB <= chunk.fromB) continue;
          const startPos = Math.min(chunk.fromB, doc.length);
          const endPos = Math.min(Math.max(chunk.fromB, chunk.endB), doc.length);
          const firstLine = doc.lineAt(startPos).number;
          const lastLine = doc.lineAt(endPos).number;
          for (let ln = firstLine; ln <= lastLine; ln += 1) {
            if (markedLines.has(ln)) continue;
            markedLines.add(ln);
            builder.add(doc.line(ln).from, doc.line(ln).from, ADDED_SIGN_MARKER);
          }
        }
      }

      return builder.finish();
    },
    initialSpacer: () => ADDED_SIGN_MARKER,
  });
}

function createVSCodeDiffVisualTheme() {
  return EditorView.theme({
    /* Full-line block shading (replaces faint default tint) */
    "&.cm-merge-b .cm-changedLine, .cm-inlineChangedLine": {
      backgroundColor: "var(--mdr-diff-inserted-line-bg) !important",
    },
    "&.cm-merge-a .cm-changedLine, .cm-deletedChunk": {
      backgroundColor: "var(--mdr-diff-removed-line-bg) !important",
    },
    /* Word-level block highlight (completely removes CodeMirror's default 2px underline) */
    "&.cm-merge-b .cm-changedText": {
      background: "var(--mdr-diff-inserted-text-bg) !important",
      borderRadius: "2px",
    },
    "&.cm-merge-a .cm-changedText, .cm-deletedChunk .cm-deletedText": {
      background: "var(--mdr-diff-removed-text-bg) !important",
      borderRadius: "2px",
    },
    "&.cm-merge-b .cm-deletedText": {
      background: "var(--mdr-diff-removed-text-bg) !important",
      borderRadius: "2px",
    },
    /* VS Code diagonal hatch fill for alignment spacers */
    ".cm-mergeSpacer": {
      backgroundColor: "transparent",
      backgroundImage:
        "repeating-linear-gradient(-45deg, var(--mdr-diff-diagonal-fill) 0px, var(--mdr-diff-diagonal-fill) 1px, transparent 1px, transparent 7px)",
    },
    /* Inline deleted chunk visual consistency */
    ".cm-deletedChunk": {
      paddingLeft: "0",
      borderTop: "none",
      borderBottom: "none",
    },
    ".cm-deletedChunk .cm-deletedLine": {
      padding: "0 18px",
      lineHeight: "1.65",
    },
    /* Collapsed unchanged lines pill */
    ".cm-collapsedLines": {
      padding: "4px 12px",
      fontSize: "12px",
      color: "var(--mdr-ui-fg-muted)",
      background: "var(--mdr-ui-surface)",
      borderTop: "1px solid var(--mdr-ui-border)",
      borderBottom: "1px solid var(--mdr-ui-border)",
    },
    ".cm-collapsedLines:hover": {
      color: "var(--mdr-ui-fg)",
      background: "var(--mdr-ui-surface-hover)",
    },
    /* +/- sign gutter next to line numbers */
    ".mdr-diff-sign-gutter": {
      width: "18px",
      minWidth: "18px",
    },
    ".mdr-diff-sign-gutter .cm-gutterElement": {
      padding: "0",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    },
  });
}

function lineRangeForChunk(
  doc: EditorState["doc"],
  from: number,
  end: number,
  isNonEmpty: boolean
): { startLine: number; endLine: number } {
  const safeFrom = Math.min(Math.max(0, from), doc.length);
  const startLine = doc.lineAt(safeFrom).number;
  if (!isNonEmpty) {
    return { startLine, endLine: startLine };
  }
  const safeEnd = Math.min(Math.max(safeFrom, end), doc.length);
  const endLine = doc.lineAt(safeEnd).number;
  return { startLine, endLine };
}

function measureSideBySideMarkers(
  mergeView: MergeView,
  scrollEl: HTMLElement
): DiffOverviewMarker[] {
  const chunks = mergeView.chunks;
  if (chunks.length === 0) return [];

  const aView = mergeView.a;
  const bView = mergeView.b;
  const totalHeight = Math.max(
    aView.contentHeight,
    bView.contentHeight,
    scrollEl.scrollHeight,
    1
  );

  const spans: DiffChunkVisualSpan[] = chunks.map((chunk, idx) => {
    const hasA = chunk.toA > chunk.fromA;
    const hasB = chunk.toB > chunk.fromB;

    const rangeA = lineRangeForChunk(aView.state.doc, chunk.fromA, chunk.endA, hasA);
    const rangeB = lineRangeForChunk(bView.state.doc, chunk.fromB, chunk.endB, hasB);

    const safeFromA = Math.min(chunk.fromA, aView.state.doc.length);
    const safeEndA = Math.min(Math.max(chunk.fromA, chunk.endA), aView.state.doc.length);
    const safeFromB = Math.min(chunk.fromB, bView.state.doc.length);
    const safeEndB = Math.min(Math.max(chunk.fromB, chunk.endB), bView.state.doc.length);

    let topPx = 0;
    let bottomPx = 0;
    let leftSpan: { topPx: number; heightPx: number } | null = null;
    let rightSpan: { topPx: number; heightPx: number } | null = null;

    if (hasA) {
      const aTop = aView.lineBlockAt(safeFromA).top;
      const aBot = aView.lineBlockAt(safeEndA).bottom;
      leftSpan = {
        topPx: aTop,
        heightPx: Math.max(8, aBot - aTop),
      };
    }

    if (hasB) {
      const bTop = bView.lineBlockAt(safeFromB).top;
      const bBot = bView.lineBlockAt(safeEndB).bottom;
      rightSpan = {
        topPx: bTop,
        heightPx: Math.max(8, bBot - bTop),
      };
    }

    if (leftSpan && rightSpan) {
      topPx = Math.min(leftSpan.topPx, rightSpan.topPx);
      bottomPx = Math.max(
        leftSpan.topPx + leftSpan.heightPx,
        rightSpan.topPx + rightSpan.heightPx
      );
    } else if (rightSpan) {
      topPx = rightSpan.topPx;
      bottomPx = rightSpan.topPx + rightSpan.heightPx;
    } else if (leftSpan) {
      topPx = leftSpan.topPx;
      bottomPx = leftSpan.topPx + leftSpan.heightPx;
    }

    return {
      chunkIndex: idx,
      chunk,
      topPx,
      heightPx: Math.max(12, bottomPx - topPx),
      leftSpan,
      rightSpan,
      startLineA: rangeA.startLine,
      endLineA: rangeA.endLine,
      startLineB: rangeB.startLine,
      endLineB: rangeB.endLine,
    };
  });

  return buildDiffOverviewMarkers(spans, totalHeight);
}

function measureInlineMarkers(
  unifiedView: EditorView,
  originalText: string,
  scrollEl: HTMLElement
): DiffOverviewMarker[] {
  const info = getChunks(unifiedView.state);
  const chunks = info?.chunks ?? [];
  if (chunks.length === 0) return [];

  const origDoc = EditorState.create({ doc: originalText }).doc;
  const modDoc = unifiedView.state.doc;
  const totalHeight = Math.max(unifiedView.contentHeight, scrollEl.scrollHeight, 1);

  const spans: DiffChunkVisualSpan[] = chunks.map((chunk, idx) => {
    const hasA = chunk.toA > chunk.fromA;
    const hasB = chunk.toB > chunk.fromB;

    const rangeA = lineRangeForChunk(origDoc, chunk.fromA, chunk.endA, hasA);
    const rangeB = lineRangeForChunk(modDoc, chunk.fromB, chunk.endB, hasB);

    const safeFromB = Math.min(chunk.fromB, modDoc.length);
    const safeEndB = Math.min(Math.max(chunk.fromB, chunk.endB), modDoc.length);
    const startBlock = unifiedView.lineBlockAt(safeFromB);
    const endBlock = unifiedView.lineBlockAt(safeEndB);

    const deletedLineCount = hasA ? rangeA.endLine - rangeA.startLine + 1 : 0;
    const estimatedDeletedPx =
      deletedLineCount * Math.max(18, unifiedView.defaultLineHeight);

    let leftSpan: { topPx: number; heightPx: number } | null = null;
    if (hasA) {
      const anchorTop = hasB
        ? startBlock.top
        : safeFromB >= modDoc.length && modDoc.length > 0
          ? startBlock.bottom
          : startBlock.top;
      let delTop = Math.max(0, anchorTop - estimatedDeletedPx);
      let delHeight = estimatedDeletedPx;

      if (safeFromB > 0) {
        const prevBlock = unifiedView.lineBlockAt(safeFromB - 1);
        const gapHeight = anchorTop - prevBlock.bottom;
        if (gapHeight >= 6) {
          delTop = prevBlock.bottom;
          delHeight = gapHeight;
        }
      } else if (anchorTop >= 6) {
        delTop = 0;
        delHeight = anchorTop;
      }

      leftSpan = {
        topPx: delTop,
        heightPx: Math.max(8, delHeight),
      };
    }

    const rightSpan = hasB
      ? {
          topPx: startBlock.top,
          heightPx: Math.max(8, endBlock.bottom - startBlock.top),
        }
      : null;

    const topPx =
      leftSpan && rightSpan
        ? Math.min(leftSpan.topPx, rightSpan.topPx)
        : (leftSpan?.topPx ?? rightSpan?.topPx ?? startBlock.top);
    const bottomPx =
      leftSpan && rightSpan
        ? Math.max(
            leftSpan.topPx + leftSpan.heightPx,
            rightSpan.topPx + rightSpan.heightPx
          )
        : leftSpan
          ? leftSpan.topPx + leftSpan.heightPx
          : rightSpan
            ? rightSpan.topPx + rightSpan.heightPx
            : startBlock.bottom;

    return {
      chunkIndex: idx,
      chunk,
      topPx,
      heightPx: Math.max(12, bottomPx - topPx),
      leftSpan,
      rightSpan,
      startLineA: rangeA.startLine,
      endLineA: rangeA.endLine,
      startLineB: rangeB.startLine,
      endLineB: rangeB.endLine,
    };
  });

  return buildDiffOverviewMarkers(spans, totalHeight);
}

export function GitDiffView({
  diffData,
  contentVersion,
  onOpenOriginalFile,
}: GitDiffViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mergeViewRef = useRef<MergeView | null>(null);
  const unifiedViewRef = useRef<EditorView | null>(null);
  const renderedDiffRef = useRef<MarkdownRenderedDiffHandle | null>(null);
  const chunksRef = useRef<readonly Chunk[]>([]);

  const { messages } = useI18n();
  const isMarkdownFile = useMemo(
    () => isMarkdownDiffPath(diffData.relativePath),
    [diffData.relativePath]
  );

  const [diffMode, setDiffMode] = useState<"side-by-side" | "inline" | "rendered">(
    "side-by-side"
  );
  const [collapseUnchanged, setCollapseUnchanged] = useState(false);
  const [markers, setMarkers] = useState<DiffOverviewMarker[]>([]);
  const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null);
  const [activeChunkIndex, setActiveChunkIndex] = useState<number | null>(null);
  const currentTheme = useSettingsStore((s) => s.appliedTheme.theme);

  useEffect(() => {
    if (!isMarkdownFile && diffMode === "rendered") {
      setDiffMode("side-by-side");
    }
  }, [isMarkdownFile, diffMode]);

  const recomputeMarkers = useCallback(() => {
    const host = hostRef.current;
    if (!host) return;
    if (mergeViewRef.current) {
      chunksRef.current = mergeViewRef.current.chunks;
      setMarkers(measureSideBySideMarkers(mergeViewRef.current, host));
    } else if (unifiedViewRef.current) {
      const info = getChunks(unifiedViewRef.current.state);
      chunksRef.current = info?.chunks ?? [];
      setMarkers(
        measureInlineMarkers(
          unifiedViewRef.current,
          diffData.original,
          unifiedViewRef.current.scrollDOM
        )
      );
    }
  }, [diffData.original]);

  useEffect(() => {
    if (diffMode === "rendered") {
      setActiveChunkIndex(null);
      return;
    }
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = "";
    mergeViewRef.current = null;
    unifiedViewRef.current = null;
    chunksRef.current = [];
    setActiveChunkIndex(null);

    const diffVisualTheme = createVSCodeDiffVisualTheme();
    const baseExtensions = [
      lineNumbers(),
      markdown(),
      EditorView.lineWrapping,
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
      createCodeMirrorThemeExtension(currentTheme),
      diffVisualTheme,
    ];

    const collapseOpt = collapseUnchanged ? { margin: 3, minSize: 4 } : undefined;
    let activeScrollEl: HTMLElement = host;

    if (diffMode === "side-by-side") {
      const mergeView = new MergeView({
        parent: host,
        a: {
          doc: diffData.original,
          extensions: [...baseExtensions, createDiffSignGutter("a")],
        },
        b: {
          doc: diffData.modified,
          extensions: [...baseExtensions, createDiffSignGutter("b")],
        },
        highlightChanges: true,
        gutter: false,
        collapseUnchanged: collapseOpt,
      });
      mergeViewRef.current = mergeView;
      activeScrollEl = host;
    } else {
      const unifiedView = new EditorView({
        parent: host,
        state: EditorState.create({
          doc: diffData.modified,
          extensions: [
            ...baseExtensions,
            createDiffSignGutter("b"),
            unifiedMergeView({
              original: diffData.original,
              highlightChanges: true,
              gutter: false,
              mergeControls: false,
              collapseUnchanged: collapseOpt,
            }),
          ],
        }),
      });
      unifiedViewRef.current = unifiedView;
      activeScrollEl = unifiedView.scrollDOM;
    }

    setScrollElement(activeScrollEl);

    const rafId = window.requestAnimationFrame(() => {
      recomputeMarkers();
    });
    const timerId = window.setTimeout(() => {
      recomputeMarkers();
    }, 120);

    const resizeObserver = new ResizeObserver(() => {
      window.requestAnimationFrame(recomputeMarkers);
    });
    resizeObserver.observe(host);
    if (mergeViewRef.current) {
      resizeObserver.observe(mergeViewRef.current.a.contentDOM);
      resizeObserver.observe(mergeViewRef.current.b.contentDOM);
    } else if (unifiedViewRef.current) {
      resizeObserver.observe(unifiedViewRef.current.contentDOM);
    }

    // Recompute when user clicks collapsed-lines bar to expand hidden sections
    const handleHostClick = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest(".cm-collapsedLines")) {
        window.requestAnimationFrame(() => {
          recomputeMarkers();
        });
      }
    };
    host.addEventListener("click", handleHostClick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      host.removeEventListener("click", handleHostClick);
      mergeViewRef.current?.destroy();
      unifiedViewRef.current?.destroy();
      mergeViewRef.current = null;
      unifiedViewRef.current = null;
    };
  }, [
    diffData.original,
    diffData.modified,
    diffData.relativePath,
    diffMode,
    collapseUnchanged,
    currentTheme,
    contentVersion,
    recomputeMarkers,
  ]);

  const jumpToChunkIndex = useCallback(
    (index: number, preferredSide?: DiffOverviewSide) => {
      if (markers.length === 0) return;
      const wrapped = ((index % markers.length) + markers.length) % markers.length;
      const marker = markers[wrapped];
      setActiveChunkIndex(wrapped);

      if (diffMode === "rendered" && renderedDiffRef.current) {
        renderedDiffRef.current.jumpToChunk(marker.chunkIndex);
        return;
      }

      if (!scrollElement) return;
      const targetRange =
        preferredSide === "left" && marker.leftRange
          ? marker.leftRange
          : preferredSide === "right" && marker.rightRange
            ? marker.rightRange
            : marker;
      const totalHeight = Math.max(1, scrollElement.scrollHeight);
      const markerCenterPx =
        ((targetRange.topPercent + targetRange.heightPercent / 2) / 100) * totalHeight;
      const targetScroll = Math.max(
        0,
        Math.min(
          totalHeight - scrollElement.clientHeight,
          markerCenterPx - scrollElement.clientHeight * 0.35
        )
      );
      scrollElement.scrollTo({ top: targetScroll, behavior: "smooth" });
    },
    [diffMode, markers, scrollElement]
  );

  const handleSelectMarker = useCallback(
    (marker: DiffOverviewMarker, side?: DiffOverviewSide) => {
      jumpToChunkIndex(marker.chunkIndex, side);
    },
    [jumpToChunkIndex]
  );

  const summaryCounts = useMemo(() => {
    let added = 0;
    let modified = 0;
    let deleted = 0;
    for (const m of markers) {
      if (m.kind === "added") added += 1;
      else if (m.kind === "modified") modified += 1;
      else deleted += 1;
    }
    return { added, modified, deleted };
  }, [markers]);

  const normalizedRoot = diffData.repoRoot.replace(/[\\/]+$/, "");
  const fullPath = `${normalizedRoot}/${diffData.relativePath.replace(/^\/+/, "")}`;
  const isDeletedInCommit =
    diffData.mode === "commit" && diffData.statusCode === "D";

  return (
    <div className="mdr-diff-workspace">
      <div className="mdr-doc-toolbar">
        <div className="mdr-doc-toolbar-left">
          <GitCompare size={14} className="mdr-text-accent" />
          <span className="mdr-diff-path" title={diffData.relativePath}>
            {diffData.relativePath}
          </span>
          <span className="mdr-panel-badge">
            {diffData.originalLabel} ↔ {diffData.modifiedLabel}
          </span>
          {markers.length > 0 && (
            <span
              className="mdr-diff-chunk-summary"
              title={`共 ${markers.length} 处变更块（新增 ${summaryCounts.added} · 修改 ${summaryCounts.modified} · 删除 ${summaryCounts.deleted}）`}
            >
              {activeChunkIndex !== null
                ? `${activeChunkIndex + 1} / ${markers.length}`
                : `${markers.length} 处变更`}
            </span>
          )}
        </div>

        <div className="mdr-doc-toolbar-right">
          {markers.length > 0 && (
            <div className="mdr-diff-nav-group" role="group" aria-label="变更导航">
              <button
                type="button"
                className="mdr-toolbar-btn mdr-toolbar-icon-btn"
                title="上一处变更"
                onClick={() =>
                  jumpToChunkIndex(
                    activeChunkIndex === null ? markers.length - 1 : activeChunkIndex - 1
                  )
                }
              >
                <ArrowUp size={13} />
              </button>
              <button
                type="button"
                className="mdr-toolbar-btn mdr-toolbar-icon-btn"
                title="下一处变更"
                onClick={() =>
                  jumpToChunkIndex(
                    activeChunkIndex === null ? 0 : activeChunkIndex + 1
                  )
                }
              >
                <ArrowDown size={13} />
              </button>
            </div>
          )}

          {diffMode !== "rendered" && (
            <button
              type="button"
              className={`mdr-toolbar-btn ${collapseUnchanged ? "is-active" : ""}`}
              title={
                collapseUnchanged
                  ? messages.diff.expandUnchanged
                  : messages.diff.collapseUnchanged
              }
              onClick={() => setCollapseUnchanged((v) => !v)}
            >
              {collapseUnchanged ? (
                <UnfoldVertical size={13} />
              ) : (
                <FoldVertical size={13} />
              )}
              <span>
                {collapseUnchanged
                  ? messages.diff.expandUnchanged
                  : messages.diff.collapseUnchanged}
              </span>
            </button>
          )}

          <div className="mdr-segmented" role="group" aria-label="Diff 模式">
            <button
              type="button"
              className={`mdr-seg-btn ${diffMode === "side-by-side" ? "is-active" : ""}`}
              onClick={() => setDiffMode("side-by-side")}
            >
              <Columns2 size={13} />
              <span>{messages.diff.sideBySide}</span>
            </button>
            <button
              type="button"
              className={`mdr-seg-btn ${diffMode === "inline" ? "is-active" : ""}`}
              onClick={() => setDiffMode("inline")}
            >
              <Rows2 size={13} />
              <span>{messages.diff.inline}</span>
            </button>
            {isMarkdownFile && (
              <button
                type="button"
                className={`mdr-seg-btn ${diffMode === "rendered" ? "is-active" : ""}`}
                onClick={() => setDiffMode("rendered")}
              >
                <BookOpen size={13} />
                <span>{messages.diff.rendered}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            className="mdr-toolbar-btn"
            disabled={isDeletedInCommit}
            title={
              isDeletedInCommit
                ? "该文件在此提交中已被删除"
                : messages.diff.openOriginal
            }
            onClick={() => onOpenOriginalFile(fullPath)}
          >
            <FileText size={13} />
            <span>{messages.diff.openOriginal}</span>
          </button>
        </div>
      </div>

      {(diffMode === "side-by-side" || diffMode === "rendered") && (
        <div className="mdr-diff-pane-headers">
          <span>{diffData.originalLabel}</span>
          <span>{diffData.modifiedLabel}</span>
        </div>
      )}

      <div className="mdr-diff-body-shell" data-zoom-scope="document">
        {diffMode === "rendered" ? (
          <MarkdownRenderedDiffView
            ref={renderedDiffRef}
            original={diffData.original}
            modified={diffData.modified}
            originalLabel={diffData.originalLabel}
            modifiedLabel={diffData.modifiedLabel}
            onMarkersChange={setMarkers}
            onScrollElementChange={setScrollElement}
          />
        ) : (
          <div
            ref={hostRef}
            className={`mdr-diff-host ${
              diffMode === "inline" ? "is-inline" : "is-side-by-side"
            }`}
          />
        )}
        <DiffOverviewRuler
          markers={markers}
          scrollElement={scrollElement}
          activeChunkIndex={activeChunkIndex}
          mode={diffMode === "rendered" ? "single" : "dual"}
          onSelectMarker={handleSelectMarker}
        />
      </div>
    </div>
  );
}
