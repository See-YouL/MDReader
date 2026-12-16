<div align="center">

<img src="Project/src-tauri/icons/MDReader.png" alt="MDReader Logo" width="112" height="112" />

# MDReader

**A Pure-Local, Lightweight Workbench Purpose-Built for Cross-Project Markdown Reading**

[![Version](https://img.shields.io/badge/version-v1.1.0-005fb8?style=flat-square)](https://github.com/See-YouL/MDReader/releases/tag/v1.1.0)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0ea5e9?style=flat-square)](https://github.com/See-YouL/MDReader/releases)
[![Tauri](https://img.shields.io/badge/Tauri-2.x-f59e0b?style=flat-square)](https://v2.tauri.app/)
[![React](https://img.shields.io/badge/React-19-06b6d4?style=flat-square)](https://react.dev/)
[![License](https://img.shields.io/badge/license-GPL--3.0-16a34a?style=flat-square)](./LICENSE)

[简体中文](./README.md) | **English**

[Download v1.1.0](https://github.com/See-YouL/MDReader/releases/latest) · [Cross-Project Reading](#-built-for-cross-project-markdown-reading) · [Multi-Workspace](#-highlight-a-multi-workspace-design-in-one-window) · [Auto Tab Grouping](#-highlight-b-one-click-project-tab-grouping) · [VS Code One-Click](#-highlight-c-one-click-vs-code-integration)

<br />

<img src="Assets/demos/hero-workbench-dark-light.png" alt="MDReader WCAG Dark & Light Workbench" width="90%" />

</div>

---

## 🎯 Built for Cross-Project Markdown Reading

Working across firmware repositories, hardware documentation, backend services, and design specs shouldn't require keeping four heavy IDEs open just to read `.md` files. **MDReader** is **100% local & offline-first**, powered by **Tauri 2 + Rust + React 19** (~7–9 MB installer), unifying all your engineering Markdown docs inside one lightning-fast desktop workbench:

<div align="center">
<img src="Assets/demos/01-cross-project-reading.gif" alt="Cross-Project Markdown Reading Demo" width="84%" />
</div>

- **Instant launch & tiny footprint**: Native WebView2 + Rust backend with single-instance focus and live file hot-reload.
- **Cross-repo clarity**: Browse, read, and split-edit Markdown across unrelated projects without switching heavy IDE windows.
- **100% offline rich pipeline**: GFM tables & task lists, KaTeX math formulas, Mermaid diagrams, Shiki syntax highlighting, and Callout blocks.

---

## 🗂️ Highlight A: Multi-Workspace Design in One Window

Manage documentation from multiple repositories side by side inside **a single MDReader window** via the Explorer's built-in **Workspace Manager**:

<div align="center">
<img src="Assets/demos/04-workspace-manager-resize.gif" alt="Multi-Workspace & Resizable Panes Demo" width="84%" />
</div>

- **Multi-root folders in one window**: Mount multiple project folders simultaneously — Explorer tree, `Ctrl+P` quick search, and Git repository switcher all stay seamlessly linked.
- **Save, rename & switch workspaces**: Save your multi-project folder sets as named presets and switch in a single click.
- **Multi-window support**: Open any saved workspace or folder in an independent window whenever you need dual-monitor side-by-side reading, with theme, language, and proxy preferences synced live across windows.
- **Freely resizable sidebar panes**: Drag sashes between every Explorer and Source Control section to customize layout heights.

---

## 🏷️ Highlight B: One-Click Project Tab Grouping

Have a dozen Markdown files open from different repositories? Click **Auto-Group by Project** to turn chaos into structured, color-coded project pills:

<div align="center">
<img src="Assets/demos/02-auto-project-grouping.gif" alt="Auto Project Tab Grouping Demo" width="84%" />
</div>

- **26+ built-in software & hardware rules**: Rust backend walks upward to detect **VS Code** (`.code-workspace`), **Git**, **Keil MDK5**, **IAR**, **Altium Designer**, **KiCad**, **STM32CubeIDE**, **EasyEDA**, and custom user rules (with parent-folder fallback).
- **Distinct OKLab palette & collapsible pills**: Automatically picks maximally distinct colors for both light and dark modes, with drag reordering and custom tab display aliases.

---

## ⚡ Highlight C: One-Click VS Code Integration

Want clicking `.md` files in VS Code to open cleanly in MDReader automatically? Enable it with one click in **Settings → VS Code Integration**:

<div align="center">
<img src="Assets/demos/03-vscode-one-click.gif" alt="One-Click VS Code Integration Demo" width="84%" />
</div>

- **Zero-network offline setup**: Extracts and installs a 4.7 KB offline bridge `.vsix`, automatically backs up `%APPDATA%\Code\User\settings.json`, and updates JSONC safely.
- **Reversible anytime**: Keep right-click "Open With → Text Editor" inside VS Code, or restore VS Code defaults in one click.

---

## ✨ Source Visuals, Rendered Git Diff & Minimalist Workbench

<div align="center">
<img src="Assets/demos/05-editor-diff-and-settings.gif" alt="Source Minimap, Rainbow Indent, Rendered Diff & Settings Menu Demo" width="84%" />
</div>

| Feature | Highlights |
| :--- | :--- |
| **Rendered Markdown Git Diff** | Switch `.md` diffs between **Side by Side**, **Inline**, and **Rendered** rich Markdown comparison with red/green block highlights, synchronized scrolling, and Overview Ruler navigation |
| **Code Minimap & Rainbow Indent** | Interactive right-side Canvas minimap in Source & Split modes, vivid high-contrast syntax colors, and VS Code-style rainbow indentation guides for spaces and TABs |
| **VS Code-Style Settings & WCAG Calibration** | Bottom-left gear popover + two-column categorized Settings; calibrated WCAG Dark (`#000000`) & WCAG Light (`#ffffff`) AAA contrast themes |
| **Context-Aware Zoom & Auto-Hide Scrollbars** | `Ctrl + +/-` & `Ctrl + Wheel` zoom document font inside documents and global UI scale outside; all vertical & horizontal scrollbars stay hidden until hovered or scrolled |
| **Bilingual UI & System Proxy** | Instant Chinese / English switching; unified Proxy settings following Windows system proxy by default; NSIS/MSI installers detect running instances and prompt to close cleanly |

---

## 📥 Download & Install (Windows)

Download the latest release from [GitHub Releases](https://github.com/See-YouL/MDReader/releases) (current: **`v1.1.0`**):

| Installer | File Name | Recommended For |
| --- | --- | --- |
| **NSIS Installer (Recommended)** | [`MDReader_1.1.0_x64-setup.exe`](https://github.com/See-YouL/MDReader/releases/download/v1.1.0/MDReader_1.1.0_x64-setup.exe) | Per-user quick setup without admin rights; detects running MDReader instances before upgrading |
| **MSI Installer** | [`MDReader_1.1.0_x64_zh-CN.msi`](https://github.com/See-YouL/MDReader/releases/download/v1.1.0/MDReader_1.1.0_x64_zh-CN.msi) | Standard Windows Installer deployment with Restart Manager integration |

> **Requirements**: Windows 10 / Windows 11 (x64) with Microsoft Edge WebView2 Runtime (pre-installed on Windows 11 / modern Windows 10).

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + P` | Quick search open tabs, workspace docs, and project names |
| `Ctrl + E` | Toggle Read / Split Edit view |
| `Ctrl + F` / `Ctrl + H` | Find / Replace in current document |
| `Ctrl + +/-` / `Ctrl + Wheel` | Zoom document font (inside doc) or global UI scale (outside doc); `Ctrl + 0` resets |
| `Ctrl + S` / `Ctrl + Shift + S` | Save / Save As |
| `Ctrl + B` / `Ctrl + ,` | Toggle Sidebar / Open Settings |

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
