# Operation.md

本文件为 `MDReader` 工程供 AI Agent 工具撰写的操作日志文件，用于记录所有对本工程文件及文件夹的新增、删除与修改操作。

> **记录规范**：
> 1. 每次记录都需要在「操作记录」区域的最顶部进行追加（最新记录位于最上方）。
> 2. 每条记录必须包含：日期时间、修改的文件、修改文件的作用、进行本次操作的 Agent 工具、进行本次操作的大语言模型。

---

## 操作记录

<!-- 新记录请直接追加在此行下方（最新记录在最顶部） -->

### 2026-12-23 22:56:33 (UTC+8)
- **日期时间**：2026-12-23 22:56:33 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/13-MDReader-v1.1.4阅读模式缩放修复与发布计划.md`
  - 修改 `AGENTS.md`、`Operation.md`
- **修改文件的作用**：制定 MDReader v1.1.4 阅读模式缩放修复与发布计划（包含根因定位、容器聚焦与捕获阶段滚轮/键盘缩放修复、相对字号适配、自动化与实机验收、中英文 README 同步、双语更新说明、实机演示动图录制及 1.1.4 版本打包推送安排），同步更新工程目录结构并追加操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini Hydrogen (Medium)

### 2026-12-17 23:48:20 (UTC+8)
- **日期时间**：2026-12-17 23:48:20 (UTC+8)
- **修改的文件**：删除 `Project/release-notes-v1.1.3-gh.md`（仅作 GitHub Release 说明正文草稿，发布后不再入库）；新增 git 标签 `v1.1.3` 与 GitHub Release `MDReader v1.1.3`；发布 Project/src-tauri/target/release/bundle/nsis/MDReader_1.1.3_x64-setup.exe、Project/src-tauri/target/release/bundle/msi/MDReader_1.1.3_x64_zh-CN.msi；修改 Project/src/components/SettingsView.tsx（设置页补充「查看 v1.1.2 更新说明」入口）、`Operation.md`。
- **修改文件的作用**：完成 v1.1.3 打包与开源发布：EXE 9367603 字节 / SHA-256 5A72263A…415D71，MSI 11182080 字节 / SHA-256 7C85B2A4…B2C90C；提交 1cd14eb 推送至 origin/main，创建标签 v1.1.3 并发布正式 Release（Latest），内置检查更新可识别 1.1.3；发布说明正文草稿移出仓库，并补回设置页缺失的 v1.1.2 更新说明回看入口。
- **Agent 工具**：DeepSeek Harness
- **大语言模型**：deepseek-v4.1-flash

### 2026-12-17 23:41:18 (UTC+8)
- **日期时间**：2026-12-17 23:41:18 (UTC+8)
- **修改的文件**：
  - 替换 `Assets/demos/06-workspace-fold.gif`、`Project/src/assets/demos/06-workspace-fold.gif`、`Project/src/assets/demos/v1.1.3/workspace-fold.gif`（由零依赖脚本绘制改为 v1.1.3 候选版实机截图合成，920 × 558，6 帧）
  - 修改 `README.md`、`README.en.md`（`06-workspace-fold.gif` 替代文本按实机镜头重写）、`Project/scripts/record-demos/README.md`（新增 v1.1.3 实机录制流程说明）、`Operation.md`
  - 重新构建 `Project/dist/`（内嵌 `assets/workspace-fold-*.gif`）
  - 构建候选版 `Project/src-tauri/target/release/mdreader.exe`（版本 1.1.3，未打包安装包）
- **修改文件的作用**：在本机使用脱敏样例工作区（`Sample-Project-Docs` / `Sample-API-Reference`）实机运行 v1.1.3 候选版，依次采集「悬停根目录行显现折叠按钮 → 悬停按钮提示 → 点击后仅折叠该工作区、同级工作区保持展开 → 折叠态显示展开箭头 → 再次点击仅恢复根与一级子目录」的真实窗口截图，统一裁剪侧边栏区域、把工具栏绝对路径条带以主题背景色遮盖后合成演示 GIF，替换此前脚本绘制的流程示意图；同步 README 双语替代文本与录制说明。顺带修复 `Project/src-tauri/tauri.conf.json` 版本号因早期批量替换导致的中文编码损坏（已从 git 恢复后仅改版本行）。前端测试 41/41 通过、`npm run build` 通过。未打包安装包、未发布 Release。
- **Agent 工具**：DeepSeek Harness
- **大语言模型**：deepseek-v4.1-flash

### 2026-12-17 23:02:40 (UTC+8)
- **日期时间**：2026-12-17 23:02:40 (UTC+8)
- **修改的文件**：
  - 新增 `Project/src/core/layout/treeCollapse.ts`、`Project/tests/v113.test.mjs`、`Project/src/assets/release-notes/v1.1.3.zh-CN.md`、`Project/src/assets/release-notes/v1.1.3.en-US.md`、`Assets/demos/06-workspace-fold.gif`、`Project/src/assets/demos/06-workspace-fold.gif`、`Project/src/assets/demos/v1.1.3/workspace-fold.gif`
  - 修改 `Project/src/stores/workspaceStore.ts`、`Project/src/features/explorer/ExplorerPanel.tsx`、`Project/src/styles/workbench.css`、`Project/src/core/i18n/zh-CN.ts`、`Project/src/core/i18n/en-US.ts`、`Project/src/core/releaseNotes.ts`、`Project/scripts/record-demos/generate-demos.mjs`、`Project/scripts/record-demos/README.md`、`Project/tests/v110.test.mjs`、`Project/tests/v111.test.mjs`、`Project/tests/v112.test.mjs`
  - 修改版本号文件 `Project/package.json`、`Project/package-lock.json`、`Project/src-tauri/tauri.conf.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`
  - 更新 `README.md`、`README.en.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：执行 MDReader v1.1.3 单工作区目录一键折叠计划：新增 `treeCollapse.ts` 前缀匹配/折叠子树/展开一级纯逻辑；`workspaceStore` 新增 `collapseWorkspaceSubtree`、`expandWorkspaceTopLevel`、`collapseAllWorkspaces` 三个动作（子树按大小写与分隔符归一化判定，缓存与选中项保留）；`ExplorerPanel` 每个根目录行新增悬浮「折叠此工作区 / 展开此工作区」按钮（`stopPropagation`、`aria-label`、`aria-expanded`、焦点环、折叠后滚动回根目录行），顶部栏全部折叠补充 `aria-label` 与 `title` 弱化说明；补充中英文案与三主题可见性样式；新增 `v113.test.mjs`（前端全量 41/41、Rust 31/31 通过，`npm run build` 通过），版本升至 1.1.3，撰写中英文更新说明并接入 `releaseNotes.ts`，以零依赖脚本生成 `06-workspace-fold.gif` 演示动图（说明为流程演示示意，待候选版实机录屏替换），同步中英文 README 按工作区折叠说明，更新目录结构并记录本次操作。未打包安装包、未发布 Release。
- **Agent 工具**：DeepSeek Harness
- **大语言模型**：deepseek-v4.1-flash

### 2026-12-17 22:52:10 (UTC+8)
- **日期时间**：2026-12-17 22:52:10 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/13-MDReader-v1.1.3单工作区目录一键折叠计划.md`
  - 修改 `AGENTS.md`、`Operation.md`
- **修改文件的作用**：新增 v1.1.3 计划，规划在每个工作区根目录行提供悬浮的一键折叠/展开该工作区子树按钮，含 `core/layout/treeCollapse.ts` 前缀匹配纯逻辑、store 动作、中英文案、边界验收与 v113 自动化测试，并按规则 5、6 安排中英文 README 同步更新、中英文版本更新说明与实机演示动图；同步目录结构并记录本次操作。未改动源码与版本号。
- **Agent 工具**：DeepSeek Harness
- **大语言模型**：deepseek-v4.1-flash

### 2026-12-17 19:18:02 (UTC+8)
- **日期时间**：2026-12-17 19:18:02 (UTC+8)
- **修改的文件**：
  - 新增 `Project/src/core/layout/activityBarOrder.ts`、`Project/src/core/editor/minimapWheel.ts`、`Project/src/features/explorer/OpenDocumentsPanel.tsx`、`Project/src/features/explorer/OutlinePanel.tsx`、`Project/tests/v112.test.mjs`、`Project/src/assets/release-notes/v1.1.2.zh-CN.md`、`Project/src/assets/release-notes/v1.1.2.en-US.md` 及 `Project/src/assets/demos/v1.1.2/{tasklist-table-before-after.png,reader-width-toggle.gif,activity-bar-panels-reorder.gif,diff-dual-overview.gif,minimap-wheel-sync.gif,git-commit-before-after.png,readme-preview.png}`
  - 修改 `Project/src/core/markdown/renderer.ts`、`Project/src/components/DocumentWorkspaceView.tsx`、`Project/src/components/MarkdownReaderView.tsx`、`Project/src/features/explorer/ExplorerPanel.tsx`、`Project/src/app/WorkbenchShell.tsx`、`Project/src/stores/workbenchStore.ts`、`Project/src/stores/settingsStore.ts`、`Project/src/core/i18n/zh-CN.ts`、`Project/src/core/i18n/en-US.ts`、`Project/src/core/git/diffOverview.ts`、`Project/src/components/DiffOverviewRuler.tsx`、`Project/src/components/GitDiffView.tsx`、`Project/src/components/CodeMinimap.tsx`、`Project/src/components/MarkdownEditorPane.tsx`、`Project/src/features/git/GitPanel.tsx`、`Project/src/components/SettingsView.tsx`、`Project/src/core/releaseNotes.ts`、`Project/src/styles/workbench.css`、`Project/src/styles/print.css`、`Project/tests/v110.test.mjs`、`Project/tests/v111.test.mjs`
  - 修改版本号文件 `Project/package.json`、`Project/package-lock.json`、`Project/src-tauri/tauri.conf.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`
  - 更新 `README.md`、`README.en.md`、`Assets/demos/{hero-workbench-dark-light.png,01-cross-project-reading.gif,02-auto-project-grouping.gif,03-vscode-one-click.gif,04-workspace-manager-resize.gif,05-editor-diff-and-settings.gif}` 及 `Project/src/assets/demos/` 同步副本
  - 修改 `AGENTS.md`、`Operation.md`
  - 重新生成 `Project/dist/`、`Project/src-tauri/target/release/mdreader.exe` 及双格式安装包 `Project/src-tauri/target/release/bundle/nsis/MDReader_1.1.2_x64-setup.exe`、`Project/src-tauri/target/release/bundle/msi/MDReader_1.1.2_x64_zh-CN.msi`
- **修改文件的作用**：完整执行 MDReader v1.1.2 阅读排版与工作台交互升级计划：修复任务清单重复/语法泄露与宽表窄列问题（兼修复原始 HTML 相对图片本地解析）；新增阅读模式居中/全宽切换与段落位置保持；拆分资源管理器为目录树、已打开文档与大纲独立活动栏面板并支持上下拖动排序持久化；升级源码 Diff 右侧为等宽红/绿双列概览与跨列滑块；实现 Minimap 全区域滚轮同步；对齐 Git 提交按钮比例与消息框继承字体；升级版本至 1.1.2、补齐单元测试（前端 30/30、Rust 31/31），通过候选版实机 CDP 验收并采集双语 README 动图与 v1.1.2 双语更新说明实机素材，更新中英文 README 动态徽章/下载入口并移除快捷键章节，最终重新打包 EXE/MSI 安装包（未本机安装或发布 Release），同步目录结构并记录操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 14:32:47 (UTC+8)
- **日期时间**：2026-12-17 14:32:47 (UTC+8)
- **修改的文件**：修改 `AGENTS.md`、`Operation.md`。
- **修改文件的作用**：新增新版本计划中双语更新说明与实机演示动图的逐项检查和缺项提醒规则，同步目录说明并记录操作。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 14:31:12 (UTC+8)
- **日期时间**：2026-12-17 14:31:12 (UTC+8)
- **修改的文件**：修改 `AGENTS.md`、`Operation.md`。
- **修改文件的作用**：新增生成新版本计划时检查中英文 README 同步更新安排并提醒用户补充遗漏的规则，更新目录说明并记录本次操作。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 14:28:46 (UTC+8)
- **日期时间**：2026-12-17 14:28:46 (UTC+8)
- **修改的文件**：修改 `Plan/12-MDReader-v1.1.2阅读排版与工作台交互升级计划.md`、`AGENTS.md`、`Operation.md`。
- **修改文件的作用**：将删除中英文 README 快捷键章节及预览验收要求加入计划，同步目录说明与操作日志。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 14:26:16 (UTC+8)
- **日期时间**：2026-12-17 14:26:16 (UTC+8)
- **修改的文件**：修改 `Plan/12-MDReader-v1.1.2阅读排版与工作台交互升级计划.md`、`AGENTS.md`、`Operation.md`。
- **修改文件的作用**：补充中英文 README 动态版本徽章、最新 Release 跳转及发布后验收要求，同步目录说明与日志。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 14:24:17 (UTC+8)
- **日期时间**：2026-12-17 14:24:17 (UTC+8)
- **修改的文件**：修改 `Plan/12-MDReader-v1.1.2阅读排版与工作台交互升级计划.md`、`AGENTS.md`、`Operation.md`。
- **修改文件的作用**：将英文下载入口去除版本号及双语最新 Release 跳转验收加入计划，同步目录说明与日志。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 14:23:21 (UTC+8)
- **日期时间**：2026-12-17 14:23:21 (UTC+8)
- **修改的文件**：修改 `Plan/12-MDReader-v1.1.2阅读排版与工作台交互升级计划.md`、`AGENTS.md`、`Operation.md`。
- **修改文件的作用**：补充 README 下载入口去除版本号、保留最新发布页链接及点击验收要求，同步计划目录说明和操作日志。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 14:12:06 (UTC+8)
- **日期时间**：2026-12-17 14:12:06 (UTC+8)
- **修改的文件**：修改 `Plan/12-MDReader-v1.1.2阅读排版与工作台交互升级计划.md`、`AGENTS.md`、`Operation.md`。
- **修改文件的作用**：补充 VS Code 提交按钮比例、消息框字体统一与实机验收要求，同步计划目录说明和操作日志。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 14:01:07 (UTC+8)
- **日期时间**：2026-12-17 14:01:07 (UTC+8)
- **修改的文件**：新增 `Plan/12-MDReader-v1.1.2阅读排版与工作台交互升级计划.md`，修改 `AGENTS.md`、`Operation.md`。
- **修改文件的作用**：整理 v1.1.2 阅读排版、活动栏、Diff 与 Minimap 交互、README 实机录制和历版更新说明配图要求，列出验收步骤，同步工程目录并记录操作。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 13:34:58 (UTC+8)
- **日期时间**：2026-12-17 13:34:58 (UTC+8)
- **修改的文件**：
  - 修改 Project/src-tauri/src/commands/window.rs、Project/src-tauri/src/lib.rs、Project/src/components/PdfExportModal.tsx、Project/src/styles/print.css、Project/src/styles/workbench.css
  - 修改 Plan/11-MDReader-v1.1.1体验精修与工作区管理器重构计划.md、AGENTS.md、Operation.md
  - 本地验收目录 Project/src-tauri/target/qa111/ 新增及复测更新 server.mjs、check.js、drag.js、sample.md、compare.py、main.txt、win-1.txt、win-2.txt、drag-main.txt、drag-win-1.txt 和 {read60,read100,read200,split200,source60}{.pdf,-1.png,-2.png,-3.png,-preview.jpg}
  - 重新生成 Project/dist/、Project/src-tauri/target/{debug,release}/ 构建产物及 Project/src-tauri/target/release/bundle/nsis/MDReader_1.1.1_x64-setup.exe、Project/src-tauri/target/release/bundle/msi/MDReader_1.1.1_x64_zh-CN.msi
- **修改文件的作用**：修复 Windows 新窗口卡死、导出提示消失、打印页边距被覆盖与高缩放弹窗操作问题。实测多根目录、双向同步、命令行新窗口、缩略图拖动及五组 PDF，记录未验收项并更新目录说明。重新测试与打包，未安装或发布。
- **Agent 工具**：OpenAI Codex
- **大语言模型**：GPT-6

### 2026-12-17 13:16:48 (UTC+8)
- **日期时间**：2026-12-17 13:16:48 (UTC+8)
- **修改的文件**：
  - 新增 `Project/src/assets/release-notes/v1.1.1.en-US.md`、`Project/src/assets/release-notes/v1.1.1.zh-CN.md`、`Project/src/core/editor/minimapRenderer.ts`、`Project/src/core/layout/useMenuPosition.ts`、`Project/src/features/workspaces/WorkspacesPanel.tsx`、`Project/tests/v111.test.mjs`
  - 修改 `AGENTS.md`、`Plan/11-MDReader-v1.1.1体验精修与工作区管理器重构计划.md`、`Project/package-lock.json`、`Project/package.json`、`Project/src-tauri/Cargo.lock`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/src/commands/window.rs`、`Project/src-tauri/src/lib.rs`、`Project/src-tauri/tauri.conf.json`、`Project/src/app/WorkbenchShell.tsx`、`Project/src/assets/release-notes/v1.1.0.zh-CN.md`、`Project/src/components/CodeMinimap.tsx`、`Project/src/components/MarkdownEditorPane.tsx`、`Project/src/components/MarkdownReaderView.tsx`、`Project/src/components/PdfExportModal.tsx`、`Project/src/components/SettingsView.tsx`、`Project/src/components/TabBar.tsx`、`Project/src/core/editor/codemirrorTheme.ts`、`Project/src/core/editor/editorStateCache.ts`、`Project/src/core/i18n/en-US.ts`、`Project/src/core/i18n/zh-CN.ts`、`Project/src/core/layout/fontScale.ts`、`Project/src/core/markdown/renderer.ts`、`Project/src/core/platform/ipc.ts`、`Project/src/core/releaseNotes.ts`、`Project/src/features/explorer/ExplorerPanel.tsx`、`Project/src/stores/settingsStore.ts`、`Project/src/stores/workbenchStore.ts`、`Project/src/stores/workspaceStore.ts`、`Project/src/styles/tokens.css`、`Project/src/styles/workbench.css`、`Project/tests/updates.test.mjs`、`Project/tests/v110.test.mjs`、`Operation.md`
  - 删除 `Project/src/features/explorer/WorkspaceManagerSection.tsx`
  - 生成 `Project/dist/`、`Project/src-tauri/target/debug/mdreader.exe`、`Project/src-tauri/target/release/mdreader.exe`、`Project/src-tauri/target/release/bundle/nsis/MDReader_1.1.1_x64-setup.exe`、`Project/src-tauri/target/release/bundle/msi/MDReader_1.1.1_x64_zh-CN.msi`
- **修改文件的作用**：执行计划 11，修复双语离线更新说明与动图，重构字符缩略图、工作区管理器、单目录收藏迁移和多根目录树，接入原生整窗缩放、菜单定位与打印缩放恢复，修复窄窗口布局。同步版本、锁文件、测试、工程目录和验收记录。
- **Agent 工具**：OpenAI Codex
- **大语言模型**：GPT-6

---

### 2026-12-17 04:27:00 (UTC+8)
- **日期时间**：2026-12-17 04:27:00 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/11-MDReader-v1.1.1体验精修与工作区管理器重构计划.md`
  - 修改 `AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 新增 `MDReader v1.1.1` 专项体验精修与工作区管理器重构计划，完整规划 6 项改造任务：
    1. 修复更新说明中内置打包动图（`/assets/*.gif`）因渲染器拦截与无 `filePath` 导致的破图问题及首段中文粗体排版瑕疵；
    2. 将源码编辑器右侧 Minimap 从单色横条升级为仿 VS Code 字符/像素点阵级渲染、行内多 token 语法着色与超长文档同步滚动窗口；
    3. 将「工作区管理器」从资源管理器手风琴中独立出来，在左侧活动栏新增专属图标与独立管理面板（资源管理器回归 3 栏）；
    4. 统一单/多工作区根目录展示并常驻「+ 添加工作区」入口，修复打开一个工作区后缺少再打开其他工作区入口的问题；
    5. 将工作区管理器重构为保存单个独立工作区路径（含旧缓存无损拆分迁移），并将单击已保存工作区的默认行为设定为「追加到当前窗口形成多工作区模式」；
    6. 通过 Rust/Tauri 2 原生 `WebviewWindow::set_zoom`（`60% ~ 200%`）实现仿 VS Code 的全界面等比缩放，替换原有仅改 `body` 字号的局部缩放方式。
  - 在 `AGENTS.md` 中同步更新工程目录结构，并在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 04:02:00 (UTC+8)
- **日期时间**：2026-12-17 04:02:00 (UTC+8)
- **修改的文件**：
  - 新增前端核心与组件：`Project/src/core/config/featureFlags.ts`、`Project/src/core/layout/autoHideScrollbars.ts`、`Project/src/core/layout/paneSizing.ts`、`Project/src/core/layout/fontScale.ts`、`Project/src/core/i18n/zh-CN.ts`、`Project/src/core/i18n/en-US.ts`、`Project/src/core/i18n/index.ts`、`Project/src/core/editor/indentRainbow.ts`、`Project/src/core/git/renderedDiff.ts`、`Project/src/core/releaseNotes.ts`、`Project/src/components/ResizablePaneStack.tsx`、`Project/src/components/SettingsMenuPopover.tsx`、`Project/src/components/CodeMinimap.tsx`、`Project/src/components/MarkdownRenderedDiffView.tsx`、`Project/src/features/explorer/WorkspaceManagerSection.tsx`
  - 新增 Rust 核心模块：`Project/src-tauri/src/core/mod.rs`、`Project/src-tauri/src/core/http.rs`
  - 新增演示素材、更新说明、脚本、测试与英文文档：`Assets/demos/*`、`Project/src/assets/demos/*`、`Project/src/assets/release-notes/v1.1.0.zh-CN.md`、`Project/src/assets/release-notes/v1.1.0.en-US.md`、`Project/scripts/record-demos/generate-demos.mjs`、`Project/scripts/record-demos/README.md`、`Project/tests/v110.test.mjs`、`README.en.md`
  - 修改前端与后端文件：`Project/src/core/theme/builtins/wcag-dark.json`、`Project/src/core/theme/builtins/wcag-light.json`、`Project/src/core/theme/vscodeThemeAdapter.ts`、`Project/src/styles/tokens.css`、`Project/src/styles/workbench.css`、`Project/src/core/editor/codemirrorTheme.ts`、`Project/src/core/editor/editorStateCache.ts`、`Project/src/core/platform/ipc.ts`、`Project/src/stores/settingsStore.ts`、`Project/src/stores/workbenchStore.ts`、`Project/src/stores/workspaceStore.ts`、`Project/src/stores/tabStore.ts`、`Project/src/stores/gitStore.ts`、`Project/src/stores/updateStore.ts`、`Project/src/components/DocumentWorkspaceView.tsx`、`Project/src/components/MarkdownEditorPane.tsx`、`Project/src/components/GitDiffView.tsx`、`Project/src/components/SettingsView.tsx`、`Project/src/components/TitleBar.tsx`、`Project/src/components/UpdateCard.tsx`、`Project/src/features/explorer/ExplorerPanel.tsx`、`Project/src/features/git/GitPanel.tsx`、`Project/src/app/WorkbenchShell.tsx`、`Project/tests/updates.test.mjs`、`Project/package.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`、`Project/src-tauri/tauri.conf.json`、`Project/src-tauri/capabilities/default.json`、`Project/src-tauri/src/lib.rs`、`Project/src-tauri/src/commands/window.rs`、`Project/src-tauri/src/commands/updater.rs`、`Project/src-tauri/src/plugins/openvsx.rs`、`Project/src-tauri/installer-hooks.nsh`、`Project/src-tauri/installer.wxs`
  - 修改文档：`README.md`、`AGENTS.md`、`Plan/10-MDReader-v1.1.0工作台多工作区与视觉体验全面升级计划.md`、`Operation.md`
  - 构建产物：`Project/src-tauri/target/release/bundle/nsis/MDReader_1.1.0_x64-setup.exe`（7.12 MiB）与 `Project/src-tauri/target/release/bundle/msi/MDReader_1.1.0_x64_zh-CN.msi`（8.87 MiB）
- **修改文件的作用**：
  - 完整执行并交付 `v1.1.0` 计划中的全部 25 项升级任务：
    1. **工作台极简化与基础修复**：修复一键分组下拉菜单 `--mdr-ui-bg-elevated` 未定义导致背景透明重叠的 Bug 并通过全量 CSS 变量审计；更新卡片支持完整 Markdown 渲染与安全外链打开；暂隐插件市场并移除左侧活动栏搜索面板按钮；删除欢迎大卡片改为居中极简淡色无字 Logo 画布；文档工具栏右侧仅留「导出 PDF」；状态栏左仅 Git 状态、右仅主题状态；彻底消除 Git「更改」列表横向滚动条；实现全局竖向/横向滚动条悬停或滚动时柔和显现、静置自动隐藏。
    2. **可拖拽分栏、设置菜单与分区缩放**：实现 `ResizablePaneStack` 接入资源管理器（4 栏）与 Git 面板（3 栏）；实现左下角仿 VS Code 齿轮二级弹出菜单与双栏分类设置页；实现 `Ctrl + +/-`、`Ctrl + 0` 与 `Ctrl + 滚轮` 自动区分文档内字号与全局 UI 缩放。
    3. **源码编辑器与渲染 Diff 升级**：重构高对比度鲜艳 Markdown 源码语法配色、新增行首空格/TAB 彩虹缩进 `indentRainbow.ts`、新增纯源码/分屏右侧可拖动跳转代码缩略图 `CodeMinimap.tsx`、在 `GitDiffView` 新增 `.md` 文件双栏 Markdown 富文本「渲染对比」模式（含红/绿语义块高亮、同步滚动与右侧缩略图联动）。
    4. **多工作区与多窗口架构**：在资源管理器顶部新增「工作区管理器」（保存/重命名/切换/删除/新窗口打开），升级支持单窗口多根工作区（联动目录树、`Ctrl+P` 与多仓库 Git 切换）及 Tauri 独立多窗口多开（窗口级会话隔离 + 跨窗口配置实时广播）。
    5. **统一系统代理、中英双语、WCAG 校色与安装护航**：Rust 侧新增 `core/http.rs` 实现默认跟随 Windows 系统代理、自定义 HTTP/SOCKS5 与直连及连通测试；内置强类型中/英双语即时切换；1:1 校色内置 WCAG Dark（纯黑 `#000000`）与 WCAG Light（纯白 `#ffffff`）主题；NSIS 与 MSI 安装包新增运行中进程检测与双路径关闭引导。
    6. **演示动画、首启更新说明与中英双版视觉 README**：零依赖生成 6 份动画 GIF/PNG 素材，离线内嵌至 `v1.1.0` 中/英更新说明文档并支持升级后首启自动弹出；重构中英双版 `README.md` / `README.en.md`（默认中文顶部互切），头号主打「跨工程阅读 Markdown」「多工作区同窗口管理」「按工程标签页分组」「VS Code 一键配置」。
  - 通过 TypeScript 零错误检查、18 项前端单测（含新增 `v110.test.mjs`）与 31 项 Rust 单测，成功构建 `v1.1.0` Windows EXE/MSI 双格式安装包并同步更新 `AGENTS.md`、计划文档与 `Operation.md`。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 03:29:30 (UTC+8)
- **日期时间**：2026-12-17 03:29:30 (UTC+8)
- **修改的文件**：
  - 修改 `Plan/10-MDReader-v1.1.0工作台多工作区与视觉体验全面升级计划.md`、`Operation.md`
- **修改文件的作用**：
  - 在 `Plan/10-MDReader-v1.1.0工作台多工作区与视觉体验全面升级计划.md` 中新增第 `#25` 项需求「Git Diff 切换双栏 Markdown 渲染预览对比」（全计划共 25 项），规划在 `GitDiffView.tsx` 针对 `.md`/`.markdown` 文件新增「渲染对比」模式切换，并设计 `MarkdownRenderedDiffView.tsx` 与 `renderedDiff.ts` 实现左右双栏完整 Markdown 富文本渲染（含 GFM/KaTeX/Mermaid/Shiki）、基于 `data-source-line` 与 `@codemirror/merge` Chunk 的红/绿语义块级阴影高亮、双向同步滚动以及工具栏 `↑`/`↓` 跳转与右侧 `DiffOverviewRuler` 缩略图联动，同时更新改造文件清单、Phase 2 路线与验收清单。
  - 在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 03:26:40 (UTC+8)
- **日期时间**：2026-12-17 03:26:40 (UTC+8)
- **修改的文件**：
  - 修改 `Plan/10-MDReader-v1.1.0工作台多工作区与视觉体验全面升级计划.md`、`Operation.md`
- **修改文件的作用**：
  - 在 `Plan/10-MDReader-v1.1.0工作台多工作区与视觉体验全面升级计划.md` 的 README 视觉化改版规划（`#09`、第 2.5 节与第 5 节验收清单）中，将「多工作区设计：实现多个工程的文档在同一窗口下统一管理」提升为与「按工程标签分组」「VS Code 一键配置」并列的王牌重点宣传特性，呼应头号核心定位「跨工程阅读 Markdown 文档」。
  - 在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 03:23:30 (UTC+8)
- **日期时间**：2026-12-17 03:23:30 (UTC+8)
- **修改的文件**：
  - 重命名 `Plan/10-MDReader-v1.0.4工作台多工作区与视觉体验全面升级计划.md` → `Plan/10-MDReader-v1.1.0工作台多工作区与视觉体验全面升级计划.md`
  - 修改 `AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 将计划文件按最新目标发布版本号同步重命名为 `Plan/10-MDReader-v1.1.0工作台多工作区与视觉体验全面升级计划.md`，并在 `AGENTS.md` 目录结构与 `Operation.md` 操作日志中同步更新记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 03:22:00 (UTC+8)
- **日期时间**：2026-12-17 03:22:00 (UTC+8)
- **修改的文件**：
  - 修改 `Plan/10-MDReader-v1.0.4工作台多工作区与视觉体验全面升级计划.md`、`Operation.md`
- **修改文件的作用**：
  - 在 `Plan/10-MDReader-v1.0.4工作台多工作区与视觉体验全面升级计划.md` 中新增第 `#24` 项需求「全局悬浮式自动隐藏滚动条（竖向 + 横向）」，规划统一细轨无抖动样式与全局滚动状态监听（`autoHideScrollbars.ts`），实现所有竖向与横向滚动条仅在指针移入/聚焦区域或滚轮/滚动操作时柔和显示、其余时间自动隐藏；同时将整份计划的目标发布版本号统一由 `v1.0.4` 升级为 `v1.1.0`（同步更新更新说明文件名、测试脚本名、打包产物与验收清单）。
  - 在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 03:17:00 (UTC+8)
- **日期时间**：2026-12-17 03:17:00 (UTC+8)
- **修改的文件**：
  - 修改 `Plan/10-MDReader-v1.0.4工作台多工作区与视觉体验全面升级计划.md`、`Operation.md`
- **修改文件的作用**：
  - 在 `Plan/10-MDReader-v1.0.4工作台多工作区与视觉体验全面升级计划.md` 中补充纳入 8 项新增改造需求（`#16` ~ `#23`，全计划共 23 项）：`Ctrl + +/-` 与 `Ctrl + 滚轮` 按文档内/外自动区分调节文档字体大小与全局 UI 字体大小、文档工具栏右侧仅保留「导出 PDF」按钮、底部状态栏极简化（左仅 Git 状态/右仅主题状态）、彻底取消 Git「更改」区域横向滚动条、取消左侧活动栏「搜索与替换」界面按钮（统一使用 `Ctrl+F` 与 `Ctrl+P`）、纯源码与分屏模式下右侧新增可拖动/点击跳转的代码缩略图（`CodeMinimap`）、重构高对比度更鲜艳的 Markdown 源码语法高亮配色、以及源码行首空格/TAB 彩虹色缩进层次高亮（`indentRainbow`），并同步更新改造文件清单、分阶段路线与验收清单。
  - 在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 02:59:30 (UTC+8)
- **日期时间**：2026-12-17 02:59:30 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/10-MDReader-v1.0.4工作台多工作区与视觉体验全面升级计划.md`
  - 修改 `AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 新增 `Plan/10-MDReader-v1.0.4工作台多工作区与视觉体验全面升级计划.md`：围绕用户提出的 15 项 `v1.0.4` 需求及已核对的 5 项设计决策编制完整升级计划，涵盖资源管理器/Git 侧边栏栏目自由拖拽调高、仿 VS Code 齿轮二级弹出菜单与双栏分类设置页、默认跟随系统的统一 Proxy 代理架构、通过特性开关暂隐插件市场入口（关联 `[BIG]-08`）、修复一键分组下拉菜单背景透明重叠 Bug、修复更新说明 Markdown 完整渲染、NSIS/MSI 安装前检测运行进程与双路径关闭提示、升级后首启自动打开带离线演示动画图的更新说明文档、删除欢迎界面改为居中极简淡色 Logo 无字画布、工作区管理器与单窗口多根+多窗口独立多开工作区、应用内中英双语切换、对齐 VS Code `WCAG Themes`（Michael J. Calkins）1:1 主题校色、半自动演示动图录制管线以及中英双版视觉化 README 改版方案。
  - 在 `AGENTS.md` 中同步更新 `Plan/` 目录结构，并在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 02:33:30 (UTC+8)
- **日期时间**：2026-12-17 02:33:30 (UTC+8)
- **修改的文件**：
  - 新增 `Project/src/core/git/commitActionState.ts`、`Project/src/core/git/diffOverview.ts`、`Project/src/components/DiffOverviewRuler.tsx`、`Project/tests/git.test.mjs`
  - 修改 `Project/src-tauri/src/git/mod.rs`、`Project/src-tauri/src/lib.rs`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`、`Project/src-tauri/tauri.conf.json`
  - 修改 `Project/package.json`、`Project/package-lock.json`、`Project/src/core/platform/ipc.ts`、`Project/src/core/theme/builtins/wcag-dark.json`、`Project/src/core/theme/builtins/wcag-light.json`、`Project/src/core/theme/vscodeThemeAdapter.ts`、`Project/src/styles/tokens.css`、`Project/src/styles/workbench.css`、`Project/src/stores/settingsStore.ts`、`Project/src/stores/tabStore.ts`、`Project/src/stores/gitStore.ts`、`Project/src/components/ConfirmDialog.tsx`、`Project/src/components/GitDiffView.tsx`、`Project/src/features/git/GitPanel.tsx`、`Project/src/app/WorkbenchShell.tsx`
  - 修改 `README.md`、`AGENTS.md`、`Plan/09-MDReader-v1.0.3仿VSCode-Git版本管理与Diff体验升级计划.md`、`Operation.md`
  - 构建产物：`Project/src-tauri/target/release/bundle/nsis/MDReader_1.0.3_x64-setup.exe`（7.02 MiB）与 `Project/src-tauri/target/release/bundle/msi/MDReader_1.0.3_x64_zh-CN.msi`（8.75 MiB）
- **修改文件的作用**：
  - 完成 `v1.0.3` 仿 VS Code Git 源代码管理、Diff 阴影高亮与交互式时间线全部改造：
    1. 重构 `GitPanel.tsx` 与 `gitStore.ts`，引入 `commitActionState.ts` 统一「提交」分割按钮（支持智能自动暂存、提交并推送/同步、Amend、撤销上次提交及干净态自动切换同步更改/发布分支）、合并式「更改」与按需「暂存的更改」分组，以及行内悬浮打开原文件/放弃/暂存操作。
    2. 扩展 `wcag-dark.json`、`wcag-light.json`、`vscodeThemeAdapter.ts` 与 `tokens.css` 映射 VS Code 标准 `diffEditor.*` 配色，重构 `GitDiffView.tsx` 彻底移除 `@codemirror/merge` 默认 2px 下划线，改用大片绿/红整行阴影与词块高亮、斜线对齐空位填充、`+`/`-` 行号槽、未变更行折叠及上/下一处变更导航。
    3. 新增 `diffOverview.ts` 与 `DiffOverviewRuler.tsx`，在 Diff 编辑器最右侧提供红（删除）/绿（新增）/黄（修改）按全文比例映射的缩略图指引与实时视口滑块，支持点击定位与拖拽平滑滚动（兼容并排与行内模式）。
    4. 扩展 Rust `git/mod.rs`（增强 `git_get_log` 返回 ref 徽标/父提交/HEAD，新增 `git_get_commit_files`、`git_get_commit_file_diff`、`git_fetch`、`git_sync`、`git_commit_amend`、`git_undo_last_commit`、`git_discard_all`），将「时间线」升级为带轨道线、分支/远端云徽标的可展开提交树，支持点击提交懒加载展开变更文件并点击打开历史提交 Diff 标签页。
  - 通过 Rust 28 项单测与前端 11 项单测（含新增 `tests/git.test.mjs`），统一升版至 `1.0.3` 并完成 Windows EXE/MSI 双格式构建，同步更新 `README.md`、`AGENTS.md`、09 计划与 `Operation.md`。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 02:16:30 (UTC+8)
- **日期时间**：2026-12-17 02:16:30 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/09-MDReader-v1.0.3仿VSCode-Git版本管理与Diff体验升级计划.md`
  - 修改 `AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 新增 `Plan/09-MDReader-v1.0.3仿VSCode-Git版本管理与Diff体验升级计划.md`：针对当前 Git 版本管理的四项核心弊端规划 `v1.0.3` 升级方案，包含仿 VS Code 源代码管理统一「提交」分割按钮与智能提交策略、Diff 视图 `diffEditor.*` 主题融合与大片绿/红整块阴影标注（彻底替换默认下划线并补充斜线空位填充与 `+`/`-` 行号槽）、Diff 最右侧红/绿/黄变更缩略图导航条（`DiffOverviewRuler`）、以及可点击展开变更文件并打开历史提交 Diff 的交互式「时间线」，附前后端改造清单、分阶段路线、单测与 `v1.0.3` 双格式打包发布验收清单。
  - 在 `AGENTS.md` 中同步更新 `Plan/` 目录结构，并在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 02:05:00 (UTC+8)
- **日期时间**：2026-12-17 02:05:00 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/[BIG]-08-MDReader官方插件生态与Neovim原生集成计划.md`
  - 修改 `AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 新增 `[BIG]` 标识的长期大版本规划文档 `Plan/[BIG]-08-MDReader官方插件生态与Neovim原生集成计划.md`：完整设计了 MDReader 插件市场重构（主题市场 Open VSX 严格兼容过滤 + 「官方插件」静态 JSON 索引源取代「浏览扩展」）、仓库根目录 `Extension/` Monorepo 与 GitHub Actions 自动发布闭环、受控功能型插件运行时 v2 架构，以及首个官方旗舰插件 `mdreader-neovim`（基于 Rust Msgpack-RPC 桥接本地 `nvim --embed --headless`、CodeMirror 6 双向防回环同步与中文 IME 友好策略、Ex 命令及纯阅读导航桥接）的分阶段路线与验收清单。
  - 在 `AGENTS.md` 中同步更新 `Plan/` 目录结构，并在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 01:51:00 (UTC+8)
- **日期时间**：2026-12-17 01:51:00 (UTC+8)
- **修改的文件**：
  - 新增 `Project/src/components/TitleBar.tsx`、`Project/src/core/titlebar/quickOpen.ts`、`Project/tests/titlebar.test.mjs`
  - 修改 `Project/src-tauri/tauri.conf.json`、`Project/src-tauri/capabilities/default.json`、`Project/src-tauri/src/commands/fs.rs`、`Project/src-tauri/src/lib.rs`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`
  - 修改 `Project/package.json`、`Project/package-lock.json`、`Project/src/core/platform/ipc.ts`、`Project/src/core/theme/builtins/wcag-dark.json`、`Project/src/core/theme/builtins/wcag-light.json`、`Project/src/core/theme/vscodeThemeAdapter.ts`、`Project/src/styles/tokens.css`、`Project/src/styles/print.css`、`Project/src/styles/workbench.css`、`Project/src/components/DocumentWorkspaceView.tsx`、`Project/src/components/TabBar.tsx`、`Project/src/app/WorkbenchShell.tsx`
  - 修改 `README.md`、`AGENTS.md`、`Plan/07-MDReader-v1.0.2仿VSCode一体化顶部栏与文件菜单计划.md`、`Operation.md`
  - 构建产物：`Project/src-tauri/target/release/bundle/nsis/MDReader_1.0.2_x64-setup.exe`（7.00 MiB）与 `Project/src-tauri/target/release/bundle/msi/MDReader_1.0.2_x64_zh-CN.msi`（8.72 MiB）
- **修改文件的作用**：
  - 完成 `v1.0.2` 仿 VS Code 无边框一体化顶部栏实现：关闭原生标题栏（`decorations: false`），扩展 `titleBar.*`/`menubar.*`/`menu.*` 主题配色映射实现内置及第三方 `.vsix` 主题同色融合；左侧仅保留 Logo 与「文件(F)」处理菜单；中间显示当前文档所在工作区名称并支持 `Ctrl+P` 快速搜索文档与工作区名（配套 Rust 递归 Markdown 索引命令 `list_workspace_markdown_files`）；右侧集成新版本更新提示、窗口置顶（Pin）、侧边栏切换与 Windows 11 风格窗口控制三键；将原标签栏右上角打开/新建文档按钮迁入「文件(F)」菜单并在打印样式中隐藏顶部栏。
  - 新增前端顶部栏单测与 Rust 文档索引单测，统一升级工程版本至 `1.0.2`，完成 Windows EXE/MSI 双格式构建并同步 `README.md`、`AGENTS.md`、07 计划与 `Operation.md`。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 01:39:18 (UTC+8)
- **日期时间**：2026-12-17 01:39:18 (UTC+8)
- **修改的文件**：
  - 修改 `Plan/07-MDReader-v1.0.2仿VSCode一体化顶部栏与文件菜单计划.md`、`Operation.md`
- **修改文件的作用**：
  - 按确认需求修订 07 计划的一体化顶部栏布局：左侧精简为仅保留 Logo 与「文件(F)」菜单（移除编辑/查看/帮助）；中间明确为显示当前打开文档所在工作区名称并支持搜索文档/工作区名（`Ctrl+P`）；右侧明确为新版本更新提示、窗口置顶（Pin、`allow-set-always-on-top`）、切换侧边栏与窗口控制三键。
  - 在 `Operation.md` 顶部追加本次计划修订日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 01:21:35 (UTC+8)
- **日期时间**：2026-12-17 01:21:35 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/07-MDReader-v1.0.2仿VSCode一体化顶部栏与文件菜单计划.md`
  - 修改 `AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 新增 `Plan/07-MDReader-v1.0.2仿VSCode一体化顶部栏与文件菜单计划.md`：规划 `v1.0.2` 版本的仿 VS Code 无边框一体化顶部栏（`decorations: false` + 主题 `titleBar.*`/`menubar.*`/`menu.*` 同色融合 + 窗口控制三键）、将原标签栏右上角打开/新建 Markdown 文档按钮迁入「文件(F)」菜单，以及 `v1.0.2` 双格式（EXE/MSI）安装包构建与发布流程。
  - 在 `AGENTS.md` 同步更新 `Plan/` 目录结构，并在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-17 00:42:09 (UTC+8)
- **日期时间**：2026-12-17 00:42:09 (UTC+8)
- **修改的文件**：修改 Project/tests/updates.test.mjs、.github/workflows/windows-upgrade.yml、Plan/06-MDReader-v1.0.1在线检查更新计划.md、AGENTS.md、Operation.md。
- **修改文件的作用**：新增设置卡片渲染测试，明确只读工作流需要公开附件。记录两种 Windows 覆盖升级验收结果、保留的人工复测项目及 v1.0.1 正式版发布核验。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 00:37:21 (UTC+8)
- **日期时间**：2026-12-17 00:37:21 (UTC+8)
- **修改的文件**：新增 .github/workflows/windows-upgrade.yml，修改 AGENTS.md、Plan/06-MDReader-v1.0.1在线检查更新计划.md、Operation.md。生成 Project/src-tauri/target/release/bundle/nsis/MDReader_1.0.1_x64-setup.exe 和 Project/src-tauri/target/release/bundle/msi/MDReader_1.0.1_x64_zh-CN.msi。
- **修改文件的作用**：记录前端调度测试及 Rust 单测结果，补充手动触发的只读 Windows 升级验收流程，检查安装版本、卸载项、文件关联及数据目录保留情况。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 00:31:12 (UTC+8)
- **日期时间**：2026-12-17 00:31:12 (UTC+8)
- **修改的文件**：新增 Project/src-tauri/src/commands/updater.rs、Project/src/components/UpdateCard.tsx、Project/src/stores/updateStore.ts、Project/tests/updates.test.mjs。修改 Project/package.json、Project/package-lock.json、Project/src-tauri/{Cargo.toml,Cargo.lock,tauri.conf.json,src/commands/mod.rs,src/lib.rs}、Project/src/{app/WorkbenchShell.tsx,components/SettingsView.tsx,core/platform/ipc.ts,stores/settingsStore.ts,styles/workbench.css}、Plan/06-MDReader-v1.0.1在线检查更新计划.md、README.md、AGENTS.md、Operation.md。恢复 Project/node_modules，生成 Project/dist、Project/src-tauri/target 与 gen 构建文件。
- **修改文件的作用**：统一版本至 1.0.1，增加每次进程启动检查、手动检查、忽略版本、注册表交叉识别和同格式下载。新增前后端测试，清理计划中冲突的旧表格，同步下载说明与目录。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-17 00:15:27 (UTC+8)
- **日期时间**：2026-12-17 00:15:27 (UTC+8)
- **修改的文件**：修改 `Plan/06-MDReader-v1.0.1在线检查更新计划.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：更新 06 计划，明确每次主进程启动后延迟检查、请求去重、EXE/MSI 识别与同格式升级验收。同步工程目录说明并追加本次日志。
- **Agent 工具**：Codex
- **大语言模型**：GPT-6

### 2026-12-16 23:06:00 (UTC+8)
- **日期时间**：2026-12-16 23:06:00 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/06-MDReader-v1.0.1在线检查更新计划.md`
  - 修改 `AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 新增 `Plan/06-MDReader-v1.0.1在线检查更新计划.md`：规划 `v1.0.1` 采用方案 B（轻量版在线检查更新：复用 `reqwest` 请求 GitHub Releases API、语义化版本比对、启动静默限频检测、设置页手动检查与更新日志展示、一键跳转浏览器下载安装包及忽略版本持久化）。
  - 按最新规范仅在 `AGENTS.md` 同步更新 `Plan/` 目录结构（`README.md` 保持为产品介绍页不加入目录结构），并在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-16 23:01:00 (UTC+8)
- **日期时间**：2026-12-16 23:01:00 (UTC+8)
- **修改的文件**：
  - 新增 `LICENSE`
  - 修改 `README.md`、`AGENTS.md`
  - 修改 `Project/package.json`、`Project/src-tauri/tauri.conf.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`
  - 修改 `Plan/05-MDReader-v1.0开源发布与文档升级计划.md`、`Operation.md`
- **修改文件的作用**：
  - `LICENSE`：新增标准 GNU General Public License v3.0 (GPL-3.0) 开源协议文本，保障衍生修改与分发同样开源。
  - `README.md`、`AGENTS.md`：将 `README.md` 重写为面向开源社区的 MDReader 产品介绍页（移除工程目录结构）；更新 `AGENTS.md` 核心规则 4，明确 `README.md` 不再维护目录结构，并在 `AGENTS.md` 目录结构中同步 `LICENSE` 与 `README.md` 备注。
  - `Project/package.json`、`Project/src-tauri/tauri.conf.json`、`Project/src-tauri/Cargo.toml`、`Cargo.lock`：将工程版本号统一升至 `1.0.0`，通过 `npm run typecheck`、`cargo test`（21/21 通过）与 `npm run tauri build` 生成包含最新标签页分组与一键配置 VS Code 打开方式的 Windows 安装包（NSIS `.exe` 与 MSI `.msi`）。
  - 通过 `winget` 安装并登录 GitHub CLI (`gh`)，准备提交推送、将 `See-YouL/MDReader` 设为 Public 仓库并发布 `v1.0.0` Release。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-16 22:50:00 (UTC+8)
- **日期时间**：2026-12-16 22:50:00 (UTC+8)
- **修改的文件**：
  - 修改 `Plan/05-MDReader-v1.0开源发布与文档升级计划.md`、`AGENTS.md`、`README.md`、`Operation.md`
- **修改文件的作用**：
  - 将 `Plan/05-MDReader-v1.0开源发布与文档升级计划.md` 中的开源协议规划由 `MIT License` 更新为 `GNU GPL v3.0 (GPL-3.0)`，以满足「修改并分发衍生作品必须同样开源、防止闭源商用」的需求，并同步更新目录注释与操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-16 22:48:00 (UTC+8)
- **日期时间**：2026-12-16 22:48:00 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/05-MDReader-v1.0开源发布与文档升级计划.md`
  - 修改 `AGENTS.md`、`README.md`、`Operation.md`
- **修改文件的作用**：
  - 新增 `Plan/05-MDReader-v1.0开源发布与文档升级计划.md`：规划将包含标签页分组与一键配置 VS Code 默认打开方式的最新版本升级至 `v1.0.0` 并打包 Windows 安装包（NSIS `.exe` / MSI `.msi`）、调整 `AGENTS.md` 规则与重写 `README.md` 为产品介绍页、新增 `MIT License`、安装 `gh` CLI 并自动化设为公开仓库与发布 `v1.0.0` Release。
  - 同步更新 `AGENTS.md` 与 `README.md` 中的工程目录结构，并在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-16 22:31:00 (UTC+8)
- **日期时间**：2026-12-16 22:31:00 (UTC+8)
- **修改的文件**：
  - 新增 `Project/vscode-bridge/package.json`、`Project/vscode-bridge/extension.js`、`Project/vscode-bridge/build-vsix.mjs`
  - 新增 `Project/src-tauri/resources/mdreader-vscode-bridge.vsix`
  - 新增 `Project/src-tauri/src/commands/vscode_integration.rs`
  - 修改 `Project/package.json`、`Project/src-tauri/src/commands/mod.rs`、`Project/src-tauri/src/lib.rs`
  - 修改 `Project/src/core/platform/ipc.ts`、`Project/src/components/SettingsView.tsx`、`Project/src/styles/workbench.css`
  - 修改 `Plan/04-MDReader一键配置VSCode默认打开方式计划.md`、`README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - `vscode-bridge/*` 与 `mdreader-vscode-bridge.vsix`：实现零依赖极简 VS Code 桥接插件（注册 `mdreader.externalOpener` 自定义编辑器与右键快捷命令，点击 `.md`/`.markdown` 自动拉起/聚焦 MDReader 并关闭占位标签页，保留回退至 VS Code 文本编辑器能力），并通过自研脚本打包为 4.7 KB 离线 `.vsix` 内嵌至 Rust 二进制。
  - `vscode_integration.rs`、`commands/mod.rs`、`lib.rs`：实现 VS Code CLI 与 `settings.json` 环境探测、静默无黑框安装/卸载内嵌桥接插件、JSONC 注释/尾逗号兼容解析、自动 `.mdreader.bak` 备份与增量合并/回滚及 4 项单元测试，注册 `vscode_get_integration_status`、`vscode_enable_integration`、`vscode_disable_integration` 三个 IPC 命令。
  - `ipc.ts`、`SettingsView.tsx`、`workbench.css`：新增设置页「外部编辑器集成（VS Code）」交互卡片（支持五态徽章、路径不一致感知、一键配置/更新路径/修复/恢复默认、选项勾选与重载引导提示）。
  - 验证通过：`npm run typecheck`、`npm run build`、`cargo test`（21/21 全部通过）；同步更新计划状态、两份目录结构与操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-16 22:18:30 (UTC+8)
- **日期时间**：2026-12-16 22:18:30 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/04-MDReader一键配置VSCode默认打开方式计划.md`
  - 修改 `README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 新增 `Plan/04-MDReader一键配置VSCode默认打开方式计划.md`：规划在 MDReader 设置页内置一键配置/恢复 VS Code 默认使用 MDReader 打开 `.md`/`.markdown` 文件的完整技术方案（含内嵌极简 `.vsix` 桥接插件设计、Rust 后端探测与 JSONC 安全增量配置/备份、设置页状态机 UI、容错策略、分阶段实施路线与验收清单）。
  - 同步更新 `README.md` 与 `AGENTS.md` 中的工程目录结构，并在 `Operation.md` 顶部追加本次操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-16 22:05:00 (UTC+8)
- **日期时间**：2026-12-16 22:05:00 (UTC+8)
- **修改的文件**：
  - 新增 `Project/src-tauri/src/commands/project_detect.rs`
  - 新增 `Project/src/core/tabs/projectRules.ts`、`Project/src/core/tabs/groupColorAllocator.ts`
  - 修改 `Project/src-tauri/src/commands/mod.rs`、`Project/src-tauri/src/lib.rs`、`Project/src/core/platform/ipc.ts`
  - 修改 `Project/src/stores/settingsStore.ts`、`Project/src/stores/tabStore.ts`、`Project/src/app/WorkbenchShell.tsx`
  - 修改 `Project/src/components/TabBar.tsx`、`Project/src/features/explorer/ExplorerPanel.tsx`、`Project/src/components/SettingsView.tsx`、`Project/src/styles/workbench.css`
  - 修改 `Plan/03-MDReader标签页自定义分组与一键工程分组计划.md`、`README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - `project_detect.rs`：实现 Rust 侧多类型工程/工作区目录向上识别引擎（支持 VS Code `.code-workspace`、Altium Designer `.DsnWrk`/`.PrjPcb`、Keil MDK5 `.uvmpw`/`.uvprojx`、IAR `.eww`/`.ewp`、STM32CubeIDE `.ioc`、KiCad、立创 EDA、Git 等分层优先级匹配、目录缓存与直接父目录兜底）及 3 项单元测试。
  - `projectRules.ts`、`groupColorAllocator.ts`：定义 26 条内置工程识别规则与 10 色双主题高区分度色板，实现 OKLab 感知色差 + 色相角惩罚 Max-Min 随机选色算法。
  - `tabStore.ts`、`settingsStore.ts`、`WorkbenchShell.tsx`：实现 `TabGroup` 完整分组管理、单标签自定义显示名称（`customTitle`）、增量/重置两模式一键工程分组、同名分组消歧、关闭整组未保存确认及 `localStorage` 会话持久化恢复。
  - `TabBar.tsx`、`ExplorerPanel.tsx`、`SettingsView.tsx`、`workbench.css`：实现顶部标签栏分组胶囊、折叠/展开、拖拽跨组与排序、右键色板与「随机颜色（高区分度）」、自定义标签显示名行内编辑、「一键分组」组合菜单、左侧「已打开文档」同步分组视图及设置页规则管理与路径识别测试工具。
  - 验证通过：`npm run typecheck`、`npm run build`、`cargo test`（17/17 全部通过）及随机色板反差验证；同步更新计划状态、两份目录结构与操作日志。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-16 21:41:05 (UTC+8)
- **日期时间**：2026-12-16 21:41:05 (UTC+8)
- **修改的文件**：
  - 修改 `Plan/03-MDReader标签页自定义分组与一键工程分组计划.md`
  - 修改 `Operation.md`
- **修改文件的作用**：
  - 在标签页分组计划中补充「自定义标签页显示名称（别名，不改磁盘原文件名，支持恢复默认与持久化）」以及「分组颜色区分与高区分度随机选色算法（10 色双主题高对比色板 + OKLab 感知色差与色相角 Max-Min 随机抽取，避免红与浅红等低区分度相近色）」，并同步更新数据模型、交互设计、实施阶段与验收清单。
  - `Operation.md` 在顶部追加本次操作记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-16 21:13:03 (UTC+8)
- **日期时间**：2026-12-16 21:13:03 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/03-MDReader标签页自定义分组与一键工程分组计划.md`
  - 修改 `README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 新增标签页自定义分组与一键按工程目录自动分组开发计划，涵盖多类型工作区识别引擎（VS Code、Altium Designer、Keil MDK5、IAR、STM32CubeIDE、KiCad、Git 等及自定义扩展规则）、增量/重置分组策略、直接父目录兜底、顶部标签栏与侧边栏同步分组折叠交互、会话持久化及分阶段实施验收清单。
  - `README.md` 与 `AGENTS.md` 同步更新 `Plan/` 目录结构，`Operation.md` 在顶部追加本次操作记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-16 20:56:32 (UTC+8)
- **日期时间**：2026-12-16 20:56:32 (UTC+8)
- **修改的文件**：
  - 新增 `Project/src-tauri/icons/MDReader.png`、`Project/src-tauri/icons/document-md.svg`、`Project/src-tauri/icons/document-md.ico`、`Project/src-tauri/icons/document-markdown.svg`、`Project/src-tauri/icons/document-markdown.ico`
  - 修改 `Project/src-tauri/icons/32x32.png`、`Project/src-tauri/icons/64x64.png`、`Project/src-tauri/icons/128x128.png`、`Project/src-tauri/icons/128x128@2x.png`、`Project/src-tauri/icons/icon.png`、`Project/src-tauri/icons/icon.ico`、`Project/src-tauri/icons/icon.icns`
  - 新增 `Project/src-tauri/installer-hooks.nsh`、`Project/src-tauri/installer.wxs`，修改 `Project/src-tauri/tauri.conf.json`
  - 修改 `Project/src/app/WorkbenchShell.tsx`、`Project/src/styles/workbench.css`、`Project/package.json`、`Project/package-lock.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`、`Project/src-tauri/src/commands/system.rs`、`Project/src-tauri/src/plugins/openvsx.rs`
  - 新增本机备份 `Project/backup-0.1.0.local/`（两个 0.1.0 包及 `source-b259092.zip`、`system-b259092.zip`），更新 `Project/dist/` 和 `Project/src-tauri/target/` 内生成物，含 `icon-preview/` 预览及解包检查文件
  - 新增 `Project/src-tauri/target/release/bundle/nsis/MDReader_0.1.1_x64-setup.exe`、`Project/src-tauri/target/release/bundle/msi/MDReader_0.1.1_x64_zh-CN.msi`
  - 修改 `Plan/02-MDReader应用图标设计与安装包制作计划.md`、`README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 应用与欢迎页使用用户选定的 B2 烟灰玻璃图标，为两种 Markdown 扩展名制作独立图标并配置 NSIS、WiX 关联。同步应用版本、状态栏、版本一致性测试和 Open VSX 客户端标识。
  - 构建 0.1.1 中文 EXE/MSI，保留旧版。类型检查和 14 项 Rust 测试通过，已核验浏览器预览、安装包图标和 MSI 升级标识。未在日常系统安装，隔离环境实装与升级仍待验证。
  - 更新计划第 8 节的 SHA-256 和验收记录、两份目录树及操作日志。
- **Agent 工具**：OpenAI Codex（内置 imagegen、Tauri CLI）
- **大语言模型**：GPT-6

### 2026-12-16 20:28:13 (UTC+8)
- **日期时间**：2026-12-16 20:28:13 (UTC+8)
- **修改的文件**：
  - 新增 `Plan/02-MDReader应用图标设计与安装包制作计划.md`
  - 修改 `README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - 计划文件记录三稿选一、应用及欢迎页 Logo、两种独立文档图标、Windows x64 中文 EXE/MSI 制作与 0.1.0 升级至 0.1.1 的验收步骤。本次仅编写计划，未替换图标、升版或构建安装包。
  - `README.md` 和 `AGENTS.md` 同步 Plan 目录结构，`Operation.md` 追加本次操作记录。
- **Agent 工具**：OpenAI Codex
- **大语言模型**：GPT-6

### 2026-12-16 16:04:33 (UTC+8)
- **日期时间**：2026-12-16 16:04:33 (UTC+8)
- **修改的文件**：
  - 修改 `Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`、`Project/src-tauri/tauri.conf.json`、`Project/src-tauri/src/lib.rs`
  - 新增 `Project/src-tauri/src/plugins/mod.rs`、`Project/src-tauri/src/plugins/openvsx.rs`
  - 新增 `Project/src/core/plugins/pluginApi.ts`、`Project/src/core/plugins/pluginRuntime.ts`、`Project/src/core/plugins/builtin/calloutPlugin.ts`
  - 新增 `Project/src/stores/pluginStore.ts`、`Project/src/components/ExtensionDetailView.tsx`
  - 修改 `Project/src/core/markdown/renderer.ts`、`Project/src/core/theme/themeEngine.ts`、`Project/src/core/platform/ipc.ts`、`Project/src/features/marketplace/MarketplacePanel.tsx`、`Project/src/components/SettingsView.tsx`、`Project/src/components/TabBar.tsx`、`Project/src/stores/tabStore.ts`、`Project/src/app/WorkbenchShell.tsx`、`Project/src/styles/workbench.css`
  - 修改 `README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - `Project/src-tauri/src/plugins/`：实现声明式插件目录管理与 `.vsix`/`.zip` 安全解包（路径穿越与体积校验）、JSONC `include` 主题继承链解析、外部 CSS `@import`/外链过滤、启用/禁用/卸载以及 Open VSX Registry 在线检索/详情/下载（支持自定义源与代理及 SHA-256 校验），并新增 4 项单元测试。
  - `Project/src/core/plugins/`、`pluginStore.ts`、`MarketplacePanel.tsx`、`ExtensionDetailView.tsx`：实现 `MDReaderPluginAPI`、声明式插件运行时、内置示例 Callout 提示框语法插件、活动栏插件市场面板（已安装/主题市场/浏览扩展、本地 `.vsix`/`.zip` 导入与拖入安装、主题一键应用与首选浅/暗主题绑定）及插件详情标签页。
  - `Project/src-tauri/tauri.conf.json`：配置应用图标、`.md`/`.markdown` 文件关联、简体中文 NSIS 安装向导与 MSI 打包及 WebView2 `downloadBootstrapper` 引导配置，并执行 `tauri build` 产出 Windows 安装包。
  - `README.md`、`AGENTS.md`、`Operation.md`：同步更新工程目录结构并在操作日志顶部追加本次 M5 里程碑实施记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Claude Opus 5.5

### 2026-12-15 21:29:36 (UTC+8)
- **日期时间**：2026-12-15 21:29:36 (UTC+8)
- **修改的文件**：
  - 修改 `Project/package.json`、`Project/package-lock.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`、`Project/src-tauri/capabilities/default.json`
  - 新增 `Project/src-tauri/src/git/mod.rs`、`Project/src-tauri/src/platform/mod.rs`、`Project/src-tauri/src/platform/windows/mod.rs`、`Project/src-tauri/src/platform/windows/pdf.rs`
  - 修改 `Project/src-tauri/src/lib.rs`
  - 新增 `Project/src/stores/gitStore.ts`、`Project/src/components/GitDiffView.tsx`、`Project/src/components/PdfExportModal.tsx`、`Project/src/styles/print.css`
  - 修改 `Project/src/core/platform/ipc.ts`、`Project/src/stores/tabStore.ts`、`Project/src/features/git/GitPanel.tsx`、`Project/src/components/DocumentWorkspaceView.tsx`、`Project/src/components/TabBar.tsx`、`Project/src/app/WorkbenchShell.tsx`、`Project/src/main.tsx`、`Project/src/styles/workbench.css`
  - 修改 `README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - `Project/src-tauri/src/git/mod.rs`：安全封装本机 `git` CLI（隐藏 Windows 控制台窗口并开启 `core.quotepath=false` 支持中文路径），提供仓库检测、变更分组状态、Diff 两侧原文读取、暂存/取消暂存/放弃修改（未跟踪文件移入回收站）、Commit 提交、分支切换与新建、Pull/Push、提交历史查询及端到端单元测试。
  - `Project/src-tauri/src/platform/`：建立跨平台 PDF 导出适配层，在 Windows 侧借助 WebView2 `ICoreWebView2_7::PrintToPdf` 与 `ICoreWebView2Environment6::CreatePrintSettings`（经 STA 回调 + `tokio::sync::oneshot`）原生导出高清矢量 PDF。
  - `Project/src/stores/gitStore.ts`、`GitPanel.tsx`、`GitDiffView.tsx`：实现完整活动栏 Git 版本管理面板（含活动栏变更角标与底部状态栏分支显示）及基于 `@codemirror/merge` 的并排/行内 Diff 对比标签页。
  - `Project/src/components/PdfExportModal.tsx`、`print.css`、`DocumentWorkspaceView.tsx`：实现原生 PDF 导出配置弹窗（纸张/方向/边距/背景色/页眉页脚/WCAG Light 浅色打印或跟随当前主题）、导出前异步 Mermaid/Shiki/图片就绪等待管线、专用 `@media print` 防截断样式及导出后直接打开/定位文件夹快捷入口。
  - `README.md`、`AGENTS.md`、`Operation.md`：同步更新工程目录结构并在操作日志顶部追加本次 M4 里程碑实施记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-15 21:18:11 (UTC+8)
- **日期时间**：2026-12-15 21:18:11 (UTC+8)
- **修改的文件**：
  - 修改 `Project/package.json`、`Project/package-lock.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`
  - 新增 `Project/src-tauri/src/search/mod.rs`、`Project/src-tauri/src/watcher/mod.rs`
  - 修改 `Project/src-tauri/src/commands/fs.rs`、`Project/src-tauri/src/lib.rs`
  - 新增 `Project/src/core/editor/codemirrorTheme.ts`、`Project/src/core/editor/editorStateCache.ts`、`Project/src/stores/searchStore.ts`
  - 新增 `Project/src/components/MarkdownEditorPane.tsx`、`Project/src/components/FindReplaceBar.tsx`、`Project/src/components/DocumentWorkspaceView.tsx`
  - 修改 `Project/src/components/MarkdownReaderView.tsx`、`Project/src/features/search/SearchPanel.tsx`、`Project/src/core/platform/ipc.ts`、`Project/src/stores/tabStore.ts`、`Project/src/app/WorkbenchShell.tsx`、`Project/src/styles/workbench.css`
  - 修改 `README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - `Project/src-tauri/src/search/mod.rs` 与 `watcher/mod.rs`：基于 `ignore + grep-searcher + grep-regex` 实现遵循 `.gitignore` 的毫秒级工作区全局搜索与批量替换（附单元测试）；基于 `notify` 实现引用计数型本地文件变更监听、防抖派发 `mdreader://file-changed` 与自写入防抖过滤。
  - `Project/src/core/editor/` 与 `MarkdownEditorPane.tsx`、`DocumentWorkspaceView.tsx`、`FindReplaceBar.tsx`：集成 CodeMirror 6（支持 Markdown 高亮、行号、括号闭合、与当前 VS Code 主题四端联动）、每标签独立 `EditorState` 撤销/重做栈隔离、纯阅读 / 可拖拽分屏实时预览 / 纯源码三态切换（`Ctrl+E`）、基于源码行号的双向同步滚动、文档内查找替换（`Ctrl+F`/`Ctrl+H`）、`Ctrl+S`/`Ctrl+Shift+S` 保存与另存为，以及外部修改静默热重载 / 冲突非阻塞选择条。
  - `Project/src/stores/searchStore.ts` 与 `SearchPanel.tsx`：实现活动栏工作区全局搜索与替换面板（大小写/全词/正则/文件过滤、按文件分组高亮上下文、点击精准跳行、单文件/全局批量替换并同步已打开标签内存缓冲）。
  - `README.md`、`AGENTS.md`、`Operation.md`：同步更新工程目录结构并在操作日志顶部追加本次 M3 里程碑实施记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-15 20:58:14 (UTC+8)
- **日期时间**：2026-12-15 20:58:14 (UTC+8)
- **修改的文件**：
  - 修改 `Project/package.json`、`Project/package-lock.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`、`Project/src-tauri/tauri.conf.json`
  - 修改 `Project/src-tauri/src/commands/fs.rs`
  - 新增 `Project/src/core/markdown/mathPlugin.ts`、`Project/src/core/markdown/shikiHighlighter.ts`、`Project/src/core/markdown/mermaidRenderer.ts`、`Project/src/types/markdown-it-plugins.d.ts`
  - 修改 `Project/src/core/markdown/renderer.ts`、`Project/src/components/MarkdownReaderView.tsx`、`Project/src/stores/tabStore.ts`、`Project/src/app/WorkbenchShell.tsx`、`Project/src/main.tsx`、`Project/src/styles/workbench.css`
  - 修改 `README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - `Project/src-tauri/tauri.conf.json`、`Cargo.toml`、`fs.rs`：开启 Tauri 2 `protocol-asset`（`assetProtocol`）能力支持 `convertFileSrc` 离线加载本地图片；使用 `urlencoding` 增强 `resolve_relative_path` 对 URL 编码中文、空格与 Windows 反斜杠 `\` 路径的解析，并补充对应单元测试。
  - `Project/src/core/markdown/`：新增 `mathPlugin.ts`（离线 KaTeX 行内/块级公式，严格界定 `$` 防正文金额误判）、`shikiHighlighter.ts`（基于 JS Regex 引擎全离线 Shiki 代码高亮，直接消费当前 VS Code 主题 JSON `tokenColors` 并做高亮缓存）、`mermaidRenderer.ts`（离线 Mermaid 图表渲染，带 `(theme + code)` SVG 哈希缓存、明暗主题色板同步与语法错误保留上次合法渲染容错）；更新 `renderer.ts` 集成 GFM 任务列表、脚注、代码块复制槽位、本地图片原始路径标记与 `DOMPurify` 安全过滤。
  - `Project/src/components/MarkdownReaderView.tsx`、`main.tsx`、`tabStore.ts`、`workbench.css`：在阅读视图中接入 Shiki 主题联动高亮与代码块一键复制、Mermaid 防抖渲染、本地相对路径图片解析加载及 KaTeX 本地离线 CSS/字体打包，并升级新建示例文档模板以覆盖 M2 全能力验收。
  - `README.md`、`AGENTS.md`、`Operation.md`：同步更新工程目录结构并在操作日志顶部追加本次 M2 里程碑实施记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-15 20:27:43 (UTC+8)
- **日期时间**：2026-12-15 20:27:43 (UTC+8)
- **修改的文件**：
  - 修改 `Project/package.json`、`Project/package-lock.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`、`Project/src-tauri/capabilities/default.json`
  - 新增 `Project/src-tauri/src/commands/fs.rs`、`Project/src-tauri/src/commands/window.rs`
  - 修改 `Project/src-tauri/src/commands/mod.rs`、`Project/src-tauri/src/lib.rs`
  - 新增 `Project/src/core/markdown/renderer.ts`、`Project/src/core/theme/builtins/wcag-light.json`、`Project/src/core/theme/builtins/wcag-dark.json`、`Project/src/core/theme/vscodeThemeAdapter.ts`、`Project/src/core/theme/schedule.ts`、`Project/src/core/theme/themeEngine.ts`
  - 修改 `Project/src/core/platform/ipc.ts`
  - 新增 `Project/src/stores/tabStore.ts`、`Project/src/stores/workspaceStore.ts`、`Project/src/stores/settingsStore.ts`
  - 修改 `Project/src/stores/workbenchStore.ts`
  - 新增 `Project/src/components/ConfirmDialog.tsx`、`Project/src/components/TabBar.tsx`、`Project/src/components/MarkdownReaderView.tsx`、`Project/src/components/SettingsView.tsx`
  - 修改 `Project/src/features/explorer/ExplorerPanel.tsx`、`Project/src/app/WorkbenchShell.tsx`、`Project/src/styles/tokens.css`、`Project/src/styles/workbench.css`
  - 修改 `README.md`、`AGENTS.md`、`Operation.md`
- **修改文件的作用**：
  - `Project/src-tauri/`：接入 `tauri-plugin-single-instance`、`tauri-plugin-dialog`、`tauri-plugin-opener`、`trash` 与 `dunce`；新增文件系统目录读取/读写/增删改查/回收站删除/相对路径解析与启动参数命令（含单元测试），以及 Windows 窗口标题栏明暗主题同步命令。
  - `Project/src/core/theme/`：以标准 VS Code 主题 JSON 格式内置 WCAG Light / WCAG Dark，实现 `VSCodeThemeAdapter`（支持 JSONC 解析与 WCAG 回退映射）、支持跨午夜的精准时间段调度器 `schedule.ts` 与 `ThemeEngine`（支持跟随系统、自定义定时、手动三种切换模式与首选主题绑定）。
  - `Project/src/core/markdown/renderer.ts`：实现基于 `markdown-it + DOMPurify` 的 M1 阅读渲染管线、稳定标题锚点生成与大纲 `TocItem[]` 提取。
  - `Project/src/stores/` 与 `Project/src/components/`、`ExplorerPanel.tsx`、`WorkbenchShell.tsx`：实现完整多标签阅读器（路径规范化去重、中键/右键菜单、未保存关闭及窗口关闭二次确认、单实例外部双击与拖拽文件打开、相对 `.md` 内链跳转）、完整资源管理器（已打开文档、工作区目录树 CRUD、底部可折叠大纲滚动联动）及主题外观设置页。
  - `README.md`、`AGENTS.md`、`Operation.md`：同步更新工程目录结构并在操作日志顶部追加本次 M1 里程碑实施记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

### 2026-12-15 20:07:00 (UTC+8)
- **日期时间**：2026-12-15 20:07:00 (UTC+8)
- **修改的文件**：
  - 新增 `Project/package.json`、`Project/package-lock.json`、`Project/tsconfig.json`、`Project/tsconfig.node.json`、`Project/vite.config.ts`、`Project/index.html`、`Project/.gitignore`
  - 新增 `Project/src/main.tsx`、`Project/src/vite-env.d.ts`、`Project/src/app/App.tsx`、`Project/src/app/WorkbenchShell.tsx`
  - 新增 `Project/src/core/platform/ipc.ts`、`Project/src/stores/workbenchStore.ts`
  - 新增 `Project/src/styles/tokens.css`、`Project/src/styles/workbench.css`
  - 新增 `Project/src/features/explorer/ExplorerPanel.tsx`、`Project/src/features/search/SearchPanel.tsx`、`Project/src/features/git/GitPanel.tsx`、`Project/src/features/marketplace/MarketplacePanel.tsx`
  - 新增 `Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`、`Project/src-tauri/build.rs`、`Project/src-tauri/tauri.conf.json`、`Project/src-tauri/capabilities/default.json`、`Project/src-tauri/icons/`（多平台应用图标）
  - 新增 `Project/src-tauri/src/main.rs`、`Project/src-tauri/src/lib.rs`、`Project/src-tauri/src/commands/mod.rs`、`Project/src-tauri/src/commands/system.rs`
  - 修改 `README.md`
  - 修改 `AGENTS.md`
  - 修改 `Operation.md`
- **修改文件的作用**：
  - `Project/` 前端与 Tauri 2 配置文件及图标：初始化 M0 阶段 Tauri 2 + React 19 + TypeScript + Vite + Zustand 桌面工程，完成 npm 与 Cargo 依赖安装以及全套应用图标生成。
  - `Project/src/` 前端工作台代码：搭建类 VS Code 左侧活动栏（资源管理器、搜索与替换、Git 版本管理、插件市场）、可拖拽调宽与 `Ctrl+B` 一键折叠侧边栏、主标签内容区、底部状态栏、WCAG Light / WCAG Dark 基础 CSS Design Tokens 以及前端强类型 IPC 封装层。
  - `Project/src-tauri/src/` Rust 后端代码：搭建 Tauri 2 桌面运行时与 `ping_backend` / `get_runtime_info` IPC 测试命令及单元测试，完成前后端通信验收与 `tauri dev` 桌面窗口启动验证。
  - `README.md` 与 `AGENTS.md`：同步更新工程目录结构，纳入 `Project/` 下初始化的前后端源码及配置文件清单。
  - `Operation.md`：在操作日志顶部追加本次 M0 里程碑实施记录。
- **Agent 工具**：Antigravity
- **大语言模型**：Gemini 4 Neon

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
