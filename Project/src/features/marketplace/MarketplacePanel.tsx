import { Download, Palette, Puzzle } from "lucide-react";

export function MarketplacePanel() {
  return (
    <div className="mdr-panel-section">
      <span className="mdr-panel-badge">M5 规划模块</span>
      <p className="mdr-panel-hint">
        插件市场支持从 Open VSX Registry 在线安装兼容 VS Code 的 <code>.vsix</code> 配色主题与 Markdown 样式，并支持本地离线导入。
      </p>
      <ul className="mdr-panel-list">
        <li>
          <Palette size={14} />
          <span>VS Code .vsix 主题原生适配（驱动界面与 Shiki）</span>
        </li>
        <li>
          <Download size={14} />
          <span>Open VSX 在线检索与本地 .vsix / .zip 拖入安装</span>
        </li>
        <li>
          <Puzzle size={14} />
          <span>MDReader 轻量原生 Markdown 功能扩展 API</span>
        </li>
      </ul>
    </div>
  );
}
