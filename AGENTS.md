# AGENTS.md

本文件为 `MDReader` 工程供 AI Agent 调用的规则文件。**任何 AI 工具在访问或操作本工程前，都必须先完整阅读并严格遵守本文件中的所有规则。**

## 核心规则

1. **强制前置阅读**
   任何 AI 工具在访问、分析或操作本工程前，都需要先访问并阅读本文件（`AGENTS.md`）。

2. **变更前必须向用户确认**
   在进行任何**新增、删除或修改**文件或文件夹的操作之前，都必须先向用户确认，**不得私自新增、删除或修改任何文件或文件夹**。

3. **操作后顶部追加日志**
   在进行任何文件修改操作（新增、删除、修改文件或文件夹）后，都需要在 [Operation.md](./Operation.md) 文件的日志顶部追加本次操作的日志记录。

4. **同步更新工程目录结构**
   在进行文件修改操作后，需要在 [AGENTS.md](./AGENTS.md) 文件中重新修改并整理该工程的目录结构，确保目录结构与实际工程保持一致。[README.md](./README.md) 仅作为软件介绍界面，不加入工程目录结构。

## 操作日志规范（Operation.md）

所有 AI 工具在向 `Operation.md` 写入操作日志时，必须遵循以下格式：

1. **顶部追加**：每次记录都必须在 `Operation.md` 日志区域的最顶部进行追加（时间倒序，最新记录位于最上方）。
2. **必填内容**：每条日志必须完整记录以下五项信息：
   - **日期时间**
   - **修改的文件**（含新增/修改/删除的具体文件路径）
   - **修改文件的作用**
   - **Agent 工具**（进行本次操作的 Agent 工具名称）
   - **大语言模型**（进行本次操作的大语言模型名称）

## 工程目录结构

```text
MDReader/
├── .github/workflows/                          # GitHub Actions 工作流
│   └── windows-upgrade.yml                     # 只读验收公开版本的 EXE/MSI 同格式覆盖升级
├── Docs/                                       # 编写的手册文件
│   └── 01-Windows开发环境搭建手册.md            # Windows 本地开发环境安装与验收指南
├── Plan/                                       # 计划文件
│   ├── 01-MDReader架构设计与开发计划.md         # 产品架构、插件/主题设计与分阶段里程碑
│   ├── 02-MDReader应用图标设计与安装包制作计划.md # Logo 选稿、应用与文档图标替换、双格式打包及升级验收
│   ├── 03-MDReader标签页自定义分组与一键工程分组计划.md # 标签页自定义分组、多工作区一键工程分组与持久化设计计划
│   ├── 04-MDReader一键配置VSCode默认打开方式计划.md # MDReader 设置页内置一键配置/恢复 VS Code 默认打开 .md 方案计划
│   ├── 05-MDReader-v1.0开源发布与文档升级计划.md # v1.0.0 开源发布、README/AGENTS 文档改造、GPL-3.0 协议与 gh CLI 自动化发布计划
│   ├── 06-MDReader-v1.0.1在线检查更新计划.md    # v1.0.1 每次启动检查更新、EXE/MSI 自动识别与同格式升级计划
│   ├── 07-MDReader-v1.0.2仿VSCode一体化顶部栏与文件菜单计划.md # v1.0.2 无边框一体化顶部栏、主题同色融合、文件菜单迁移与双格式安装包发布计划
│   ├── [BIG]-08-MDReader官方插件生态与Neovim原生集成计划.md # [BIG] 大版本长期规划：官方插件源 JSON、主题市场严格过滤、Extension 目录及原生 Neovim 插件集成
│   ├── 09-MDReader-v1.0.3仿VSCode-Git版本管理与Diff体验升级计划.md # v1.0.3 仿 VS Code 源代码管理统一提交按钮、Diff 整块阴影与右侧缩略图指引及可展开时间线计划
│   └── 10-MDReader-v1.1.0工作台多工作区与视觉体验全面升级计划.md # v1.1.0 可拖拽栏目、仿 VS Code 设置菜单、系统代理、多根/多窗口工作区、Minimap/彩虹缩进、自动隐藏滚动条、双语与 WCAG 校色计划
├── Project/                                    # 工程文件（Tauri 2 + React + TS + Vite）
│   ├── src/                                    # React + TypeScript 前端源码
│   │   ├── app/                                # 应用入口与工作台外壳
│   │   │   ├── App.tsx                         # 根组件
│   │   │   └── WorkbenchShell.tsx              # 工作台、欢迎页 Logo、版本显示、单实例/拖拽监听与主题调度
│   │   ├── components/                         # 通用与主内容区组件
│   │   │   ├── ConfirmDialog.tsx               # 二次确认弹窗（未保存关闭 / 移入回收站 / 批量替换 / Git 放弃与智能提交 / 插件卸载）
│   │   │   ├── DiffOverviewRuler.tsx           # Diff 编辑器最右侧红/绿/黄变更缩略图导航条与实时视口拖拽滑块
│   │   │   ├── DocumentWorkspaceView.tsx       # 纯阅读/分屏预览/纯源码三态切换、同步滚动、PDF 导出与冲突提示条
│   │   │   ├── ExtensionDetailView.tsx         # 插件详情标签页（权限声明、主题快速应用与 README 渲染）
│   │   │   ├── FindReplaceBar.tsx              # 当前文档内查找与替换浮条（Ctrl+F / Ctrl+H）
│   │   │   ├── GitDiffView.tsx                 # 基于 @codemirror/merge 的仿 VS Code 整块阴影 Diff 对比视图（支持并排/行内、折叠未变行与右侧缩略图）
│   │   │   ├── MarkdownEditorPane.tsx          # CodeMirror 6 源码编辑面板（独立状态与行定位）
│   │   │   ├── MarkdownReaderView.tsx          # Markdown 纯阅读视图、大纲滚动联动与内链跳转
│   │   │   ├── PdfExportModal.tsx              # 原生矢量 PDF 导出配置弹窗与打印就绪管线
│   │   │   ├── SettingsView.tsx                # 主题切换模式、定时调度与首选主题（含 .vsix 主题）设置页
│   │   │   ├── TabBar.tsx                      # 多标签页栏（支持 markdown / diff / extension-detail / settings 标签）
│   │   │   ├── TitleBar.tsx                    # 仿 VS Code 无边框一体化顶部栏（文件菜单、工作区快速搜索、更新提示、置顶与窗口控制）
│   │   │   └── UpdateCard.tsx                  # 关于与更新、同格式下载及启动通知
│   │   ├── core/                               # 核心抽象层
│   │   │   ├── editor/                         # CodeMirror 6 编辑器核心适配
│   │   │   │   ├── codemirrorTheme.ts          # 从当前 VS Code 主题 JSON 动态生成编辑器配色
│   │   │   │   └── editorStateCache.ts         # 按标签隔离的 EditorState 撤销/重做栈缓存
│   │   │   ├── git/                            # Git 源代码管理与 Diff 缩略图核心纯逻辑
│   │   │   │   ├── commitActionState.ts        # 仿 VS Code 统一提交/同步/发布主按钮与智能提交状态机
│   │   │   │   └── diffOverview.ts             # Diff 变更块红/绿/黄分类、比例坐标与缩略图滚动映射算法
│   │   │   ├── markdown/                       # Markdown 全离线解析与扩展渲染
│   │   │   │   ├── mathPlugin.ts               # KaTeX 离线数学公式插件（防金额 $ 误判）
│   │   │   │   ├── mermaidRenderer.ts          # Mermaid 离线图表渲染、SVG 哈希缓存与语法容错
│   │   │   │   ├── renderer.ts                 # markdown-it + GFM + KaTeX + 动态插件 + DOMPurify 渲染管线
│   │   │   │   └── shikiHighlighter.ts         # Shiki 离线代码高亮（消费当前 VS Code 主题 JSON）
│   │   │   ├── platform/                       # 跨平台桥接封装
│   │   │   │   └── ipc.ts                      # Tauri IPC、Git、PDF 导出、插件市场、全局搜索与文件监听封装
│   │   │   ├── plugins/                        # 分层声明式插件运行时与扩展 API
│   │   │   │   ├── builtin/                    # 内置示例功能插件
│   │   │   │   │   └── calloutPlugin.ts        # Callout 提示框语法扩展（支持自定义声明式 Callout）
│   │   │   │   ├── pluginApi.ts                # MDReaderPluginAPI 轻量扩展接口定义
│   │   │   │   └── pluginRuntime.ts            # .vsix 主题/预览 CSS/Callout 运行时同步与挂载管理
│   │   │   ├── tabs/                           # 标签页分组与工程目录识别核心逻辑
│   │   │   │   ├── groupColorAllocator.ts      # 10 色双主题高区分度色板与 OKLab Max-Min 随机选色算法
│   │   │   │   └── projectRules.ts             # 内置多生态工作区/工程识别规则表与规则合并器
│   │   │   ├── titlebar/                       # 一体化顶部栏核心逻辑
│   │   │   │   └── quickOpen.ts                # 当前工作区名称解析与文档/工作区名快速搜索过滤引擎
│   │   │   └── theme/                          # 主题引擎与 VS Code 主题兼容适配
│   │   │       ├── builtins/                   # 内置标准 VS Code 主题 JSON
│   │   │       │   ├── wcag-dark.json          # 内置 WCAG Dark 主题定义
│   │   │       │   └── wcag-light.json         # 内置 WCAG Light 主题定义
│   │   │       ├── schedule.ts                 # 自定义明暗切换时间调度计算（支持跨午夜）
│   │   │       ├── themeEngine.ts              # 主题注册表（内置 + 外部 .vsix）与自动切换/标题栏同步引擎
│   │   │       └── vscodeThemeAdapter.ts       # JSONC 解析与 VS Code 颜色到 Design Tokens 映射
│   │   ├── features/                           # 左侧活动栏四大内置功能面板
│   │   │   ├── explorer/                       # 资源管理器模块
│   │   │   │   └── ExplorerPanel.tsx           # 已打开文档、工作区目录树 CRUD 与底部大纲 Outline
│   │   │   ├── git/                            # Git 版本管理模块
│   │   │   │   └── GitPanel.tsx                # 仿 VS Code 源代码管理面板（统一提交分割按钮、合并更改列表与可展开时间线）
│   │   │   ├── marketplace/                    # 插件市场模块
│   │   │   │   └── MarketplacePanel.tsx        # Open VSX 检索、热门主题专区、本地 .vsix/.zip 导入与已安装管理
│   │   │   └── search/                         # 搜索与替换模块
│   │   │       └── SearchPanel.tsx             # 工作区全局搜索与批量替换面板（分组高亮与跳行）
│   │   ├── stores/                             # Zustand 状态管理
│   │   │   ├── gitStore.ts                     # Git 状态、智能提交/同步/Amend、时间线提交文件懒加载与 Diff 调度状态
│   │   │   ├── pluginStore.ts                  # 已安装插件、Open VSX 市场源/代理配置与运行时同步状态
│   │   │   ├── searchStore.ts                  # 全局搜索条件、分组结果与协同批量替换状态
│   │   │   ├── settingsStore.ts                # 主题模式、首选主题与定时切换及更新偏好持久化
│   │   │   ├── tabStore.ts                     # 多标签状态（markdown/diff/extension-detail/settings）、保存与热重载
│   │   │   ├── updateStore.ts                  # 启动检查调度、并发去重与更新提示状态
│   │   │   ├── workbenchStore.ts               # 工作台面板、侧边栏宽/折叠与 IPC 诊断状态
│   │   │   └── workspaceStore.ts               # 工作区根目录、目录树展开缓存与文件 CRUD
│   │   ├── styles/                             # 样式与设计系统
│   │   │   ├── print.css                       # PDF 导出专用 @media print 矢量排版样式
│   │   │   ├── tokens.css                      # 基础回退 CSS Design Tokens
│   │   │   └── workbench.css                   # 工作台、分屏编辑、Git/Diff、插件市场、Callout 与阅读排版样式
│   │   ├── types/                              # 前端补充类型声明
│   │   │   └── markdown-it-plugins.d.ts        # markdown-it GFM 扩展插件类型声明
│   │   ├── main.tsx                            # 前端渲染入口
│   │   └── vite-env.d.ts                       # Vite 客户端类型声明
│   ├── src-tauri/                              # Rust / Tauri 2 后端源码
│   │   ├── capabilities/                       # Tauri 2 窗口权限配置
│   │   │   └── default.json                    # 主窗口与 dialog/opener/window 权限声明
│   │   ├── icons/                              # 桌面多尺寸 PNG、ICO、ICNS 与其他平台图标
│   │   │   ├── MDReader.png                    # B2 烟灰玻璃应用图标母版（1024 × 1024）
│   │   │   ├── document-md.svg                 # .md 文档图标母版（M）
│   │   │   ├── document-md.ico                 # .md 多尺寸文档图标
│   │   │   ├── document-markdown.svg           # .markdown 文档图标母版（下箭头与横线）
│   │   │   └── document-markdown.ico           # .markdown 多尺寸文档图标
│   │   ├── resources/                          # 内嵌二进制资源目录
│   │   │   └── mdreader-vscode-bridge.vsix     # 内嵌极简 VS Code 桥接插件包（离线一键安装）
│   │   ├── src/                                # Rust 源码
│   │   │   ├── commands/                       # Tauri IPC 命令模块
│   │   │   │   ├── fs.rs                       # 目录树读取、工作区文档索引、文件读写/CRUD、回收站删除、路径解析及单测
│   │   │   │   ├── mod.rs                      # 命令模块导出
│   │   │   │   ├── project_detect.rs           # 多工作区/工程目录向上识别引擎（分层优先级与父目录兜底）及单测
│   │   │   │   ├── system.rs                   # 后端连通性 ping 与运行时信息命令及单测
│   │   │   │   ├── updater.rs                  # 正式版查询、安装类型识别、资产校验与单测
│   │   │   │   ├── vscode_integration.rs       # VS Code 环境探测、桥接插件安装/卸载、JSONC 安全配置及单测
│   │   │   │   └── window.rs                   # 原生窗口标题栏明暗主题同步命令
│   │   │   ├── git/                            # Git CLI 安全封装模块
│   │   │   │   └── mod.rs                      # 仓库状态、Diff 原文、Stage/Commit/Amend/Undo/Sync/时间线提交文件与历史 Diff 及单测
│   │   │   ├── platform/                       # 分平台原生能力适配层
│   │   │   │   ├── windows/                    # Windows 平台原生实现
│   │   │   │   │   ├── mod.rs                  # Windows 平台模块导出
│   │   │   │   │   └── pdf.rs                  # WebView2 ICoreWebView2_7::PrintToPdf 导出实现
│   │   │   │   └── mod.rs                      # 跨平台 export_pdf 统一 IPC 入口
│   │   │   ├── plugins/                        # 插件目录管理与 Open VSX 客户端模块
│   │   │   │   ├── mod.rs                      # .vsix/.zip 安全解包校验、JSONC include 继承解析、启停/卸载及单测
│   │   │   │   └── openvsx.rs                  # Open VSX Registry 搜索、详情、下载与代理/SHA-256 校验
│   │   │   ├── search/                         # 高速文本检索与批量替换模块
│   │   │   │   └── mod.rs                      # ignore + grep-searcher 全局搜索/替换及单元测试
│   │   │   ├── watcher/                        # 本地文件热重载监听模块
│   │   │   │   └── mod.rs                      # notify 引用计数监听、防抖派发与自写入抑制
│   │   │   ├── lib.rs                          # Tauri 初始化、单实例、文件监听、Git/PDF/插件等 IPC 注册
│   │   │   └── main.rs                         # 桌面端可执行入口
│   │   ├── build.rs                            # Tauri 构建脚本
│   │   ├── Cargo.lock                          # Rust 依赖版本锁文件
│   │   ├── Cargo.toml                          # Rust 工程依赖配置
│   │   ├── installer-hooks.nsh                 # NSIS 文档图标注册、关联备份和卸载处理
│   │   ├── installer.wxs                       # WiX 安装模板与两种 Markdown 文件类型的图标映射
│   │   └── tauri.conf.json                     # Tauri 应用元数据、.md/.markdown 文件关联与中文 NSIS/MSI 打包配置
│   ├── tests/                                  # 前端自动化测试
│   │   ├── git.test.mjs                        # Git 统一提交状态机、Diff 红/绿/黄缩略图映射与 diffEditor 主题适配测试
│   │   ├── titlebar.test.mjs                   # 顶部栏工作区名解析、快速搜索过滤及主题同色适配测试
│   │   └── updates.test.mjs                    # 启动、离线、并发检查、忽略版本与下载按钮渲染测试
│   ├── vscode-bridge/                          # 内置极简 VS Code 桥接插件源码与打包脚本
│   │   ├── build-vsix.mjs                      # 零依赖 VSIX 打包脚本（输出至 src-tauri/resources/）
│   │   ├── extension.js                        # CustomReadonlyEditor 与右键快捷打开 MDReader 实现
│   │   └── package.json                        # VS Code 桥接插件清单（customEditors / commands / configuration）
│   ├── .gitignore                              # 工程忽略规则
│   ├── index.html                              # Vite HTML 入口模板
│   ├── package-lock.json                       # npm 依赖版本锁文件
│   ├── package.json                            # 前端依赖与开发构建脚本
│   ├── tsconfig.json                           # TypeScript 编译配置
│   ├── tsconfig.node.json                      # Vite/Node 侧 TypeScript 配置
│   └── vite.config.ts                          # Vite 开发服务器与构建配置
├── AGENTS.md                                   # AI Agent 规则文件（所有 AI 工具访问工程前必读）
├── LICENSE                                     # GNU GPL v3.0 开源许可证
├── MDReader.code-workspace                     # 工作区配置文件
├── Operation.md                                # AI Agent 操作日志文件
└── README.md                                   # 软件介绍文档（面向用户的产品介绍页，不包含工程目录结构）
```
