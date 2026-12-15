# Operation.md

本文件为 `MDReader` 工程供 AI Agent 工具撰写的操作日志文件，用于记录所有对本工程文件及文件夹的新增、删除与修改操作。

> **记录规范**：
> 1. 每次记录都需要在「操作记录」区域的最顶部进行追加（最新记录位于最上方）。
> 2. 每条记录必须包含：日期时间、修改的文件、修改文件的作用、进行本次操作的 Agent 工具、进行本次操作的大语言模型。

---

## 操作记录

<!-- 新记录请直接追加在此行下方（最新记录在最顶部） -->

### 2026-12-15 16:12:05 (UTC+8)
- **日期时间**：2026-12-15 16:12:05 (UTC+8)
- **修改的文件**：
  - 修改 `Plan/01-MDReader架构设计与开发计划.md`
  - 修改 `Operation.md`
- **修改文件的作用**：
  - `Plan/01-MDReader架构设计与开发计划.md`：升级至 V1.1，新增类 VS Code 左侧活动栏四大内置模块（资源管理器含大纲、单文件与工作区全局搜索替换、Git 版本管理与 Diff、插件市场），明确 Shiki TextMate 代码高亮与 VS Code `.vsix` 配色主题/预览样式原生兼容及 Open VSX 市场方案，并同步更新系统架构图、源码目录规划、M0–M5 里程碑及风险应对策略。
  - `Operation.md`：在操作日志顶部追加本次架构文档更新记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-15 16:05:49 (UTC+8)
- **日期时间**：2026-12-15 16:05:49 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/01-MDReader架构设计与开发计划.md`
  - 新增 `Docs/01-Windows开发环境搭建手册.md`
  - 修改 `README.md`
  - 修改 `AGENTS.md`
  - 修改 `Operation.md`
- **修改文件的作用**：
  - `Plan/01-MDReader架构设计与开发计划.md`：编写 MDReader 完整架构设计与分阶段开发计划（涵盖 Tauri 2 + React + TS、多标签页与单实例、CodeMirror 6 分屏编辑、KaTeX 公式、Mermaid 流程图、原生 PDF 导出、WCAG 明暗主题与系统/定时切换、类 VS Code 插件系统、跨平台预留及 Windows 安装包交付）。
  - `Docs/01-Windows开发环境搭建手册.md`：编写针对本机环境的 Windows 本地开发环境安装、配置与一键验收手册（涵盖 PowerShell 执行策略、MSVC Build Tools、Rust 工具链与 WebView2 核验）。
  - `README.md`：同步更新工程目录结构，补充新增的计划与手册文档条目。
  - `AGENTS.md`：同步更新工程目录结构，保持与实际工程和 `README.md` 一致。
  - `Operation.md`：在操作日志顶部追加本次文件新增与同步修改记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-15 15:49:13 (UTC+8)
- **日期时间**：2026-12-15 15:49:13 (UTC+8)
- **修改的文件**：
  - 修改 `README.md`
- **修改文件的作用**：
  - `README.md`：同步更新工程目录结构，补充新增的 `AGENTS.md` 与 `Operation.md` 条目，使其与实际工程结构及 `AGENTS.md` 保持一致。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-15 15:47:47 (UTC+8)
- **日期时间**：2026-12-15 15:47:47 (UTC+8)
- **修改的文件**：
  - 新增 `AGENTS.md`
  - 新增 `Operation.md`
- **修改文件的作用**：
  - `AGENTS.md`：创建供 AI Agent 调用的工程规则文件，明确前置阅读、文件变更前用户确认、操作后记录日志及同步维护工程目录结构等规则，并整理当前工程目录结构。
  - `Operation.md`：创建供 AI Agent 撰写的操作日志文件，定义顶部追加与必填字段格式规范，并记录本次初始化新建文件的操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon
