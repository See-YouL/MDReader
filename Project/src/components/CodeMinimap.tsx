import { useCallback, useEffect, useRef, useState } from "react";
import {
  computeScrollTopFromRulerRatio,
  computeViewportMetrics,
} from "../core/git/diffOverview";

interface CodeMinimapProps {
  content: string;
  appearance: "light" | "dark";
  scrollElement: HTMLElement | null;
}

function resolveLineColor(
  line: string,
  inCodeFence: boolean,
  isDark: boolean
): string {
  const trimmed = line.trimStart();
  if (inCodeFence || trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
    return isDark ? "#50fa7b" : "#006e32";
  }
  if (/^#{1,6}\s/.test(trimmed)) {
    return isDark ? "#38e4ff" : "#004578";
  }
  if (/^>\s?/.test(trimmed)) {
    return isDark ? "#8be9fd" : "#005c70";
  }
  if (/^([-*+]|\d+\.)\s/.test(trimmed)) {
    return isDark ? "#ffb86c" : "#a34700";
  }
  if (/^\|.*\|/.test(trimmed)) {
    return isDark ? "#d8a6ff" : "#6a1b9a";
  }
  return isDark ? "rgba(235, 235, 235, 0.62)" : "rgba(30, 30, 30, 0.56)";
}

export function CodeMinimap({
  content,
  appearance,
  scrollElement,
}: CodeMinimapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [viewport, setViewport] = useState({ topPercent: 0, heightPercent: 100 });

  const syncViewport = useCallback(() => {
    if (!scrollElement) return;
    setViewport(
      computeViewportMetrics(
        scrollElement.scrollTop,
        scrollElement.clientHeight,
        scrollElement.scrollHeight
      )
    );
  }, [scrollElement]);

  // Listen to editor scroll & resize for smooth 60fps viewport slider updates
  useEffect(() => {
    if (!scrollElement) return;
    let rafId: number | null = null;
    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        syncViewport();
      });
    };

    syncViewport();
    scrollElement.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("resize", scheduleSync);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleSync);
      observer.observe(scrollElement);
    }

    return () => {
      scrollElement.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      observer?.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [scrollElement, syncViewport, content]);

  // Render high-DPI miniature code silhouette on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const draw = () => {
      const width = container.clientWidth || 72;
      const height = container.clientHeight || 400;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const lines = content.split("\n");
      const totalLines = Math.max(1, lines.length);
      const maxDrawableHeight = Math.max(1, height - 12);
      const stepY = Math.min(3, maxDrawableHeight / totalLines);
      const barH = Math.max(1, Math.min(2, stepY * 0.72));
      const padX = 6;
      const usableW = Math.max(10, width - padX * 2);
      const isDark = appearance === "dark";

      let inCodeFence = false;
      for (let i = 0; i < totalLines; i += 1) {
        const raw = lines[i];
        const trimmedStart = raw.trimStart();
        const isFence =
          trimmedStart.startsWith("```") || trimmedStart.startsWith("~~~");
        const color = resolveLineColor(raw, inCodeFence, isDark);
        if (isFence) inCodeFence = !inCodeFence;

        const trimmed = raw.trim();
        if (!trimmed) continue;

        const leadSpaces = raw.length - trimmedStart.length;
        const indentX = Math.min(usableW * 0.5, leadSpaces * 0.85);
        const charLen = Math.min(trimmed.length, 96);
        const barW = Math.max(3, ((charLen / 96) * (usableW - indentX)));
        const y = 6 + i * stepY;

        ctx.fillStyle = color;
        ctx.fillRect(padX + indentX, y, barW, barH);
      }
    };

    draw();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(draw);
    observer.observe(container);
    return () => observer.disconnect();
  }, [content, appearance]);

  const scrollToClientY = useCallback(
    (clientY: number) => {
      if (!scrollElement || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.height <= 0) return;
      const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      scrollElement.scrollTop = computeScrollTopFromRulerRatio(
        ratio,
        scrollElement.clientHeight,
        scrollElement.scrollHeight
      );
      syncViewport();
    },
    [scrollElement, syncViewport]
  );

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      e.preventDefault();
      scrollToClientY(e.clientY);
    };
    const onUp = () => setDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dragging, scrollToClientY]);

  return (
    <div
      ref={containerRef}
      className={`mdr-code-minimap ${dragging ? "is-dragging" : ""}`}
      role="slider"
      aria-orientation="vertical"
      aria-label="代码缩略图导航"
      aria-valuenow={Math.round(viewport.topPercent)}
      aria-valuemin={0}
      aria-valuemax={100}
      onMouseDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        scrollToClientY(e.clientY);
        setDragging(true);
      }}
    >
      <canvas ref={canvasRef} className="mdr-code-minimap-canvas" />
      <div
        className="mdr-code-minimap-viewport"
        style={{
          top: `${viewport.topPercent}%`,
          height: `${viewport.heightPercent}%`,
        }}
      />
    </div>
  );
}
