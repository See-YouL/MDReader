import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  findNext,
  findPrevious,
  replaceAll,
  replaceNext,
  SearchQuery,
  setSearchQuery,
} from "@codemirror/search";
import { EditorSelection } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { createCodeMirrorThemeExtension } from "../core/editor/codemirrorTheme";
import { createIndentRainbowExtension } from "../core/editor/indentRainbow";
import {
  computeMinimapWheelStep,
  normalizeWheelDeltaPx,
} from "../core/editor/minimapWheel";
import {
  getOrCreateEditorState,
  saveEditorState,
} from "../core/editor/editorStateCache";
import { useSettingsStore } from "../stores/settingsStore";
import type { TabItem } from "../stores/tabStore";
import { CodeMinimap } from "./CodeMinimap";

export interface EditorSearchOptions {
  query: string;
  replacement: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  useRegex: boolean;
}

export interface MarkdownEditorHandle {
  focus: () => void;
  scrollToSourceLine: (lineZeroBased: number) => void;
  jumpToLine: (lineOneBased: number) => void;
  applySearch: (opts: EditorSearchOptions) => { total: number; current: number };
  clearSearch: () => void;
  findNextMatch: () => void;
  findPrevMatch: () => void;
  replaceCurrentMatch: () => void;
  replaceAllMatches: () => void;
}

interface MarkdownEditorPaneProps {
  tab: TabItem;
  onContentChange: (nextContent: string) => void;
  onTopLineChange?: (lineZeroBased: number) => void;
}

export const MarkdownEditorPane = forwardRef<
  MarkdownEditorHandle,
  MarkdownEditorPaneProps
>(function MarkdownEditorPane({ tab, onContentChange, onTopLineChange }, ref) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const entryRef = useRef<ReturnType<typeof getOrCreateEditorState> | null>(null);
  const onChangeRef = useRef(onContentChange);
  const onTopLineRef = useRef(onTopLineChange);
  const suppressScrollReportUntilRef = useRef(0);
  const scrollRafRef = useRef<number | null>(null);
  const wheelFractionRef = useRef(0);

  const currentTheme = useSettingsStore((s) => s.appliedTheme.theme);
  const editorVisual = useSettingsStore((s) => s.editorVisual);
  const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null);

  onChangeRef.current = onContentChange;
  onTopLineRef.current = onTopLineChange;

  // Mount / swap EditorView per tabId while keeping isolated EditorState (undo/redo stack)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const entry = getOrCreateEditorState(
      tab.id,
      tab.content,
      tab.contentVersion,
      currentTheme,
      (nextDoc) => {
        onChangeRef.current(nextDoc);
      },
      {
        enabled: editorVisual.indentRainbowEnabled,
        indentWidth: editorVisual.indentWidth,
      }
    );
    entryRef.current = entry;

    const view = new EditorView({
      state: entry.state,
      parent: host,
    });
    viewRef.current = view;
    setScrollElement(view.scrollDOM);

    // Ensure active theme & indent rainbow match immediately
    view.dispatch({
      effects: [
        entry.themeCompartment.reconfigure(
          createCodeMirrorThemeExtension(currentTheme)
        ),
        entry.indentCompartment.reconfigure(
          createIndentRainbowExtension(
            editorVisual.indentRainbowEnabled,
            editorVisual.indentWidth,
            currentTheme.appearance === "dark"
          )
        ),
      ],
    });

    const scroller = view.scrollDOM;
    const handleScroll = () => {
      if (performance.now() < suppressScrollReportUntilRef.current) return;
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        const activeView = viewRef.current;
        if (!activeView || !onTopLineRef.current) return;
        const block = activeView.lineBlockAtHeight(activeView.scrollDOM.scrollTop + 8);
        const line = activeView.state.doc.lineAt(block.from);
        onTopLineRef.current(Math.max(0, line.number - 1));
      });
    };

    scroller.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      scroller.removeEventListener("scroll", handleScroll);
      wheelFractionRef.current = 0;
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
      saveEditorState(tab.id, view.state, tab.contentVersion);
      view.destroy();
      viewRef.current = null;
      setScrollElement(null);
    };
  }, [tab.id]);

  // Dynamic theme & indent-rainbow sync without resetting undo stack
  useEffect(() => {
    const view = viewRef.current;
    const entry = entryRef.current;
    if (!view || !entry) return;
    view.dispatch({
      effects: [
        entry.themeCompartment.reconfigure(
          createCodeMirrorThemeExtension(currentTheme)
        ),
        entry.indentCompartment.reconfigure(
          createIndentRainbowExtension(
            editorVisual.indentRainbowEnabled,
            editorVisual.indentWidth,
            currentTheme.appearance === "dark"
          )
        ),
      ],
    });
  }, [
    currentTheme,
    editorVisual.indentRainbowEnabled,
    editorVisual.indentWidth,
  ]);

  // Sync external reload or global replace updates into live EditorView
  useEffect(() => {
    const view = viewRef.current;
    const entry = entryRef.current;
    if (!view || !entry) return;
    if (entry.docVersion === tab.contentVersion) return;

    const currentDoc = view.state.doc.toString();
    entry.docVersion = tab.contentVersion;
    if (currentDoc !== tab.content) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: tab.content },
      });
    }
  }, [tab.content, tab.contentVersion]);

  // Handle pending line jump (e.g., from global search panel)
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !tab.pendingJump) return;
    const lineNum = Math.min(
      Math.max(1, tab.pendingJump.line),
      view.state.doc.lines
    );
    const lineInfo = view.state.doc.line(lineNum);
    suppressScrollReportUntilRef.current = performance.now() + 260;
    view.dispatch({
      selection: EditorSelection.single(lineInfo.from, lineInfo.to),
      effects: EditorView.scrollIntoView(lineInfo.from, { y: "center" }),
    });
    view.focus();
  }, [tab.pendingJump?.token]);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        viewRef.current?.focus();
      },

      scrollToSourceLine: (lineZeroBased: number) => {
        const view = viewRef.current;
        if (!view) return;
        const clampedLine = Math.min(
          Math.max(1, lineZeroBased + 1),
          view.state.doc.lines
        );
        const lineInfo = view.state.doc.line(clampedLine);
        const block = view.lineBlockAt(lineInfo.from);
        suppressScrollReportUntilRef.current = performance.now() + 180;
        view.scrollDOM.scrollTop = Math.max(0, block.top - 12);
      },

      jumpToLine: (lineOneBased: number) => {
        const view = viewRef.current;
        if (!view) return;
        const clamped = Math.min(Math.max(1, lineOneBased), view.state.doc.lines);
        const lineInfo = view.state.doc.line(clamped);
        suppressScrollReportUntilRef.current = performance.now() + 260;
        view.dispatch({
          selection: EditorSelection.single(lineInfo.from, lineInfo.to),
          effects: EditorView.scrollIntoView(lineInfo.from, { y: "center" }),
        });
        view.focus();
      },

      applySearch: (opts) => {
        const view = viewRef.current;
        if (!view) return { total: 0, current: 0 };

        const query = new SearchQuery({
          search: opts.query,
          replace: opts.replacement,
          caseSensitive: opts.caseSensitive,
          wholeWord: opts.wholeWord,
          regexp: opts.useRegex,
        });

        view.dispatch({ effects: setSearchQuery.of(query) });

        if (!opts.query || !query.valid) {
          return { total: 0, current: 0 };
        }

        let total = 0;
        let current = 0;
        const selFrom = view.state.selection.main.from;
        const cursor = query.getCursor(view.state.doc);
        let item = cursor.next();
        while (!item.done) {
          total += 1;
          if (current === 0 && item.value.from >= selFrom) {
            current = total;
          }
          if (total >= 5000) break;
          item = cursor.next();
        }
        if (total > 0 && current === 0) current = 1;
        return { total, current };
      },

      clearSearch: () => {
        const view = viewRef.current;
        if (!view) return;
        view.dispatch({
          effects: setSearchQuery.of(new SearchQuery({ search: "" })),
        });
      },

      findNextMatch: () => {
        const view = viewRef.current;
        if (view) findNext(view);
      },

      findPrevMatch: () => {
        const view = viewRef.current;
        if (view) findPrevious(view);
      },

      replaceCurrentMatch: () => {
        const view = viewRef.current;
        if (view) replaceNext(view);
      },

      replaceAllMatches: () => {
        const view = viewRef.current;
        if (view) replaceAll(view);
      },
    }),
    []
  );

  const handleMinimapWheel = useCallback((event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey) return;
    const view = viewRef.current;
    if (!view) return;

    const scroller = view.scrollDOM;
    const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const deltaPx = normalizeWheelDeltaPx({
      deltaY: event.deltaY,
      deltaMode: event.deltaMode,
      lineHeight: view.defaultLineHeight || 20,
      pageHeight: scroller.clientHeight || 400,
    });

    const step = computeMinimapWheelStep(
      scroller.scrollTop,
      maxScroll,
      deltaPx,
      wheelFractionRef.current
    );

    if (!step.consumed) {
      wheelFractionRef.current = 0;
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    scroller.scrollTop = step.nextScrollTop;
    const actual = scroller.scrollTop;
    wheelFractionRef.current =
      step.nextScrollTop <= 0 || step.nextScrollTop >= maxScroll
        ? 0
        : step.nextScrollTop - actual;
  }, []);

  return (
    <div className="mdr-editor-with-minimap">
      <div ref={hostRef} className="mdr-editor-host" />
      {editorVisual.minimapEnabled && (
        <CodeMinimap
          content={tab.content}
          theme={currentTheme}
          tabSize={editorVisual.indentWidth}
          scrollElement={scrollElement}
          onWheelScroll={handleMinimapWheel}
        />
      )}
    </div>
  );
});
