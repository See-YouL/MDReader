# MDReader 架构设计与开发计划

> **文档状态**：V1.1（已纳入左侧活动栏四大内置模块与 VS Code `.vsix` 主题兼容方案）  
> **目标产品**：纯本地、轻量级 Markdown 阅读与编辑器（类 VS Code 工作台布局，支持资源管理器、全局搜索替换、Git 版本管理、插件市场、多标签页、数学公式、流程图、PDF 导出、WCAG 双主题自动切换与 VS Code 主题兼容）  
> **首期交付平台**：Windows 10/11 桌面安装包（NSIS `.exe` / MSI `.msi`）  
> **长期演进目标**：架构原生预留 Linux、macOS、iPhone、iPad 跨平台扩展能力（暂不做云端/多端同步，坚持纯标准 Markdown 本地文件互通）

---

## 1. 产品定位与核心原则

1. **阅读优先，编辑顺手**：打开 `.md` 文件默认进入干净无干扰的阅读视图，支持一键切换分屏实时预览编辑或纯源码编辑，不破坏原始 Markdown 格式。
2. **类 VS Code 高效工作台**：左侧原生提供 **活动栏（Activity Bar）+ 可折叠侧边栏（Side Bar）**，默认内置 **资源管理器（含大纲）、搜索与替换、Git 版本管理、插件市场** 四大核心面板，同时支持一键收起进入专注阅读态。
3. **极致轻量与完全离线**：复用系统 WebView，不捆绑 Chromium；代码高亮、KaTeX 数学公式、Mermaid 流程图与图表均本地离线运行（仅在用户主动浏览在线插件市场时访问网络）。
4. **原生桌面体验**：支持多标签页、Windows 单实例唤醒（双击新 `.md` 自动在已有窗口开新标签）、`.md` 文件关联与系统标题栏深浅色同步。
5. **无障碍可读性优先**：原生内置以 VS Code **WCAG Light / WCAG Dark** 为基础的高对比度明暗双主题，支持随系统或自定义时间自动切换。
6. **主题级直通 VS Code 生态 + 轻量自有功能插件**：原生兼容 VS Code `.vsix` 配色主题与 Markdown 预览样式（可从 Open VSX 市场一键安装或拖入 `.vsix` 安装），同时保留轻量的 MDReader 功能插件 API，不引入沉重的 Node.js Extension Host，兼顾生态与跨端轻量。

---

## 2. 技术栈选型

| 层次 | 选型 | 职责与选型理由 |
| :--- | :--- | :--- |
| **桌面与跨端框架** | **Tauri 2 (Rust)** | 复用系统自带 WebView（Windows 为 WebView2），体积小、启动快、内存低；原生支持 Win/macOS/Linux/iOS/iPadOS 及单实例、文件关联、NSIS/MSI 打包。 |
| **前端界面框架** | **React 18/19 + TypeScript + Vite** | 生态成熟、强类型、利于构建类 VS Code 活动栏/侧边栏/多标签/弹窗/响应式布局及插件 UI 扩展槽位。 |
| **状态管理** | **Zustand** | 轻量、无冗余样板，适合管理多标签状态（`TabStore`）、工作台面板、搜索结果、Git 状态、主题与插件注册表。 |
| **源码与对比编辑器** | **CodeMirror 6** (`@codemirror/lang-markdown`, `@codemirror/merge`) | 体积小、大文件滚动流畅、按需加载；支持每标签独立撤销/重做历史（`EditorState` 隔离），并原生支持 Git Diff 对比视图。 |
| **Markdown 渲染** | `markdown-it` + `DOMPurify` | 完整 GFM 支持（表格、任务列表、删除线、脚注），配合 `DOMPurify` 过滤危险脚本保障本地阅读安全。 |
| **代码高亮与扩展渲染** | **Shiki** + **KaTeX** + **Mermaid** | **Shiki 与 VS Code 共用 TextMate 引擎，原生直接加载 VS Code 主题 JSON**；KaTeX 与 Mermaid 均本地打包实现全离线公式与流程图渲染。 |
| **全局搜索与 Git 能力** | **Rust `ignore` + `grep-searcher`** / **本机 `git` CLI 封装** | ripgrep 同源库实现毫秒级工作区搜索替换并遵循 `.gitignore`；桌面端调用本机 `git` 零包体积增量并自动复用用户 SSH/凭据配置。 |
| **PDF 导出** | **Rust 抽象接口 + Windows WebView2 原生 `PrintToPdf`** | 通过 `ICoreWebView2_7::PrintToPdf` 结合 `@media print` 样式直接生成高清矢量 PDF，无需外挂无头浏览器。 |

---

## 3. 整体系统架构

```mermaid
flowchart TD
    subgraph UI["前端界面层 (React + TypeScript + Vite)"]
        ActivityBar["左侧活动栏 (Activity Bar)<br/>资源管理器 · 搜索替换 · Git · 插件市场 · 设置"]
        SideBar["侧边栏面板 (Side Bar)<br/>目录树与大纲 · 全局搜索替换 · 变更与提交 · 扩展市场"]
        EditorArea["主内容区 (多标签页)<br/>纯阅读视图 · 分屏预览 · CodeMirror 6 源码 · Git Diff 视图"]
        ThemeMgr["主题引擎 (ThemeEngine)<br/>VSCodeThemeAdapter · WCAG Light/Dark · 系统监听 · 定时调度"]
        PluginSys["插件运行时 (PluginRuntime)<br/>VS Code .vsix 解析 · Open VSX 客户端 · MDReaderPluginAPI"]
        RenderPipe["离线渲染管线<br/>markdown-it · Shiki(TextMate) · KaTeX · Mermaid(缓存) · DOMPurify"]
        Stores["Zustand 状态中心<br/>TabStore · WorkspaceStore · SearchStore · GitStore · PluginStore"]
    end

    subgraph IPC["Tauri IPC 桥接层 (强类型抽象接口，无平台硬编码)"]
        Cmds["fs_* · search_* · git_* · watcher_* · plugin_* · export_pdf · window_theme"]
    end

    subgraph Core["原生后端层 (Rust / Tauri 2)"]
        FS["文件系统与工作区目录管理"]
        SearchEngine["高速文本检索与批量替换<br/>(ignore + grep-searcher)"]
        GitBridge["Git 适配层<br/>(桌面端封装系统 git CLI)"]
        SingleInst["单实例与启动参数分发<br/>(双击 .md -> 主窗口新建标签)"]
        Watcher["本地文件与 Git 状态变更监听 (notify)"]
        PluginLoader["插件目录管理与 .vsix/.zip 解包校验"]
        PdfAdapter["平台 PDF 导出适配层<br/>Win: WebView2 PrintToPdf<br/>(预留 macOS/iOS WKWebView · Linux WebKitGTK)"]
    end

    ActivityBar --> SideBar
    SideBar --> Stores
    EditorArea --> Stores
    EditorArea --> RenderPipe
    ThemeMgr --> ActivityBar
    ThemeMgr --> SideBar
    ThemeMgr --> EditorArea
    ThemeMgr --> RenderPipe
    PluginSys --> ThemeMgr
    PluginSys --> RenderPipe
    PluginSys --> SideBar

    Stores <--> Cmds
    PluginSys <--> Cmds
    ThemeMgr <--> Cmds

    Cmds <--> FS
    Cmds <--> SearchEngine
    Cmds <--> GitBridge
    Cmds <--> SingleInst
    Cmds <--> Watcher
    Cmds <--> PluginLoader
    Cmds <--> PdfAdapter
```

---

## 4. 核心子系统设计

### 4.1 左侧活动栏（Activity Bar）与四大内置功能模块
采用类 VS Code 的可折叠工作台布局：最左侧固定窄条为 **活动栏**，紧邻其右为可拖拽调宽/一键折叠的 **侧边栏面板**（阅读专注模式下可按 `Ctrl+B` 一键隐藏侧边栏）。

1. **资源管理器（Explorer，`Ctrl+Shift+E`）**
   - **工作区目录树**：支持打开文件夹作为工作区，浏览目录层级，支持新建文件/文件夹、重命名、删除（移入回收站）、复制路径及在系统资源管理器中定位；默认高亮并优先展示 `.md`/`.markdown` 文档，同时支持查看常见文本文件。
   - **已打开文档区（可选折叠）**：快速定位和关闭已打开的标签页。
   - **大纲（Outline / TOC）**：位于资源管理器底部可折叠区域，实时展示当前 Markdown 文档的标题层级树，支持点击跳转与阅读滚动自动高亮。

2. **搜索与替换（Search & Replace，`Ctrl+F` / `Ctrl+H` / `Ctrl+Shift+F` / `Ctrl+Shift+H`）**
   - **当前文档内搜索/替换**：在阅读态支持高亮匹配项与上下跳转；在分屏/源码编辑态无缝联动 CodeMirror 6 执行单处替换与全部替换，支持大小写敏感、全词匹配、正则表达式。
   - **工作区全局搜索/替换**：位于左侧搜索面板，由 Rust 侧 `ignore` + `grep-searcher` 驱动（自动跳过 `.git`、`node_modules` 及 `.gitignore` 规则），返回按文件分组的上下文高亮结果；点击条目在新标签页打开并精准定位到行，支持预览后按文件或全局批量替换（若目标文件已在标签中打开则同步更新内存缓冲，避免覆盖未保存修改）。

3. **Git 版本管理（Source Control，`Ctrl+Shift+G`）**
   - **架构实现**：Rust 侧在桌面端通过子进程安全调用本机 `git` CLI（无需打包 libgit2 庞大的静态库，直接兼容用户已有的 SSH 密钥、Credential Manager 与全局 `.gitconfig`；若未检测到 Git 则展示友好提示与安装指引）。
   - **核心能力**：
     - 自动检测当前工作区是否为 Git 仓库，活动栏角标实时显示变更文件计数；
     - 变更列表分组展示（已暂存 Staged / 更改 Changes / 未跟踪 Untracked）；
     - 点击变更文件在主区域新标签页打开 **Git Diff 对比视图**（基于 `@codemirror/merge` 实现并排/行内对比）；
     - 支持单文件或全部暂存（Stage）、取消暂存（Unstage）、放弃更改（Discard，需二次确认）；
     - 支持输入提交说明执行 Commit、查看/切换/新建本地分支、执行 Pull / Push 及查看简洁提交历史（Commit Log）。

4. **插件市场（Extensions Marketplace，`Ctrl+Shift+X`）**
   - **视图分区**：侧边栏分为 **“已安装”**、**“主题市场”** 与 **“浏览扩展”**，支持关键词搜索、按类型筛选（配色主题 / Markdown 样式 / 功能扩展）、查看详情说明、一键安装、启用/禁用、更新与卸载。
   - **插件来源**：
     - **在线市场**：合法对接开源社区的 **Open VSX Registry（`open-vsx.org`）** API，直接检索并下载安装海量兼容 VS Code 标准的 `.vsix` 配色主题与 Markdown 样式插件；
     - **本地离线安装**：支持直接拖入或选择本地 `.vsix`（VS Code 扩展包）或 `.zip`（MDReader 原生插件包）完成安装。

### 4.2 多标签页与单实例机制
- **全入口统一入标签**：资源管理器点击、全局搜索跳转、Git Diff 查看、菜单打开、拖拽文件到窗口、Markdown 内相对路径 `.md` 链接跳转、以及 Windows 资源管理器外部双击，全部走同一套 `openTab()` 逻辑。
- **单实例唤醒与智能去重**：
  - 集成 `tauri-plugin-single-instance`。当 MDReader 运行中且用户在外部双击新的 `.md` 文件时，Rust 侧拦截新进程参数并向主窗口推送 `open-file` 事件，唤醒窗口并新建标签页。
  - 若目标路径已在某个标签页打开（按规范化路径比对），直接激活该标签页，避免同一文件双开覆盖冲突。
- **每标签独立状态（`TabItem`）**：
  - 支持多种标签类型（`markdown` 文档标签、`diff` Git 对比标签、`extension-detail` 插件详情标签、`settings` 设置标签）。
  - Markdown 标签独立保存：`id`、`filePath`、`title`、`content`、`savedContent`、`isDirty`（未保存标记 `●`）、`viewMode`（`read` / `split` / `source`）、`scrollRatio`、`tocItems`、CodeMirror `EditorState`（切换标签不丢失撤销/重做栈）。
- **外部文件变更与冲突保护**：
  - Rust 侧为已打开文件维护引用计数型文件监听。
  - 若文件在外部被修改：当 `isDirty === false` 时静默热刷新并保持当前阅读位置；当 `isDirty === true` 时在标签顶部弹出非阻塞提示条（“文件已在外部修改：[重新加载] / [保留当前编辑]”）。
- **常用交互**：
  - 快捷键：`Ctrl+N` 新建、`Ctrl+O` 打开、`Ctrl+S` 保存、`Ctrl+Shift+S` 另存为、`Ctrl+W` 关闭标签、`Ctrl+Tab` / `Ctrl+Shift+Tab` 切换标签、`Ctrl+E` 切换阅读/分屏编辑、`Ctrl+B` 切换侧边栏。
  - 鼠标与菜单：中键关闭标签；标签右键支持关闭当前 / 关闭其他 / 关闭右侧 / 复制路径 / 在资源管理器中显示；关闭未保存标签或主窗口时二次确认。

### 4.3 离线渲染引擎（Markdown + 数学公式 + 流程图）
- **Markdown 与安全**：`markdown-it` 开启 GFM 扩展（表格、任务列表、删除线、自动链接、脚注）与源码行号锚点（`data-source-line`，用于双向同步滚动）；最终 HTML 经 `DOMPurify` 净化，禁止执行未知内联脚本。
- **本地相对路径资源**：将 Markdown 内的相对路径图片规范化并通过 Tauri `convertFileSrc` 安全映射加载，妥善处理 Windows 反斜杠 `\`、中文路径与空格转义；外部 `http(s)://` 链接统一调用系统默认浏览器打开。
- **Shiki 代码高亮（与 VS Code 主题原生打通）**：使用 Shiki（TextMate 语法引擎）离线高亮代码块，能够直接消费任意 VS Code 主题 JSON 中的 `tokenColors`，确保阅读区代码配色与当前选中的 VS Code 主题高度一致，并支持一键复制代码块。
- **KaTeX 数学公式（全离线）**：
  - 支持行内公式 `$...$`、块级公式 `$$...$$` 及 ```` ```math ```` 代码块。
  - 严格遵循美元符号界定规则，避免正文金额（如 `$100`）误判为公式。
  - KaTeX 字体文件（`.woff2`）随应用打包，离线零网络依赖。
- **Mermaid 流程图与图表（全离线 + 防卡顿）**：
  - 支持 ```` ```mermaid ```` 代码块（流程图、时序图、类图、状态图、ER 图、甘特图、思维导图、饼图等）。
  - **渲染缓存与防抖**：编辑态预览做 150–250ms 防抖；Mermaid SVG 按 `hash(themeId + code)` 缓存，仅重绘发生变更的图表。
  - **编辑容错**：用户编辑到一半语法不完整时，优雅保留上一次合法渲染结果并显示温和语法提示，不破坏整页预览。

### 4.4 轻量编辑与同步滚动
- 默认打开文档处于**纯阅读模式**；支持一键在 **纯阅读 / 左右分屏实时预览 / 纯源码** 三种模式间切换，分屏分割线支持拖拽调整比例。
- 基于 **CodeMirror 6** 提供 Markdown 语法高亮、行号、自动闭合括号、撤销重做、搜索与替换。
- 基于 Markdown 块级源码行号映射，实现编辑区与预览区的平滑双向同步滚动。

### 4.5 原生 PDF 导出设计
- **统一抽象接口**：前端调用 `export_pdf(options)`，由 Rust 平台层执行实际输出。
- **Windows 首版实现**：
  - 借助 Tauri `with_webview` 获取当前 `ICoreWebView2`，向上转换至 `ICoreWebView2_7` 调用原生 `PrintToPdf` 输出至用户通过系统保存框选定的 `.pdf` 路径。
- **导出前准备管线**：
  1. 等待当前文档内所有异步 Mermaid SVG、Shiki 代码块与图片加载就绪；
  2. 根据用户导出配置切换打印主题（默认 **WCAG Light 打印浅色**，可选 **跟随当前主题**）；
  3. 应用专用 `@media print` 样式：隐藏活动栏、侧边栏、标签栏与编辑区，为标题配置 `break-after: avoid`，为代码块、表格、公式块、Mermaid 图表配置 `break-inside: avoid` 与自适应宽度；
  4. 支持配置纸张尺寸（A4 / Letter）、方向（纵向 / 横向）、页边距、是否保留代码块背景色、可选页眉/页脚页码；
  5. 导出完成后恢复原界面状态并提示打开所在文件夹或直接打开 PDF。

### 4.6 WCAG 双主题与自动明暗切换
- **原生内置主题（采用 VS Code 兼容主题 JSON 格式）**：
  - `mdreader.theme.wcag-light`：以 VS Code **WCAG Light Theme** 为视觉基准，正文/标题/链接/代码/边框满足 WCAG AA/AAA 对比度要求。
  - `mdreader.theme.wcag-dark`：以 VS Code **WCAG Dark Theme** 为视觉基准，低眩光深色底配合高清晰前景层次。
- **CSS Design Tokens 双层体系**：
  - `--mdr-ui-*`：驱动 React 壳层（活动栏、侧边栏、标签栏、分割线、按钮、CodeMirror 配色）。
  - `--mdr-doc-*`：驱动 Markdown 阅读区排版、引用、表格、代码块与 PDF 打印样式。
- **三种原生切换模式**：
  1. **跟随系统（System）**：监听 Tauri 窗口主题变化与 `prefers-color-scheme`，同步更新 Windows 窗口标题栏深浅模式。
  2. **自定义时间切换（Schedule）**：用户配置浅色开始时间（如 `07:00`）与暗色开始时间（如 `19:00`），支持跨午夜区间（如 `22:00 – 06:00`）。采用“计算距下次切换点的精准定时器 + 窗口激活/系统唤醒时立即校时”机制，零轮询耗电且不漏切换。
  3. **手动固定（Manual）**：手动指定当前主题。
- **偏好主题绑定（对齐 VS Code）**：用户可分别指定“首选浅色主题”（默认 WCAG Light）与“首选暗色主题”（默认 WCAG Dark），从 Open VSX 或本地 `.vsix` 安装任意 VS Code 主题后，均可设为首选浅/暗主题并由自动切换调度器驱动。
- **四端联动**：切换主题时，React 外壳（含活动栏/侧边栏/原生标题栏）、Markdown 阅读区与 Shiki 代码高亮、CodeMirror 6 编辑器、Mermaid 图表配色同步更新。

### 4.7 分层插件系统（兼容 VS Code `.vsix` 主题 + 轻量自有扩展 API）

为兼顾“直接安装 VS Code 主题的丰富生态”与“Tauri 2 轻量级跨平台目标（不引入沉重的 Node.js VS Code Extension Host）”，插件系统采用**两层兼容架构**：

#### 第一层：原生兼容 VS Code 声明式 `.vsix` 扩展（零 JS 执行、全平台含 iOS 合规）
- **兼容范围**：
  1. **VS Code 配色主题（`contributes.themes`）**：直接解析 `.vsix`（ZIP 解包）内的 `extension/package.json` 及主题 JSON/JSONC 文件（支持 `include` 继承链与注释）。
  2. **VS Code Markdown 预览样式（`contributes.markdown.previewStyles`）**：直接加载扩展声明的 CSS 文件作用于阅读区。
- **VS Code 主题映射机制（`VSCodeThemeAdapter`）**：
  - 将 VS Code 标准 `colors` 键映射到 MDReader Design Tokens（例：`activityBar.background`、`sideBar.background`、`editor.background`、`editor.foreground`、`tab.activeBackground`、`textLink.foreground`、`focusBorder`、`gitDecoration.*` 等，缺失键按主题明暗类型自动回退至 WCAG 默认值以保证高可读性）；
  - 将 `tokenColors` 直接交给 **Shiki** 渲染代码块高亮，并提取核心语法色生成 **CodeMirror 6** 编辑器主题；
  - 根据主题 `type`（`light` / `dark` / `hcLight` / `hcDark`）自动适配 Mermaid 与窗口标题栏深浅模式。
- **内置与外部 100% 同构**：内置的 WCAG Light / WCAG Dark 主题同样使用标准 VS Code 主题 JSON 格式通过 `VSCodeThemeAdapter` 加载。

#### 第二层：MDReader 轻量原生功能插件（面向 Markdown 工作流）
- **设计定位**：不模拟庞杂的 `vscode.*` Node.js API，而是提供清晰精简的 `MDReaderPluginAPI`，聚焦文档场景：
  - `themes`：补充自定义 Markdown 排版与 PDF `print.css`；
  - `markdownPlugins`：扩展 `markdown-it` 语法（如 Callout、Wiki 链接、批注、PlantUML 等）；
  - `editorExtensions`：向 CodeMirror 6 注入轻量编辑增强（如 Vim 模式、快捷片段、字数统计）；
  - `commands` & `keybindings`：注册命令面板（`Ctrl+Shift+P`）动作与快捷键；
  - `uiSlots`：向活动栏、侧边栏、状态栏或右键菜单挂载扩展入口；
  - `exporters`：扩展导出格式（如单文件 HTML、长图 PNG、Word 等）。
- **安全与安装管理**：所有外部插件统一存放于应用数据目录的 `plugins/` 下；声明式 `.vsix` 主题禁止执行任何 JS 与加载外链；功能插件仅能访问受控 `MDReaderPluginAPI`，并在插件详情页明确展示所需权限。

---

## 5. 跨平台防返工边界（为未来多端预留）

| 维度 | Windows（首期实现） | Linux / macOS（后续） | iPhone / iPad（后续） | 前期隔离约束 |
| :--- | :--- | :--- | :--- | :--- |
| **WebView 内核** | WebView2 (Chromium) | WebKitGTK / WKWebView | WKWebView | CSS 遵循 WebKit/Chromium 通用标准，不依赖 Chromium 私有特性 |
| **文件路径与工作区** | `\` 分隔符 + 盘符 | POSIX `/` 路径 | iOS 文件沙盒 / 文件夹授权 | 前端禁止拼接 `\`，统一走 Rust 路径工具；以“工作区文件夹”为核心抽象 |
| **工作台布局** | 左侧活动栏 + 侧边栏 + 顶部标签 | 左侧活动栏 + 侧边栏 + 顶部标签 | iPad 抽屉式侧边栏 / iPhone 底部导航与单栏 | `TabStore`、业务面板与核心渲染/编辑引擎与最外层响应式壳解耦 |
| **Git 能力** | Rust 封装本机 `git` CLI | Rust 封装本机 `git` CLI | 隐藏或后续按需评估纯 Rust `gix` | Git 功能作为可选能力模块，通过 IPC 能力探测按平台显隐 |
| **PDF 导出** | `ICoreWebView2_7::PrintToPdf` | `WebKitPrintOperation` / `NSPrintOperation` | `UIPrintPageRenderer` | 前端只调用统一 `export_pdf` IPC，实现封装在 Rust `platform/pdf/` |
| **VS Code `.vsix` 主题** | 全支持（Open VSX + 本地导入） | 全支持 | 全支持（0 JS 纯数据，符合 App Store 规范） | 主题解析纯声明式处理，无任何动态代码执行 |

---

## 6. 规划中的工程源码目录结构（`Project/`）

待环境就绪后，在 `Project/` 下初始化的推荐目录组织如下：

```text
Project/
├── src/                           # React + TypeScript 前端源码
│   ├── app/                       # 应用入口、类 VS Code 工作台外壳（活动栏/侧边栏/标签栏/状态栏）
│   ├── features/                  # 左侧活动栏四大内置功能面板
│   │   ├── explorer/              # 资源管理器（目录树、文件操作、已打开文档、大纲 Outline）
│   │   ├── search/                # 单文件与跨工作区全局搜索替换面板
│   │   ├── git/                   # Git 变更列表、暂存/提交/分支/历史与 Diff 视图
│   │   └── marketplace/           # 插件市场（Open VSX 检索、主题专区、已安装管理、.vsix 导入）
│   ├── core/
│   │   ├── markdown/              # markdown-it 管线、Shiki(TextMate)、KaTeX、Mermaid 缓存、DOMPurify
│   │   ├── editor/                # CodeMirror 6 封装、Diff Merge 视图、同步滚动
│   │   ├── theme/                 # ThemeEngine、VSCodeThemeAdapter、WCAG 内置主题 JSON、定时调度器
│   │   ├── plugins/               # .vsix/.zip 运行时与各大 Registry（Theme/Markdown/Command/Slot）
│   │   └── platform/              # Tauri IPC 强类型封装层（隔离底层差异）
│   ├── stores/                    # Zustand 状态管理（tabStore, workspaceStore, searchStore, gitStore, pluginStore, settingsStore）
│   ├── components/                # 通用 UI 组件（弹窗、PDF 导出配置、设置页、命令面板）
│   └── styles/                    # Design Tokens、基础样式、@media print 打印样式
├── src-tauri/                     # Rust / Tauri 2 后端源码
│   ├── src/
│   │   ├── main.rs / lib.rs       # Tauri 初始化、单实例注册、启动参数处理
│   │   ├── commands/              # IPC 命令（文件与工作区、全局搜索替换、Git、PDF 导出、插件管理）
│   │   ├── search/                # 基于 ignore + grep-searcher 的高性能搜索与批量替换
│   │   ├── git/                   # 系统 git CLI 适配与状态/Diff/提交封装
│   │   ├── plugins/               # 本地 plugins/ 目录管理、Open VSX 下载、.vsix/.zip 安全解包校验
│   │   ├── watcher/               # 本地文件与 .git 目录监听防抖派发
│   │   └── platform/              # 分平台适配实现（windows/pdf.rs 等）
│   ├── icons/                     # Windows .ico 及多尺寸图标
│   ├── Cargo.toml
│   └── tauri.conf.json            # 应用元数据、文件关联(.md)、NSIS/MSI 打包配置
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 7. 分阶段开发里程碑与验收标准

### M0：环境就绪与工作台骨架搭建
- **任务**：按 `Docs/01-Windows开发环境搭建手册.md` 安装 MSVC 与 Rust；在 `Project/` 初始化 Tauri 2 + React + TS + Vite 工程；搭建类 VS Code 左侧活动栏 + 可折叠侧边栏 + 主标签区 + 状态栏基础外壳并打通 IPC。
- **验收标准**：`npm.cmd run tauri dev` 成功启动桌面窗口，活动栏切换与侧边栏拖拽/折叠流畅，Rust 测试命令可正常返回。

### M1：多标签阅读器 MVP + 资源管理器 + WCAG 双主题
- **任务**：
  - 实现 `TabStore`、顶部标签栏、菜单/拖拽打开、关闭确认、智能去重与 Tauri 单实例外部双击开新标签；
  - 实现活动栏 **资源管理器面板**（目录树浏览、新建/重命名/删除文件与文件夹、底部可折叠大纲 Outline/TOC 滚动联动）；
  - 搭建 `ThemeEngine` 与 `VSCodeThemeAdapter`，以 VS Code 主题 JSON 格式内置 **WCAG Light / WCAG Dark**，完成 **手动 / 跟随系统（含标题栏同步）/ 自定义时间段** 三种切换模式。
- **验收标准**：双击多个 `.md` 文件均在单窗口以新标签打开且不重复；资源管理器与大纲交互流畅；明暗主题在系统切换与设定时间点均准确联动。

### M2：全离线扩展渲染能力（Shiki + KaTeX + Mermaid）
- **任务**：
  - 集成 GFM、`DOMPurify` 与 **Shiki** 代码高亮（消费当前主题 JSON 的 `tokenColors`）及一键复制；
  - 集成离线 **KaTeX**（行内/块级公式，防 `$` 误判）；
  - 集成离线 **Mermaid**（流程图、时序图等，带防抖、SVG 哈希缓存、明暗主题切换与语法容错）；
  - 完善 Windows 本地相对路径图片（含中文/空格路径）加载。
- **验收标准**：断网环境下，包含复杂表格、代码块、数学公式、多张 Mermaid 图表与本地图片的文档渲染完整、切换主题无明显卡顿。

### M3：CodeMirror 6 分屏编辑 + 全局搜索与替换 + 文件热重载
- **任务**：
  - 实现纯阅读 / 分屏实时预览 / 纯源码三态切换与拖拽调宽；
  - 集成 CodeMirror 6，保留每标签独立 `EditorState`（撤销/重做栈隔离），实现编辑/预览双向同步滚动、`Ctrl+S` 保存、新建与另存为；
  - 实现单文件查找/替换（`Ctrl+F`/`Ctrl+H`）与活动栏 **搜索与替换面板**（Rust `ignore` + `grep-searcher` 全局检索、正则/大小写/全词过滤、按文件分组预览与批量替换）；
  - 接入本地文件监听（未修改自动刷新，已修改提示冲突选择）。
- **验收标准**：多标签编辑切换不丢失撤销历史；万行级工作区全局搜索毫秒级返回，批量替换与已打开标签状态保持一致。

### M4：Git 版本管理面板与原生 PDF 导出
- **任务**：
  - 实现活动栏 **Git 面板**（Rust 封装系统 `git`：仓库识别、变更分组列表、暂存/取消暂存/放弃修改、Commit 提交、分支切换、Pull/Push、提交历史，以及基于 `@codemirror/merge` 的标签页 Diff 对比视图）；
  - 在 Rust `platform/windows/pdf.rs` 实现 WebView2 `ICoreWebView2_7::PrintToPdf` 导出命令、专用 `@media print` 样式、异步资源就绪等待与 PDF 导出配置弹窗（纸张、方向、边距、背景色、浅色打印/跟随当前主题）。
- **验收标准**：可在软件内完成日常文档改写 -> Diff 核对 -> 暂存提交全流程；导出的 PDF 文字可选中、矢量清晰，公式/代码高亮/Mermaid 完整无截断。

### M5：插件市场（Open VSX + VS Code `.vsix` 主题兼容）与 Windows 安装包交付
- **任务**：
  - 实现活动栏 **插件市场面板**：对接 Open VSX Registry 在线搜索/一键安装主题与扩展、支持本地 `.vsix`/`.zip` 导入、启用/禁用/卸载与首选浅暗主题绑定；
  - 验证多款热门 VS Code 主题（如 One Dark Pro、Dracula、Tokyo Night、Nord、GitHub Theme 等）通过 `.vsix` 直接安装并完整驱动界面 + Shiki + CodeMirror + Mermaid；
  - 开放 MDReader 轻量功能插件接口（提供 1 个示例 Markdown 语法扩展插件）；
  - 配置 `tauri.conf.json`：应用 `.ico` 图标、中文 NSIS 安装向导、`.md`/`.markdown` 文件关联、WebView2 引导检测；执行 `tauri build` 产出 Windows 安装包并做全链路安装/卸载/关联打开回归测试。
- **验收标准**：能从插件市场直接搜索安装常见 VS Code 主题并即时生效；在 Windows 系统中通过安装包完成安装，资源管理器双击 `.md` 正常单实例多标签打开，卸载无残留报错。

---

## 8. 已知风险与应对策略

1. **VS Code 主题色板键覆盖不全或对比度异常**：不同第三方 `.vsix` 主题可能只定义了部分 `colors` 键；`VSCodeThemeAdapter` 必须支持 `include` 继承链解析，并为缺失键按 `light`/`dark` 类型提供完整的 WCAG 回退默认值，同时确保 JSONC（含注释和尾逗号）解析健壮。
2. **Open VSX 网络访问与离线兼容**：部分国内网络访问 `open-vsx.org` 可能较慢，需支持自定义代理/自定义市场源地址，并始终保留本地 `.vsix` 离线拖入安装通道。
3. **本机未安装 Git 或大仓库性能问题**：Git 面板在未检测到 `git` 时优雅降级展示引导信息；大仓库状态刷新做防抖节流，避免频繁触发 `git status` 阻塞 UI。
4. **WebView2 `PrintToPdf` COM 调用与 UI 线程约束**：必须在主窗口 WebView 所属 STA 线程执行异步回调并通过 oneshot channel 返回 Rust Future，避免死锁。
5. **Mermaid 大文档编辑卡顿与正文 `$` 冲突**：Mermaid 通过 200ms 防抖 + `theme + hash` SVG 缓存避免闪动；数学公式采用严格 `$` 界定规则并跳过代码块内部。
6. **Windows SmartScreen 提示**：未签名的个人自制安装包在其他电脑首次安装时可能弹出 SmartScreen 警告（选择“更多信息 -> 仍要运行”即可）；后续若公开发布再在 CI 中接入代码签名证书。
