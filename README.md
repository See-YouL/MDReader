<div align="center">

<img src="Project/src-tauri/icons/MDReader.png" alt="MDReader Logo" width="112" height="112" />

# MDReader

**专为「跨工程阅读 Markdown 文档」打造的纯本地轻量级工作台**

[![Version](https://img.shields.io/github/v/release/See-YouL/MDReader?label=version&color=005fb8&style=flat-square)](https://github.com/See-YouL/MDReader/releases/latest)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0ea5e9?style=flat-square)](https://github.com/See-YouL/MDReader/releases/latest)
[![Tauri](https://img.shields.io/badge/Tauri-2.x-f59e0b?style=flat-square)](https://v2.tauri.app/)
[![React](https://img.shields.io/badge/React-19-06b6d4?style=flat-square)](https://react.dev/)
[![License](https://img.shields.io/badge/license-GPL--3.0-16a34a?style=flat-square)](./LICENSE)

**简体中文** | [English](./README.en.md)

[立即下载](https://github.com/See-YouL/MDReader/releases/latest) · [跨工程阅读](#-核心定位解决跨工程阅读-markdown-文档痛点) · [多工作区设计](#-王牌特性-a多工作区设计多工程文档同窗口管理) · [按工程标签分组](#-王牌特性-b一键按工程自动标签页分组) · [VS Code 一键配置](#-王牌特性-cvs-code-一键配置默认打开)

<br />

<img src="Assets/demos/hero-workbench-dark-light.png" alt="MDReader WCAG Dark 与 WCAG Light 双主题实机工作台" width="90%" />

</div>

---

## 🎯 核心定位：解决「跨工程阅读 Markdown 文档」痛点

同时维护固件工程、硬件资料、后端仓库与方案笔记时，为了看几个 `README.md` / 架构文档开三四个笨重 IDE 既占内存又频繁切窗。**MDReader** 坚持 **100% 纯本地离线优先**，基于 Rust + Tauri 2（安装包约 7~9 MB），让你在一个极速轻量窗口里集中驾驭所有工程的 Markdown 文档：

<div align="center">
<img src="Assets/demos/01-cross-project-reading.gif" alt="跨工程打开文档并在阅读模式下切换居中与全宽显示的实机演示" width="84%" />
</div>

- **秒开不吃内存**：无需启动重型 IDE，单实例毫秒唤起，本地修改实时热重载。
- **跨工程集中视野与阅读宽度切换**：在同一窗口穿梭多个软硬件工程文档，支持在纯阅读模式下随时切换「居中显示 / 全宽显示」并自动保持当前阅读段落位置，宽表与任务清单清晰排版。
- **全离线富文本管线**：原生离线渲染 GFM 表格与任务清单、KaTeX 数学公式、Mermaid 流程图、Shiki 代码高亮与 Callout 提示框，支持原生矢量 PDF 导出。

---

## 🗂️ 王牌特性 A：多工作区设计——多工程文档同窗口管理

通过左侧活动栏独立的 **工作区管理器**，把分散在不同磁盘路径下的多个工程目录装进同一个窗口，彻底告别切窗焦虑：

<div align="center">
<img src="Assets/demos/04-workspace-manager-resize.gif" alt="工作区管理器追加目录、切换文档与大纲面板及拖动排序活动栏图标的实机演示" width="84%" />
</div>

- **同一窗口挂载多个工程目录**：单击收藏的工作区即可默认追加到当前窗口形成多根目录浏览，`Ctrl+P` 跨工程秒搜所有 `.md` 文档，Git 面板支持一键切换任意挂载仓库。
- **单工作区收藏与独立多开**：收藏任意常用工程目录，支持追加打开、替换当前或在新窗口独立打开，主题、中英语言、缩放与代理偏好跨窗口即时同步。
- **独立活动栏面板与自由拖动排序**：资源管理器（工作区目录树）、已打开文档、大纲、工作区管理器与源代码管理各自独立成栏，上方功能图标支持上下拖动排序并持久保存。
- **每个工作区一键折叠目录树**：资源管理器里每个根目录行右侧都有独立的 **折叠此工作区 / 展开此工作区** 按钮，只收起该工程的整棵子树，其他工作区、已打开文档与大纲原样保留；再次点击仅恢复「根目录 + 一级子目录」；顶部栏「全部折叠」仍可一次收起所有工作区。

<div align="center">
<img src="Assets/demos/06-workspace-fold.gif" alt="候选版实机演示：悬停工作区根目录行显示独立折叠按钮，悬停按钮显示提示，点击后仅折叠该工作区，其他工作区保持不变，再次点击只恢复根目录与一级子目录" width="84%" />
</div>

---

## 🏷️ 王牌特性 B：一键按工程自动标签页分组

跨工程打开十几个文档后标签栏一片混乱？点击 **一键按工程分组**，瞬间按真实工程归属井然有序：

<div align="center">
<img src="Assets/demos/02-auto-project-grouping.gif" alt="多工程标签从混排到一键按工程自动分组的实机演示" width="84%" />
</div>

- **内置 26+ 软硬件工程识别规则**：Rust 后端自动向上识别 **VS Code**（`.code-workspace`）、**Git**、**Keil MDK5**、**IAR**、**Altium Designer**、**KiCad**、**STM32CubeIDE**、**立创 EDA** 等工程标记，支持自定义规则与父目录兜底。
- **高区分度智能配色与折叠胶囊**：OKLab 感知色差算法自动分配不撞色分组标签，支持一键折叠/展开、拖拽排序与标签自定义别名。

---

## ⚡ 王牌特性 C：VS Code 一键配置默认打开

既想在 VS Code 写代码，又想点击 `.md` 时直接用 MDReader 沉浸式阅读？**设置 → 外部编辑器集成** 一键搞定：

<div align="center">
<img src="Assets/demos/03-vscode-one-click.gif" alt="在设置页配置 VS Code 桥接并从 VS Code 打开 Markdown 文档的实机演示" width="84%" />
</div>

- **离线零网络配置**：内置 4.7 KB 极简桥接插件（`.vsix`）一键静默安装，自动备份 `%APPDATA%\Code\User\settings.json` 并安全增量写入。
- **随时一键还原**：保留在 VS Code 右键「打开方式 → 文本编辑器」的退路，也可在设置页随时一键恢复 VS Code 默认设置。

---

## ✨ 源码视觉跃升、双列 Diff 概览与极简工作台

<div align="center">
<img src="Assets/demos/05-editor-diff-and-settings.gif" alt="悬停代码缩略图滚轮滚动、双列 Diff 概览定位、切换渲染对比与设置菜单的实机演示" width="84%" />
</div>

| 亮点模块 | 核心体验 |
| :--- | :--- |
| **源码双列 Diff 概览 & 渲染对比** | 源码 Diff 右侧采用左列原文件（红）/ 右列当前文件（绿）双列概览与跨列视口滑块；支持一键在「并排对比 / 行内对比 / **渲染对比**」间切换 |
| **字符级 Minimap 滚轮联动 & 彩虹缩进** | 纯源码与分屏右侧内置高 DPI 字符级缩略图，画布与滑块全区域支持滚轮平滑同步编辑区，搭配彩虹缩进与高对比度语法着色 |
| **仿 VS Code 设置菜单 & 真实 WCAG 校色** | 左下角齿轮弹出仿 VS Code 二级菜单 + 双栏分类设置页；内置 1:1 校色的 WCAG Dark（纯黑）与 WCAG Light（纯白）高对比双主题 |
| **原生整窗等比缩放 & 自动隐藏滚动条** | `Ctrl + +/-` 与 `Ctrl + 滚轮` 自动区分文档字号与 WebView2 原生整窗缩放（60%–200%）；滚动条自动隐藏、悬停/滚动时柔和显现 |
| **中英双语 & 默认系统代理** | 应用内实时切换简体中文 / English；内置统一 Proxy 设置（默认跟随 Windows 系统代理）；安装包自动检测并引导关闭运行中的窗口 |

---

## 📥 下载与安装（Windows）

前往 [GitHub Latest Release](https://github.com/See-YouL/MDReader/releases/latest) 下载最新正式版安装包：

| 安装包类型 | 文件命名格式 | 适用场景 |
| --- | --- | --- |
| **NSIS 安装包（推荐）** | [`MDReader_<version>_x64-setup.exe`](https://github.com/See-YouL/MDReader/releases/latest) | 个人用户首选，免管理员权限快速安装，支持自动检测关闭运行中的进程、文件关联与同格式覆盖升级 |
| **MSI 安装包** | [`MDReader_<version>_x64_zh-CN.msi`](https://github.com/See-YouL/MDReader/releases/latest) | 适合 Windows Installer 标准化部署，支持 Restart Manager 检测运行中实例 |

> **系统要求**：Windows 10 / Windows 11（64 位 x64），内置或自动静默引导 Microsoft Edge WebView2 运行时。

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
