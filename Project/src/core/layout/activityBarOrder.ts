export type ActivityViewId =
  | "explorer"
  | "openDocuments"
  | "outline"
  | "workspaces"
  | "search"
  | "git"
  | "marketplace";

export const DEFAULT_ACTIVITY_BAR_ORDER: readonly ActivityViewId[] = [
  "explorer",
  "openDocuments",
  "outline",
  "workspaces",
  "search",
  "git",
  "marketplace",
];

/**
 * Reconcile persisted activity bar order against currently enabled views:
 * - ignores non-string / invalid / disabled entries
 * - deduplicates repeated IDs (keeping first occurrence)
 * - appends any newly introduced enabled views in their default order
 */
export function reconcileActivityBarOrder(
  stored: unknown,
  enabledIds: readonly ActivityViewId[]
): ActivityViewId[] {
  const enabledSet = new Set<ActivityViewId>(enabledIds);
  const result: ActivityViewId[] = [];
  const seen = new Set<ActivityViewId>();

  if (Array.isArray(stored)) {
    for (const raw of stored) {
      if (typeof raw !== "string") continue;
      const id = raw as ActivityViewId;
      if (!enabledSet.has(id) || seen.has(id)) continue;
      seen.add(id);
      result.push(id);
    }
  }

  for (const id of enabledIds) {
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }

  return result;
}

/**
 * Move `draggedId` to insertion slot `insertSlot` (0..currentOrder.length, measured before removal).
 */
export function reorderActivityBarIds(
  currentOrder: readonly ActivityViewId[],
  draggedId: ActivityViewId,
  insertSlot: number
): ActivityViewId[] {
  const fromIndex = currentOrder.indexOf(draggedId);
  if (fromIndex === -1) return [...currentOrder];

  const clampedSlot = Math.max(0, Math.min(currentOrder.length, Math.round(insertSlot)));
  const without = currentOrder.filter((id) => id !== draggedId);
  const targetIndex = clampedSlot > fromIndex ? clampedSlot - 1 : clampedSlot;
  without.splice(targetIndex, 0, draggedId);
  return without;
}
