import { GitBranch, GitCommitHorizontal, GitCompare } from "lucide-react";

export function GitPanel() {
  return (
    <div className="mdr-panel-section">
      <span className="mdr-panel-badge">M4 规划模块</span>
      <p className="mdr-panel-hint">
        Git 版本管理通过 Rust 安全封装本机 <code>git</code> CLI，自动复用现有 SSH 密钥与凭据配置。
      </p>
      <ul className="mdr-panel-list">
        <li>
          <GitCompare size={14} />
          <span>Staged / Changes / Untracked 分组与 Diff 对比</span>
        </li>
        <li>
          <GitCommitHorizontal size={14} />
          <span>暂存、取消暂存、放弃更改与 Commit 提交</span>
        </li>
        <li>
          <GitBranch size={14} />
          <span>分支切换、Pull / Push 与提交历史</span>
        </li>
      </ul>
    </div>
  );
}
