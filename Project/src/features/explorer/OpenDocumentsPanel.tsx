import { type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  FolderKanban,
  X,
} from "lucide-react";
import { useI18n } from "../../core/i18n";
import { getGroupColorHex } from "../../core/tabs/groupColorAllocator";
import { useSettingsStore } from "../../stores/settingsStore";
import {
  getTabDisplayTitle,
  type TabItem,
  useTabStore,
} from "../../stores/tabStore";

interface OpenDocumentsPanelProps {
  onRequestCloseTab: (tab: TabItem) => void;
}

export function OpenDocumentsPanel({
  onRequestCloseTab,
}: OpenDocumentsPanelProps) {
  const { locale, messages } = useI18n();
  const {
    tabs,
    groups,
    activeTabId,
    setActiveTab,
    toggleGroupCollapsed,
    autoGroupTabsByProject,
  } = useTabStore();
  const appearance = useSettingsStore((s) => s.appliedTheme.appearance);

  const renderEditorRow = (tab: TabItem, indentPx: number) => {
    const displayTitle = getTabDisplayTitle(tab);
    const tooltip = tab.customTitle
      ? `${displayTitle}（${locale === "en-US" ? "Original" : "原文件名"}：${tab.title}）${
          tab.filePath ? `\n${tab.filePath}` : ""
        }`
      : tab.filePath ?? tab.title;

    return (
      <div
        key={tab.id}
        className={`mdr-tree-row ${tab.id === activeTabId ? "is-selected" : ""}`}
        style={{ paddingLeft: `${indentPx}px` }}
        title={tooltip}
        onClick={() => setActiveTab(tab.id)}
      >
        <FileText size={13} className="mdr-tree-icon" />
        <span
          className={`mdr-tree-label ${
            tab.customTitle ? "is-custom-title" : ""
          }`}
        >
          {displayTitle}
        </span>
        {tab.isDirty && <span className="mdr-tab-dirty">●</span>}
        <button
          type="button"
          className="mdr-row-close-btn"
          title={messages.common.close}
          aria-label={`${messages.common.close} ${displayTitle}`}
          onClick={(e) => {
            e.stopPropagation();
            onRequestCloseTab(tab);
          }}
        >
          <X size={12} />
        </button>
      </div>
    );
  };

  const renderList = () => {
    if (tabs.length === 0) {
      return (
        <p className="mdr-empty-note">
          {locale === "en-US" ? "No open documents" : "暂无已打开文档"}
        </p>
      );
    }

    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const renderedGroups = new Set<string>();
    const nodes: ReactNode[] = [];

    for (const tab of tabs) {
      const grp = tab.groupId ? groupMap.get(tab.groupId) : undefined;
      if (grp) {
        if (renderedGroups.has(grp.id)) continue;
        renderedGroups.add(grp.id);
        const members = tabs.filter((t) => t.groupId === grp.id);
        const colorHex = getGroupColorHex(grp.color, appearance);
        const hasDirty = members.some((t) => t.isDirty);
        nodes.push(
          <div key={`grp-${grp.id}`} className="mdr-explorer-tab-group">
            <div
              className="mdr-tree-row mdr-explorer-group-row"
              style={{ paddingLeft: "8px" }}
              title={
                grp.projectRoot
                  ? `${grp.name}\n${grp.projectRoot}`
                  : grp.name
              }
              onClick={() => toggleGroupCollapsed(grp.id)}
            >
              <span className="mdr-tree-chevron">
                {grp.collapsed ? (
                  <ChevronRight size={12} />
                ) : (
                  <ChevronDown size={12} />
                )}
              </span>
              <span
                className="mdr-group-dot"
                style={{ backgroundColor: colorHex }}
              />
              <span className="mdr-tree-label mdr-explorer-group-name">
                {grp.name}
              </span>
              <span className="mdr-group-count">{members.length}</span>
              {grp.collapsed && hasDirty && (
                <span className="mdr-tab-dirty">●</span>
              )}
            </div>
            {!grp.collapsed && members.map((m) => renderEditorRow(m, 24))}
          </div>
        );
      } else {
        nodes.push(renderEditorRow(tab, 10));
      }
    }
    return nodes;
  };

  return (
    <div className="mdr-standalone-panel">
      <div className="mdr-standalone-panel-bar">
        <span className="mdr-standalone-panel-count">
          {messages.explorer.openEditors} ({tabs.length})
        </span>
        {tabs.length > 0 && (
          <button
            type="button"
            className="mdr-mini-btn"
            title={
              locale === "en-US"
                ? "Auto-group ungrouped tabs by project"
                : "一键按工程目录分组（仅未分组标签）"
            }
            onClick={() => void autoGroupTabsByProject("ungrouped-only")}
          >
            <FolderKanban size={13} />
          </button>
        )}
      </div>
      <div className="mdr-standalone-panel-body">{renderList()}</div>
    </div>
  );
}
