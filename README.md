<div align="center">

<img src="Project/src-tauri/icons/MDReader.png" alt="MDReader Logo" width="112" height="112" />

# MDReader

**专为「跨工程阅读 Markdown 文档」打造的纯本地轻量级工作台**

[![Version](https://img.shields.io/badge/version-v1.1.0-005fb8?style=flat-square)](https://github.com/See-YouL/MDReader/releases/tag/v1.1.0)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0ea5e9?style=flat-square)](https://github.com/See-YouL/MDReader/releases)
[![Tauri](https://img.shields.io/badge/Tauri-2.x-f59e0b?style=flat-square)](https://v2.tauri.app/)
[![React](https://img.shields.io/badge/React-19-06b6d4?style=flat-square)](https://react.dev/)
[![License](https://img.shields.io/badge/license-GPL--3.0-16a34a?style=flat-square)](./LICENSE)

**简体中文** | [English](./README.en.md)

[立即下载 v1.1.0](https://github.com/See-YouL/MDReader/releases/latest) · [跨工程阅读](#-核心定位解决跨工程阅读-markdown-文档痛点) · [多工作区设计](#-王牌特性-a多工作区设计多工程文档同窗口管理) · [按工程标签分组](#-王牌特性-b一键按工程自动标签页分组) · [VS Code 一键配置](#-王牌特性-cvs-code-一键配置默认打开)

<br />

<img src="Assets/demos/hero-workbench-dark-light.png" alt="MDReader WCAG Dark & Light Workbench" width="90%" />

</div>

---

## 🎯 核心定位：解决「跨工程阅读 Markdown 文档」痛点

同时维护固件工程、硬件资料、后端仓库与方案笔记时，为了看几个 `README.md` / 架构文档开三四个笨重 IDE 既占内存又频繁切窗。**MDReader** 坚持 **100% 纯本地离线优先**，基于 Rust + Tauri 2（安装包约 7~9 MB），让你在一个极速轻量窗口里集中驾驭所有工程的 Markdown 文档：

<div align="center">
<img src="Assets/demos/01-cross-project-reading.gif" alt="跨工程集中阅读 Markdown 演示" width="84%" />
</div>

- **秒开不吃内存**：无需启动重型 IDE，单实例毫秒唤起，本地修改实时热重载。
- **跨工程集中视野**：在同一窗口穿梭多个软硬件工程文档，阅读态零干扰、随时切分屏写作。
- **全离线富文本管线**：原生离线渲染 GFM 表格、KaTeX 数学公式、Mermaid 流程图、Shiki 代码高亮与 Callout 提示框。

---

## 🗂️ 王牌特性 A：多工作区设计——多工程文档同窗口管理

通过左侧资源管理器顶部的 **工作区管理器**，把分散在不同磁盘路径下的多个工程目录装进同一个窗口，彻底告别切窗焦虑：

<div align="center">
<img src="Assets/demos/04-workspace-manager-resize.gif" alt="多工作区同窗口管理与侧边栏拖拽演示" width="84%" />
</div>

- **同一窗口挂载多个工程目录**：同时浏览多个仓库目录树，`Ctrl+P` 跨工程秒搜所有 `.md` 文档，Git 面板支持一键切换任意挂载仓库。
- **工作区方案保存与重命名**：将常用的多工程组合保存为命名工作区，随时重命名、一键切换或删除。
- **支持多窗口独立多开**：需要双屏对照时一键「在新窗口打开」，主题、中英语言与代理偏好跨窗口即时同步。
- **侧边栏自由拖拽调高**：资源管理器（4 栏）与源代码管理（3 栏）均可拖动分隔条自由分配高度。

---

## 🏷️ 王牌特性 B：一键按工程自动标签页分组

跨工程打开十几个文档后标签栏一片混乱？点击右上角 **一键按工程分组**，瞬间按真实工程归属井然有序：

<div align="center">
<img src="Assets/demos/02-auto-project-grouping.gif" alt="一键按工程自动标签页分组演示" width="84%" />
</div>

- **内置 26+ 软硬件工程识别规则**：Rust 后端自动向上识别 **VS Code**（`.code-workspace`）、**Git**、**Keil MDK5**、**IAR**、**Altium Designer**、**KiCad**、**STM32CubeIDE**、**立创 EDA** 等工程标记，支持自定义规则与父目录兜底。
- **高区分度智能配色与折叠胶囊**：OKLab 感知色差算法自动分配不撞色分组标签，支持一键折叠/展开、拖拽排序与标签自定义别名。

---

## ⚡ 王牌特性 C：VS Code 一键配置默认打开

既想在 VS Code 写代码，又想点击 `.md` 时直接用 MDReader 沉浸式阅读？**设置 → 外部编辑器集成** 一键搞定：

<div align="center">
<img src="Assets/demos/03-vscode-one-click.gif" alt="VS Code 一键配置默认打开演示" width="84%" />
</div>

- **离线零网络配置**：内置 4.7 KB 极简桥接插件（`.vsix`）一键静默安装，自动备份 `%APPDATA%\Code\User\settings.json` 并安全增量写入。
- **随时一键还原**：保留在 VS Code 右键「打开方式 → 文本编辑器」的退路，也可在设置页随时一键恢复 VS Code 默认设置。

---

## ✨ 源码视觉跃升、渲染 Diff 与极简工作台

<div align="center">
<img src="Assets/demos/05-editor-diff-and-settings.gif" alt="源码 Minimap、彩虹缩进、Markdown 渲染 Diff 与设置菜单演示" width="84%" />
</div>

| 亮点模块 | 核心体验 |
| :--- | :--- |
| **Git Diff 双栏 Markdown 渲染对比** | 查看 `.md` 变更时可一键在「并排源码 / 行内源码 / **渲染对比**」间切换，两侧完整渲染富文本并标出红/绿变更块，联动同步滚动与右侧缩略图 |
| **源码 Minimap & 彩虹缩进** | 纯源码与分屏右侧内置可拖动/点击跳转代码缩略图，搭配高对比度鲜艳语法高亮与行首空格/TAB 彩虹缩进层次 |
| **仿 VS Code 设置菜单 & 真实 WCAG 校色** | 左下角齿轮弹出仿 VS Code 二级菜单 + 双栏分类设置页；内置 1:1 校色的 WCAG Dark（纯黑）与 WCAG Light（纯白）高对比双主题 |
| **分区缩放 & 自动隐藏滚动条** | `Ctrl + +/-` 与 `Ctrl + 滚轮` 自动区分文档字号与全局 UI 缩放；全站滚动条自动隐藏、悬停/滚动时柔和显现 |
| **中英双语 & 默认系统代理** | 应用内实时切换简体中文 / English；内置统一 Proxy 设置（默认跟随 Windows 系统代理）；安装包自动检测并引导关闭运行中的窗口 |

---

## 📥 下载与安装（Windows）

前往 [GitHub Releases](https://github.com/See-YouL/MDReader/releases) 下载最新正式版（当前版本 **`v1.1.0`**）：

| 安装包类型 | 文件名 | 适用场景 |
| --- | --- | --- |
| **NSIS 安装包（推荐）** | [`MDReader_1.1.0_x64-setup.exe`](https://github.com/See-YouL/MDReader/releases/download/v1.1.0/MDReader_1.1.0_x64-setup.exe) | 个人用户首选，免管理员权限快速安装，支持自动检测关闭运行中的进程、文件关联与同格式覆盖升级 |
| **MSI 安装包** | [`MDReader_1.1.0_x64_zh-CN.msi`](https://github.com/See-YouL/MDReader/releases/download/v1.1.0/MDReader_1.1.0_x64_zh-CN.msi) | 适合 Windows Installer 标准化部署，支持 Restart Manager 检测运行中实例 |

> **系统要求**：Windows 10 / Windows 11（64 位 x64），内置或自动静默引导 Microsoft Edge WebView2 运行时。

---

## ⌨️ 常用快捷键

| 快捷键 | 功能说明 |
| :--- | :--- |
| `Ctrl + P` | 顶部跨工程快速检索文档与工作区名 |
| `Ctrl + E` | 阅读 / 分屏实时编辑一键切换 |
| `Ctrl + F` / `Ctrl + H` | 当前文档内查找 / 替换 |
| `Ctrl + +/-` / `Ctrl + 滚轮` | 文档内调节文档字号 / 文档外调节全局 UI 缩放（`Ctrl + 0` 重置） |
| `Ctrl + S` / `Ctrl + Shift + S` | 保存 / 另存为 |
| `Ctrl + B` / `Ctrl + ,` | 折叠侧边栏 / 打开设置 |

---

## 🛠️ 本地开发与构建

完整 Windows 环境搭建请参阅 [Windows 开发环境搭建手册](./Docs/01-Windows开发环境搭建手册.md)。

```powershell
git clone https://github.com/See-YouL/MDReader.git
cd MDReader/Project
npm install
npm run tauri dev     # 桌面端热重载开发
npm run typecheck     # TypeScript 类型检查
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri build   # 构建 Windows NSIS (.exe) 与 MSI (.msi) 安装包
```

---

## 📄 开源协议

本项目采用 **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** 开源协议。

Copyright © 2026 MDReader Contributors
