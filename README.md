<div align="center">

<img src="Project/src-tauri/icons/MDReader.png" alt="MDReader Logo" width="128" height="128" />

# MDReader

**纯本地、轻量级、高颜值 Markdown 阅读与编辑工作台**

基于 **Tauri 2 + Rust + React 19 + TypeScript** 构建，专为桌面端技术文档阅读、双屏写作与多工程文档管理打造。

[![Version](https://img.shields.io/badge/version-v1.0.3-2563eb?style=flat-square)](https://github.com/See-YouL/MDReader/releases/tag/v1.0.3)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0ea5e9?style=flat-square)](https://github.com/See-YouL/MDReader/releases)
[![Tauri](https://img.shields.io/badge/Tauri-2.x-f59e0b?style=flat-square)](https://v2.tauri.app/)
[![React](https://img.shields.io/badge/React-19-06b6d4?style=flat-square)](https://react.dev/)
[![License](https://img.shields.io/badge/license-GPL--3.0-16a34a?style=flat-square)](./LICENSE)

[下载安装包](https://github.com/See-YouL/MDReader/releases/latest) · [核心特性](#-核心特性) · [快捷操作](#-常用快捷键) · [本地构建](#-本地开发与构建) · [开源协议](#-开源协议)

</div>

---

## ✨ 为什么选择 MDReader

在日常开发与写作中，打开一个 `README.md` 或架构文档往往不需要启动庞大的 IDE，而传统轻量编辑器又缺少对流程图、公式、多工程标签分组和 Git Diff 的原生支持。**MDReader** 坚持 **100% 本地离线优先**，以原生桌面级性能提供接近 VS Code 的工作台体验：

- **极速启动 & 低内存占用**：Rust 后端 + 系统原生 WebView2，安装包仅约 7~9 MB，支持单实例窗口拉起与外部变更热重载。
- **即开即读，随时可写**：默认进入沉浸式纯阅读视图，一键切换「分屏同步滚动」或「纯源码编辑」。
- **与开发工作流深度融合**：内置工程目录自动分组、全局搜索替换、Git 版本管理、VS Code 主题/插件兼容以及一键设为 VS Code 默认 `.md` 打开方式。

---

## 🚀 核心特性

### 1. 三态阅读与编辑工作台
- **纯阅读 / 分屏预览 / 纯源码**：随时在三种视图间切换，分屏模式下支持双向同步滚动。
- **CodeMirror 6 源码编辑器**：按标签页独立隔离撤销/重做栈，支持行号定位与当前文档查找替换（`Ctrl+F` / `Ctrl+H`）。
- **文件监听与冲突保护**：本地外部修改实时热重载；若文档存在未保存编辑，提供冲突对比与安全提示。

### 2. 全离线富文本渲染管线
- **完整 GFM 支持**：表格、任务列表、脚注、删除线、自动链接与标题大纲（Outline）联动跳转。
- **数学公式（KaTeX）**：全离线渲染行内与块级 LaTeX 数学公式，内置防金额 `$` 符号误判保护。
- **流程图与图表（Mermaid）**：离线渲染 Mermaid 图表，内置 SVG 哈希缓存与语法容错降级。
- **代码高亮（Shiki）**：消费当前激活的 VS Code 主题配色，全离线精准语法高亮。
- **Callout 提示框**：原生支持 `> [!NOTE]`、`> [!TIP]`、`> [!WARNING]`、`> [!CAUTION]` 等高亮提示块及声明式扩展。

### 3. 多标签自定义分组与一键工程分组
- **自定义分组与胶囊折叠**：支持新建、重命名、拖拽跨组排序与折叠展开标签组；支持为单个标签页设置自定义显示别名（不修改磁盘原文件名）。
- **高区分度智能配色**：内置 10 色双主题高对比色板与 OKLab 感知色差 Max-Min 随机选色算法，避免相近色混淆。
- **一键按工程目录自动分组**：Rust 后端向上识别多种开发生态工作区，支持 **VS Code**（`.code-workspace`）、**Git**、**Altium Designer**、**Keil MDK5**、**IAR**、**STM32CubeIDE**、**KiCad**、**立创 EDA** 等 26 条内置规则及用户自定义规则，未命中时自动按父目录兜底分组，并持久化会话状态。

### 4. 工作区全局搜索与批量替换
- 基于 Rust `ignore` + `grep-searcher` 的高速本地检索，自动遵守 `.gitignore` 规则。
- 支持正则、大小写敏感、全词匹配，按文件分组高亮展示结果，支持点击精准跳行与带二次确认的协同批量替换。

### 5. 仿 VS Code 源代码管理与可视化 Diff
- 左侧活动栏内置仿 VS Code「源代码管理」面板，提供存储库/分支切换、统一「提交」分割按钮（支持智能自动暂存、提交并推送/同步、修改上次提交 Amend、撤销上次提交及发布/同步分支）、合并式更改列表与悬浮快捷操作。
- 点击任意变更文件即可在新标签页打开基于 `@codemirror/merge` 的**并排 / 行内 Git Diff** 对比视图：深度适配 `diffEditor.*` 主题配色，采用大片绿/红整块阴影标注、斜线对齐空位与 `+`/`-` 行号槽，最右侧内置红/绿/黄变更缩略图导航条（Overview Ruler），支持拖拽与点击直达变更块及折叠未变更行。
- 底部交互式**时间线（Timeline）**提供提交轨道线与分支/远端云端徽标，点击任意提交可展开该次提交涉及的全部变更文件并点击直接查看历史提交 Diff。

### 6. 原生矢量 PDF 导出
- 基于 Windows WebView2 原生 `PrintToPdf` 管线与专用 `@media print` 排版样式。
- 导出真正可选中、可检索、无损缩放的**原生矢量 PDF**，支持自定义纸张尺寸、方向、页边距与背景渲染选项。

### 7. VS Code 主题引擎与 Open VSX 插件兼容
- **主题无缝兼容**：内置 WCAG Dark / Light 高对比无障碍主题，支持跟随系统、按自定义时间段定时切换（支持跨午夜）。
- **Open VSX 插件市场与本地 `.vsix` 导入**：可直接检索并安装 Open VSX 热门 VS Code 主题与兼容扩展，自动同步应用到阅读区、工作台、CodeMirror 编辑器与 Shiki 代码块，并实时同步 Windows 原生标题栏明暗色。

### 8. 一键配置 VS Code 默认打开方式
- 在 MDReader **设置页 → 外部编辑器集成（VS Code）** 中，可一键完成配置：
  - 自动释放并静默安装内置 4.7 KB 离线极简桥接插件（`.vsix`），零网络依赖。
  - 自动备份 `%APPDATA%\Code\User\settings.json`，兼容 JSONC 注释与尾逗号进行安全增量配置。
  - 配置后在 VS Code 中点击 `.md` / `.markdown` 文件即可自动拉起或聚焦 MDReader 打开，同时保留右键回退至 VS Code 文本编辑器的退路，并支持随时一键恢复默认。

### 9. 仿 VS Code 一体化顶部栏与 Windows 原生桌面集成
- 无边框自定义一体化顶部栏深度适配内置及第三方 `.vsix` 主题配色，与活动栏、标签栏浑然一体；左侧集成「文件(F)」处理菜单，中间实时展示当前工作区名称并支持 `Ctrl+P` 快速检索文档与工作区，右侧集成新版本提示、窗口置顶（Pin）、侧边栏切换与原生风格窗口控制。
- 安装包自动注册 `.md` 与 `.markdown` 文件关联及专属文档图标，双击 Markdown 文件即可通过单实例直接打开。
- 支持从资源管理器直接拖拽文件或文件夹到窗口打开。

---

## 📥 下载与安装（Windows）

前往 [GitHub Releases](https://github.com/See-YouL/MDReader/releases) 页面下载最新正式版安装包（当前版本 **`v1.0.3`**）：

| 安装包类型 | 文件名 | 适用场景 |
| --- | --- | --- |
| **NSIS 安装包（推荐）** | [`MDReader_1.0.3_x64-setup.exe`](https://github.com/See-YouL/MDReader/releases/download/v1.0.3/MDReader_1.0.3_x64-setup.exe) | 个人用户首选，中文安装向导，默认当前用户目录免管理员权限快速安装，支持自动文件关联与卸载清理 |
| **MSI 安装包** | [`MDReader_1.0.3_x64_zh-CN.msi`](https://github.com/See-YouL/MDReader/releases/download/v1.0.3/MDReader_1.0.3_x64_zh-CN.msi) | 适合需要 Windows Installer 标准化部署或静默分发的场景 |

### 检查与安装更新

从 v1.0.0 升级时，请手动下载与原安装格式相同的安装包。先保存文档并退出 MDReader，再运行安装包按提示升级，无需提前卸载。

从 v1.0.1 起，MDReader 默认在每次启动约 4 秒后向 GitHub 查询最新正式版。检查不会上传文档、路径或注册表信息。离线时不打扰阅读。可在 **设置 → 关于与更新** 关闭启动检查、手动检查或忽略某个版本。

检测到新版后，MDReader 会优先提供与当前安装格式和架构匹配的下载链接。无法确认时，请在发布页自行选择。只有点击链接才会打开浏览器，应用不会自动运行安装包。

> **系统要求**：Windows 10 / Windows 11（64 位 x64）。Windows 11 及更新版 Windows 10 已内置 Microsoft Edge WebView2 运行时；若系统缺失，安装程序将自动静默引导安装。

---

## ⌨️ 常用快捷键

| 快捷键 | 功能说明 |
| --- | --- |
| `Ctrl + P` | 顶部快速搜索文档与工作区名 |
| `Ctrl + S` | 保存当前文档 |
| `Ctrl + F` | 当前文档内查找 |
| `Ctrl + H` | 当前文档内查找与替换 |
| `Ctrl + W` | 关闭当前标签页 |
| `Ctrl + Tab` | 切换标签页 |

---

## 🛠️ 本地开发与构建

完整的 Windows 开发环境配置（Node.js、Rust、MSVC Build Tools、WebView2）请参考 [Windows 开发环境搭建手册](./Docs/01-Windows开发环境搭建手册.md)。

```powershell
# 1. 克隆仓库
git clone https://github.com/See-YouL/MDReader.git
cd MDReader/Project

# 2. 安装前端依赖
npm install

# 3. 启动桌面端开发模式（热重载）
npm run tauri dev

# 4. 类型检查与 Rust 单元测试
npm run typecheck
cargo test --manifest-path src-tauri/Cargo.toml

# 5. 构建 Windows 正式安装包（NSIS .exe 与 MSI .msi）
npm run tauri build
```

构建产物将生成于 `Project/src-tauri/target/release/bundle/` 目录下。

---

## 🧱 技术栈

- **桌面端框架**：[Tauri 2](https://v2.tauri.app/) + [Rust](https://www.rust-lang.org/)（文件系统、工程识别、`ignore` / `grep-searcher` 全局检索、`notify` 热重载、Git CLI 封装、WebView2 原生 PDF 导出、Open VSX / `.vsix` 插件管理）
- **前端界面**：[React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) + [Vite 6](https://vite.dev/) + [Zustand](https://zustand-demo.pmnd.rs/)
- **编辑与渲染**：[CodeMirror 6](https://codemirror.net/)（含 `@codemirror/merge`）、[markdown-it](https://github.com/markdown-it/markdown-it)、[Shiki](https://shiki.style/)、[KaTeX](https://katex.org/)、[Mermaid](https://mermaid.js.org/)、[DOMPurify](https://github.com/cure53/DOMPurify)

---

## 📄 开源协议

本项目采用 **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** 开源协议。

- 你可以自由使用、学习、修改和分发本软件及其源代码；
- 任何基于本项目修改并对外分发（包括商业分发）的衍生作品，**必须同样采用 GPL-3.0 协议开放全部源代码**，并保留原作者版权与协议声明；
- 本软件按「原样（AS IS）」提供，不附带任何明示或暗示的担保。

Copyright © 2026 MDReader Contributors
