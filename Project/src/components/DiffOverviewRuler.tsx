import { useEffect, useRef, useState } from "react";
import {
  type DiffOverviewMarker,
  computeScrollTopFromRulerRatio,
  computeViewportMetrics,
} from "../core/git/diffOverview";

interface DiffOverviewRulerProps {
  markers: DiffOverviewMarker[];
  scrollElement: HTMLElement | null;
  activeChunkIndex: number | null;
  onSelectMarker?: (marker: DiffOverviewMarker) => void;
}

export function DiffOverviewRuler({
  markers,
  scrollElement,
  activeChunkIndex,
  onSelectMarker,
}: DiffOverviewRulerProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const [viewport, setViewport] = useState({ topPercent: 0, heightPercent: 100 });

  useEffect(() => {
    if (!scrollElement) return;

    const syncViewport = () => {
      setViewport(
        computeViewportMetrics(
          scrollElement.scrollTop,
          scrollElement.clientHeight,
          scrollElement.scrollHeight
        )
      );
    };

    syncViewport();
    scrollElement.addEventListener("scroll", syncViewport, { passive: true });
    const resizeObserver = new ResizeObserver(syncViewport);
    resizeObserver.observe(scrollElement);

    return () => {
      scrollElement.removeEventListener("scroll", syncViewport);
      resizeObserver.disconnect();
    };
  }, [scrollElement, markers]);

  const scrollToClientY = (clientY: number) => {
    const track = trackRef.current;
    if (!track || !scrollElement) return;
    const rect = track.getBoundingClientRect();
    if (rect.height <= 0) return;
    const ratio = (clientY - rect.top) / rect.height;
    const targetTop = computeScrollTopFromRulerRatio(
      ratio,
      scrollElement.clientHeight,
      scrollElement.scrollHeight
    );
    scrollElement.scrollTop = targetTop;
  };

  return (
    <div
      ref={trackRef}
      className="mdr-diff-overview-ruler"
      role="scrollbar"
      aria-label="Diff 变更缩略图导航条"
      aria-orientation="vertical"
      aria-valuenow={Math.round(viewport.topPercent)}
      aria-valuemin={0}
      aria-valuemax={100}
      title="点击或拖动以快速定位变更块（绿=新增 · 黄=修改 · 红=删除）"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        scrollToClientY(e.clientY);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        scrollToClientY(e.clientY);
      }}
      onPointerUp={(e) => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      {/* Viewport slider thumb */}
      <div
        className="mdr-diff-overview-viewport"
        style={{
          top: `${viewport.topPercent}%`,
          height: `${viewport.heightPercent}%`,
        }}
      />

      {/* Colored diff change markers */}
      {markers.map((marker) => (
        <button
          key={`${marker.chunkIndex}-${marker.kind}`}
          type="button"
          tabIndex={-1}
          className={`mdr-diff-overview-marker is-${marker.kind} ${
            activeChunkIndex === marker.chunkIndex ? "is-active" : ""
          }`}
          style={{
            top: `${marker.topPercent}%`,
            height: `${marker.heightPercent}%`,
          }}
          title={marker.tooltip}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.button !== 0) return;
            onSelectMarker?.(marker);
          }}
        />
      ))}
    </div>
  );
}
