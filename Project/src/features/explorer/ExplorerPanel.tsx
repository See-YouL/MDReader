import { FileText, FolderOpen, ListTree } from "lucide-react";

export function ExplorerPanel() {
  return (
    <div className="mdr-panel-section">
      <span className="mdr-panel-badge">M1 规划模块</span>
      <p className="mdr-panel-hint">
        资源管理器将支持打开本地工作区目录、浏览 Markdown 文档树、文件增删改查以及底部实时文档大纲（Outline / TOC）。
      </p>
      <ul className="mdr-panel-list">
        <li>
          <FolderOpen size={14} />
          <span>工作区目录树（支持 `.md` 优先展示）</span>
        </li>
        <li>
          <FileText size={14} />
          <span>已打开文档列表（多标签同步）</span>
        </li>
        <li>
          <ListTree size={14} />
          <span>大纲 Outline（标题跳转与滚动联动）</span>
        </li>
      </ul>
    </div>
  );
}
