import { useLayoutEffect, type RefObject } from "react";

export function useMenuPosition(ref: RefObject<HTMLDivElement | null>, point: { x: number; y: number } | null) {
  useLayoutEffect(() => {
    const menu = ref.current;
    if (!point || !menu) return;
    const position = () => {
      menu.style.left = Math.max(0, Math.min(point.x, innerWidth - menu.offsetWidth - 4)) + "px";
      menu.style.top = Math.max(0, Math.min(point.y, innerHeight - menu.offsetHeight - 4)) + "px";
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(menu);
    window.addEventListener("resize", position);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
    };
  }, [ref, point]);
}
