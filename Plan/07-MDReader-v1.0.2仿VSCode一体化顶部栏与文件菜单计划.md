# MDReader v1.0.2 仿 VS Code 一体化顶部栏与文件菜单计划

> **目标版本**　`v1.0.2`（交互体验与桌面一体化迭代）
>
> **当前状态**　代码实现、自动化测试与 `v1.0.2` 双格式安装包构建已完成，准备发布 GitHub Release `v1.0.2`
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md) · [MDReader 标签页自定义分组与一键工程分组计划](./03-MDReader标签页自定义分组与一键工程分组计划.md) · [MDReader v1.0.1 在线检查更新计划](./06-MDReader-v1.0.1在线检查更新计划.md)

---

## 1. 背景与改造目标

目前 MDReader 桌面端（`v1.0.1`）在顶部视觉与文件操作入口上存在两处明显可优化点：

1. **顶部标题栏存在色差割裂且缺少一体化顶栏能力**：当前窗口使用 Windows 原生标题栏（`decorations: true`），受 DWM 固定明暗配色限制（深色为固定深灰 `#202020`），无法与内置主题 `WCAG Dark`（`#0d1117`）及第三方 `.vsix` 主题精准融合，顶部与左侧活动栏、标签栏之间存在明显色差断层；同时缺少类似 VS Code 顶部的文件菜单、居中工作区搜索入口、窗口置顶及布局控制能力。
2. **标签栏右上角操作按钮分散**：当前「打开本地 Markdown 文件」与「新建未命名文档」两个图标按钮位于标签栏右侧（`TabBar` 的 `.mdr-tabbar-actions` 区域），与标签分组按钮混排，占用标签栏空间且不符合桌面软件将文件操作归口于「文件」菜单的直觉习惯。

本次 `v1.0.2` 改造目标如下：

- **仿 VS Code 轻量一体化自定义顶部栏**：隐藏原生系统标题栏，采用前端无缝绘制的 35px 自定义顶部栏：
  - **左侧**：仅保留 MDReader Logo 与 **文件(F)** 下拉菜单（不加入编辑 / 查看 / 帮助菜单，保持极简聚焦）。
  - **中间**：展示当前打开文档所在的工作区名称，并支持点击或快捷键搜索文档名与工作区名。
  - **右侧**：依次提供 **新版本更新提示**（有更新时显示）、**窗口置顶（Pin）**、**切换侧边栏** 以及 Windows 11 风格 **窗口控制三键**（最小化、最大化/还原、关闭）。
- **顶部颜色统一、浑然一体**：扩展 VS Code 主题适配层支持 `titleBar.*`、`menubar.*` 与 `menu.*` 颜色 Token，使顶部栏与活动栏、标签栏在内置主题和第三方 `.vsix` 主题下均保持色彩统一、视觉连贯。
- **文件处理功能归口至「文件(F)」菜单**：将原标签栏右上角红框中的「打开 md 文档」和「新建 md 文档」按钮移除并迁入顶部栏「文件(F)」菜单，同时补全保存、另存为、重载、PDF 导出、打开工作区等完整文件处理链路。
- **完成 `v1.0.2` 版本发布**：同步升版至 `1.0.2`，完成前后端校验、Windows EXE（NSIS）与 MSI 双格式安装包构建，并发布至 GitHub Releases（可被 `v1.0.1` 在线检查更新直接检测与覆盖升级）。

---

## 2. 核心视觉与交互设计

### 2.1 一体化顶部栏三段式布局

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [Logo] 文件(F) │ ════ [ 🔍 当前文档所在工作区名 ] ════ │ [新版本] [📌] [侧边栏] ─ □ × │
├────┬───────────────────────────────────────────────────────────────────────────────────┤
│ 活 │  Tab 1  │  Tab 2  │  Tab 3                                    │ [一键工程分组 ▾] │
│ 动 │───────────────────────────────────────────────────────────────────────────────────┤
│ 栏 │                                   主文档内容区                                     │
└────┴───────────────────────────────────────────────────────────────────────────────────┘
```

| 区域 | 组成元素 | 交互与行为规范 |
| --- | --- | --- |
| **左侧区（应用标识 + 文件菜单）** | `16×16` MDReader 应用图标 + **文件(F)** 一级下拉菜单 | 保持极简，仅保留「文件(F)」菜单（不添加编辑 / 查看 / 帮助菜单）；点击或按 `Alt+F` 展开下拉菜单，支持 `ArrowUp` / `ArrowDown` / `Enter` 键盘选择，点击外部区域或按 `Esc` 关闭。 |
| **中间区（拖拽区 + 工作区展示与文档/工作区搜索）** | 贯穿空白区配置 `data-tauri-drag-region` + 居中仿 VS Code 搜索胶囊 | **默认态**：居中显示「当前打开文档所在工作区名称」（见 2.3 节解析规则），悬停提示完整工作区路径与当前文档名。<br/>**搜索态**：点击胶囊或按 `Ctrl+P` 展开轻量快速检索面板，支持按关键词模糊匹配**文档名、自定义标题、相对路径及所属工作区名**（覆盖所有已打开标签页及当前工作区内的 Markdown 文档），支持 `↑`/`↓` 切换候选、`Enter` 打开/激活目标文档、`Esc` 收起。<br/>**拖拽态**：搜索胶囊左右两侧空白区始终保留可拖拽窗口移动与双击切换最大化/还原能力。 |
| **右侧区（更新提示 + 窗口置顶 + 侧边栏 + 窗口控制三键）** | ① 新版本更新提示（按需显示）<br/>② 窗口置顶（Pin 图钉图标）<br/>③ 切换侧边栏图标<br/>④ 最小化（`─`）、最大化/还原（`□`/`❐`）、关闭（`×`） | **新版本更新提示**：消费既有 `updateStore` 状态，仅在检测到未忽略的新版本时展示带版本号/圆点的轻量徽标按钮，点击直达设置页「关于与更新」区域（无新版本时隐藏不占位）。<br/>**窗口置顶**：调用 Tauri 2 `setAlwaysOnTop`，激活态高亮显示并切换提示语（`窗口置顶` / `取消窗口置顶`）。<br/>**切换侧边栏**：联动 `sidebarVisible` 与 `Ctrl+B`，展开时高亮。<br/>**窗口控制三键**：宽 `46px` × 满高 `35px`；最小化/最大化悬停为柔和主题高亮，关闭悬停为 `#e81123` + 白色图标；关闭按钮复用既有 `onCloseRequested` 未保存文档拦截保护；实时监听 `onResized` 同步最大化/还原图标。 |

### 2.2 顶部颜色统一与主题融合策略

为实现“整个软件最上方的顶部栏颜色统一、浑然一体”，彻底消除系统原生标题栏色差：

1. **内置主题同色融合**：
   - `WCAG Dark`：`titleBar.activeBackground` 设为 `#0d1117`，与 `activityBar.background`（`#0d1117`）及 `editorGroupHeader.tabsBackground`（`#0d1117`）完全一致。
   - `WCAG Light`：`titleBar.activeBackground` 设为 `#f3f4f6`，与 `activityBar.background`（`#f3f4f6`）及 `editorGroupHeader.tabsBackground`（`#f3f4f6`）完全一致。
   - 顶部栏底边采用 1px 细腻分割线 `--mdr-ui-titlebar-border`（与工作台内部边框色统一），无任何色块断层。
2. **第三方 `.vsix` 主题智能映射**：
   - `vscodeThemeAdapter.ts` 新增 Token 映射链：
     - `--mdr-ui-titlebar-bg` ← `titleBar.activeBackground` → `activityBar.background` → `editorGroupHeader.tabsBackground`
     - `--mdr-ui-titlebar-fg` ← `titleBar.activeForeground` → `editor.foreground`
     - `--mdr-ui-titlebar-inactive-bg` ← `titleBar.inactiveBackground` → `--mdr-ui-titlebar-bg`
     - `--mdr-ui-titlebar-inactive-fg` ← `titleBar.inactiveForeground` → `--mdr-ui-fg-muted`
     - `--mdr-ui-titlebar-border` ← `titleBar.border` → `--mdr-ui-border`
     - `--mdr-ui-menubar-hover-bg` ← `menubar.selectionBackground` → `list.hoverBackground`
     - `--mdr-ui-menu-bg` / `--mdr-ui-menu-fg` / `--mdr-ui-menu-border` ← `menu.background` / `menu.foreground` / `menu.border`（缺省分别回退至 `--mdr-ui-surface` / `--mdr-ui-fg` / `--mdr-ui-border`）
3. **窗口聚焦/失焦状态感知**：
   - 监听 `getCurrentWindow().onFocusChanged`（及浏览器 `focus`/`blur`），在窗口失焦时为顶部栏切换 `.is-window-blurred` 状态类，柔和降低前景色与图标对比度。
   - 继续保留 `set_window_theme` 调用，确保 Windows 原生窗口阴影、系统右键菜单及任务栏预览与当前明暗外观一致。

### 2.3 中间工作区名称解析与快速搜索规则

1. **当前工作区名称显示优先级**：
   - 若当前活动标签是本地文档且命中当前已打开工作区根目录：显示该工作区根目录名称（如 `MDReader`）。
   - 若当前活动标签是本地文档且不属于已打开工作区（或尚未打开工作区）：优先显示其所属自动识别工程/分组的目录名（如有 `projectRoot`），否则显示该文档所在父目录名称。
   - 若当前无本地文档（如未命名文档、设置页或欢迎页）：若已打开工作区则显示当前工作区根目录名称，否则回退显示 `MDReader`。
2. **搜索数据源与匹配能力**：
   - **已打开标签页**：匹配标签显示名、原文件名、完整路径及所属工作区/分组名；点击直接 `setActiveTab(tab.id)`。
   - **当前工作区 Markdown 文档**：基于工作区目录索引收集 `.md` / `.markdown` 文件，匹配文件名、相对路径与工作区名；点击直接 `openFileTab(fullPath)`（已打开则切换聚焦）。
   - **辅助快捷项**：输入关键词时底部提供「在工作区全文中搜索 “关键词” (`Ctrl+Shift+F`)」快捷入口，无缝衔接左侧全局搜索面板。

### 2.4 文件菜单与红框按钮迁移规范

#### A. 标签栏右上角精简（红框改造）

- **移除**：从 `Project/src/components/TabBar.tsx` 右侧 `.mdr-tabbar-actions` 中移除截图红框圈出的两个按钮：
  - `打开本地 Markdown 文件 (Ctrl+O)`（`<FolderOpen />`）
  - `新建未命名文档 (Ctrl+N)`（`<FilePlus2 />`）
- **保留**：
  - 保留 `.mdr-tabbar-actions` 左侧的「一键工程分组」组合按钮（`<FolderKanban />` + 更多分组操作下拉菜单）。
  - 保留分组胶囊右键菜单中的「在此分组新建文档」（继续复用 `onCreateUntitled(groupId)`）。
  - 清理 `TabBarProps` 中不再使用的 `onOpenFileDialog` 属性。
  - 保持全局快捷键 `Ctrl+O`、`Ctrl+N` 与空标签欢迎页中的快捷操作按钮不变。

#### B. 顶部「文件(F)」菜单完整条目

| 菜单项 | 快捷键显示 | 启用条件 / 对应动作 |
| --- | --- | --- |
| 新建 Markdown 文档 | `Ctrl+N` | 始终可用 → `createUntitledTab(null)`（原红框迁入） |
| 打开 Markdown 文件… | `Ctrl+O` | 始终可用 → `handleOpenFilesDialog()`（原红框迁入） |
| 打开工作区文件夹… | — | 始终可用 → `handleOpenWorkspaceDialog()` |
| *(分割线)* | | |
| 保存 | `Ctrl+S` | 当前活动标签为 `markdown` 时启用 → `saveTab` + 刷新 Git |
| 另存为… | `Ctrl+Shift+S` | 当前活动标签为 `markdown` 时启用 → `saveTabAs` + 刷新 Git |
| 从磁盘重新加载 | — | 当前 `markdown` 标签已关联 `filePath` 时启用 → `reloadTabFromDisk` |
| *(分割线)* | | |
| 导出为 PDF… | — | 当前活动标签为 `markdown` 时启用 → 派发事件打开 `PdfExportModal` |
| 在文件资源管理器中显示 | — | 当前标签存在本地 `filePath` 时启用 → `revealInFileManager` |
| *(分割线)* | | |
| 关闭当前标签 | `Ctrl+W` | 存在活动标签时启用 → `requestCloseTab(activeTab)` |
| 关闭其他未修改标签 | — | 打开标签数 > 1 时启用 → `closeOtherTabs(activeTab.id)` |
| *(分割线)* | | |
| 退出 | `Alt+F4` | 始终可用 → 调用 `getCurrentWindow().close()`（走未保存变更拦截） |

---

## 3. 技术实现架构

```mermaid
flowchart TB
    subgraph Window["Tauri 2 无边框主窗口 (decorations: false)"]
        TB["TitleBar.tsx (35px 一体化顶部栏)<br/>[Logo · 文件(F)]  |  [工作区名 / 快速搜索]  |  [新版本 · 置顶 · 侧边栏 · 窗口三键]"]
        BODY["mdr-workbench-body"]
        SB["Bottom StatusBar"]
    end

    TB -->|"文件菜单动作 / 侧边栏切换 / 跳转更新"| WS["WorkbenchShell.tsx<br/>命令调度与事件派发"]
    TB -->|"文档/工作区搜索候选"| STORES["tabStore & workspaceStore & updateStore"]
    TB -->|"minimize / toggleMaximize / close / drag / setAlwaysOnTop"| TAPI["@tauri-apps/api/window<br/>capabilities/default.json 权限"]
    WS -->|"OPEN_DOC_PDF_EXPORT"| DOC["DocumentWorkspaceView.tsx"]
    WS -->|"移除打开/新建图标"| TAB["TabBar.tsx<br/>仅保留一键工程分组"]
    THEME["vscodeThemeAdapter.ts<br/>titleBar.* / menubar.* / menu.*"] -->|"CSS Variables 同色融合"| TB
```

### 3.1 后端与窗口配置改动（Tauri / `Project/src-tauri/`）

1. **`Project/src-tauri/tauri.conf.json`**
   - 在 `app.windows[0]` 中新增 `"decorations": false` 与 `"shadow": true`，保留 `"resizable": true`、`"center": true`、`"minWidth": 800`、`"minHeight": 560`。
2. **`Project/src-tauri/capabilities/default.json`**
   - 补充自定义顶部栏所需的最小窗口权限集合：
     - `"core:window:allow-start-dragging"`
     - `"core:window:allow-minimize"`
     - `"core:window:allow-toggle-maximize"`
     - `"core:window:allow-is-maximized"`
     - `"core:window:allow-set-always-on-top"`
     - `"core:window:allow-is-always-on-top"`
   - （`core:window:allow-close`、`core:window:allow-destroy`、`core:window:allow-set-theme` 等已存在，保持不变。）
3. **工作区 Markdown 文件轻量索引（如需递归检索）**
   - 若前端目录树仅展开了部分子目录，可在 `Project/src-tauri/src/commands/fs.rs` 复核或新增轻量只读命令（基于 `ignore::WalkBuilder` 跳过 `.git`/`node_modules`/`target`），快速列出工作区内的 `.md` / `.markdown` 路径列表供顶部搜索框即时过滤。
4. **Windows 无边框缩放与最大化行为验证**
   - 在 Tauri 2 Windows 环境下验证 `decorations: false` + `resizable: true` + `shadow: true` 的窗口四周拖拽缩放、Windows 11 贴靠快捷键（`Win+←/→/↑`）及最大化不遮挡任务栏的表现；如发现边缘热区或最大化边界问题，在 `src-tauri/src/commands/window.rs` 中补充兼容处理。

### 3.2 前端改动（React + TypeScript / `Project/src/`）

1. **新增 `Project/src/components/TitleBar.tsx`**
   - **左侧**：渲染 `16×16` 应用 Logo + 单个「文件(F)」下拉菜单组件（支持键盘方向键、回车、`Esc` 与外部点击关闭）。
   - **中间**：实现居中工作区名称显示与快速搜索浮层（`Ctrl+P` 或点击触发）：
     - 自动计算当前活动文档所属工作区/工程目录名称；
     - 过滤已打开标签与当前工作区 Markdown 文件（支持匹配文档名、路径、工作区名），高亮匹配片段并支持键盘上下选中回车打开；
     - 两侧留白区域绑定 `data-tauri-drag-region` 及空白处双击切换最大化/还原。
   - **右侧**：
     - **新版本更新提示按钮**：读取 `useUpdateStore` 与 `useSettingsStore.ignoredUpdateVersion`，有未忽略新版本时展示轻量徽标（如 `v1.0.x 可用` 或精致更新图标），点击打开设置页并滚动到 `#mdr-updates`；
     - **窗口置顶按钮**：调用 `appWindow.setAlwaysOnTop(!isPinned)`，同步本地状态与激活高亮；
     - **侧边栏切换按钮**：调用 `toggleSidebar()` 并随 `sidebarVisible` 切换激活态；
     - **窗口控制三键**：同步 `isMaximized` 与 `onResized`、`onFocusChanged` 状态（非 Tauri 浏览器预览下优雅降级）。
2. **改造 `Project/src/components/TabBar.tsx`**
   - 删除 `.mdr-tabbar-actions` 末尾的「打开本地 Markdown 文件」和「新建未命名文档」两个按钮（原第 629–646 行）以及未使用的 `FolderOpen`、`FilePlus2` 图标导入和 `onOpenFileDialog` Prop。
   - 保留 `.mdr-tabbar-actions` 中的一键工程分组按钮及其下拉菜单。
3. **改造 `Project/src/components/DocumentWorkspaceView.tsx`**
   - 导出并监听自定义事件 `OPEN_DOC_PDF_EXPORT_EVENT = "mdreader:open-doc-pdf-export"`，使顶部栏「文件 → 导出为 PDF…」可直接打开当前 Markdown 文档的 `PdfExportModal`。
4. **改造 `Project/src/app/WorkbenchShell.tsx`**
   - 在 `.mdr-workbench` 最顶部、`.mdr-workbench-body` 之前挂载 `<TitleBar ... />`。
   - 新增全局快捷键 `Ctrl+P` 唤起顶部中间搜索框，以及 `Alt+F` 唤起「文件(F)」菜单。
   - 移除向 `<TabBar />` 传递的 `onOpenFileDialog`。
5. **扩展主题适配与样式**
   - **`Project/src/core/theme/builtins/wcag-dark.json` & `wcag-light.json`**：补充 `titleBar.activeBackground`、`titleBar.activeForeground`、`titleBar.inactiveBackground`、`titleBar.inactiveForeground`、`titleBar.border`、`menubar.selectionBackground`、`menu.background`、`menu.foreground`、`menu.border`。
   - **`Project/src/core/theme/vscodeThemeAdapter.ts` & `Project/src/styles/tokens.css`**：新增 `--mdr-ui-titlebar-*`、`--mdr-ui-menubar-*`、`--mdr-ui-menu-*` CSS 变量映射与默认回退值。
   - **`Project/src/styles/workbench.css`**：新增 `.mdr-titlebar`、`.mdr-titlebar-left`、`.mdr-titlebar-center`、`.mdr-titlebar-search`、`.mdr-quick-open-popover`、`.mdr-titlebar-right`、`.mdr-titlebar-update-pill`、`.mdr-window-controls`、`.mdr-window-btn` 及 `.is-window-blurred` 样式，确保顶部栏、活动栏、标签栏色彩浑然一体。
   - **`Project/src/styles/print.css`**：将 `.mdr-titlebar` 加入 `@media print` 隐藏选择器，保证矢量 PDF 导出干净无顶部栏残留。

---

## 4. `v1.0.2` 版本升版与安装包发布规划

本次改动完成后，统一以 **`v1.0.2`** 版本号进行全量校验、双格式打包与 GitHub Releases 正式发布。发布后，已安装 `v1.0.1` 的用户可通过「启动检查更新」或设置页「检查更新」自动检测到 `v1.0.2` 并按原安装格式（EXE / MSI）完成同格式覆盖升级。

### 4.1 升版文件清单（`1.0.1` → `1.0.2`）

- `Project/package.json` → `"version": "1.0.2"`（同步 `Project/package-lock.json`）
- `Project/src-tauri/tauri.conf.json` → `"version": "1.0.2"`
- `Project/src-tauri/Cargo.toml` → `version = "1.0.2"`（同步 `Project/src-tauri/Cargo.lock`）
- 保持 `productName`（`MDReader`）、`publisher`（`MDReader`）、`identifier`（`com.mdreader.desktop`）、NSIS `installMode`（`currentUser`）与 MSI `UpgradeCode` 完全不变，确保 `v1.0.1 → v1.0.2` 平滑覆盖升级。

### 4.2 构建与测试命令

在 `Project/` 目录依次执行：

1. `npm run typecheck` — TypeScript 严格类型检查
2. `npm run build` — Vite 生产包构建
3. `node --test tests/updates.test.mjs` — 更新调度与卡片逻辑测试（及本次补充的顶部栏搜索过滤/工作区名解析/主题适配单测）
4. `cargo test --locked`（在 `Project/src-tauri/`）— Rust 后端全部单元测试
5. `npm run tauri build` — 构建 Windows 双格式正式安装包：
   - `Project/src-tauri/target/release/bundle/nsis/MDReader_1.0.2_x64-setup.exe`
   - `Project/src-tauri/target/release/bundle/msi/MDReader_1.0.2_x64_zh-CN.msi`

### 4.3 文档同步与 GitHub Release 发布

1. 同步更新 [README.md](../README.md) 中的版本徽章与 `v1.0.2` Windows 安装包下载链接。
2. 同步更新 [AGENTS.md](../AGENTS.md) 工程目录结构（加入 `TitleBar.tsx` 及最新测试/计划条目）与 [Operation.md](../Operation.md) 顶部操作日志。
3. 提交代码并推送至 `main`，通过 `gh release create v1.0.2` 上传 `MDReader_1.0.2_x64-setup.exe` 与 `MDReader_1.0.2_x64_zh-CN.msi`，撰写清晰的 `v1.0.2` Release Notes。
4. 可选手动触发 `.github/workflows/windows-upgrade.yml` 工作流，在隔离环境验证 `v1.0.1 → v1.0.2` 的 EXE/MSI 同格式覆盖升级。

---

## 5. 验收清单

- [ ] **一体化顶部栏视觉**：Windows 桌面启动后无系统原生标题栏色差断层；在 `WCAG Dark`、`WCAG Light` 以及至少 1 款第三方 `.vsix` 主题下，顶部栏与左侧活动栏、标签栏色彩统一、浑然一体，窗口失焦/聚焦状态过渡自然。
- [ ] **左侧极简结构与红框迁移**：顶部栏左侧仅展示 Logo 与「文件(F)」菜单（无多余编辑/查看/帮助菜单）；标签栏右上角已移除「打开文档」和「新建文档」两个图标按钮，仅保留「一键工程分组」组合按钮；「文件(F)」菜单内所有文件处理项及启用/禁用状态均准确。
- [ ] **中间工作区显示与快速搜索**：默认准确显示当前打开文档所在工作区/工程目录名称；点击或按 `Ctrl+P` 可实时检索文档名、路径与工作区名并回车切换/打开；空白区域支持拖动窗口与双击最大化/还原。
- [ ] **右侧按钮与窗口控制**：检测到未忽略新版本时展示「新版本更新提示」并可一键跳转更新卡片（无更新时隐藏）；「窗口置顶」按钮可正常置顶/取消置顶并高亮反馈；「切换侧边栏」按钮与 `Ctrl+B` 同步；最小化、最大化/还原、关闭三键及未保存文档退出拦截均正常。
- [ ] **PDF 导出无干扰**：通过「文件 → 导出为 PDF…」及工具栏导出 PDF，生成的 PDF 文档不包含自定义顶部栏。
- [x] **自动化校验与 `v1.0.2` 构建**：`npm run typecheck`、`npm run build`、前端 7 项单元测试（`updates.test.mjs` + `titlebar.test.mjs`）与 Rust 26 项单元测试全部通过；已成功打包 `MDReader_1.0.2_x64-setup.exe`（7.00 MiB）与 `MDReader_1.0.2_x64_zh-CN.msi`（8.72 MiB）。

### 2026-12-17 构建与验收记录

- `npm run typecheck`、`npm run build`、`node --test tests/updates.test.mjs tests/titlebar.test.mjs`（7/7 通过）、`cargo test --locked`（26/26 通过）、`npm run tauri build` 全部通过。
- 构建产物：`Project/src-tauri/target/release/bundle/nsis/MDReader_1.0.2_x64-setup.exe`（7.00 MiB）与 `Project/src-tauri/target/release/bundle/msi/MDReader_1.0.2_x64_zh-CN.msi`（8.72 MiB）。
- 上述未勾选项需在 Windows 桌面实际运行 `v1.0.2` 安装包进行视觉与窗口交互人工复测。
