# MDReader v1.1.1 体验精修与工作区管理器重构计划

> **目标版本**　`v1.1.1`
>
> **当前状态**　六项改造、自动化测试与打包已完成，实机验收范围见第 6 节
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md) · [MDReader v1.1.0 工作台多工作区与视觉体验全面升级计划](./10-MDReader-v1.1.0工作台多工作区与视觉体验全面升级计划.md)

---

## 1. 版本目标与需求总览

`v1.1.1` 针对 `v1.1.0` 发布后的实机体验反馈，集中攻克 **更新说明动图破图修复、代码缩略图（Minimap）字符级细节还原、工作区管理器独立活动栏重构、单窗口多工作区顺滑叠加与单工作区保存语义修正、以及仿 VS Code 原生整窗等比缩放** 6 项关键体验升级：

| 编号 | 需求模块 | 核心交付与已核对决策 |
| :---: | :--- | :--- |
| **#01** | **修复更新说明中无法显示动图** | 根治内嵌打包资源 `/assets/*.gif` 被 Markdown 渲染器误判为本地相对图片并清空 `src` 导致的破图问题；顺带修整更新说明中文粗体标点邻接排版瑕疵。 |
| **#02** | **右侧代码缩略图（Minimap）字符级细节升级** | 告别“模糊的整行颜色条”，重构为仿 VS Code `renderCharacters` 风格的高 DPI 微缩字符/像素点阵与行内多 token 语法着色渲染，支持长文档同步滚动窗口，还原真实代码形状与缩进层次细节。 |
| **#03** | **工作区管理器升级为左侧活动栏独立图标与专属面板** | 参照 VS Code Project Manager 交互，将「工作区管理器」从资源管理器手风琴中独立出来，作为左侧活动栏专属图标与独立侧边栏视图展示；资源管理器回归清爽 3 栏（已打开文档 / 工作区 / 大纲）。 |
| **#04** | **修复打开一个工作区后无法再打开其他工作区的问题** | 消除单工作区与多工作区的割裂渲染，无论已打开 1 个还是多个工作区，均以独立可折叠工作区根节点呈现，并始终保留直观的「+ 打开/添加工作区」与单个工作区移出入口，支持同窗口流畅打开多个工作区。 |
| **#05** | **重塑工作区管理器保存与点击语义（单工作区收藏 + 默认追加多工作区）** | 将已保存工作区从“把多个已打开目录打包成一个组合”重构为**保存单个独立工作区（单路径）**；在工作区管理器中**单击已保存工作区默认追加到当前窗口形成多工作区模式**（而非替换当前工作区），同时提供「替换当前打开」「在新窗口打开」「重命名」「删除」快捷操作。 |
| **#06** | **全局缩放升级为仿 VS Code 整窗等比缩放** | 替换仅改 `body` 字号的 `--mdr-ui-font-scale` 方案，接入 Tauri 2 / WebView2 原生页面级 `set_zoom(scale)`，实现标题栏、活动栏、图标、侧边栏、标签页、编辑区与状态栏全界面清晰等比放大与缩小（`60% ~ 200%`）。 |

---

## 2. 源码根因诊断与专项设计方案

### 2.1 修复更新说明无法显示动图（#01）

- **已定位源码根因**：
  1. [releaseNotes.ts](file:///c:/Personal/Project/MDReader/Project/src/core/releaseNotes.ts#L1-L50) 通过 Vite 静态导入 `04-workspace-manager-resize.gif` 与 `05-editor-diff-and-settings.gif`，生产打包后 URL 解析为站内根路径 `/assets/04-workspace-manager-resize-<hash>.gif`（开发模式下为 `/src/assets/demos/*.gif`）。
  2. [renderer.ts](file:///c:/Personal/Project/MDReader/Project/src/core/markdown/renderer.ts#L61-L63) 的 `isExternalOrDataSrc(src)` 仅匹配 `/^(https?:|data:|blob:|asset:|tauri:)/i`，导致 `/assets/*.gif` 被误判为磁盘相对图片，触发第 192-196 行清空 `src=""` 并写入 `data-raw-src`。
  3. [MarkdownReaderView.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/MarkdownReaderView.tsx#L240-L244) 处理 `img[data-raw-src]` 时，由于「更新说明」是只读内存标签页（`tab.filePath === null`），直接落入 `if (!tab.filePath || !isTauriRuntime())` 分支，给图片套上 `.mdr-img-missing` 红框破图样式。
  4. 同时，[v1.1.0.zh-CN.md](file:///c:/Personal/Project/MDReader/Project/src/assets/release-notes/v1.1.0.zh-CN.md#L3) 第 3 行 `围绕**「跨工程多文档阅读」**` 因中文标点邻接触发 CommonMark flanking delimiter 规则，导致阅读视图首段裸露 `**` 符号。

- **修复设计方案**：
  1. **渲染管线识别内置打包资源（第一层保障）**：
     - 在 [renderer.ts](file:///c:/Personal/Project/MDReader/Project/src/core/markdown/renderer.ts) 中新增辅助判断 `isDirectlyLoadableImageSrc(src)`：除 `https?:`、`data:`、`blob:`、`asset:`、`tauri:` 协议外，明确放行应用内置静态资源路径（如 `/assets/`、`/src/assets/`），保留原始 `src`，不再清空或写入 `data-raw-src`。
  2. **阅读视图兜底解析（第二层保障）**：
     - 在 [MarkdownReaderView.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/MarkdownReaderView.tsx) 的图片解析 `useEffect` 中，若遇到以 `/assets/` 或 `/src/assets/` 开头的 `data-raw-src`（无论是否有 `tab.filePath`），直接将其还原至 `img.src` 并移除 `mdr-img-missing`。
  3. **更新说明文档与测试完善**：
     - 修正中/英文更新说明中因标点与 `**` 紧贴导致的加粗渲染瑕疵（同步准备 `v1.1.1` 更新说明，保留可复看动图演示）；
     - 补充自动化单元测试：验证 `renderMarkdownDocument(getBundledReleaseNotes("zh-CN").content)` 与英文版输出的 `<img>` 标签均具备非空有效 `src` 且不携带 `data-raw-src`。

---

### 2.2 右侧代码缩略图（Minimap）字符级细节升级（#02）

- **已定位源码根因**：
  - [CodeMinimap.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/CodeMinimap.tsx#L107-L136) 当前仅按整行估算 `barW` 后调用一次 `ctx.fillRect(padX + indentX, y, barW, barH)`，将一整行绘制成一根实心彩色长条，丢失了：
    - 词与词、标点与空格之间的断续纹理；
    - 同一行内不同语法 token 的配色差异（如 `#` 标题符号 vs 标题文本、JSON 键名 vs 字符串值、行内代码、链接文字 vs URL、粗斜体）；
    - 字符形状与像素密度细节；
    - 超长文档时 `stepY = maxDrawableHeight / totalLines` 无限压扁导致所有行糊成一片。

- **专项升级方案（对齐 VS Code `minimap.renderCharacters` 视觉质感）**：
  1. **抽离纯渲染与词法引擎 `Project/src/core/editor/minimapRenderer.ts`**：
     - **行内轻量词法分段着色（Token-Level Coloring）**：
       - 针对 Markdown 与嵌入代码块/JSON/常见脚本语法，将单行拆分为细粒度带颜色的 token 切片（保留原始空白列坐标，不丢失缩进与词间空隙）：
         - Markdown 标题前缀 `#` 与标题主体分色；
         - 列表标记 `-`/`*`/`1.`、引用标记 `>`、任务列表 `[x]` 独立着色；
         - 行内代码 `` `...` ``、链接 `[label](url)`、粗体 `**...**`、斜体 `*...*` 独立着色；
         - 代码块内部与 JSON/TS/JS/Rust 等文本区分属性键名、字符串字面量、数字、注释、关键字与括号标点；
         - 动态消费当前主题配色（WCAG Dark / Light 及外部 VS Code 主题语义色），保证暗色与浅色主题下均锐利清晰。
     - **真实微缩字符 / 像素字形点阵渲染（Character Glyph Rendering）**：
       - 采用高 DPI（`devicePixelRatio`）Canvas 与微缩像素字形图集 / 精调等宽字符绘制（每行固定清晰行高约 `3px ~ 4px`，单字符宽约 `1.6px ~ 2px`，中文双宽字符占 2 格），直接呈现类似 VS Code Minimap 中可辨识字符笔画密度、大小写高低起伏与词间距的真实微缩代码质感；
       - 避免过度抗锯齿发虚：像素坐标对齐整数设备像素（`Math.round`），通过适度前景透明度与字形笔画权重还原清晰锐利的微缩文字轮廓。
     - **超长文档同步比例滚动窗口（VS Code Minimap Scroll Mapping）**：
       - 当文档总行高小于等于 Minimap 可视高度时，1:1 从顶部渲染，视口滑块精准对应可见行；
       - 当文档总行高大于 Minimap 可视高度时，不再将行高压缩至 `< 2px` 糊成一团，而是按编辑器滚动进度 `scrollRatio` 平滑平移 Minimap 渲染窗口的起始行 `firstVisibleMinimapLine`，同时让半透明视口滑块在 Minimap 内精确移动，点击与拖拽坐标映射同步适配（算法封装为纯函数并做单测覆盖）。
  2. **视觉与交互精修（[CodeMinimap.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/CodeMinimap.tsx) & [workbench.css](file:///c:/Personal/Project/MDReader/Project/src/styles/workbench.css)）**：
     - 将 Minimap 容器宽度从偏窄的 `72px` 提升至仿 VS Code 比例的 `92px ~ 104px`（窄分屏自动适度收敛）；
     - 渲染当前活动光标行微弱指示条，优化视口滑块悬停/拖拽态反馈与滚动条联动，保持 60fps 流畅渲染（大文件内容变更做轻防抖，滚动窗口切换仅重绘可视行区间）。

---

### 2.3 工作区管理器独立活动栏图标与专属侧边栏面板（#03）

- **现状问题**：
  - 目前「工作区管理器」嵌套在 [ExplorerPanel.tsx](file:///c:/Personal/Project/MDReader/Project/src/features/explorer/ExplorerPanel.tsx) 最顶部手风琴中，一方面严重挤压「已打开文档」「目录树」「大纲」的纵向空间，另一方面也与 VS Code Project Manager 独立活动栏入口的使用习惯不符。

- **架构与交互设计（对齐参考截图 VS Code Project Manager）**：
  1. **活动栏新增独立入口**：
     - 在 [workbenchStore.ts](file:///c:/Personal/Project/MDReader/Project/src/stores/workbenchStore.ts) 将 `ActivityViewId` 扩展为：
       `"workspaces" | "explorer" | "search" | "git" | "marketplace"`。
     - 在 [WorkbenchShell.tsx](file:///c:/Personal/Project/MDReader/Project/src/app/WorkbenchShell.tsx) 左侧活动栏 `ALL_ACTIVITY_ITEMS` 中新增独立图标项 **`workspaces`（「工作区管理器」）**，采用辨识度高的文件夹/项目管理图标（如 `FolderKanban` / `Folders`），配快捷键（如 `Ctrl+Shift+M`），位于活动栏显著位置（与「资源管理器」「源代码管理」并列）。
  2. **新建独立面板 `Project/src/features/workspaces/WorkspacesPanel.tsx`**（取代原 `explorer/WorkspaceManagerSection.tsx`）：
     - 顶部面板标题栏：「工作区管理器」，右侧集成高频动作按钮：
       - **保存当前工作区**（当当前仅打开 1 个未收藏工作区时一键弹出命名保存；若当前打开多个工作区，展开快速勾选或从下方「当前已打开」栏逐项一键收藏）；
       - **添加文件夹到收藏**（直接通过系统文件夹选择器将本地任意工程目录加入工作区管理器，无需先打开）；
       - **排序切换**（按名称 A-Z / 最近使用）；
       - **筛选搜索切换**（快速按名称或路径过滤已保存工作区）。
     - **分区 1：已保存的工作区（Favorites / Saved）**：
       - 每项展示工作区文件夹图标 + 名称；
       - 若该工作区路径当前已在窗口中打开，右侧常驻显示**绿色勾选标记 `✓`**（且文字高亮，对齐截图 `MDReader ✓` 视觉风格）；
       - 悬停项展示完整目录路径 Tooltip，右侧浮现清晰快捷按钮：
         1. **在新窗口打开**（`ExternalLink` 图标，对齐参考截图）；
         2. **替换当前窗口打开**（仅单独打开此工作区）；
         3. **重命名**（`Pencil`）；
         4. **移出收藏 / 删除**（`Trash2`）。
       - **单击条目默认行为（已确认）**：**将该工作区追加打开到当前窗口，形成多工作区模式**（若该路径已在当前窗口打开，则自动切至资源管理器并展开/聚焦该工作区，不重复添加）。
     - **分区 2：当前已打开的工作区（Open in Window）**（当窗口中存在已打开目录时展示）：
       - 列出当前窗口挂载的每一个工作区根目录，未收藏的条目右侧直接提供 **一键收藏保存按钮**，已打开条目提供 **移出当前窗口（`×`）** 按钮，彻底打通“打开 → 收藏 → 再打开”的闭环。
  3. **资源管理器精简回归 3 栏**：
     - 从 [ExplorerPanel.tsx](file:///c:/Personal/Project/MDReader/Project/src/features/explorer/ExplorerPanel.tsx) 移除原 `workspaces` 手风琴分栏，恢复 `已打开文档`、`工作区目录`、`大纲 (Outline)` 三栏可自由拖拽布局（持久化键同步升级或兼容清理旧权重），释放充足浏览空间。

---

### 2.4 单窗口顺滑打开多个工作区（#04）

- **已定位源码根因**：
  - 查看 [ExplorerPanel.tsx](file:///c:/Personal/Project/MDReader/Project/src/features/explorer/ExplorerPanel.tsx#L541-L674)：
    - 当打开第 1 个工作区后（`folders.length === 1`），栏目名直接变成该目录名（如 `MDREADER`），主区域直接 `renderDirectory(folders[0].path, 0)` 平铺子目录，原空状态下的「打开工作区文件夹」大按钮彻底消失；
    - 标题栏右侧仅放了一个 `FolderOpen` 图标（语义更像“打开/切换目录”，且与旁边的 `FolderPlus`「新建文件夹」极易混淆），用户打开一个工作区后完全看不到“再打开另一个工作区”或“关闭当前工作区”的入口。
    - `getCreationParentDir()` 在多工作区场景下仅回退至 `folders[0]`，选中第二个工作区内的文件时体验不够精准。

- **改造方案**：
  1. **统一单工作区与多工作区目录树呈现**：
     - 「工作区」栏目主标题统一清晰标示为 **「工作区 (WORKSPACES)」**（打开多个时可显示数量如 `工作区 (2)`）。
     - **即使只打开 1 个工作区，也始终渲染为独立可折叠的工作区根节点分组行**（`▾ 📁 MDReader`），不再走 `folders.length === 1` 的特殊无头分支。
     - 每个工作区根节点行悬停/右侧自带独立操作：
       - **在此工作区新建文件**（`FilePlus2`）；
       - **在此工作区新建文件夹**（`FolderPlus`）；
       - **收藏到工作区管理器**（未收藏时显示星标/保存图标，已收藏时显示已收藏提示）；
       - **刷新此工作区**（`RefreshCw`）；
       - **关闭 / 移出此工作区**（`X`，从当前窗口移除，不影响磁盘文件）。
  2. **常驻且显式的「再打开/添加一个工作区」入口**：
     - 在「工作区」栏目标题栏右侧固定提供语义清晰的 **`+ 添加工作区`** 按钮（带明确加号角标图标 + 中英双语 Tooltip「再打开一个工作区到当前窗口」）、`刷新全部`、`全部折叠`；
     - 在已打开工作区列表底部保留一行轻量次级按钮 **`+ 打开另一个工作区`**（非侵入式样式，无论当前打开了 1 个还是 N 个工作区，用户随时可见可点，彻底解决“打开一个后就没入口再开”的问题）；
     - 顶部「文件(F)」菜单同步明确区分三项操作：
       - `打开工作区（替换当前）`
       - `添加工作区到当前窗口（多工作区）`
       - `在新窗口打开工作区`
  3. **多工作区文件操作上下文修正**：
     - 优化 `getCreationParentDir()` 与右键菜单，新建文件/文件夹时精准识别当前选中节点所属的工作区根目录或子目录，同时确保工作区根节点支持右键菜单（收藏到工作区管理器、在系统资源管理器中显示、在新窗口打开、从当前窗口移出）。

---

### 2.5 重塑工作区管理器保存语义：单个独立工作区模型（#05）

- **已定位源码根因**：
  - [workspaceStore.ts](file:///c:/Personal/Project/MDReader/Project/src/stores/workspaceStore.ts#L23-L28) 当前将 `SavedWorkspace` 定义为 `{ id, name, folders: WorkspaceFolder[], updatedAt }`，点击「保存当前工作区」会把当前窗口所有已打开目录打包成一个多目录组合工作区，造成用户反馈的“递归将打开的多个工作区作为一整个工作区”的反直觉行为。

- **数据模型与状态流重构**：
  1. **扁平化单工作区数据模型（`workspaceStore.ts`）**：
     ```ts
     export interface SavedWorkspace {
       id: string;
       name: string;
       path: string;        // 单个独立工作区根目录路径
       updatedAt: number;
     }
     ```
  2. **旧版本缓存无损迁移**：
     - 读取 `mdreader.workspaces.saved.v1`（及升版至 `v2`）时，若检测到旧格式对象包含 `folders: WorkspaceFolder[]`：
       - 若 `folders.length === 1`，保留原 `name` 与 `folders[0].path` 转为单路径条目；
       - 若 `folders.length > 1`，自动拆解为多个独立的单工作区条目（各自以其文件夹名命名），并按规范化路径（`normalizeComparePath`）去重，确保升级用户已收藏目录零丢失。
  3. **新增与重构 Store Actions**：
     - `saveWorkspaceFolder(dirPath: string, customName?: string)`：将**指定单个目录**保存为独立工作区条目（若该路径已收藏，支持更新别名而非产生重复项）；
     - `openSavedWorkspace(id: string, mode?: "append" | "replace")`：
       - **`mode = "append"`（默认，单击触发）**：调用 `addFolderToWorkspace(ws.path)` 将该工作区追加到当前窗口形成多工作区，并展开该根目录；若当前窗口已打开该路径，则平滑定位/选中它；
       - **`mode = "replace"`（快捷按钮触发）**：以该工作区替换当前窗口已打开目录。
     - `isFolderSaved(dirPath: string)` / `isWorkspaceOpen(dirPath: string)`：供 UI 精准渲染工作区管理器中的绿色 `✓`（当前窗口所有已打开工作区均标 `✓`）以及资源管理器中的收藏状态图标。
     - 跨窗口新开参数 `?folder=` 与 `?workspaceId=` 均无缝兼容新单路径模型，并在多窗口间通过 `broadcastPrefsChanged()` 实时同步收藏列表变更。

---

### 2.6 全局缩放升级为仿 VS Code 整窗等比缩放（#06）

- **已定位源码根因**：
  - [fontScale.ts](file:///c:/Personal/Project/MDReader/Project/src/core/layout/fontScale.ts#L34-L45) 与 [workbench.css](file:///c:/Personal/Project/MDReader/Project/src/styles/workbench.css#L17) 仅通过 `--mdr-ui-font-scale` 调整 `body` 的 `font-size`。
  - 工作台中标题栏高度（`36px`）、活动栏宽度（`48px`）、SVG 图标尺寸（`size={19/20}`）、标签页高度、按钮与树节点固定 `font-size: 12px/13px` 均未随 `--mdr-ui-font-scale` 联动，导致实际视觉缩放效果微弱且比例失调，完全不同于 VS Code 图 7/图 8 的全窗口矢量等比缩放。

- **原生 WebView 整窗缩放方案（对齐 VS Code `window.zoomLevel`）**：
  1. **Rust / Tauri 2 原生缩放命令（[window.rs](file:///c:/Personal/Project/MDReader/Project/src-tauri/src/commands/window.rs) & [lib.rs](file:///c:/Personal/Project/MDReader/Project/src-tauri/src/lib.rs)）**：
     - 新增 IPC 命令 `set_window_zoom(window: WebviewWindow, scale: f64) -> Result<(), String>`：
       - 对 `scale` 做安全范围钳位（`0.60 ..= 2.00`）；
       - 调用 Tauri 2 原生 `window.set_zoom(clamped_scale)`（Windows 端底层直连 WebView2 `ICoreWebView2Controller::put_ZoomFactor`，与 Chrome / Edge / VS Code 完全一致，实现顶部栏、活动栏、SVG 图标、侧边栏、标签页、代码编辑器、Markdown 渲染、滚动条全界面无锯齿等比缩放）。
     - 在 [ipc.ts](file:///c:/Personal/Project/MDReader/Project/src/core/platform/ipc.ts) 中封装 `setWindowZoom(scale: number)`。
  2. **前端缩放状态、范围与降级策略（[fontScale.ts](file:///c:/Personal/Project/MDReader/Project/src/core/layout/fontScale.ts) & [settingsStore.ts](file:///c:/Personal/Project/MDReader/Project/src/stores/settingsStore.ts)）**：
     - 扩展全局缩放区间与步进，贴近图 7 / 图 8 范围：
       - `UI_ZOOM_MIN = 0.6`（`60%`）
       - `UI_ZOOM_MAX = 2.0`（`200%`）
       - `UI_ZOOM_STEP = 0.1`（每次 `±10%`，对齐 VS Code 级数体感）
       - `UI_ZOOM_DEFAULT = 1.0`（`100%`）
     - **移除 `body` 上的 `calc(13px * var(--mdr-ui-font-scale))` 伪缩放**，避免与原生页面缩放叠加产生双重缩放；
     - 在 Tauri 桌面环境中，应用启动、用户缩放、重置、跨窗口偏好广播以及新建子窗口初始化时自动调用 `setWindowZoom(uiFontScale)`；
     - 在纯浏览器预览环境（非 Tauri）下平滑降级为 `document.documentElement.style.zoom = String(safeScale)` 以便前端调试。
  3. **快捷键与交互协调**：
     - 保持分区体验且更符合 VS Code 直觉：
       - **文档外部**（或聚焦工作台任意区域）按 `Ctrl + =/+`、`Ctrl + -`、`Ctrl + 0` 或 `Ctrl + 滚轮`：触发**整窗等比缩放**，弹出清晰缩放百分比 Toast（如 `全局缩放：120%` / `全局缩放：70%`）；
       - **文档内部**（阅读/源码/分屏面板）按 `Ctrl + 滚轮` 或 `Ctrl + =/+/−/0` 继续独立调节**文档字体大小**（保持与 v1.1.0 分区逻辑一致，并在设置页清晰标示「全局窗口缩放（整窗等比）」与「文档字体大小」两项独立滑块与复位按钮）。
  4. **原生缩放兼容性全链路核查**：
     - **无边框拖拽与标题栏控件**：验证 `60%` 与 `200%` 下 `data-tauri-drag-region` 拖动与最小化/最大化/关闭按钮热区精准无错位；
     - **浮层与右键菜单定位**：验证 `SettingsMenuPopover`、文件菜单、标签页右键菜单、目录树右键菜单在任意缩放倍数下视口边界碰撞计算正确（因为 WebView2 `ZoomFactor` 下 `window.innerWidth/Height` 与 `clientX/Y` 同处于缩放后的 CSS 像素坐标系，逻辑天然一致，但需实测验证无截断）；
     - **Canvas 清晰度（`CodeMinimap`）**：确保 Minimap 监听 `window.devicePixelRatio` 变化（缩放会改变有效 DPR），在缩放后自动重绘保持字符锐利不模糊；
     - **原生 PDF 导出（[pdf.rs](file:///c:/Personal/Project/MDReader/Project/src-tauri/src/platform/windows/pdf.rs) / [PdfExportModal.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/PdfExportModal.tsx)）**：验证高/低界面缩放倍数下导出 PDF 排版比例不受 UI 窗口缩放干扰（必要时在打印管线期间暂存并恢复 `zoom = 1.0`）。

---

## 3. 涉及改造文件清单（预计）

| 模块层 | 新增文件 | 修改文件 |
| :--- | :--- | :--- |
| **前端核心层 (`src/core/`)** | `editor/minimapRenderer.ts`（字符/点阵微缩渲染、行内词法着色、长文档滚动窗口纯算法） | `markdown/renderer.ts`（放行 `/assets/` 与 `/src/assets/` 内置打包静态资源）<br/>`layout/fontScale.ts`（调整全局缩放范围 `0.6 ~ 2.0` / 步进 `0.1`，对接原生窗口缩放）<br/>`platform/ipc.ts`（新增 `setWindowZoom` IPC 封装）<br/>`releaseNotes.ts`（升版至 `1.1.1` 并加载新版更新说明）<br/>`i18n/zh-CN.ts`、`i18n/en-US.ts`（补齐独立工作区管理器、添加/移除工作区、整窗缩放文案） |
| **状态管理 (`src/stores/`)** | — | `workbenchStore.ts`（新增 `"workspaces"` 活动栏视图 ID）<br/>`workspaceStore.ts`（重构 `SavedWorkspace` 为单路径模型 + 旧数据拆解迁移 + `saveWorkspaceFolder` + 默认追加打开 `openSavedWorkspace`）<br/>`settingsStore.ts`（接入原生 `setWindowZoom` 同步与持久化范围更新） |
| **前端组件与面板 (`src/components/`, `src/features/`, `src/app/`)** | `features/workspaces/WorkspacesPanel.tsx`（独立左侧工作区管理器面板）<br/>`assets/release-notes/v1.1.1.zh-CN.md`<br/>`assets/release-notes/v1.1.1.en-US.md` | `app/WorkbenchShell.tsx`（左侧活动栏新增「工作区管理器」独立图标、绑定快捷键、初始化与同步窗口缩放）<br/>`components/MarkdownReaderView.tsx`（内置静态资源图片加载兜底）<br/>`components/CodeMinimap.tsx`（接入字符级 Minimap 渲染器、DPR 变化重绘、长文档窗口映射与宽度优化）<br/>`components/MarkdownEditorPane.tsx`（传递活动光标行/主题令牌给 Minimap）<br/>`components/TitleBar.tsx`（文件菜单明确区分替换/追加/新窗口打开工作区）<br/>`components/SettingsView.tsx`（更新整窗缩放滑块范围 `60% ~ 200%` 与说明）<br/>`components/PdfExportModal.tsx`（确保 PDF 导出不受窗口缩放干扰）<br/>`features/explorer/ExplorerPanel.tsx`（移除原工作区管理器分栏回归 3 栏；统一单/多工作区根节点呈现与常驻「+ 添加工作区」入口；修正多工作区新建上下文）<br/>`styles/workbench.css`（移除 `body` 伪缩放字体计算，新增独立工作区管理器面板、统一工作区根节点与新版 Minimap 样式） |
| **清理移除** | — | 删除被 `WorkspacesPanel.tsx` 取代的 `features/explorer/WorkspaceManagerSection.tsx`（确认无其余引用后清理） |
| **Rust 后端与打包 (`src-tauri/`)** | — | `src/commands/window.rs`（新增 `set_window_zoom` 命令调用 `window.set_zoom`）<br/>`src/lib.rs`（注册 `set_window_zoom` IPC 命令）<br/>`Cargo.toml`、`tauri.conf.json`（版本号升至 `1.1.1`） |
| **测试与文档** | `Project/tests/v111.test.mjs`（更新说明动图渲染、Minimap 行内分词与长文档滚动窗口映射、单工作区模型迁移与默认追加逻辑、整窗缩放边界单测） | `Project/tests/v110.test.mjs`（同步适配移除 `body` 伪缩放及新缩放边界）<br/>`Project/package.json`（版本号升至 `1.1.1`）<br/>`AGENTS.md`、`Operation.md` |

---

## 4. 分阶段实施路线

### Phase 1：更新说明动图修复与整窗原生缩放（#01 / #06）
1. 修复 [renderer.ts](file:///c:/Personal/Project/MDReader/Project/src/core/markdown/renderer.ts) 与 [MarkdownReaderView.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/MarkdownReaderView.tsx) 对 `/assets/` 与 `/src/assets/` 内置打包资源的识别与加载；修正更新说明加粗标点排版。
2. 在 Rust 后端 [window.rs](file:///c:/Personal/Project/MDReader/Project/src-tauri/src/commands/window.rs) 实现并注册 `set_window_zoom`，前端接入 [fontScale.ts](file:///c:/Personal/Project/MDReader/Project/src/core/layout/fontScale.ts)、[settingsStore.ts](file:///c:/Personal/Project/MDReader/Project/src/stores/settingsStore.ts) 与 [WorkbenchShell.tsx](file:///c:/Personal/Project/MDReader/Project/src/app/WorkbenchShell.tsx)，移除 `body` 伪字体缩放，验证 `60% ~ 200%` 整窗等比缩放、多窗口同步、弹窗位置与 PDF 导出不受干扰。

### Phase 2：右侧代码缩略图（Minimap）字符级重构（#02）
1. 新增 `Project/src/core/editor/minimapRenderer.ts`，实现行内多 token 词法着色、高 DPI 微缩像素字形渲染与超长文档同步比例滚动窗口算法。
2. 重构 [CodeMinimap.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/CodeMinimap.tsx) 与 [MarkdownEditorPane.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/MarkdownEditorPane.tsx)，支持主题实时配色、光标行指示、窗口缩放后 DPR 自动重绘与拖拽流畅定位。

### Phase 3：工作区管理器独立重构与多工作区顺滑交互（#03 / #04 / #05）
1. 重构 [workspaceStore.ts](file:///c:/Personal/Project/MDReader/Project/src/stores/workspaceStore.ts) 的 `SavedWorkspace` 为单路径模型并实现旧版 `folders[]` 无损拆解迁移，新增单目录收藏与「默认追加多工作区」打开方法。
2. 在 [workbenchStore.ts](file:///c:/Personal/Project/MDReader/Project/src/stores/workbenchStore.ts) 与 [WorkbenchShell.tsx](file:///c:/Personal/Project/MDReader/Project/src/app/WorkbenchShell.tsx) 左侧活动栏新增独立「工作区管理器」图标，构建 `Project/src/features/workspaces/WorkspacesPanel.tsx`（含绿色 `✓` 已打开标记、单击默认追加、悬停新窗口/替换/重命名/删除、搜索筛选与当前已打开一键收藏）。
3. 重构 [ExplorerPanel.tsx](file:///c:/Personal/Project/MDReader/Project/src/features/explorer/ExplorerPanel.tsx)：移除内嵌工作区管理器恢复 3 栏拖拽；统一单/多工作区为独立根节点卡片，常驻「+ 添加工作区」入口与单个工作区收藏/关闭按钮，清理废旧组件。
4. 补全中/英双语词典（`zh-CN.ts` / `en-US.ts`）与顶部文件菜单文案。

### Phase 4：自动化测试、升版 `v1.1.1` 与双格式打包验证
1. 新增 `Project/tests/v111.test.mjs`，运行全量 `npm run typecheck`、前端测试与 `cargo test`。
2. 撰写 `v1.1.1` 中/英更新说明文档（确保离线动图正常渲染播放）。
3. 统一升版至 `1.1.1` 并构建 Windows NSIS (`.exe`) 与 MSI (`.msi`) 双格式安装包，按验收清单逐项实机验证。

---

## 5. 验收清单（Definition of Done）

- [ ] **更新说明动图修复**：打开 `v1.1.0` / `v1.1.1` 更新说明（含开发态与打包后 EXE/MSI 安装态），阅读与分屏视图下内嵌演示 GIF 均流畅播放，无红框破图、无裸露 `**` 符号。
- [ ] **仿 VS Code 字符级 Minimap**：在纯源码与分屏模式下，右侧 Minimap 清晰呈现带语法着色、缩进空隙与词间距的微缩字符轮廓（非扁平单色条）；超长 Markdown 文件滚动时 Minimap 同步平滑滚动且细节不糊，点击/拖拽定位准确。
- [x] **独立工作区管理器活动栏入口**：左侧活动栏展示独立的「工作区管理器」图标，点击可切换专属管理视图；「资源管理器」不再嵌套工作区管理器，回归 3 栏可拖拽布局。
- [x] **多工作区常驻可添加**：打开第 1 个工作区（如 `MDReader`）后，资源管理器仍以独立工作区根节点呈现，且标题栏与列表底部均清晰提供「+ 添加工作区」入口，可继续向当前窗口打开第 2、3 个工作区，并支持逐个收藏与移出。
- [x] **单工作区保存与默认追加**：工作区管理器仅保存单个独立工作区路径（绝不把当前打开的多个目录递归打包为一整个工作区），旧缓存自动无损拆分迁移；在工作区管理器中单击某收藏工作区时，**默认追加到当前窗口形成多工作区**，已打开的每一个工作区均显示绿色 `✓` 标记，悬停支持新窗口打开、替换打开、重命名与删除。
- [ ] **原生整窗等比缩放**：在文档外按 `Ctrl + +/-`、`Ctrl + 0`、`Ctrl + 滚轮` 或拖动设置页滑块，整个应用窗口（顶部栏、活动栏图标、侧边栏、标签页、编辑区、状态栏）在 `60% ~ 200%` 间像 VS Code 一样清晰等比放大/缩小；重启与新开窗口保持缩放比例；文档内 `Ctrl + 滚轮` 仍可独立调节文档字号；高/低缩放下 Minimap 清晰、弹窗不偏移、PDF 导出排版正常。
- [x] **构建与测试通过**：`npm run typecheck`、全量前端单测（含 `v111.test.mjs`）、`cargo test` 全部通过，产出 `MDReader_1.1.1_x64-setup.exe` 与 `MDReader_1.1.1_x64_zh-CN.msi`。

## 6. 执行记录（2026-12-17）

- 已实现六项改造。工作区管理器使用 Ctrl+Shift+M。收藏读取 v1 后写入 v2，保留旧数据，同一路径优先保留单独命名的收藏。移出窗口不会删除磁盘文件。
- 自动验证通过：TypeScript 类型检查、23 项前端测试、31 项 Rust 测试、生产构建和 Windows x64 双格式打包。两张 GIF 均为 3 帧，生产资源哈希与源文件一致。
- 独立应用标识调试版实测：活动栏快捷键、单根目录和三栏布局、收藏绿勾、重复打开定位、长文档分屏缩略图点击跳转、v1.1.1 阅读与分屏动图、60% / 110% / 200% 原生缩放。
- 200% 下发现设置内容受挤压、标题栏按钮重叠，已调整布局。修复后的生产前端预览复测通过，v1.1.0 两张动图均解码为 720 × 400。

### 第二轮 Windows 实机验收

使用独立应用标识的 Tauri 调试实例和真实 WebView2，通过界面操作及应用状态接口驱动。临时脚本、窗口日志和样张保存在本地 Project/src-tauri/target/qa111/，不随安装包分发。

- 多工作区通过。Plan 中追加 Docs、Project，再次打开 Docs 后根节点数量为 2 → 3 → 3，选中 Docs，三个收藏均有勾选。移出 Project 后仍有三个收藏，替换为 Plan 后仅保留一个根。旧版迁移由自动化测试覆盖。
- 跨窗口通过。修复 Windows 同步创建 WebView2 子窗口时卡死的问题，IPC 与单实例命令行均异步创建。主窗口保持 Plan 和 Project，子窗口独立打开 Docs，继承 80% 缩放。主窗口切换到英文、浅色、17px、120% 并重命名收藏，子窗口接收后改回中文、深色、15px、100% 并再次重命名，主窗口收到回传。删除收藏同步后已挂载目录仍在。另测 --new-window Docs 继承 200% 缩放。
- PDF 通过。仅自动指定保存路径，实际调用 WebView2 PrintToPdf。修复打印样式覆盖 16mm 页边距、导出结果提示被清空和高缩放下操作区可达性问题。阅读 60% / 100% / 200%、分屏 200%、源码 60% 均导出 3 页 A4，975 个字符的内容、坐标和字号在 0.01pt 精度下一致。按 96dpi 渲染后对应页 RGB 像素一致，文末完整，导出后原视图和缩放均恢复。
- 200% 源码缩略图可从首行拖到第 254 行。两次标题栏拖动未记录到窗口位移，暂不判通过。仍待核验超长文档连续拖动性能、系统保存对话框手动选路、EXE/MSI 安装后的交互和动图。未覆盖现有安装，未发布。
- 修复后类型检查、23 项前端测试、31 项 Rust 测试通过，已重新生成两种 Windows x64 安装包。
