export type DiffOverviewKind = "added" | "deleted" | "modified";

export interface DiffChunkLike {
  fromA: number;
  toA: number;
  fromB: number;
  toB: number;
}

export interface DiffSidePixelSpan {
  topPx: number;
  heightPx: number;
}

export interface DiffSidePercentRange {
  topPercent: number;
  heightPercent: number;
}

export interface DiffOverviewMarker {
  chunkIndex: number;
  kind: DiffOverviewKind;
  topPercent: number;
  heightPercent: number;
  leftRange?: DiffSidePercentRange | null;
  rightRange?: DiffSidePercentRange | null;
  targetPosB: number;
  targetPosA: number;
  startLineB: number;
  endLineB: number;
  startLineA: number;
  endLineA: number;
  tooltip: string;
  leftTooltip?: string;
  rightTooltip?: string;
}

export interface DiffChunkVisualSpan {
  chunkIndex: number;
  chunk: DiffChunkLike;
  topPx: number;
  heightPx: number;
  leftSpan?: DiffSidePixelSpan | null;
  rightSpan?: DiffSidePixelSpan | null;
  startLineA: number;
  endLineA: number;
  startLineB: number;
  endLineB: number;
}

export function classifyDiffChunk(chunk: DiffChunkLike): DiffOverviewKind {
  const hasDeleted = chunk.toA > chunk.fromA;
  const hasAdded = chunk.toB > chunk.fromB;
  if (hasDeleted && hasAdded) {
    return "modified";
  }
  if (hasAdded) {
    return "added";
  }
  return "deleted";
}

function formatLineRange(start: number, end: number): string {
  return start === end ? `第 ${start} 行` : `第 ${start}–${end} 行`;
}

export function formatMarkerTooltip(
  kind: DiffOverviewKind,
  startLineA: number,
  endLineA: number,
  startLineB: number,
  endLineB: number
): string {
  if (kind === "added") {
    return `新增 · ${formatLineRange(startLineB, endLineB)}`;
  }
  if (kind === "deleted") {
    return `删除 · 原文件 ${formatLineRange(startLineA, endLineA)}`;
  }
  return `修改 · ${formatLineRange(startLineB, endLineB)}`;
}

function toPercentRange(
  topPx: number,
  heightPx: number,
  safeTotal: number,
  minHeightPercent: number
): DiffSidePercentRange {
  const rawTop = (topPx / safeTotal) * 100;
  const rawHeight = (Math.max(0, heightPx) / safeTotal) * 100;
  const heightPercent = Math.min(100, Math.max(minHeightPercent, rawHeight));
  const topPercent = Math.min(Math.max(0, rawTop), Math.max(0, 100 - heightPercent));
  return { topPercent, heightPercent };
}

export function buildDiffOverviewMarkers(
  spans: readonly DiffChunkVisualSpan[],
  totalContentHeight: number,
  minHeightPercent = 0.9
): DiffOverviewMarker[] {
  const safeTotal = Math.max(1, totalContentHeight);
  return spans.map((span) => {
    const kind = classifyDiffChunk(span.chunk);
    const combined = toPercentRange(span.topPx, span.heightPx, safeTotal, minHeightPercent);
    const hasDeleted = span.chunk.toA > span.chunk.fromA;
    const hasAdded = span.chunk.toB > span.chunk.fromB;

    const leftRange = hasDeleted
      ? span.leftSpan
        ? toPercentRange(span.leftSpan.topPx, span.leftSpan.heightPx, safeTotal, minHeightPercent)
        : combined
      : null;

    const rightRange = hasAdded
      ? span.rightSpan
        ? toPercentRange(span.rightSpan.topPx, span.rightSpan.heightPx, safeTotal, minHeightPercent)
        : combined
      : null;

    const leftTooltip = hasDeleted
      ? `${kind === "modified" ? "替换（原文件）" : "删除"} · 原文件 ${formatLineRange(
          span.startLineA,
          span.endLineA
        )}`
      : undefined;

    const rightTooltip = hasAdded
      ? `${kind === "modified" ? "替换（当前文件）" : "新增"} · 当前文件 ${formatLineRange(
          span.startLineB,
          span.endLineB
        )}`
      : undefined;

    return {
      chunkIndex: span.chunkIndex,
      kind,
      topPercent: combined.topPercent,
      heightPercent: combined.heightPercent,
      leftRange,
      rightRange,
      targetPosB: span.chunk.fromB,
      targetPosA: span.chunk.fromA,
      startLineA: span.startLineA,
      endLineA: span.endLineA,
      startLineB: span.startLineB,
      endLineB: span.endLineB,
      tooltip: formatMarkerTooltip(
        kind,
        span.startLineA,
        span.endLineA,
        span.startLineB,
        span.endLineB
      ),
      leftTooltip,
      rightTooltip,
    };
  });
}

export function computeViewportMetrics(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number
): { topPercent: number; heightPercent: number } {
  if (scrollHeight <= 0 || clientHeight <= 0 || scrollHeight <= clientHeight) {
    return { topPercent: 0, heightPercent: 100 };
  }
  const heightPercent = Math.min(100, Math.max(6, (clientHeight / scrollHeight) * 100));
  const maxScroll = Math.max(1, scrollHeight - clientHeight);
  const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
  const topPercent = progress * (100 - heightPercent);
  return { topPercent, heightPercent };
}

export function computeScrollTopFromRulerRatio(
  ratio: number,
  clientHeight: number,
  scrollHeight: number
): number {
  const clamped = Math.min(1, Math.max(0, ratio));
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  if (maxScroll <= 0) return 0;
  const centered = clamped * scrollHeight - clientHeight / 2;
  return Math.min(maxScroll, Math.max(0, centered));
}
