import { useMemo } from "react";
import { ListTree } from "lucide-react";
import { SCROLL_TO_HEADING_EVENT } from "../../components/MarkdownReaderView";
import { useI18n } from "../../core/i18n";
import { useTabStore } from "../../stores/tabStore";

export function OutlinePanel() {
  const { locale, messages } = useI18n();
  const { tabs, activeTabId } = useTabStore();

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? null,
    [tabs, activeTabId]
  );

  const minTocLevel = useMemo(() => {
    if (!activeTab || activeTab.toc.length === 0) return 1;
    return Math.min(...activeTab.toc.map((item) => item.level));
  }, [activeTab]);

  const jumpToHeading = (headingId: string) => {
    if (!activeTab) return;
    window.dispatchEvent(
      new CustomEvent(SCROLL_TO_HEADING_EVENT, {
        detail: { tabId: activeTab.id, headingId },
      })
    );
  };

  return (
    <div className="mdr-standalone-panel">
      <div className="mdr-standalone-panel-bar">
        <span className="mdr-standalone-panel-count">
          <ListTree size={12} />
          <span>{messages.explorer.outline}</span>
        </span>
        {activeTab?.kind === "markdown" && activeTab.toc.length > 0 && (
          <span className="mdr-group-count">{activeTab.toc.length}</span>
        )}
      </div>
      <div className="mdr-standalone-panel-body">
        {!activeTab || activeTab.kind !== "markdown" ? (
          <p className="mdr-empty-note">
            {locale === "en-US"
              ? "Open a Markdown document to view its outline"
              : "打开 Markdown 文档后显示标题大纲"}
          </p>
        ) : activeTab.toc.length === 0 ? (
          <p className="mdr-empty-note">
            {locale === "en-US"
              ? "No headings in current document"
              : "当前文档暂无标题"}
          </p>
        ) : (
          activeTab.toc.map((item) => {
            const isCurrent = activeTab.activeHeadingId === item.id;
            const indent = Math.max(0, item.level - minTocLevel) * 12;
            return (
              <button
                key={item.id}
                type="button"
                className={`mdr-outline-item ${isCurrent ? "is-active" : ""}`}
                style={{ paddingLeft: `${10 + indent}px` }}
                title={item.text}
                onClick={() => jumpToHeading(item.id)}
              >
                <span className="mdr-outline-level">H{item.level}</span>
                <span className="mdr-tree-label">{item.text}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
