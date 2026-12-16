export type DiffOverviewKind = "added" | "deleted" | "modified";

export interface DiffChunkLike {
  fromA: number;
  toA: number;
  fromB: number;
  toB: number;
}

export interface DiffOverviewMarker {
  chunkIndex: number;
  kind: DiffOverviewKind;
  topPercent: number;
  heightPercent: number;
  targetPosB: number;
  targetPosA: number;
  startLineB: number;
  endLineB: number;
  startLineA: number;
  endLineA: number;
  tooltip: string;
}

export interface DiffChunkVisualSpan {
  chunkIndex: number;
  chunk: DiffChunkLike;
  topPx: number;
  heightPx: number;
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

export function formatMarkerTooltip(
  kind: DiffOverviewKind,
  startLineA: number,
  endLineA: number,
  startLineB: number,
  endLineB: number
): string {
  const range = (s: number, e: number) => (s === e ? `第 ${s} 行` : `第 ${s}–${e} 行`);
  if (kind === "added") {
    return `新增 · ${range(startLineB, endLineB)}`;
  }
  if (kind === "deleted") {
    return `删除 · 原文件 ${range(startLineA, endLineA)}`;
  }
  return `修改 · ${range(startLineB, endLineB)}`;
}

export function buildDiffOverviewMarkers(
  spans: readonly DiffChunkVisualSpan[],
  totalContentHeight: number,
  minHeightPercent = 0.9
): DiffOverviewMarker[] {
  const safeTotal = Math.max(1, totalContentHeight);
  return spans.map((span) => {
    const kind = classifyDiffChunk(span.chunk);
    const rawTop = (span.topPx / safeTotal) * 100;
    const rawHeight = (span.heightPx / safeTotal) * 100;
    const heightPercent = Math.min(100, Math.max(minHeightPercent, rawHeight));
    const topPercent = Math.min(Math.max(0, rawTop), Math.max(0, 100 - heightPercent));

    return {
      chunkIndex: span.chunkIndex,
      kind,
      topPercent,
      heightPercent,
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
