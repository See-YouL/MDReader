export interface PaneSizingInput {
  id: string;
  expanded: boolean;
  weight: number;
  minHeight?: number;
}

export interface PersistedPaneState {
  expanded: Record<string, boolean>;
  weights: Record<string, number>;
}

export const PANE_HEADER_HEIGHT = 28;
export const PANE_DEFAULT_MIN_HEIGHT = 86;

const STORAGE_PREFIX = "mdreader.layout.panes.v1.";

export function loadPersistedPaneState(panelId: string): PersistedPaneState | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${panelId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedPaneState>;
    return {
      expanded:
        parsed.expanded && typeof parsed.expanded === "object"
          ? parsed.expanded
          : {},
      weights:
        parsed.weights && typeof parsed.weights === "object"
          ? parsed.weights
          : {},
    };
  } catch {
    return null;
  }
}

export function savePersistedPaneState(
  panelId: string,
  state: PersistedPaneState
): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${panelId}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Compute pixel heights for all panes in a vertical stack so expanded panes
 * completely fill the available container height while respecting minimum sizes.
 */
export function computePaneHeights(
  panes: PaneSizingInput[],
  containerHeight: number,
  headerHeight = PANE_HEADER_HEIGHT
): Record<string, number> {
  const result: Record<string, number> = {};
  if (panes.length === 0) return result;

  const expanded = panes.filter((p) => p.expanded);
  const collapsedCount = panes.length - expanded.length;
  for (const pane of panes) {
    if (!pane.expanded) {
      result[pane.id] = headerHeight;
    }
  }

  if (expanded.length === 0) {
    return result;
  }

  const available = Math.max(
    expanded.length * headerHeight,
    containerHeight - collapsedCount * headerHeight
  );

  const mins = expanded.map((p) =>
    Math.max(headerHeight + 24, p.minHeight ?? PANE_DEFAULT_MIN_HEIGHT)
  );
  const totalMin = mins.reduce((sum, m) => sum + m, 0);

  if (available <= totalMin) {
    // Container is very short: distribute proportionally to min heights
    let assigned = 0;
    expanded.forEach((pane, idx) => {
      const h =
        idx === expanded.length - 1
          ? Math.max(headerHeight, available - assigned)
          : Math.max(headerHeight, Math.floor((available * mins[idx]) / totalMin));
      result[pane.id] = h;
      assigned += h;
    });
    return result;
  }

  const weights = expanded.map((p) => (p.weight > 0 ? p.weight : 1));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const extra = available - totalMin;

  let assigned = 0;
  expanded.forEach((pane, idx) => {
    const h =
      idx === expanded.length - 1
        ? Math.max(mins[idx], available - assigned)
        : Math.round(mins[idx] + (extra * weights[idx]) / totalWeight);
    result[pane.id] = h;
    assigned += h;
  });

  return result;
}

/**
 * Adjust the height boundary between two adjacent expanded panes and return
 * updated relative weights for all expanded panes.
 */
export function resizeAdjacentPaneWeights(
  panes: PaneSizingInput[],
  currentHeights: Record<string, number>,
  upperId: string,
  lowerId: string,
  deltaPx: number,
  headerHeight = PANE_HEADER_HEIGHT
): Record<string, number> {
  const upperPane = panes.find((p) => p.id === upperId);
  const lowerPane = panes.find((p) => p.id === lowerId);
  if (!upperPane || !lowerPane || !upperPane.expanded || !lowerPane.expanded) {
    const unchanged: Record<string, number> = {};
    for (const p of panes) unchanged[p.id] = p.weight;
    return unchanged;
  }

  const upperMin = Math.max(
    headerHeight + 24,
    upperPane.minHeight ?? PANE_DEFAULT_MIN_HEIGHT
  );
  const lowerMin = Math.max(
    headerHeight + 24,
    lowerPane.minHeight ?? PANE_DEFAULT_MIN_HEIGHT
  );

  const curUpper = currentHeights[upperId] ?? upperMin;
  const curLower = currentHeights[lowerId] ?? lowerMin;
  const pairTotal = curUpper + curLower;

  const clampedUpper = Math.min(
    Math.max(upperMin, curUpper + deltaPx),
    Math.max(upperMin, pairTotal - lowerMin)
  );
  const clampedLower = Math.max(lowerMin, pairTotal - clampedUpper);

  const nextHeights: Record<string, number> = {
    ...currentHeights,
    [upperId]: clampedUpper,
    [lowerId]: clampedLower,
  };

  const expanded = panes.filter((p) => p.expanded);
  const totalExpanded = expanded.reduce(
    (sum, p) => sum + Math.max(1, nextHeights[p.id] ?? PANE_DEFAULT_MIN_HEIGHT),
    0
  );

  const nextWeights: Record<string, number> = {};
  for (const p of panes) {
    if (p.expanded) {
      const h = Math.max(1, nextHeights[p.id] ?? PANE_DEFAULT_MIN_HEIGHT);
      nextWeights[p.id] = Number(((h / totalExpanded) * expanded.length).toFixed(4));
    } else {
      nextWeights[p.id] = p.weight;
    }
  }
  return nextWeights;
}
