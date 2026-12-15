import { useEffect, useRef } from "react";
import { openExternalUrl, resolveRelativePath } from "../core/platform/ipc";
import type { TabItem } from "../stores/tabStore";

export const SCROLL_TO_HEADING_EVENT = "mdreader:scroll-to-heading";

interface MarkdownReaderViewProps {
  tab: TabItem;
  onUpdateScroll: (
    tabId: string,
    scrollTop: number,
    activeHeadingId: string | null
  ) => void;
  onOpenRelativeMarkdown: (resolvedPath: string) => void;
}

export function MarkdownReaderView({
  tab,
  onUpdateScroll,
  onOpenRelativeMarkdown,
}: MarkdownReaderViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // Restore scroll position when switching tabs
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = tab.scrollTop;
  }, [tab.id]);

  // Listen to Outline jump events
  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ tabId: string; headingId: string }>;
      if (!custom.detail || custom.detail.tabId !== tab.id) return;
      const container = containerRef.current;
      if (!container) return;
      const target = container.querySelector<HTMLElement>(
        `[data-heading-id="${CSS.escape(custom.detail.headingId)}"]`
      );
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        onUpdateScroll(tab.id, container.scrollTop, custom.detail.headingId);
      }
    };
    window.addEventListener(SCROLL_TO_HEADING_EVENT, handler);
    return () => window.removeEventListener(SCROLL_TO_HEADING_EVENT, handler);
  }, [onUpdateScroll, tab.id]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const container = containerRef.current;
      if (!container) return;

      const headings = container.querySelectorAll<HTMLElement>("[data-heading-id]");
      const containerTop = container.getBoundingClientRect().top;
      let currentId: string | null = tab.toc[0]?.id ?? null;

      for (const h of headings) {
        const offset = h.getBoundingClientRect().top - containerTop;
        if (offset <= 48) {
          currentId = h.getAttribute("data-heading-id");
        } else {
          break;
        }
      }

      onUpdateScroll(tab.id, container.scrollTop, currentId);
    });
  };

  const handleArticleClick = async (event: React.MouseEvent<HTMLElement>) => {
    const target = (event.target as HTMLElement | null)?.closest("a");
    if (!target) return;
    const href = target.getAttribute("href");
    if (!href) return;

    event.preventDefault();

    // Internal heading anchor
    if (href.startsWith("#")) {
      const anchorId = decodeURIComponent(href.slice(1));
      const container = containerRef.current;
      const headingEl = container?.querySelector<HTMLElement>(
        `[data-heading-id="${CSS.escape(anchorId)}"]`
      );
      if (headingEl) {
        headingEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    // External URL
    if (/^(https?:|mailto:)/i.test(href)) {
      await openExternalUrl(href);
      return;
    }

    // Relative Markdown path inside current document
    if (tab.filePath) {
      try {
        const resolved = await resolveRelativePath(tab.filePath, href);
        if (resolved.exists && !resolved.isDir) {
          onOpenRelativeMarkdown(resolved.path);
        }
      } catch {
        // Ignore unresolvable relative links
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="mdr-content-scroll mdr-reader-scroll"
      onScroll={handleScroll}
    >
      {tab.filePath && (
        <div className="mdr-doc-breadcrumb" title={tab.filePath}>
          <span>{tab.filePath}</span>
        </div>
      )}
      <article
        className="mdr-markdown-body"
        onClick={(e) => void handleArticleClick(e)}
        dangerouslySetInnerHTML={{ __html: tab.html }}
      />
    </div>
  );
}
