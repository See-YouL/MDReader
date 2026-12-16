export const DOC_FONT_SIZE_DEFAULT = 15;
export const DOC_FONT_SIZE_MIN = 11;
export const DOC_FONT_SIZE_MAX = 28;
export const DOC_FONT_SIZE_STEP = 1;

export const UI_FONT_SCALE_DEFAULT = 1;
export const UI_FONT_SCALE_MIN = 0.8;
export const UI_FONT_SCALE_MAX = 1.4;
export const UI_FONT_SCALE_STEP = 0.05;

export function clampDocFontSize(px: number): number {
  if (!Number.isFinite(px)) return DOC_FONT_SIZE_DEFAULT;
  return Math.min(DOC_FONT_SIZE_MAX, Math.max(DOC_FONT_SIZE_MIN, Math.round(px)));
}

export function clampUiFontScale(scale: number): number {
  if (!Number.isFinite(scale)) return UI_FONT_SCALE_DEFAULT;
  const clamped = Math.min(UI_FONT_SCALE_MAX, Math.max(UI_FONT_SCALE_MIN, scale));
  return Math.round(clamped * 100) / 100;
}

export function resolveEditorFontSize(docFontSize: number): number {
  return Math.max(10, clampDocFontSize(docFontSize) - 1);
}

export function isTargetInsideDocumentScope(target: EventTarget | null): boolean {
  if (!target || typeof Element === "undefined") return false;
  if (target instanceof Element) {
    return target.closest('[data-zoom-scope="document"]') !== null;
  }
  return false;
}

export function applyFontScaleToDocument(
  docFontSize: number,
  uiFontScale: number
): void {
  if (typeof document === "undefined") return;
  const safeDoc = clampDocFontSize(docFontSize);
  const safeUi = clampUiFontScale(uiFontScale);
  const root = document.documentElement;
  root.style.setProperty("--mdr-doc-font-size", `${safeDoc}px`);
  root.style.setProperty("--mdr-editor-font-size", `${resolveEditorFontSize(safeDoc)}px`);
  root.style.setProperty("--mdr-ui-font-scale", String(safeUi));
}
