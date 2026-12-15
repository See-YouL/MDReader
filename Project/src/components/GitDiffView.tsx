import { useEffect, useRef, useState } from "react";
import { markdown } from "@codemirror/lang-markdown";
import { MergeView, unifiedMergeView } from "@codemirror/merge";
import { EditorState } from "@codemirror/state";
import { EditorView, lineNumbers } from "@codemirror/view";
import { Columns2, FileText, GitCompare, Rows2 } from "lucide-react";
import { createCodeMirrorThemeExtension } from "../core/editor/codemirrorTheme";
import { useSettingsStore } from "../stores/settingsStore";
import type { DiffTabData } from "../stores/tabStore";

interface GitDiffViewProps {
  diffData: DiffTabData;
  contentVersion: number;
  onOpenOriginalFile: (fullPath: string) => void;
}

export function GitDiffView({
  diffData,
  contentVersion,
  onOpenOriginalFile,
}: GitDiffViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [diffMode, setDiffMode] = useState<"side-by-side" | "inline">(
    "side-by-side"
  );
  const currentTheme = useSettingsStore((s) => s.appliedTheme.theme);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = "";

    const sharedExtensions = [
      lineNumbers(),
      markdown(),
      EditorView.lineWrapping,
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
      createCodeMirrorThemeExtension(currentTheme),
    ];

    if (diffMode === "side-by-side") {
      const mergeView = new MergeView({
        parent: host,
        a: {
          doc: diffData.original,
          extensions: sharedExtensions,
        },
        b: {
          doc: diffData.modified,
          extensions: sharedExtensions,
        },
        highlightChanges: true,
        gutter: true,
      });

      return () => {
        mergeView.destroy();
      };
    }

    const unifiedView = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: diffData.modified,
        extensions: [
          ...sharedExtensions,
          unifiedMergeView({
            original: diffData.original,
            highlightChanges: true,
            gutter: true,
            mergeControls: false,
          }),
        ],
      }),
    });

    return () => {
      unifiedView.destroy();
    };
  }, [
    diffData.original,
    diffData.modified,
    diffData.relativePath,
    diffMode,
    currentTheme,
    contentVersion,
  ]);

  const fullPath = `${diffData.repoRoot}/${diffData.relativePath}`;

  return (
    <div className="mdr-diff-workspace">
      <div className="mdr-doc-toolbar">
        <div className="mdr-doc-toolbar-left">
          <GitCompare size={14} className="mdr-text-accent" />
          <span className="mdr-diff-path" title={diffData.relativePath}>
            {diffData.relativePath}
          </span>
          <span className="mdr-panel-badge">
            {diffData.originalLabel} ↔ {diffData.modifiedLabel}
          </span>
        </div>

        <div className="mdr-doc-toolbar-right">
          <div className="mdr-segmented" role="group" aria-label="Diff 模式">
            <button
              type="button"
              className={`mdr-seg-btn ${diffMode === "side-by-side" ? "is-active" : ""}`}
              onClick={() => setDiffMode("side-by-side")}
            >
              <Columns2 size={13} />
              <span>并排对比</span>
            </button>
            <button
              type="button"
              className={`mdr-seg-btn ${diffMode === "inline" ? "is-active" : ""}`}
              onClick={() => setDiffMode("inline")}
            >
              <Rows2 size={13} />
              <span>行内对比</span>
            </button>
          </div>

          <button
            type="button"
            className="mdr-toolbar-btn"
            onClick={() => onOpenOriginalFile(fullPath)}
          >
            <FileText size={13} />
            <span>打开原文件</span>
          </button>
        </div>
      </div>

      {diffMode === "side-by-side" && (
        <div className="mdr-diff-pane-headers">
          <span>{diffData.originalLabel}</span>
          <span>{diffData.modifiedLabel}</span>
        </div>
      )}

      <div ref={hostRef} className="mdr-diff-host" />
    </div>
  );
}
