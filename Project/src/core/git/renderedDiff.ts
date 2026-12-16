import { Chunk } from "@codemirror/merge";
import { Text } from "@codemirror/state";
import { classifyDiffChunk, type DiffOverviewKind } from "./diffOverview";

export interface RenderedDiffChunk {
  chunkIndex: number;
  kind: DiffOverviewKind;
  /** 0-based inclusive line bounds in original document (null if pure insertion) */
  startLineA: number | null;
  endLineA: number | null;
  /** 0-based inclusive line bounds in modified document (null if pure deletion) */
  startLineB: number | null;
  endLineB: number | null;
}

export function isMarkdownDiffPath(relativePath: string): boolean {
  return /\.(md|markdown|mdx)$/i.test(relativePath.trim());
}

/**
 * Compute line-level diff chunks between original and modified Markdown strings
 * using the exact same @codemirror/merge engine used by the source diff view.
 */
export function computeRenderedDiffChunks(
  original: string,
  modified: string
): RenderedDiffChunk[] {
  const docA = Text.of(original.split(/\r?\n/));
  const docB = Text.of(modified.split(/\r?\n/));
  const chunks = Chunk.build(docA, docB);

  return chunks.map((chunk, chunkIndex) => {
    const kind = classifyDiffChunk(chunk);

    const hasA = chunk.toA > chunk.fromA;
    const hasB = chunk.toB > chunk.fromB;

    const startLineA = hasA
      ? docA.lineAt(Math.min(chunk.fromA, docA.length)).number - 1
      : null;
    const endLineA = hasA
      ? docA.lineAt(Math.min(Math.max(chunk.fromA, chunk.endA), docA.length)).number - 1
      : null;

    const startLineB = hasB
      ? docB.lineAt(Math.min(chunk.fromB, docB.length)).number - 1
      : null;
    const endLineB = hasB
      ? docB.lineAt(Math.min(Math.max(chunk.fromB, chunk.endB), docB.length)).number - 1
      : null;

    return {
      chunkIndex,
      kind,
      startLineA,
      endLineA,
      startLineB,
      endLineB,
    };
  });
}

/**
 * Check if a rendered DOM block's 0-based line span overlaps any diff chunk.
 * Returns the first matching chunk or null.
 */
export function findMatchingChunkForLineSpan(
  lineStart: number,
  lineEnd: number,
  chunks: RenderedDiffChunk[],
  side: "a" | "b"
): RenderedDiffChunk | null {
  for (const chunk of chunks) {
    const cStart = side === "a" ? chunk.startLineA : chunk.startLineB;
    const cEnd = side === "a" ? chunk.endLineA : chunk.endLineB;
    if (cStart === null || cEnd === null) continue;
    if (lineStart <= cEnd && lineEnd >= cStart) {
      return chunk;
    }
  }
  return null;
}
