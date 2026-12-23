<div align="center">

<img src="Project/src-tauri/icons/MDReader.png" alt="MDReader Logo" width="112" height="112" />

# MDReader

**A Pure-Local, Lightweight Workbench Purpose-Built for Cross-Project Markdown Reading**

[![Version](https://img.shields.io/github/v/release/See-YouL/MDReader?label=version&color=005fb8&style=flat-square)](https://github.com/See-YouL/MDReader/releases/latest)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0ea5e9?style=flat-square)](https://github.com/See-YouL/MDReader/releases/latest)
[![Tauri](https://img.shields.io/badge/Tauri-2.x-f59e0b?style=flat-square)](https://v2.tauri.app/)
[![React](https://img.shields.io/badge/React-19-06b6d4?style=flat-square)](https://react.dev/)
[![License](https://img.shields.io/badge/license-GPL--3.0-16a34a?style=flat-square)](./LICENSE)

[简体中文](./README.md) | **English**

[Download](https://github.com/See-YouL/MDReader/releases/latest) · [Cross-Project Reading](#-built-for-cross-project-markdown-reading) · [Multi-Workspace](#-highlight-a-multi-workspace-design-in-one-window) · [Auto Tab Grouping](#-highlight-b-one-click-project-tab-grouping) · [VS Code One-Click](#-highlight-c-one-click-vs-code-integration)

<br />

<img src="Assets/demos/hero-workbench-dark-light.png" alt="MDReader WCAG Dark and Light Workbench Screenshot" width="90%" />

</div>

---

## 🎯 Built for Cross-Project Markdown Reading

Working across firmware repositories, hardware documentation, backend services, and design specs shouldn't require keeping four heavy IDEs open just to read `.md` files. **MDReader** is **100% local & offline-first**, powered by **Tauri 2 + Rust + React 19** (~7–9 MB installer), unifying all your engineering Markdown docs inside one lightning-fast desktop workbench:

<div align="center">
<img src="Assets/demos/01-cross-project-reading.gif" alt="Real-app demo of cross-project Markdown reading and toggling centered vs full reading width" width="84%" />
</div>

- **Instant launch & tiny footprint**: Native WebView2 + Rust backend with single-instance focus and live file hot-reload.
- **Cross-repo clarity & reading width toggle**: Browse, read, and split-edit Markdown across unrelated projects without switching heavy IDE windows; switch cleanly between **Centered** and **Full Width** reading modes while keeping your exact paragraph in view.
- **100% offline rich pipeline**: GFM tables & hanging-indent task lists, KaTeX math formulas, Mermaid diagrams, Shiki syntax highlighting, Callout blocks, and native vector PDF export.

---

## 🗂️ Highlight A: Multi-Workspace Design in One Window

Manage documentation from multiple repositories side by side inside **a single MDReader window** via the dedicated **Workspace Manager** on the Activity Bar:

<div align="center">
<img src="Assets/demos/04-workspace-manager-resize.gif" alt="Real-app demo of appending workspaces, switching Open Documents and Outline panels, and drag-reordering Activity Bar icons" width="84%" />
</div>

- **Multi-root folders in one window**: Click any favorited workspace to append it into the current window by default — Explorer tree, `Ctrl+P` quick search, and Git repository switcher all stay seamlessly linked.
- **Per-folder favorites & multi-window**: Save individual project folders, append/replace in place, or open any folder in an independent window with theme, language, zoom, and proxy settings synced live.
- **Dedicated Activity Bar panels & drag reordering**: Explorer (workspace tree), Open Documents, Outline, Workspace Manager, and Source Control each have their own icon and can be drag-reordered vertically with persistent order.
- **One-click per-workspace directory folding**: Every root row in Explorer has its own **Collapse This Workspace / Expand This Workspace** button that folds only that project's subtree — other workspaces, open documents and the outline stay untouched; clicking again restores just the root plus its first level, while the toolbar's "Collapse all" still folds every workspace at once.

<div align="center">
<img src="Assets/demos/06-workspace-fold.gif" alt="Real-app demo: hovering a workspace root row reveals its own fold button, the button tooltip names the action, one click folds only that workspace while siblings stay expanded, and a second click restores just the root plus its first level" width="84%" />
</div>

---

## 🏷️ Highlight B: One-Click Project Tab Grouping

Have a dozen Markdown files open from different repositories? Click **Auto-Group by Project** to turn chaos into structured, color-coded project pills:

<div align="center">
<img src="Assets/demos/02-auto-project-grouping.gif" alt="Real-app demo of mixed multi-project tabs grouped automatically by repository" width="84%" />
</div>

- **26+ built-in software & hardware rules**: Rust backend walks upward to detect **VS Code** (`.code-workspace`), **Git**, **Keil MDK5**, **IAR**, **Altium Designer**, **KiCad**, **STM32CubeIDE**, **EasyEDA**, and custom user rules (with parent-folder fallback).
- **Distinct OKLab palette & collapsible pills**: Automatically picks maximally distinct colors for both light and dark modes, with drag reordering and custom tab display aliases.

---

## ⚡ Highlight C: One-Click VS Code Integration

Want clicking `.md` files in VS Code to open cleanly in MDReader automatically? Enable it with one click in **Settings → VS Code Integration**:

<div align="center">
<img src="Assets/demos/03-vscode-one-click.gif" alt="Real-app demo of configuring VS Code bridge integration and opening Markdown in MDReader" width="84%" />
</div>

- **Zero-network offline setup**: Extracts and installs a 4.7 KB offline bridge `.vsix`, automatically backs up `%APPDATA%\Code\User\settings.json`, and updates JSONC safely.
- **Reversible anytime**: Keep right-click "Open With → Text Editor" inside VS Code, or restore VS Code defaults in one click.

---

## ✨ Source Visuals, Dual-Column Diff Overview & Minimalist Workbench

<div align="center">
<img src="Assets/demos/05-editor-diff-and-settings.gif" alt="Real-app demo of Minimap wheel scrolling, dual-column Diff overview navigation, rendered Diff, and Settings menu" width="84%" />
</div>

| Feature | Highlights |
| :--- | :--- |
| **Dual-Column Diff Overview & Rendered Diff** | Source diffs display an equal-width dual-column overview ruler (left original red / right modified green) with a cross-column viewport slider, alongside Side by Side, Inline, and **Rendered** rich Markdown diff views |
| **Character-Level Minimap Wheel Sync & Rainbow Indent** | High-DPI character-level Canvas minimap in Source & Split views with smooth wheel scrolling across both canvas and viewport slider, vivid syntax colors, and rainbow indentation guides |
| **VS Code-Style Settings & WCAG Calibration** | Bottom-left gear popover + two-column categorized Settings; calibrated WCAG Dark (`#000000`) & WCAG Light (`#ffffff`) AAA contrast themes |
| **Native Window Zoom & Auto-Hide Scrollbars** | `Ctrl + +/-` & `Ctrl + Wheel` zoom document font inside documents and native WebView2 window scale (60%–200%) outside; scrollbars stay hidden until hovered or scrolled |
| **Bilingual UI & System Proxy** | Instant Chinese / English switching; unified Proxy settings following Windows system proxy by default; NSIS/MSI installers detect running instances and prompt to close cleanly |

---

## 📥 Download & Install (Windows)

Download the latest release from [GitHub Latest Release](https://github.com/See-YouL/MDReader/releases/latest):

| Installer | File Pattern | Recommended For |
| --- | --- | --- |
| **NSIS Installer (Recommended)** | [`MDReader_<version>_x64-setup.exe`](https://github.com/See-YouL/MDReader/releases/latest) | Per-user quick setup without admin rights; detects running MDReader instances before upgrading |
| **MSI Installer** | [`MDReader_<version>_x64_zh-CN.msi`](https://github.com/See-YouL/MDReader/releases/latest) | Standard Windows Installer deployment with Restart Manager integration |

> **Requirements**: Windows 10 / Windows 11 (x64) with Microsoft Edge WebView2 Runtime (pre-installed on Windows 11 / modern Windows 10).

---

## 🛠️ Build from Source

```powershell
git clone https://github.com/See-YouL/MDReader.git
cd MDReader/Project
npm install
npm run tauri dev
npm run typecheck
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri build
```

---

## 📄 License

Licensed under the **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)**.

Copyright © 2026 MDReader Contributors
