import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import DOMPurify from "dompurify";
import { renderMermaidDiagram } from "../core/markdown/mermaidRenderer";
import {
  decodePayload,
  isBundledImage,
  isDirectlyLoadableImageSrc,
} from "../core/markdown/renderer";
import { highlightCodeWithTheme } from "../core/markdown/shikiHighlighter";
import {
  isTauriRuntime,
  openExternalUrl,
  resolveRelativePath,
} from "../core/platform/ipc";
import { buildJsSearchRegex } from "../stores/searchStore";
import { type ReaderWidthMode, useSettingsStore } from "../stores/settingsStore";
import type { TabItem } from "../stores/tabStore";

export const SCROLL_TO_HEADING_EVENT = "mdreader:scroll-to-heading";

export interface MarkdownReaderHandle {
  scrollToSourceLine: (lineZeroBased: number) => void;
  captureReadingAnchor: () => void;
  highlightReadMatches: (
    query: string,
    opts: { caseSensitive: boolean; wholeWord: boolean; useRegex: boolean },
    activeIndex: number
  ) => { total: number; error: string | null };
  clearReadHighlights: () => void;
}

interface ReadingScrollAnchor {
  el: HTMLElement;
  offsetFromTop: number;
  fractionIntoEl: number;
}

interface MarkdownReaderViewProps {
  tab: TabItem;
  showBreadcrumb?: boolean;
  widthMode?: ReaderWidthMode;
  onUpdateScroll: (
    tabId: string,
    scrollTop: number,
    activeHeadingId: string | null
  ) => void;
  onPreviewTopLineChange?: (lineZeroBased: number) => void;
  onOpenRelativeMarkdown: (resolvedPath: string) => void;
}

interface ArticleHostProps {
  html: string;
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
}

const ArticleHost = memo(
  forwardRef<HTMLElement, ArticleHostProps>(function ArticleHost(
    { html, onClick },
    ref
  ) {
    const markup = useMemo(() => ({ __html: html }), [html]);
    return (
      <article
        ref={ref}
        className="mdr-markdown-body"
        onClick={onClick}
        dangerouslySetInnerHTML={markup}
      />
    );
  })
);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function unwrapMarkHighlights(root: HTMLElement): void {
  const marks = root.querySelectorAll("mark.mdr-find-hit");
  for (const mark of marks) {
    const parent = mark.parentNode;
    if (!parent) continue;
    parent.replaceChild(document.createTextNode(mark.textContent ?? ""), mark);
    parent.normalize();
  }
}

export const MarkdownReaderView = forwardRef<
  MarkdownReaderHandle,
  MarkdownReaderViewProps
>(function MarkdownReaderView(
  {
    tab,
    showBreadcrumb = true,
    widthMode = "centered",
    onUpdateScroll,
    onPreviewTopLineChange,
    onOpenRelativeMarkdown,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const suppressSyncReportUntilRef = useRef(0);
  const prevWidthModeRef = useRef<ReaderWidthMode>(widthMode);
  const pendingAnchorRef = useRef<ReadingScrollAnchor | null>(null);
  const lastAnchorRef = useRef<ReadingScrollAnchor | null>(null);

  const currentTheme = useSettingsStore((s) => s.appliedTheme.theme);

  const measureFirstVisibleAnchor = useCallback((): ReadingScrollAnchor | null => {
    const container = containerRef.current;
    const article = articleRef.current;
    if (!container || !article) return null;

    const containerRect = container.getBoundingClientRect();
    const candidates = article.querySelectorAll<HTMLElement>(
      "p, h1, h2, h3, h4, h5, h6, li, tr, blockquote, .mdr-code-block, .mdr-math-block, .mdr-mermaid-card, .mdr-table-wrap"
    );
    for (const el of candidates) {
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) continue;
      if (rect.bottom > containerRect.top + 4) {
        const offsetFromTop = rect.top - containerRect.top;
        const fractionIntoEl =
          offsetFromTop < 0
            ? Math.min(1, Math.max(0, -offsetFromTop / Math.max(1, rect.height)))
            : 0;
        return { el, offsetFromTop, fractionIntoEl };
      }
    }
    return null;
  }, []);

  // Preserve reading position across centered <-> full-width reflow
  useLayoutEffect(() => {
    if (prevWidthModeRef.current === widthMode) return;
    prevWidthModeRef.current = widthMode;

    const container = containerRef.current;
    const anchor = pendingAnchorRef.current ?? lastAnchorRef.current;
    pendingAnchorRef.current = null;
    if (!container || !anchor || !anchor.el.isConnected) return;

    const containerRect = container.getBoundingClientRect();
    const newRect = anchor.el.getBoundingClientRect();
    const desiredTop =
      anchor.offsetFromTop >= 0
        ? anchor.offsetFromTop
        : -anchor.fractionIntoEl * newRect.height;
    const delta = newRect.top - containerRect.top - desiredTop;
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    suppressSyncReportUntilRef.current = performance.now() + 180;
    container.scrollTop = Math.min(maxScroll, Math.max(0, container.scrollTop + delta));
    onUpdateScroll(tab.id, container.scrollTop, tab.activeHeadingId);
  }, [widthMode, onUpdateScroll, tab.id, tab.activeHeadingId]);

  // Restore scroll position when switching tabs
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    suppressSyncReportUntilRef.current = performance.now() + 180;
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

  // Enhance code blocks with offline Shiki highlighting synced to current VS Code theme JSON
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;

    let cancelled = false;
    const blocks = Array.from(
      article.querySelectorAll<HTMLElement>(".mdr-code-block[data-code-raw]")
    );

    void Promise.all(
      blocks.map(async (block) => {
        const rawEncoded = block.getAttribute("data-code-raw") ?? "";
        const lang = block.getAttribute("data-code-lang") ?? "text";
        const bodyEl = block.querySelector<HTMLElement>(".mdr-code-body");
        if (!bodyEl) return;

        const code = decodePayload(rawEncoded);
        try {
          const highlighted = await highlightCodeWithTheme(
            code,
            lang,
            currentTheme
          );
          if (cancelled) return;
          bodyEl.innerHTML = DOMPurify.sanitize(highlighted, {
            USE_PROFILES: { html: true },
            ADD_ATTR: ["style", "class", "tabindex"],
          });
        } catch {
          // Keep plain fallback pre/code if Shiki fails
        }
      })
    );

    return () => {
      cancelled = true;
    };
  }, [tab.id, tab.html, currentTheme]);

  // Enhance Mermaid blocks with debounced offline rendering, SVG hash cache, and syntax fallback
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;

    const cards = Array.from(
      article.querySelectorAll<HTMLElement>(".mdr-mermaid-card[data-mermaid-code]")
    );
    if (cards.length === 0) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        for (const card of cards) {
          if (cancelled) return;
          const stageEl = card.querySelector<HTMLElement>(".mdr-mermaid-stage");
          if (!stageEl) continue;

          const index = card.getAttribute("data-mermaid-index") ?? "0";
          const code = decodePayload(card.getAttribute("data-mermaid-code") ?? "");
          const slotKey = `${tab.id}:mermaid:${index}`;

          const result = await renderMermaidDiagram(code, currentTheme, slotKey);
          if (cancelled) return;

          if (result.svg && !result.error) {
            stageEl.innerHTML = `<div class="mdr-mermaid-svg">${result.svg}</div>`;
          } else if (result.svg && result.error) {
            stageEl.innerHTML =
              `<div class="mdr-mermaid-warn">Mermaid 语法暂未完整（已保留上次有效渲染）：${escapeHtml(result.error)}</div>` +
              `<div class="mdr-mermaid-svg">${result.svg}</div>`;
          } else {
            stageEl.innerHTML =
              `<div class="mdr-mermaid-error">` +
              `<strong>Mermaid 图表语法错误</strong>` +
              `<p>${escapeHtml(result.error ?? "解析失败")}</p>` +
              `<pre><code>${escapeHtml(code)}</code></pre>` +
              `</div>`;
          }
        }
      })();
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tab.id, tab.html, currentTheme]);

  // Resolve Windows / cross-platform relative local images via Rust + Tauri convertFileSrc
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;

    const images = Array.from(article.querySelectorAll<HTMLImageElement>("img")).filter(
      (img) => {
        if (img.hasAttribute("data-raw-src")) return true;
        const attrSrc = img.getAttribute("src") ?? "";
        return Boolean(attrSrc) && !isDirectlyLoadableImageSrc(attrSrc);
      }
    );
    if (images.length === 0) return;

    let cancelled = false;

    void Promise.all(
      images.map(async (img) => {
        const rawSrc =
          img.getAttribute("data-raw-src") ?? img.getAttribute("src") ?? "";
        if (!rawSrc) return;
        if (isBundledImage(rawSrc)) {
          img.src = rawSrc;
          img.removeAttribute("data-raw-src");
          img.classList.remove("mdr-img-missing");
          return;
        }

        if (!tab.filePath || !isTauriRuntime()) {
          img.classList.add("mdr-img-missing");
          img.title = `本地相对图片（需保存文件后解析）：${rawSrc}`;
          return;
        }

        try {
          const resolved = await resolveRelativePath(tab.filePath, rawSrc);
          if (cancelled) return;
          if (resolved.exists && !resolved.isDir) {
            img.src = convertFileSrc(resolved.path);
            img.classList.remove("mdr-img-missing");
            img.title = resolved.path;
          } else {
            img.classList.add("mdr-img-missing");
            img.title = `未找到本地图片：${resolved.path}`;
          }
        } catch {
          if (!cancelled) {
            img.classList.add("mdr-img-missing");
            img.title = `无法解析图片路径：${rawSrc}`;
          }
        }
      })
    );

    return () => {
      cancelled = true;
    };
  }, [tab.id, tab.html, tab.filePath]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      scrollToSourceLine: (lineZeroBased: number) => {
        const container = containerRef.current;
        const article = articleRef.current;
        if (!container || !article) return;

        const anchors = Array.from(
          article.querySelectorAll<HTMLElement>("[data-source-line]")
        );
        if (anchors.length === 0) return;

        let target: HTMLElement = anchors[0];
        for (const el of anchors) {
          const elLine = Number(el.getAttribute("data-source-line") ?? "0");
          if (elLine <= lineZeroBased) {
            target = el;
          } else {
            break;
          }
        }

        const containerRect = container.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const desiredTop =
          container.scrollTop + (targetRect.top - containerRect.top) - 16;

        suppressSyncReportUntilRef.current = performance.now() + 180;
        container.scrollTop = Math.max(0, desiredTop);
      },

      captureReadingAnchor: () => {
        pendingAnchorRef.current = measureFirstVisibleAnchor();
      },

      highlightReadMatches: (query, opts, activeIndex) => {
        const article = articleRef.current;
        if (!article) return { total: 0, error: null };
        unwrapMarkHighlights(article);

        if (!query) return { total: 0, error: null };

        let re: RegExp;
        try {
          re = buildJsSearchRegex(
            query,
            opts.caseSensitive,
            opts.wholeWord,
            opts.useRegex
          );
        } catch (err) {
          return {
            total: 0,
            error: err instanceof Error ? err.message : "无效正则",
          };
        }

        const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
          acceptNode: (node) => {
            const parent = node.parentElement;
            if (!parent) return NodeFilter.FILTER_REJECT;
            if (
              parent.closest(
                "script, style, .katex, .mdr-mermaid-svg, .mdr-code-header"
              )
            ) {
              return NodeFilter.FILTER_REJECT;
            }
            if (!node.nodeValue || !node.nodeValue.trim()) {
              return NodeFilter.FILTER_SKIP;
            }
            return NodeFilter.FILTER_ACCEPT;
          },
        });

        const textNodes: Text[] = [];
        let current = walker.nextNode();
        while (current) {
          textNodes.push(current as Text);
          current = walker.nextNode();
        }

        const marks: HTMLElement[] = [];
        for (const textNode of textNodes) {
          const text = textNode.nodeValue ?? "";
          re.lastIndex = 0;
          let match = re.exec(text);
          if (!match) continue;

          const frag = document.createDocumentFragment();
          let lastIdx = 0;

          while (match) {
            const matchedText = match[0];
            if (matchedText.length === 0) {
              re.lastIndex += 1;
              match = re.exec(text);
              continue;
            }
            if (match.index > lastIdx) {
              frag.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
            }
            const mark = document.createElement("mark");
            mark.className = "mdr-find-hit";
            mark.textContent = matchedText;
            frag.appendChild(mark);
            marks.push(mark);
            lastIdx = match.index + matchedText.length;

            if (marks.length >= 2000) break;
            match = re.exec(text);
          }

          if (lastIdx < text.length) {
            frag.appendChild(document.createTextNode(text.slice(lastIdx)));
          }
          textNode.parentNode?.replaceChild(frag, textNode);
          if (marks.length >= 2000) break;
        }

        if (marks.length > 0) {
          const normalizedIndex =
            ((activeIndex % marks.length) + marks.length) % marks.length;
          const activeMark = marks[normalizedIndex];
          activeMark.classList.add("is-current");
          activeMark.scrollIntoView({ behavior: "smooth", block: "center" });
        }

        return { total: marks.length, error: null };
      },

      clearReadHighlights: () => {
        if (articleRef.current) {
          unwrapMarkHighlights(articleRef.current);
        }
      },
    }),
    [measureFirstVisibleAnchor]
  );

  const handleScroll = () => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const container = containerRef.current;
      if (!container) return;

      const containerTop = container.getBoundingClientRect().top;
      const headings = container.querySelectorAll<HTMLElement>("[data-heading-id]");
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
      lastAnchorRef.current = measureFirstVisibleAnchor();

      // Report top source line to paired editor for bidirectional sync scroll
      if (
        onPreviewTopLineChange &&
        performance.now() >= suppressSyncReportUntilRef.current
      ) {
        const anchors = container.querySelectorAll<HTMLElement>("[data-source-line]");
        let topLine = 0;
        for (const el of anchors) {
          const offset = el.getBoundingClientRect().top - containerTop;
          if (offset <= 28) {
            topLine = Number(el.getAttribute("data-source-line") ?? "0");
          } else {
            break;
          }
        }
        onPreviewTopLineChange(topLine);
      }
    });
  };

  const handleArticleClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      const targetEl = event.target as HTMLElement | null;
      if (!targetEl) return;

      const copyBtn = targetEl.closest<HTMLButtonElement>(
        "button[data-copy-code='true']"
      );
      if (copyBtn) {
        const block = copyBtn.closest<HTMLElement>(".mdr-code-block[data-code-raw]");
        const rawEncoded = block?.getAttribute("data-code-raw") ?? "";
        const rawCode = decodePayload(rawEncoded);
        void (async () => {
          try {
            await navigator.clipboard.writeText(rawCode);
            const prev = copyBtn.textContent ?? "复制";
            copyBtn.textContent = "已复制 ✓";
            copyBtn.classList.add("is-copied");
            window.setTimeout(() => {
              copyBtn.textContent = prev;
              copyBtn.classList.remove("is-copied");
            }, 1600);
          } catch {
            copyBtn.textContent = "复制失败";
          }
        })();
        return;
      }

      const link = targetEl.closest("a");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href) return;

      event.preventDefault();

      if (href.startsWith("#")) {
        const anchorId = decodeURIComponent(href.slice(1));
        const container = containerRef.current;
        const targetNode =
          container?.querySelector<HTMLElement>(
            `[data-heading-id="${CSS.escape(anchorId)}"]`
          ) ??
          container?.querySelector<HTMLElement>(`#${CSS.escape(anchorId)}`);
        if (targetNode) {
          targetNode.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }

      if (/^(https?:|mailto:)/i.test(href)) {
        void openExternalUrl(href);
        return;
      }

      if (tab.filePath) {
        void (async () => {
          try {
            const resolved = await resolveRelativePath(tab.filePath!, href);
            if (resolved.exists && !resolved.isDir) {
              onOpenRelativeMarkdown(resolved.path);
            }
          } catch {
            // Ignore unresolvable relative links
          }
        })();
      }
    },
    [onOpenRelativeMarkdown, tab.filePath]
  );

  return (
    <div
      ref={containerRef}
      className={`mdr-content-scroll mdr-reader-scroll ${
        widthMode === "full" ? "is-full-width" : ""
      }`}
      onScroll={handleScroll}
    >
      {showBreadcrumb && tab.filePath && (
        <div className="mdr-doc-breadcrumb" title={tab.filePath}>
          <span>{tab.filePath}</span>
        </div>
      )}
      <ArticleHost
        ref={articleRef}
        html={tab.html}
        onClick={handleArticleClick}
      />
    </div>
  );
});
