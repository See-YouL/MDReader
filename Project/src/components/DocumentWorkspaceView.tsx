import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Code2,
  Columns2,
  FileDown,
  FoldHorizontal,
  RefreshCw,
  UnfoldHorizontal,
} from "lucide-react";
import { useI18n } from "../core/i18n";
import { broadcastPrefsChanged } from "../core/platform/ipc";
import { useSettingsStore } from "../stores/settingsStore";
import type { DocumentViewMode, TabItem } from "../stores/tabStore";
import {
  FindReplaceBar,
  type FindReplaceState,
} from "./FindReplaceBar";
import {
  MarkdownEditorPane,
  type MarkdownEditorHandle,
} from "./MarkdownEditorPane";
import {
  MarkdownReaderView,
  type MarkdownReaderHandle,
} from "./MarkdownReaderView";
import { PdfExportModal } from "./PdfExportModal";

export const OPEN_DOC_FIND_EVENT = "mdreader:open-doc-find";
export const OPEN_DOC_PDF_EXPORT_EVENT = "mdreader:open-doc-pdf-export";

interface DocumentWorkspaceViewProps {
  tab: TabItem;
  onSetViewMode: (tabId: string, mode: DocumentViewMode) => void;
  onContentChange: (tabId: string, content: string) => void;
  onSyncPreview: (tabId: string, content: string) => void;
  onSave: (tabId: string) => Promise<boolean>;
  onSaveAs: (tabId: string) => Promise<boolean>;
  onReloadFromDisk: (tabId: string) => Promise<void>;
  onDismissConflict: (tabId: string) => void;
  onUpdateScroll: (
    tabId: string,
    scrollTop: number,
    activeHeadingId: string | null
  ) => void;
  onOpenRelativeMarkdown: (resolvedPath: string) => void;
}

export function DocumentWorkspaceView({
  tab,
  onSetViewMode,
  onContentChange,
  onSyncPreview,
  onReloadFromDisk,
  onDismissConflict,
  onUpdateScroll,
  onOpenRelativeMarkdown,
}: DocumentWorkspaceViewProps) {
  const editorRef = useRef<MarkdownEditorHandle | null>(null);
  const readerRef = useRef<MarkdownReaderHandle | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  const [splitRatio, setSplitRatio] = useState(0.5);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const { messages, format } = useI18n();
  const readerWidthMode = useSettingsStore((s) => s.readerWidthMode);
  const toggleReaderWidthMode = useSettingsStore((s) => s.toggleReaderWidthMode);

  const [findState, setFindState] = useState<FindReplaceState>({
    open: false,
    showReplace: false,
    query: "",
    replacement: "",
    caseSensitive: false,
    wholeWord: false,
    useRegex: false,
  });
  const [matchCurrent, setMatchCurrent] = useState(0);
  const [matchTotal, setMatchTotal] = useState(0);
  const [findError, setFindError] = useState<string | null>(null);
  const readMatchIndexRef = useRef(0);

  // Listen for Ctrl+F / Ctrl+H event from WorkbenchShell
  useEffect(() => {
    const onOpenFind = (event: Event) => {
      const detail = (event as CustomEvent<{ replace: boolean }>).detail;
      setFindState((prev) => ({
        ...prev,
        open: true,
        showReplace: detail?.replace ?? prev.showReplace,
      }));
    };
    window.addEventListener(OPEN_DOC_FIND_EVENT, onOpenFind);
    const onOpenPdfExport = () => {
      setPdfModalOpen(true);
    };
    window.addEventListener(OPEN_DOC_PDF_EXPORT_EVENT, onOpenPdfExport);
    return () => {
      window.removeEventListener(OPEN_DOC_FIND_EVENT, onOpenFind);
      window.removeEventListener(OPEN_DOC_PDF_EXPORT_EVENT, onOpenPdfExport);
    };
  }, []);

  // Debounced preview render on live typing
  const handleEditorContentChange = useCallback(
    (nextContent: string) => {
      onContentChange(tab.id, nextContent);
      if (tab.viewMode === "split") {
        if (previewTimerRef.current !== null) {
          window.clearTimeout(previewTimerRef.current);
        }
        previewTimerRef.current = window.setTimeout(() => {
          previewTimerRef.current = null;
          onSyncPreview(tab.id, nextContent);
        }, 180);
      }
    },
    [onContentChange, onSyncPreview, tab.id, tab.viewMode]
  );

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, [tab.id]);

  // Split divider drag handling
  useEffect(() => {
    if (!draggingSplit) return;
    const onMove = (e: MouseEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = (e.clientX - rect.left) / rect.width;
      setSplitRatio(Math.min(0.75, Math.max(0.25, ratio)));
    };
    const onUp = () => setDraggingSplit(false);

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [draggingSplit]);

  // Apply search query to CodeMirror (in split/source) or DOM marks (in read mode)
  const syncFindMatches = useCallback(
    (targetReadIndex = 0) => {
      if (!findState.open) {
        editorRef.current?.clearSearch();
        readerRef.current?.clearReadHighlights();
        setMatchCurrent(0);
        setMatchTotal(0);
        setFindError(null);
        return;
      }

      if (tab.viewMode === "read") {
        const res = readerRef.current?.highlightReadMatches(
          findState.query,
          {
            caseSensitive: findState.caseSensitive,
            wholeWord: findState.wholeWord,
            useRegex: findState.useRegex,
          },
          targetReadIndex
        );
        if (res) {
          setFindError(res.error);
          setMatchTotal(res.total);
          if (res.total > 0) {
            const normalized =
              ((targetReadIndex % res.total) + res.total) % res.total;
            readMatchIndexRef.current = normalized;
            setMatchCurrent(normalized + 1);
          } else {
            readMatchIndexRef.current = 0;
            setMatchCurrent(0);
          }
        }
      } else {
        readerRef.current?.clearReadHighlights();
        const res = editorRef.current?.applySearch({
          query: findState.query,
          replacement: findState.replacement,
          caseSensitive: findState.caseSensitive,
          wholeWord: findState.wholeWord,
          useRegex: findState.useRegex,
        });
        setFindError(null);
        if (res) {
          setMatchTotal(res.total);
          setMatchCurrent(res.current);
        }
      }
    },
    [findState, tab.viewMode]
  );

  useEffect(() => {
    syncFindMatches(0);
  }, [
    findState.open,
    findState.query,
    findState.replacement,
    findState.caseSensitive,
    findState.wholeWord,
    findState.useRegex,
    tab.id,
    tab.viewMode,
    tab.html,
    syncFindMatches,
  ]);

  const handleFindNext = () => {
    if (tab.viewMode === "read") {
      syncFindMatches(readMatchIndexRef.current + 1);
    } else {
      editorRef.current?.findNextMatch();
      syncFindMatches();
    }
  };

  const handleFindPrev = () => {
    if (tab.viewMode === "read") {
      syncFindMatches(readMatchIndexRef.current - 1);
    } else {
      editorRef.current?.findPrevMatch();
      syncFindMatches();
    }
  };

  const handleReplaceOne = () => {
    if (tab.viewMode === "read") return;
    editorRef.current?.replaceCurrentMatch();
    syncFindMatches();
  };

  const handleReplaceAll = () => {
    if (tab.viewMode === "read") return;
    editorRef.current?.replaceAllMatches();
    syncFindMatches();
  };

  const handleCloseFind = () => {
    setFindState((prev) => ({ ...prev, open: false }));
    editorRef.current?.clearSearch();
    readerRef.current?.clearReadHighlights();
  };

  const handleEditorTopLine = useCallback((line: number) => {
    readerRef.current?.scrollToSourceLine(line);
  }, []);

  const handlePreviewTopLine = useCallback((line: number) => {
    editorRef.current?.scrollToSourceLine(line);
  }, []);

  const handleToggleReaderWidth = useCallback(() => {
    readerRef.current?.captureReadingAnchor();
    toggleReaderWidthMode();
    void broadcastPrefsChanged();
  }, [toggleReaderWidthMode]);

  const lineCount = tab.content.split(/\r?\n/).length;
  const isFullWidth = readerWidthMode === "full";

  return (
    <div className={`mdr-doc-workspace ${draggingSplit ? "is-resizing" : ""}`}>
      {/* Document Mode & Action Toolbar */}
      <div className="mdr-doc-toolbar">
        <div className="mdr-doc-toolbar-left">
          <div className="mdr-segmented" role="group" aria-label="视图模式">
            <button
              type="button"
              className={`mdr-seg-btn ${tab.viewMode === "read" ? "is-active" : ""}`}
              title={`${messages.document.read} (Ctrl+E)`}
              onClick={() => onSetViewMode(tab.id, "read")}
            >
              <BookOpen size={13} />
              <span>{messages.document.read}</span>
            </button>
            <button
              type="button"
              className={`mdr-seg-btn ${tab.viewMode === "split" ? "is-active" : ""}`}
              title={`${messages.document.split} (Ctrl+E)`}
              onClick={() => onSetViewMode(tab.id, "split")}
            >
              <Columns2 size={13} />
              <span>{messages.document.split}</span>
            </button>
            <button
              type="button"
              className={`mdr-seg-btn ${tab.viewMode === "source" ? "is-active" : ""}`}
              title={messages.document.source}
              onClick={() => onSetViewMode(tab.id, "source")}
            >
              <Code2 size={13} />
              <span>{messages.document.source}</span>
            </button>
          </div>

          <span
            className="mdr-doc-meta"
            title={tab.filePath ?? messages.common.untitled}
          >
            {tab.filePath ?? messages.document.unsavedDoc} ·{" "}
            {format(messages.document.lines, { count: lineCount })}
          </span>
        </div>

        <div className="mdr-doc-toolbar-right">
          {tab.viewMode === "read" && (
            <button
              type="button"
              className={`mdr-toolbar-btn ${isFullWidth ? "is-active" : ""}`}
              aria-pressed={isFullWidth}
              aria-label={
                isFullWidth
                  ? messages.document.switchToCenteredWidth
                  : messages.document.switchToFullWidth
              }
              title={
                isFullWidth
                  ? messages.document.switchToCenteredWidth
                  : messages.document.switchToFullWidth
              }
              onClick={handleToggleReaderWidth}
            >
              {isFullWidth ? (
                <FoldHorizontal size={13} />
              ) : (
                <UnfoldHorizontal size={13} />
              )}
              <span>
                {isFullWidth
                  ? messages.document.centeredWidth
                  : messages.document.fullWidth}
              </span>
            </button>
          )}
          <button
            type="button"
            className="mdr-toolbar-btn"
            title={messages.document.exportPdf}
            onClick={() => setPdfModalOpen(true)}
          >
            <FileDown size={13} />
            <span>{messages.document.exportPdf}</span>
          </button>
        </div>
      </div>

      {/* External Disk Change Conflict Banner */}
      {tab.externalConflict && (
        <div className="mdr-conflict-banner" role="alert">
          <div className="mdr-conflict-msg">
            <AlertCircle size={15} />
            <span>
              文件已在外部被修改，当前标签存在未保存更改。请选择保留当前编辑或从磁盘重新加载：
            </span>
          </div>
          <div className="mdr-conflict-actions">
            <button
              type="button"
              className="mdr-btn-primary mdr-btn-compact"
              onClick={() => void onReloadFromDisk(tab.id)}
            >
              <RefreshCw size={12} />
              <span>重新加载</span>
            </button>
            <button
              type="button"
              className="mdr-btn-secondary mdr-btn-compact"
              onClick={() => onDismissConflict(tab.id)}
            >
              保留当前编辑
            </button>
          </div>
        </div>
      )}

      {/* Main Pane Area + Floating Find/Replace Bar */}
      <div
        ref={splitContainerRef}
        className="mdr-doc-panes"
        data-zoom-scope="document"
      >
        <FindReplaceBar
          state={findState}
          canReplace={tab.viewMode !== "read"}
          matchCurrent={matchCurrent}
          matchTotal={matchTotal}
          error={findError}
          onChange={(patch) => setFindState((prev) => ({ ...prev, ...patch }))}
          onFindNext={handleFindNext}
          onFindPrev={handleFindPrev}
          onReplaceOne={handleReplaceOne}
          onReplaceAll={handleReplaceAll}
          onSwitchToSplitForReplace={() => {
            onSetViewMode(tab.id, "split");
            setFindState((prev) => ({ ...prev, open: true, showReplace: true }));
          }}
          onClose={handleCloseFind}
        />

        {tab.viewMode === "read" && (
          <MarkdownReaderView
            ref={readerRef}
            tab={tab}
            showBreadcrumb={false}
            widthMode={readerWidthMode}
            onUpdateScroll={onUpdateScroll}
            onOpenRelativeMarkdown={onOpenRelativeMarkdown}
          />
        )}

        {tab.viewMode === "source" && (
          <div className="mdr-pane-full">
            <MarkdownEditorPane
              ref={editorRef}
              tab={tab}
              onContentChange={handleEditorContentChange}
            />
          </div>
        )}

        {tab.viewMode === "split" && (
          <>
            <div
              className="mdr-split-pane"
              style={{ width: `${splitRatio * 100}%` }}
            >
              <MarkdownEditorPane
                ref={editorRef}
                tab={tab}
                onContentChange={handleEditorContentChange}
                onTopLineChange={handleEditorTopLine}
              />
            </div>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="调整分屏比例"
              className={`mdr-sash mdr-split-sash ${draggingSplit ? "is-dragging" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                setDraggingSplit(true);
              }}
            />
            <div
              className="mdr-split-pane"
              style={{ width: `${(1 - splitRatio) * 100}%` }}
            >
              <MarkdownReaderView
                ref={readerRef}
                tab={tab}
                showBreadcrumb={false}
                onUpdateScroll={onUpdateScroll}
                onPreviewTopLineChange={handlePreviewTopLine}
                onOpenRelativeMarkdown={onOpenRelativeMarkdown}
              />
            </div>
          </>
        )}
      </div>

      <PdfExportModal
        open={pdfModalOpen}
        documentTitle={tab.title}
        onBeforeExportPrepare={async () => {
          onSyncPreview(tab.id, tab.content);
          const prevMode = tab.viewMode;
          if (prevMode === "source") {
            onSetViewMode(tab.id, "read");
            await new Promise((r) => window.setTimeout(r, 120));
            return () => onSetViewMode(tab.id, prevMode);
          }
          return () => {};
        }}
        onClose={() => setPdfModalOpen(false)}
      />
    </div>
  );
}
