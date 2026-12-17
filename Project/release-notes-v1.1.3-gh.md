## 中文

- **按工作区一键折叠目录树**：资源管理器多根目录列表中，每个工作区根目录行右侧新增独立的「折叠此工作区 / 展开此工作区」按钮（悬停根目录行或键盘聚焦时显现）。点击后只收起该根目录及其全部子孙目录，其他工作区、已打开文档、大纲与当前选中项均不受影响；再次点击仅恢复「根目录 + 一级子目录」，深层目录保持折叠，避免一次展开整个大仓库。
- **纯逻辑前缀匹配，边界不串扰**：新增 `core/layout/treeCollapse.ts`，比较前统一大小写与路径分隔符并追加分隔符，`Docs` 与 `DocsArchive`、`A/src` 与 `A/lib/src` 等相近路径互不影响；目录缓存与选中项在折叠后保留，重新展开无需重复读盘。
- **顶部栏「全部折叠」语义保留**：面板顶部栏仍是同时收起所有已挂载工作区，并补充了作用范围提示，与每个工作区的独立折叠入口区分清楚。
- **键盘与无障碍**：新按钮支持 `Tab` 聚焦、`Enter` / `Space` 触发，带包含目录名的 `aria-label` 与实时 `aria-expanded`，焦点环与既有迷你按钮一致；折叠后若选中项位于被折叠的子树内，视图回滚到该根目录行而不是跳到面板顶部；明暗主题与 WCAG 高对比主题下均使用主题前景色。
- **双语更新说明与实机演示**：新增中英文 v1.1.3 更新说明并内嵌候选版实机演示，中英文 README 同步补充按工作区折叠说明；设置页「关于与更新」可随时回看 v1.1.0–v1.1.3 各版本说明。

## English

- **One-click per-workspace directory folding**: Every root row in the Explorer multi-root list now has its own **Collapse This Workspace / Expand This Workspace** button, revealed when you hover the root row or focus it with the keyboard. Clicking folds only that root and all of its descendants — other workspaces, open documents, the outline and the current selection stay untouched. Clicking again restores just the root plus its first-level subfolders, leaving deeper folders folded so a large repository never opens all at once.
- **Prefix matching in pure logic, no cross-talk**: A new `core/layout/treeCollapse.ts` normalizes letter case and separators and appends a separator before comparing, so `Docs` vs `DocsArchive` and `A/src` vs `A/lib/src` never affect each other. Directory caches and the selection survive a fold, so re-expanding needs no extra disk reads.
- **Toolbar "Collapse all" keeps its meaning**: The panel toolbar still folds every mounted workspace at once, now with a tooltip that spells out its scope next to the per-workspace control.
- **Keyboard and accessibility**: The new button is reachable with `Tab`, activates with `Enter` / `Space`, carries an `aria-label` containing the root name plus a live `aria-expanded` state, and uses the same focus ring as the existing mini buttons. If the selection sits inside the folded subtree, the view scrolls back to that root row instead of jumping to the panel top. Colors follow the theme across dark, light and WCAG high-contrast.
- **Bilingual notes and real-app demos**: Added v1.1.3 notes in Chinese and English with bundled real-app recordings, and updated both READMEs with the per-workspace folding feature. The in-app **About & Updates** section can reopen the v1.1.0–v1.1.3 notes at any time.

**Windows x64** · 升级请沿用原安装格式。For upgrades, use the same installer format as before (EXE or MSI).