const SCROLLING_CLASS = "mdr-scrolling";
const HIDE_DELAY_MS = 850;

/**
 * Install global capture-phase scroll/wheel listeners so every scrollable
 * container (vertical or horizontal) smoothly reveals its scrollbar during
 * active scrolling and hides it automatically after inactivity.
 */
export function installAutoHideScrollbars(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const timers = new WeakMap<Element, number>();

  const markScrolling = (el: Element | null) => {
    if (!el || !(el instanceof HTMLElement)) return;
    el.classList.add(SCROLLING_CLASS);
    const prev = timers.get(el);
    if (prev !== undefined) {
      window.clearTimeout(prev);
    }
    const next = window.setTimeout(() => {
      el.classList.remove(SCROLLING_CLASS);
      timers.delete(el);
    }, HIDE_DELAY_MS);
    timers.set(el, next);
  };

  const findScrollableAncestor = (start: EventTarget | null): HTMLElement | null => {
    let node = start instanceof HTMLElement ? start : null;
    while (node && node !== document.documentElement) {
      const style = window.getComputedStyle(node);
      const overflowY = style.overflowY;
      const overflowX = style.overflowX;
      const canScrollY =
        (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
        node.scrollHeight > node.clientHeight + 1;
      const canScrollX =
        (overflowX === "auto" || overflowX === "scroll" || overflowX === "overlay") &&
        node.scrollWidth > node.clientWidth + 1;
      if (canScrollY || canScrollX) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  };

  const onScroll = (event: Event) => {
    const target = event.target;
    if (target instanceof HTMLElement) {
      markScrolling(target);
    }
  };

  const onWheel = (event: WheelEvent) => {
    const scrollable = findScrollableAncestor(event.target);
    if (scrollable) {
      markScrolling(scrollable);
    }
  };

  window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  window.addEventListener("wheel", onWheel, { capture: true, passive: true });

  return () => {
    window.removeEventListener("scroll", onScroll, { capture: true });
    window.removeEventListener("wheel", onWheel, { capture: true });
  };
}
