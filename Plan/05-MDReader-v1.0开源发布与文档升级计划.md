# MDReader v1.0 开源发布与文档升级计划

> **目标版本**　`v1.0.0`（首个正式开源发布版）
>
> **当前状态**　已完成（v1.0.0 文档升级、打包、公开仓库与 Release 发布）
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md) · [应用图标设计与安装包制作计划](./02-MDReader应用图标设计与安装包制作计划.md) · [标签页自定义分组与一键工程分组计划](./03-MDReader标签页自定义分组与一键工程分组计划.md) · [一键配置 VS Code 默认打开方式计划](./04-MDReader一键配置VSCode默认打开方式计划.md)

---

## 1. 背景与现状核查

### 1.1 当前版本与打包状态核查

经核查仓库提交历史与 `Project/src-tauri/target/release/bundle/` 目录，现状如下：

| 项目 | 当前状态 | 说明 |
| --- | --- | --- |
| 现有安装包 | `0.1.1`（构建于 `2026-12-16 20:54`） | 仅包含至 `9862ff4 完成Logo替换` 的内容 |
| 未打包的新增功能 | 标签页自定义分组与一键工程分组（`e700fd3`，`22:12`）<br/>一键配置 VS Code 默认打开方式（`22:38`，`291e8df`） | 均已完成代码实现与单元测试，但**尚未打入安装包** |
| 工程版本号 | `0.1.1` | 分布在 `Project/package.json`、`Project/src-tauri/tauri.conf.json`、`Project/src-tauri/Cargo.toml` |
| 开源协议 | 暂无 `LICENSE` 文件 | 公开仓库前补齐 `GNU GPL v3.0` 协议（强传染性开源，防止闭源商用） |
| GitHub CLI (`gh`) | 本机未安装 | 本机已具备 `winget`，支持通过 `winget install --id GitHub.cli -e` 安装 |
| 仓库可见性 | 私有仓库（`https://github.com/See-YouL/MDReader`） | 需切换为 `public` 并发布 `v1.0.0` Release |

### 1.2 本次交付目标

1. **文档与规则升级**：
   - 将根目录 `README.md` 重写为面向开源社区的软件介绍页面（不再维护工程目录结构）。
   - 修改 `AGENTS.md` 规则文件，将「同步更新工程目录结构」约束调整为仅同步更新 `AGENTS.md`，明确 `README.md` 仅作为软件介绍页。
2. **补齐开源协议**：
   - 在仓库根目录新增 `LICENSE` 文件（采用 `GNU General Public License v3.0`，即 `GPL-3.0`，要求任何修改并分发衍生作品的项目必须同样以 GPL-3.0 开源）。
3. **v1.0.0 正式版打包**：
   - 将包含「标签页分组」与「一键配置 VS Code 默认打开方式」在内的最新代码版本号统一升至 `1.0.0`，通过全量校验后打包 Windows 安装包（NSIS `.exe` 与 MSI `.msi`）。
4. **GitHub CLI 安装与自动化发布**：
   - 安装并登录 `gh` CLI，通过 `gh` 命令自动将仓库设为公开（Public）、创建 `v1.0.0` Release 并上传 Windows 安装包资产。

---

## 2. 阶段拆解与实施细则

```mermaid
flowchart LR
    S1["阶段一<br/>规则调整与文档/协议更新"] --> S2["阶段二<br/>版本号升级至 1.0.0 与 Windows 打包"]
    S2 --> S3["阶段三<br/>安装并登录 GitHub CLI (gh)"]
    S3 --> S4["阶段四<br/>提交推送、仓库设为 Public 并发布 v1.0.0 Release"]
```

### 阶段一：规则文件、README 与开源协议调整

1. **修改 `AGENTS.md`**
   - 将「核心规则 4. 同步更新工程目录结构」修改为：
     > 在进行文件修改操作后，需要在 [AGENTS.md](./AGENTS.md) 文件中重新修改并整理该工程的目录结构，确保目录结构与实际工程保持一致；[README.md](./README.md) 仅作为软件介绍界面，不加入工程目录结构。
   - 同步更新 `AGENTS.md` 工程目录结构：
     - 新增根目录 `LICENSE` 说明条目；
     - 将 `README.md` 的备注更新为 `# 软件介绍文档（面向用户的产品介绍页，不包含工程目录结构）`。
2. **重写 `README.md` 为软件介绍界面**
   - 移除原有「工程目录结构」章节，重构为清晰、美观的开源项目主页，内容包括：
     - 居中展示应用 Logo（引用 `Project/src-tauri/icons/MDReader.png`）、项目名称、Slogan 与状态徽章（`v1.0.0`、`Tauri 2`、`React 19`、`Rust`、`Windows x64`、`GPL-3.0 License`）。
     - **核心特性**：
       - 纯本地轻量阅读与编辑（纯阅读 / 分屏同步滚动 / 纯源码三态切换、CodeMirror 6、多文档单实例与热重载）
       - 全离线富文本渲染（GFM、KaTeX 数学公式、Mermaid 流程图、Shiki 代码高亮、Callout 提示框）
       - 多标签自定义分组与一键工程分组（支持 VS Code / Altium / Keil / IAR / STM32CubeIDE / KiCad / Git 等多生态识别、OKLab 高区分度色板与自定义标签别名）
       - 工作区全局搜索与批量替换（基于 Rust `ignore` + `grep-searcher`）
       - 内置 Git 版本管理与可视化 Diff（并排/行内对比、暂存/提交/分支/Pull/Push/历史）
       - 原生矢量 PDF 导出（基于 WebView2 `PrintToPdf`）
       - 主题引擎与插件兼容（内置 WCAG 明暗主题、定时切换、VS Code `.vsix` 主题与 Open VSX 插件市场）
       - 一键配置 VS Code 默认打开方式（内置极简 `.vsix` 桥接插件、JSONC 安全备份与一键恢复）
       - Windows 原生体验（`.md`/`.markdown` 文件关联、专属文档图标、中文安装向导）
     - **下载与安装**：提供 GitHub Releases `v1.0.0` 入口及 NSIS（`.exe`）/ MSI（`.msi`）安装包选择建议。
     - **常用快捷键**与**本地开发构建指南**（附 `Docs/01-Windows开发环境搭建手册.md` 链接）。
     - **技术栈**与 **开源协议（GNU GPL v3.0）** 说明。
3. **新增 `LICENSE` 文件**
   - 在仓库根目录新增完整标准 `GNU General Public License v3.0 (GPL-3.0)` 协议文本（并在 `README.md` 底部注明版权与 GPL-3.0 条款摘要）。

---

### 阶段二：版本号升级至 `1.0.0` 与 Windows 安装包构建

1. **同步升级版本号（保持前后端完全一致）**
   - 修改 `Project/package.json`：`"version": "1.0.0"`
   - 修改 `Project/src-tauri/tauri.conf.json`：`"version": "1.0.0"`
   - 修改 `Project/src-tauri/Cargo.toml`：`version = "1.0.0"`（构建时同步更新 `Cargo.lock`）
   - 说明：`Project/src-tauri/src/commands/system.rs` 内置单测会自动校验上述三处版本号一致。
2. **执行构建前校验**
   - 在 `Project/` 下执行：
     - `npm run typecheck`
     - `npm run build`
   - 在 `Project/src-tauri/` 下执行：
     - `cargo test`（确保全部 21 项及以上单元测试通过）
3. **打包 Windows `1.0.0` 安装包**
   - 在 `Project/` 下执行 `npm run tauri build`（构建前确认内置 VS Code 桥接 `.vsix` 已存在且为最新版本）。
   - 预期产物路径：
     - NSIS 安装包：`Project/src-tauri/target/release/bundle/nsis/MDReader_1.0.0_x64-setup.exe`
     - MSI 安装包：`Project/src-tauri/target/release/bundle/msi/MDReader_1.0.0_x64_zh-CN.msi`
   - 打包完成后记录两个安装包的文件大小与 SHA-256 校验值，附入 Release 说明中方便用户校验下载完整性。

---

### 阶段三：安装与配置 GitHub CLI (`gh`)

1. **安装 `gh` CLI**
   - 在 Windows PowerShell 中执行：
     ```powershell
     winget install --id GitHub.cli -e --accept-package-agreements --accept-source-agreements
     ```
   - 安装完成后刷新环境变量（或通过完整路径调用 `gh.exe`）并执行 `gh --version` 验证安装成功。
2. **登录 GitHub 账号**
   - 执行 `gh auth login`（选择 `GitHub.com` → `HTTPS` → 通过浏览器完成一次性授权码登录，权限需包含 `repo` 及修改仓库可见性所需的 `delete_repo` / `admin:repo_hook` 或通过网页确认）。
   - 执行 `gh auth status` 确认已登录 `See-YouL` 账号。

---

### 阶段四：提交推送、公开仓库与发布 `v1.0.0` Release

1. **更新操作日志并提交代码**
   - 在 `Operation.md` 顶部追加本次 v1.0.0 升级、文档改造与开源协议添加记录。
   - 检查 `git status` 确保无临时文件或 `*.local` 备份文件被误提交。
   - 提交变更并推送至 `origin/main`：
     ```powershell
     git add .
     git commit -m "chore: 升级至 v1.0.0，重写 README 介绍页并添加 GPL-3.0 开源协议"
     git push origin main
     ```
2. **将仓库设置为公开（Public）**
   - 使用 `gh` 命令修改仓库可见性：
     ```powershell
     gh repo edit See-YouL/MDReader --visibility public --accept-visibility-change-consequences
     ```
   - 校验仓库状态：`gh repo view See-YouL/MDReader --json visibility,url`。
3. **创建 `v1.0.0` Tag 并发布 GitHub Release**
   - 通过 `gh release create` 一键创建 `v1.0.0` Tag、发布正式版说明并上传两个 Windows 安装包：
     ```powershell
     gh release create v1.0.0 `
       "Project/src-tauri/target/release/bundle/nsis/MDReader_1.0.0_x64-setup.exe" `
       "Project/src-tauri/target/release/bundle/msi/MDReader_1.0.0_x64_zh-CN.msi" `
       --repo See-YouL/MDReader `
       --title "MDReader v1.0.0" `
       --notes-file <release-notes.md>
     ```
   - Release 说明内容包含：版本亮点（覆盖从核心阅读编辑、主题插件到标签页分组与一键配置 VS Code 默认打开方式的全部能力）、Windows 安装包选择建议（推荐 `.exe` 当前用户免管理员安装 / `.msi` 企业级安装）、SHA-256 校验码。

---

## 3. 验收清单

- [x] `AGENTS.md` 已更新规则 4，明确 `README.md` 不再包含工程目录结构，且 `AGENTS.md` 目录结构已同步 `LICENSE` 与 `README.md` 备注
- [x] `README.md` 已替换为开源产品介绍页，且不包含工程目录结构
- [x] 根目录已新增 `LICENSE`（GNU GPL v3.0）
- [x] `package.json`、`tauri.conf.json`、`Cargo.toml` 版本号均为 `1.0.0`，`npm run typecheck` 与 `cargo test` 全部通过
- [x] 已生成包含最新功能的 `MDReader_1.0.0_x64-setup.exe` 与 `MDReader_1.0.0_x64_zh-CN.msi`
- [x] 本机已成功安装并登录 `gh` CLI
- [x] `See-YouL/MDReader` 仓库已切换为 Public
- [x] GitHub Releases 已成功发布 `v1.0.0`，并可在页面正常下载 `.exe` 与 `.msi` 安装包
- [x] `Operation.md` 已在顶部完整记录本次变更日志
