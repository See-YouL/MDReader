export interface WheelDeltaInput {
  deltaY: number;
  deltaMode: number;
  lineHeight: number;
  pageHeight: number;
}

export interface MinimapWheelStepResult {
  nextScrollTop: number;
  nextFraction: number;
  consumed: boolean;
}

/**
 * Convert DOM WheelEvent deltaY (pixel / line / page mode) into pixel displacement.
 */
export function normalizeWheelDeltaPx({
  deltaY,
  deltaMode,
  lineHeight,
  pageHeight,
}: WheelDeltaInput): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 0;
  if (deltaMode === 1) {
    return deltaY * (lineHeight > 0 ? lineHeight : 20);
  }
  if (deltaMode === 2) {
    return deltaY * (pageHeight > 0 ? pageHeight : 400);
  }
  return deltaY;
}

/**
 * Compute next scrollTop with fractional accumulator preservation for smooth trackpad wheel input.
 * Only reports `consumed: true` when the scroller can actually move in the wheel direction.
 */
export function computeMinimapWheelStep(
  currentScrollTop: number,
  maxScrollTop: number,
  deltaPx: number,
  pendingFraction: number
): MinimapWheelStepResult {
  if (maxScrollTop <= 0 || !Number.isFinite(deltaPx) || deltaPx === 0) {
    return { nextScrollTop: currentScrollTop, nextFraction: 0, consumed: false };
  }

  // At boundary scrolling outward: do not consume
  if (deltaPx < 0 && currentScrollTop <= 0) {
    return { nextScrollTop: 0, nextFraction: 0, consumed: false };
  }
  if (deltaPx > 0 && currentScrollTop >= maxScrollTop) {
    return { nextScrollTop: maxScrollTop, nextFraction: 0, consumed: false };
  }

  // Drop stale remainder when reversing direction
  const baseFraction =
    pendingFraction !== 0 && Math.sign(pendingFraction) !== Math.sign(deltaPx)
      ? 0
      : pendingFraction;

  const target = currentScrollTop + baseFraction + deltaPx;
  const clamped = Math.min(maxScrollTop, Math.max(0, target));

  return {
    nextScrollTop: clamped,
    nextFraction: 0,
    consumed: true,
  };
}
