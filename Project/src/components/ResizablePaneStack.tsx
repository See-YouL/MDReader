import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import {
  PANE_DEFAULT_MIN_HEIGHT,
  PANE_HEADER_HEIGHT,
  computePaneHeights,
  loadPersistedPaneState,
  resizeAdjacentPaneWeights,
  savePersistedPaneState,
} from "../core/layout/paneSizing";

export interface ResizablePaneSpec {
  id: string;
  title: ReactNode;
  icon?: ReactNode;
  headerActions?: ReactNode;
  defaultExpanded?: boolean;
  defaultWeight?: number;
  minHeight?: number;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  bodyClassName?: string;
  renderBody: () => ReactNode;
}

interface ResizablePaneStackProps {
  panelId: string;
  panes: ResizablePaneSpec[];
  className?: string;
}

export function ResizablePaneStack({
  panelId,
  panes,
  className = "",
}: ResizablePaneStackProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerHeight, setContainerHeight] = useState(520);
  const [draggingBoundary, setDraggingBoundary] = useState<string | null>(null);

  const persisted = useMemo(() => loadPersistedPaneState(panelId), [panelId]);

  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const pane of panes) {
      initial[pane.id] =
        persisted?.expanded[pane.id] ?? pane.defaultExpanded ?? true;
    }
    return initial;
  });

  const [weightsMap, setWeightsMap] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const pane of panes) {
      initial[pane.id] = persisted?.weights[pane.id] ?? pane.defaultWeight ?? 1;
    }
    return initial;
  });

  // Measure available stack height cleanly via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const h = el.clientHeight;
      if (h > 0) setContainerHeight(h);
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Persist expansion and weights whenever updated
  useEffect(() => {
    savePersistedPaneState(panelId, {
      expanded: expandedMap,
      weights: weightsMap,
    });
  }, [panelId, expandedMap, weightsMap]);

  const resolvedPanes = useMemo(
    () =>
      panes.map((pane) => ({
        spec: pane,
        expanded:
          typeof pane.expanded === "boolean"
            ? pane.expanded
            : (expandedMap[pane.id] ?? pane.defaultExpanded ?? true),
        weight: weightsMap[pane.id] ?? pane.defaultWeight ?? 1,
        minHeight: pane.minHeight ?? PANE_DEFAULT_MIN_HEIGHT,
      })),
    [panes, expandedMap, weightsMap]
  );

  const sizingInputs = useMemo(
    () =>
      resolvedPanes.map((p) => ({
        id: p.spec.id,
        expanded: p.expanded,
        weight: p.weight,
        minHeight: p.minHeight,
      })),
    [resolvedPanes]
  );

  const heights = useMemo(
    () => computePaneHeights(sizingInputs, containerHeight, PANE_HEADER_HEIGHT),
    [sizingInputs, containerHeight]
  );

  const togglePane = useCallback(
    (spec: ResizablePaneSpec, current: boolean) => {
      const next = !current;
      if (spec.onExpandedChange) {
        spec.onExpandedChange(next);
      }
      setExpandedMap((prev) => ({ ...prev, [spec.id]: next }));
    },
    []
  );

  const resetWeights = useCallback(() => {
    const next: Record<string, number> = {};
    for (const pane of panes) {
      next[pane.id] = pane.defaultWeight ?? 1;
    }
    setWeightsMap(next);
  }, [panes]);

  const startDrag = (
    event: React.MouseEvent,
    upperId: string,
    lowerId: string
  ) => {
    event.preventDefault();
    const startY = event.clientY;
    const startHeights = { ...heights };
    const startInputs = sizingInputs.map((i) => ({ ...i }));
    const boundaryKey = `${upperId}:${lowerId}`;
    setDraggingBoundary(boundaryKey);

    const onMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const nextWeights = resizeAdjacentPaneWeights(
        startInputs,
        startHeights,
        upperId,
        lowerId,
        deltaY,
        PANE_HEADER_HEIGHT
      );
      setWeightsMap((prev) => ({ ...prev, ...nextWeights }));
    };

    const onUp = () => {
      setDraggingBoundary(null);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  // Precompute which pane precedes each sash (closest expanded pane above)
  const expandedIndices = resolvedPanes
    .map((p, idx) => (p.expanded ? idx : -1))
    .filter((idx) => idx >= 0);

  return (
    <div
      ref={containerRef}
      className={`mdr-pane-stack ${draggingBoundary ? "is-dragging" : ""} ${className}`}
    >
      {resolvedPanes.map((pane, idx) => {
        // Show a vertical resize sash above this pane if it is expanded and
        // there is an earlier expanded pane above it.
        const posInExpanded = expandedIndices.indexOf(idx);
        const upperExpandedIdx =
          posInExpanded > 0 ? expandedIndices[posInExpanded - 1] : -1;
        const upperPane =
          upperExpandedIdx >= 0 ? resolvedPanes[upperExpandedIdx] : null;
        const boundaryKey = upperPane ? `${upperPane.spec.id}:${pane.spec.id}` : "";

        return (
          <div
            key={pane.spec.id}
            className={`mdr-pane-section ${pane.expanded ? "is-expanded" : "is-collapsed"}`}
            style={{
              height: `${heights[pane.spec.id] ?? PANE_HEADER_HEIGHT}px`,
            }}
          >
            {upperPane && (
              <div
                role="separator"
                aria-orientation="horizontal"
                aria-label="调整栏目高度（双击恢复默认）"
                title="拖动调整栏目高度（双击恢复默认比例）"
                className={`mdr-pane-sash ${
                  draggingBoundary === boundaryKey ? "is-dragging" : ""
                }`}
                onMouseDown={(e) =>
                  startDrag(e, upperPane.spec.id, pane.spec.id)
                }
                onDoubleClick={resetWeights}
              />
            )}

            <div
              className="mdr-accordion-header"
              onClick={() => togglePane(pane.spec, pane.expanded)}
            >
              <span className="mdr-accordion-title">
                {pane.expanded ? (
                  <ChevronDown size={13} />
                ) : (
                  <ChevronRight size={13} />
                )}
                {pane.spec.icon}
                <span>{pane.spec.title}</span>
              </span>

              {pane.spec.headerActions && (
                <div
                  className="mdr-accordion-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  {pane.spec.headerActions}
                </div>
              )}
            </div>

            {pane.expanded && (
              <div className={`mdr-pane-body ${pane.spec.bodyClassName ?? ""}`}>
                {pane.spec.renderBody()}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
