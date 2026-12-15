import { FileSearch, Replace, SlidersHorizontal } from "lucide-react";

export function SearchPanel() {
  return (
    <div className="mdr-panel-section">
      <span className="mdr-panel-badge">M3 规划模块</span>
      <p className="mdr-panel-hint">
        全局搜索与替换由 Rust 侧 <code>ignore + grep-searcher</code> 驱动，自动遵循 <code>.gitignore</code> 规则并支持跨工作区批量替换。
      </p>
      <ul className="mdr-panel-list">
        <li>
          <FileSearch size={14} />
          <span>按文件分组的上下文高亮检索</span>
        </li>
        <li>
          <SlidersHorizontal size={14} />
          <span>大小写敏感 / 全词匹配 / 正则表达式</span>
        </li>
        <li>
          <Replace size={14} />
          <span>按文件或全局安全替换（同步内存缓冲）</span>
        </li>
      </ul>
    </div>
  );
}
