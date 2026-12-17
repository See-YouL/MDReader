import { useEffect, useRef, useState } from "react";
import {
  type DiffOverviewMarker,
  computeScrollTopFromRulerRatio,
  computeViewportMetrics,
} from "../core/git/diffOverview";

export type DiffOverviewSide = "left" | "right";

interface DiffOverviewRulerProps {
  markers: DiffOverviewMarker[];
  scrollElement: HTMLElement | null;
  activeChunkIndex: number | null;
  mode?: "single" | "dual";
  onSelectMarker?: (marker: DiffOverviewMarker, side?: DiffOverviewSide) => void;
}

export function DiffOverviewRuler({
  markers,
  scrollElement,
  activeChunkIndex,
  mode = "single",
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
      className={`mdr-diff-overview-ruler ${mode === "dual" ? "is-dual" : ""}`}
      role="scrollbar"
      aria-label={
        mode === "dual"
          ? "Diff 双列变更概览导航条（左=原文件删除 · 右=当前文件新增）"
          : "Diff 变更缩略图导航条"
      }
      aria-orientation="vertical"
      aria-valuenow={Math.round(viewport.topPercent)}
      aria-valuemin={0}
      aria-valuemax={100}
      title={
        mode === "dual"
          ? "点击或拖动快速定位变更（左列红=原文件删除 · 右列绿=当前文件新增）"
          : "点击或拖动以快速定位变更块（绿=新增 · 黄=修改 · 红=删除）"
      }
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
      {/* Cross-column viewport slider thumb */}
      <div
        className="mdr-diff-overview-viewport"
        style={{
          top: `${viewport.topPercent}%`,
          height: `${viewport.heightPercent}%`,
        }}
      />

      {mode === "dual" ? (
        <div className="mdr-diff-overview-columns">
          <div className="mdr-diff-overview-col is-left" aria-hidden="false">
            {markers.map((marker) =>
              marker.leftRange ? (
                <button
                  key={`left-${marker.chunkIndex}`}
                  type="button"
                  tabIndex={-1}
                  className={`mdr-diff-overview-marker is-deleted ${
                    activeChunkIndex === marker.chunkIndex ? "is-active" : ""
                  }`}
                  style={{
                    top: `${marker.leftRange.topPercent}%`,
                    height: `${marker.leftRange.heightPercent}%`,
                  }}
                  title={marker.leftTooltip ?? marker.tooltip}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (e.button !== 0) return;
                    onSelectMarker?.(marker, "left");
                  }}
                />
              ) : null
            )}
          </div>
          <div className="mdr-diff-overview-col is-right" aria-hidden="false">
            {markers.map((marker) =>
              marker.rightRange ? (
                <button
                  key={`right-${marker.chunkIndex}`}
                  type="button"
                  tabIndex={-1}
                  className={`mdr-diff-overview-marker is-added ${
                    activeChunkIndex === marker.chunkIndex ? "is-active" : ""
                  }`}
                  style={{
                    top: `${marker.rightRange.topPercent}%`,
                    height: `${marker.rightRange.heightPercent}%`,
                  }}
                  title={marker.rightTooltip ?? marker.tooltip}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (e.button !== 0) return;
                    onSelectMarker?.(marker, "right");
                  }}
                />
              ) : null
            )}
          </div>
        </div>
      ) : (
        markers.map((marker) => (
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
        ))
      )}
    </div>
  );
}
