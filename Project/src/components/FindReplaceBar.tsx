import { useEffect, useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  CaseSensitive,
  Regex,
  Replace,
  ReplaceAll,
  WholeWord,
  X,
} from "lucide-react";

export interface FindReplaceState {
  open: boolean;
  showReplace: boolean;
  query: string;
  replacement: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  useRegex: boolean;
}

interface FindReplaceBarProps {
  state: FindReplaceState;
  canReplace: boolean;
  matchCurrent: number;
  matchTotal: number;
  error: string | null;
  onChange: (patch: Partial<FindReplaceState>) => void;
  onFindNext: () => void;
  onFindPrev: () => void;
  onReplaceOne: () => void;
  onReplaceAll: () => void;
  onSwitchToSplitForReplace: () => void;
  onClose: () => void;
}

export function FindReplaceBar({
  state,
  canReplace,
  matchCurrent,
  matchTotal,
  error,
  onChange,
  onFindNext,
  onFindPrev,
  onReplaceOne,
  onReplaceAll,
  onSwitchToSplitForReplace,
  onClose,
}: FindReplaceBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (state.open) {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [state.open, state.showReplace]);

  if (!state.open) return null;

  return (
    <div
      className="mdr-findbar"
      role="search"
      aria-label="文档内查找与替换"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <div className="mdr-findbar-row">
        <input
          ref={inputRef}
          type="text"
          className="mdr-findbar-input"
          placeholder="在当前文档中查找..."
          value={state.query}
          onChange={(e) => onChange({ query: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (e.shiftKey) onFindPrev();
              else onFindNext();
            }
          }}
        />

        <div className="mdr-findbar-toggles">
          <button
            type="button"
            className={`mdr-toggle-btn ${state.caseSensitive ? "is-active" : ""}`}
            title="区分大小写"
            aria-pressed={state.caseSensitive}
            onClick={() => onChange({ caseSensitive: !state.caseSensitive })}
          >
            <CaseSensitive size={14} />
          </button>
          <button
            type="button"
            className={`mdr-toggle-btn ${state.wholeWord ? "is-active" : ""}`}
            title="全词匹配"
            aria-pressed={state.wholeWord}
            onClick={() => onChange({ wholeWord: !state.wholeWord })}
          >
            <WholeWord size={14} />
          </button>
          <button
            type="button"
            className={`mdr-toggle-btn ${state.useRegex ? "is-active" : ""}`}
            title="使用正则表达式"
            aria-pressed={state.useRegex}
            onClick={() => onChange({ useRegex: !state.useRegex })}
          >
            <Regex size={14} />
          </button>
        </div>

        <span className="mdr-findbar-count">
          {error
            ? "语法错"
            : state.query
              ? matchTotal > 0
                ? `${matchCurrent}/${matchTotal}`
                : "无结果"
              : ""}
        </span>

        <button
          type="button"
          className="mdr-mini-btn"
          title="上一个 (Shift+Enter)"
          onClick={onFindPrev}
          disabled={matchTotal === 0}
        >
          <ArrowUp size={14} />
        </button>
        <button
          type="button"
          className="mdr-mini-btn"
          title="下一个 (Enter)"
          onClick={onFindNext}
          disabled={matchTotal === 0}
        >
          <ArrowDown size={14} />
        </button>
        <button
          type="button"
          className={`mdr-toggle-btn ${state.showReplace ? "is-active" : ""}`}
          title="展开/收起替换 (Ctrl+H)"
          onClick={() => onChange({ showReplace: !state.showReplace })}
        >
          <Replace size={14} />
        </button>
        <button
          type="button"
          className="mdr-mini-btn"
          title="关闭 (Esc)"
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </div>

      {state.showReplace && (
        <div className="mdr-findbar-row">
          {canReplace ? (
            <>
              <input
                type="text"
                className="mdr-findbar-input"
                placeholder="替换为..."
                value={state.replacement}
                onChange={(e) => onChange({ replacement: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onReplaceOne();
                  }
                }}
              />
              <button
                type="button"
                className="mdr-btn-secondary mdr-btn-compact"
                title="替换当前匹配"
                disabled={matchTotal === 0}
                onClick={onReplaceOne}
              >
                <Replace size={13} />
                <span>替换</span>
              </button>
              <button
                type="button"
                className="mdr-btn-secondary mdr-btn-compact"
                title="替换全部匹配"
                disabled={matchTotal === 0}
                onClick={onReplaceAll}
              >
                <ReplaceAll size={13} />
                <span>全部</span>
              </button>
            </>
          ) : (
            <div className="mdr-findbar-readonly-hint">
              <span>当前处于纯阅读模式，切换至分屏编辑后可执行替换。</span>
              <button
                type="button"
                className="mdr-btn-primary mdr-btn-compact"
                onClick={onSwitchToSplitForReplace}
              >
                切至分屏编辑
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
