# [BIG] MDReader 官方插件生态与 Neovim 原生集成计划

> **标识说明**　`[BIG]` 表示跨模块、架构级大更新计划，属于长期演进蓝图，**不强制立即执行**，可按阶段择机启动。
>
> **目标版本**　`v1.1.0` / `v2.0.0`（官方插件生态与编辑器可扩展性大版本）
>
> **当前状态**　已完成架构规划与协议设计，待后续择机立项并按 Phase 分阶段实施
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md) · [MDReader v1.0 开源发布与文档升级计划](./05-MDReader-v1.0开源发布与文档升级计划.md) · [MDReader v1.0.2 仿 VS Code 一体化顶部栏与文件菜单计划](./07-MDReader-v1.0.2仿VSCode一体化顶部栏与文件菜单计划.md)

---

## 1. 背景与核心目标

### 1.1 当前痛点

在当前 `v1.0.x` 版本中，MDReader 的插件系统定位为「纯声明式、零 JS 脚本执行」（支持 `.vsix` 配色主题、Markdown 预览 CSS 以及原生 `mdreader-plugin.json` 自定义 Callout），存在以下体验与生态瓶颈：

1. **「浏览扩展」与真实能力错位**：左侧插件市场的「浏览扩展 → 全部分类」直接拉取 Open VSX 全量扩展列表（如 Claude Code、Python、Java、Codex 等依赖 Node.js Extension Host 的重型 VS Code 插件），用户点击安装后会被后端校验拦截报错，体验困惑且容易误导。
2. **「主题市场」存在杂项风险**：Open VSX 的 `Themes` 分类下混杂了仅含图标主题（`iconThemes` / `productIconThemes`）、依赖 JS 命令切换主题或不含有效 `contributes.themes` 的包，尚未实现“列表里出现的主题 100% 完全兼容 MDReader”。
3. **缺少自有功能型插件生态与分发渠道**：无法像 VS Code 一样通过独立插件扩展编辑体验（例如调用本地 Neovim 实现原生 Vim 编辑能力），也缺少无需第三方服务器即可让全体 MDReader 用户一键搜索、安装、升级官方插件的分发源。

### 1.2 本次 `[BIG]` 规划四大目标

1. **插件市场重构（精准可用，告别无效扩展）**
   - **「主题市场」净化**：严格过滤 Open VSX 返回的主题扩展，只保留**完全兼容 MDReader** 的配色主题（必须具备可解析的 `contributes.themes`，排除纯图标包、非主题混合包与不兼容扩展）。
   - **「官方插件」取代原「浏览扩展」**：移除面向 Open VSX 全量杂项的「浏览扩展」视图，改为接入托管在本仓库的 **「MDReader 官方插件源」静态 JSON 索引（`extensions-index.json`）**，支持搜索、分类、权限透明说明、最低版本校验、SHA-256 完整性校验与一键安装/升级。
2. **仓库内 `Extension/` 官方插件维护体系**
   - 在本仓库根目录新建 `Extension/` 目录，以 Monorepo 方式统一维护官方插件源码、公共 SDK 类型、零依赖打包脚本及 `extensions-index.json` 索引生成器。
   - 配套 GitHub Actions 自动化发布工作流，打 Tag 或手动触发即可构建 `.zip` 插件包、计算 SHA-256、发布至 GitHub Releases 并同步更新官方源索引，让所有 MDReader 用户零门槛一键安装。
3. **MDReader 插件运行时 v2 架构升级**
   - 在完全向后兼容既有纯声明式插件（主题 / 预览 CSS / Callout）的前提下，扩展受控功能型插件运行时（`manifestVersion: 2`）：支持 CodeMirror 6 `Compartment` 热插拔扩展、底部状态栏项、命令注册、插件专属设置 Schema、权限声明与宿主受控原生桥接能力。
4. **首个官方旗舰功能插件：`mdreader-neovim`**
   - 仿照 **VSCode Neovim** 架构，通过 **Rust 后端 Msgpack-RPC 按需拉起用户本地的 `nvim --embed --headless`**，在 MDReader 中实现真正由本地 Neovim 驱动的 Vim 操作方式（天然支持用户自定义 `init.lua` / `init.vim`、寄存器、宏、Text Objects、搜索替换及常见纯文本编辑类 Neovim 插件），并针对中文 Markdown 写作（IME 输入法防错乱）与分屏预览联动做深度适配。

---

## 2. 总体系统架构

```mermaid
flowchart TB
    subgraph Repo["MDReader GitHub 仓库 (Monorepo)"]
        EXT_SRC["Extension/packages/mdreader-neovim/<br/>官方插件源码与清单"]
        BUILD["Extension/scripts/build-extensions.mjs<br/>打包 .zip + 计算 SHA-256"]
        INDEX["Extension/extensions-index.json<br/>官方插件源静态索引"]
        GHA[".github/workflows/release-extensions.yml<br/>自动打包并发布 GitHub Releases"]
    end

    subgraph Desktop["MDReader 桌面端 (Tauri 2 + React + CodeMirror 6)"]
        MKT["MarketplacePanel.tsx<br/>[已安装] | [主题市场 (严格兼容)] | [官方插件 (JSON源)]"]
        RT["Plugin Runtime v2<br/>声明式层 + 受控功能插件层 (Compartment/状态栏/命令)"]
        CM["MarkdownEditorPane.tsx<br/>CodeMirror 6 + 插件热插拔扩展点"]
        RUST_P["Rust 插件管理器<br/>官方源拉取 / Open VSX 主题校验 / SHA-256 解包"]
        RUST_N["Rust Neovim RPC 宿主桥接<br/>Msgpack-RPC over stdio (按需启停)"]
    end

    NVIM["本地 Neovim 进程<br/>nvim --embed --headless"]

    EXT_SRC --> BUILD --> INDEX
    BUILD --> GHA
    INDEX -->|"HTTPS Raw / Pages / jsDelivr (支持代理)"| RUST_P
    GHA -->|"Release .zip 附件 + SHA-256"| RUST_P
    RUST_P --> MKT
    RUST_P --> RT
    RT -->|"注入 Keymap / 装饰器 / 状态栏 / 命令"| CM
    RT <-->|"Tauri IPC + Event (仅启用插件时激活)"| RUST_N
    RUST_N <-->|"Msgpack-RPC (stdin/stdout)"| NVIM
```

---

## 3. 插件市场重构方案

### 3.1 顶部子标签结构变更

原 `MarketplaceSubTab` 为 `"installed" | "themes" | "browse"`，重构为：

| 变更前 | 变更后 | 数据源 | 核心职责 |
| --- | --- | --- | --- |
| `已安装` (`installed`) | `已安装` (`installed`) | 本地 `registry.json` + 内置扩展 | 管理已安装的主题、声明式插件与官方功能插件（启停、设置、卸载、检测更新） |
| `主题市场` (`themes`) | `主题市场` (`themes`) | Open VSX（严格主题兼容过滤） | 只展示**完全兼容 MDReader** 的 VS Code 配色主题，确保“看得见就装得上、切得了” |
| `浏览扩展` (`browse`) | `官方插件` (`official`) | MDReader 官方插件源 JSON | 展示本仓库 `Extension/` 维护的官方/认证插件（如 `mdreader-neovim`、排版样式包、扩展 Callout 包等），支持一键安装与更新 |

> 本地离线导入（`导入 .vsix/.zip` / 拖入窗口）与「源/代理」设置保留，其中「源/代理」拆分为「官方插件源地址（含镜像预设）」「Open VSX 主题源地址」和「HTTP/SOCKS 代理」。

### 3.2 「主题市场」严格兼容过滤机制

解决 Open VSX `Themes` 分类下混入图标包（如 Material Icon Theme）或不可用扩展的问题，采用**三层过滤策略**：

1. **查询层过滤（Open VSX API）**
   - 固定 `category=Themes`，仅拉取主题分类，不再提供全部分类杂项入口。
2. **元数据启发式 + 规则过滤（后端 `openvsx.rs`）**
   - **排除规则**：过滤 `categories` 中仅属于图标/语言包、或 `name` / `displayName` / `description` 明确标识为纯图标包（如 `icon-theme`、`file-icons`、`product-icon-theme`、`vscode-icons` 等）且不含配色主题语义的条目。
   - **兼容校验与缓存**：
     - 在用户点击详情或列表预检时，可通过 Open VSX 元数据（或轻量清单探测 / 内置精选兼容主题目录）验证其 `contributes.themes` 是否存在有效条目，且体积未超过 `50 MB` / `500` 文件上限。
     - 维护一份内置 + 可随官方源增量更新的 `theme-compat-rules.json`（推荐精选配色主题白名单 + 已知纯图标/不兼容黑名单），既保证首屏推荐 100% 可用，又避免对每个列表项重复下载整包。
3. **安装前兜底校验与清晰反馈**
   - 后端 `parse_vsix_package` 继续作为最终守门员，确保仅包含有效配色主题 JSON（支持 `include` 继承与 JSONC）的扩展才能写入注册表；若遇到边缘漏网条目，给出明确原因并支持一键隐藏/反馈。

### 3.3 「官方插件源」静态 JSON 索引规范

官方插件源完全托管于本仓库（零后端成本、天然透明可审计），默认读取地址支持自动回退与镜像切换：

- **主源（GitHub Raw / GitHub Pages）**：`https://raw.githubusercontent.com/See-YouL/MDReader/main/Extension/extensions-index.json`（或 GitHub Pages 静态域名）
- **国内加速镜像（可选切换）**：`https://cdn.jsdelivr.net/gh/See-YouL/MDReader@main/Extension/extensions-index.json`
- **自定义源**：允许用户在「源/代理」配置私有或测试索引 URL，方便本地开发调试 `Extension/` 里的插件。

#### `extensions-index.json` 数据结构草案

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-17T00:00:00Z",
  "publisher": "MDReader Official",
  "extensions": [
    {
      "id": "mdreader.neovim",
      "name": "mdreader-neovim",
      "displayName": "MDReader Neovim",
      "publisher": "MDReader",
      "category": "editor",
      "version": "0.1.0",
      "minAppVersion": "1.1.0",
      "description": "连接本地 Neovim (nvim --embed)，在 MDReader 中提供原生 Vim 键位、宏、寄存器与 init.lua 支持。",
      "tags": ["vim", "neovim", "keymap", "editor"],
      "homepage": "https://github.com/See-YouL/MDReader/tree/main/Extension/packages/mdreader-neovim",
      "iconUrl": "https://raw.githubusercontent.com/See-YouL/MDReader/main/Extension/packages/mdreader-neovim/icon.svg",
      "readmeUrl": "https://raw.githubusercontent.com/See-YouL/MDReader/main/Extension/packages/mdreader-neovim/README.md",
      "downloadUrl": "https://github.com/See-YouL/MDReader/releases/download/ext-neovim-v0.1.0/mdreader-neovim-0.1.0.zip",
      "sha256": "<64位小写十六进制校验值>",
      "sizeBytes": 128450,
      "kind": "functional",
      "capabilities": [
        "editor.keymap",
        "editor.state",
        "editor.decorations",
        "statusbar.item",
        "command.register",
        "settings.schema",
        "host.neovim-rpc"
      ],
      "requirements": {
        "externalBinary": {
          "name": "nvim",
          "minVersion": "0.9.0",
          "hint": "需要本机已安装 Neovim 0.9+ 并可在 PATH 或插件设置中找到 nvim 可执行文件"
        }
      },
      "permissions": [
        "接管源码编辑器键位与光标/选区状态（支持中文 IME 插入模式透传）",
        "通过 MDReader 受控 RPC 桥接启动本地 nvim --embed --headless 进程",
        "在底部状态栏展示 Vim 模式与 Ex 命令行"
      ]
    }
  ]
}
```

#### 客户端消费行为
- **版本兼容性检查**：对比当前 MDReader 版本与 `minAppVersion`，若主程序版本过低则灰显安装按钮并提示「需要升级 MDReader 至 vX.Y.Z」。
- **依赖环境提示**：对于带有 `requirements.externalBinary` 的插件，详情页展示环境检测卡片（例如实时探测本机 `nvim --version`，未安装时提供安装指引与自定义路径设置入口）。
- **已安装升级检测**：若官方源 `version` 高于本地已安装版本，在「已安装」和「官方插件」列表中均展示「可更新至 vX.Y.Z」按钮，点击原地覆盖升级。
- **完整性强校验**：下载 `.zip` 时强制传入索引中的 `sha256` 给后端 `download_package_bytes`，校验不通过直接中止安装。

---

## 4. 本仓库 `Extension/` 目录与自动发布体系

未来立项执行时，在仓库根目录新增 `Extension/`（与 `Project/`、`Plan/`、`Docs/` 平级），保持主程序与官方插件解耦但同仓演进：

```text
MDReader/
├── .github/workflows/
│   ├── windows-upgrade.yml                     # 既有升级验收流
│   └── release-extensions.yml                  # [新增] 官方插件打包、校验与 Release 发布流
├── Extension/                                  # [新增] MDReader 官方插件 Monorepo
│   ├── extensions-index.json                   # 官方插件源静态索引（由脚本自动同步）
│   ├── sdk/                                    # 官方插件 TypeScript 类型定义与公共辅助库
│   │   └── mdreader-plugin-sdk.d.ts            # MDReaderPluginContext / EditorBridge / NeovimBridge 类型
│   ├── scripts/                                # 公共构建与校验工具
│   │   ├── build-extensions.mjs                # 构建各插件产物、打包 .zip 并生成 SHA-256
│   │   └── validate-index.mjs                  # 校验 manifest 与 extensions-index.json 合法性
│   └── packages/                               # 各独立官方插件源码目录
│       └── mdreader-neovim/                    # 首个官方旗舰插件：Neovim 原生集成
│           ├── mdreader-plugin.json            # 插件清单（manifestVersion: 2）
│           ├── README.md                       # 商店详情页展示文档
│           ├── icon.svg                        # 插件图标
│           ├── package.json                    # 构建脚本与依赖声明
│           └── src/
│               ├── index.ts                    # 插件 activate / deactivate 入口
│               ├── keymapBridge.ts             # CodeMirror 6 按键拦截与 Neovim 键码映射
│               ├── bufferSync.ts               # 多标签 Buffer 映射与双向文本防回环同步
│               ├── modeUi.ts                   # 状态栏模式/命令行浮条/光标形态装饰器
│               ├── exCommands.ts               # :w / :q / :wq / gt / gT / 分屏滚动桥接
│               └── readerNav.ts                # 可选：纯阅读视图 j/k/gg/G 导航增强
```

### 发布与用户触达闭环

1. **本地开发与测试**：在 `Extension/` 执行 `node scripts/build-extensions.mjs mdreader-neovim`，输出 `.zip` 到 `Extension/dist/`，在 MDReader 中通过「导入 .vsix/.zip」或指向本地测试索引即可热测。
2. **正式发版**：推送插件 Tag（例如 `ext-neovim-v0.1.0`）或在 GitHub Actions 手动触发 `release-extensions.yml`：
   - CI 自动执行类型检查、单元测试、插件打包与 `validate-index.mjs` 校验；
   - 自动创建对应 GitHub Release 并上传 `mdreader-neovim-0.1.0.zip`；
   - 自动回写更新 `Extension/extensions-index.json` 中的 `version`、`downloadUrl`、`sha256`、`sizeBytes`（通过 PR 或发布提交合并到 `main`）。
3. **终端用户安装**：其他 MDReader 用户打开软件 → 左侧「插件市场」→「官方插件」→ 点击 **MDReader Neovim** → 一键安装，全程无需任何命令行操作。

---

## 5. MDReader 插件运行时 v2 架构设计

为了在**支持真正的功能型插件**的同时**不破坏 MDReader 的安全与轻量底线**，将插件运行时升级为「双层信任 + 受控能力」模型：

### 5.1 双层插件模型

| 插件类型 | `manifestVersion` | 加载方式 | 适用场景 | 安全策略 |
| --- | --- | --- | --- | --- |
| **声明式插件** (`declarative`) | `1`（默认兼容） | 仅解析 JSON / CSS，**零 JS 执行** | 配色主题、Markdown 预览 CSS、自定义 Callout | 任意 `.vsix` / `.zip` 可导入，沿用现有静态过滤规则 |
| **受控功能型插件** (`functional`) | `2` | 按需动态加载打包后的单文件 ESM 入口（如 `dist/plugin.mjs`），仅通过冻结后的 `MDReaderPluginContext` 与宿主交互 | `mdreader-neovim`、自定义语法/工具命令、导出扩展等 | 需声明 `capabilities`；官方源强校验 SHA-256；本地导入未知功能型插件时弹高风险二次确认；所有原生进程能力仅通过宿主白名单桥接暴露 |

### 5.2 `mdreader-plugin.json` v2 扩展字段

在既有 v1 字段基础上向后兼容新增：

```json
{
  "manifestVersion": 2,
  "id": "mdreader.neovim",
  "name": "mdreader-neovim",
  "displayName": "MDReader Neovim",
  "publisher": "MDReader",
  "version": "0.1.0",
  "minAppVersion": "1.1.0",
  "kind": "functional",
  "entry": "./dist/plugin.mjs",
  "capabilities": [
    "editor.keymap",
    "editor.state",
    "editor.decorations",
    "statusbar.item",
    "command.register",
    "settings.schema",
    "host.neovim-rpc"
  ],
  "settingsSchema": {
    "nvimPath": { "type": "string", "default": "", "label": "Neovim 可执行文件路径（留空自动探测 PATH）" },
    "initFile": { "type": "string", "default": "", "label": "自定义 init.lua / init.vim 路径（可选）" },
    "cleanMode": { "type": "boolean", "default": false, "label": "纯净模式启动（--clean，不加载用户配置）" },
    "relativeLineNumbers": { "type": "boolean", "default": true, "label": "Normal 模式下启用相对行号" },
    "enableReaderNavigation": { "type": "boolean", "default": true, "label": "在纯阅读模式下启用 j/k/gg/G 导航" }
  }
}
```

### 5.3 主程序核心扩展点改造（`Project/src/`）

1. **CodeMirror 6 热插拔扩展舱（`Project/src/core/editor/editorStateCache.ts` & `MarkdownEditorPane.tsx`）**
   - 在 `CachedEditorEntry` 中除现有 `themeCompartment` 外，新增 **`pluginCompartment: Compartment`**。
   - 当功能型插件启用、禁用或配置变化时，通过 `view.dispatch({ effects: entry.pluginCompartment.reconfigure(activePluginExtensions) })` 实时注入或卸载扩展，**无需重建 `EditorView`，不丢失文档撤销栈**。
   - 暴露统一 `EditorHostBridge`：支持获取/订阅当前活动标签 `tabId`、`filePath`、`EditorView` 引用、分屏滚动联动接口及文档保存/关闭/切换命令。
2. **底部状态栏插槽（`WorkbenchShell.tsx`）**
   - 在底部状态栏预留左/右插件状态插槽（`statusBarItems`），供插件动态注册模式指示器（如 `-- NORMAL --`、`-- INSERT --`、录制宏 `recording @q`、待输入按键序列 `d2`）以及点击交互。
3. **命令浮条 / Ex 命令行浮层（`DocumentWorkspaceView.tsx`）**
   - 提供轻量编辑器底部命令行挂点（类似 Vim 底部 `:` / `/` 输入条与消息提示区），避免阻塞主界面，风格自动跟随当前 MDReader 主题 Token。
4. **插件专属设置页集成（`ExtensionDetailView.tsx` & `pluginStore.ts`）**
   - 根据插件清单里的 `settingsSchema` 在插件详情页自动渲染配置表单，配置按 `pluginId` 持久化至本地，修改后即时回调插件 `onConfigChange`。
5. **严格生命周期与故障隔离**
   - 每个功能型插件导出 `activate(ctx)` 与 `deactivate()`，并自动收集所有 `Disposable`（快捷键、Compartment 扩展、状态栏项、事件监听、原生会话）。
   - 插件初始化或运行抛错时捕获异常、自动回退到禁用态并在通知区提示，**绝不导致 MDReader 主界面白屏或崩溃**。

---

## 6. 首个官方插件详设：`mdreader-neovim`（仿 VSCode Neovim）

### 6.1 核心路线选型：为什么坚持调用本地真实 Neovim？

与纯 JS 模拟库（如 `@replit/codemirror-vim`）相比，采用 **本地 `nvim --embed --headless` + Msgpack-RPC**（与 VSCode Neovim 相同路线）的核心优势在于：

- **100% 原生 Vim 语义**：完整支持复杂动作组合、宏录制与回放（`q` / `@`）、多寄存器（`"+` 系统剪贴板、`"` / `0-9`）、跳转列表（`Ctrl-o` / `Ctrl-i`）、标记（`m` / `'`）、Visual Block 列编辑与 `:s` 正则替换。
- **直接复用用户配置与编辑插件**：支持用户现有的 `init.lua` / `init.vim`（可识别 `vim.g.mdreader = true` 条件分支，与 VSCode 的 `vim.g.vscode` 习惯完全一致），天然兼容纯文本操作类 Lua 插件（如 `nvim-surround`、`flash.nvim`、`mini.ai`、`comment.nvim`）。
- **零侵入主程序体积**：不内置庞大的 Vim 模拟器，未安装或未启用 `mdreader-neovim` 时，MDReader 零额外进程、零内存占用。

### 6.2 Rust 后端 Neovim RPC 宿主桥接层（`Project/src-tauri/src/plugins/neovim/`）

仅当拥有 `host.neovim-rpc` 权限的插件被启用且主动调用启动命令时，Rust 侧才拉起并托管单个 Neovim 后台子进程：

1. **环境探测与安全启动**
   - 自动在 `PATH` 与 Windows 常见安装路径（`winget` / `scoop` / `Program Files\Neovim\bin\nvim.exe`）探测 `nvim`，支持用户自定义可执行文件路径。
   - 启动前先执行 `nvim --version` 解析主/次版本号，低于 `0.9.0` 时返回明确提示。
   - 启动参数：`nvim --embed --headless`（Windows 下附加 `CREATE_NO_WINDOW` 避免闪烁黑框），注入环境变量 `MDREADER=1` 并在初始化阶段执行 `vim.g.mdreader = true`，支持用户勾选 `--clean` 或指定 `-u <initFile>`。
   - 监听主窗口关闭及插件 `deactivate` 钩子，确保进程优雅退出（`:qa!` + 超时强杀），绝不残留僵尸 `nvim.exe` 进程。
2. **Msgpack-RPC 双向通信（Rust crate：`rmpv` + `tokio::process`）**
   - 基于标准 Msgpack-RPC 帧协议（Request `[0, msgid, method, params]`、Response `[1, msgid, error, result]`、Notification `[2, method, params]`）实现全双工异步读写循环。
   - 通过 Tauri IPC 向前端插件暴露受控命令集（仅校验已授权且启用的 `host.neovim-rpc` 插件可调用）：
     - `neovim_detect_binary(custom_path)`：探测路径与版本
     - `neovim_start_session(options)` / `neovim_stop_session()` / `neovim_restart_session()`
     - `neovim_rpc_request(method, params)` / `neovim_rpc_notify(method, params)`
   - 将 Neovim 推送的异步通知（`nvim_buf_lines_event`、`nvim_buf_changedtick_event`、`redraw` 中的 `mode_change` / `cmdline_show` / `cmdline_hide` / `msg_show`）批处理防抖后，通过 Tauri Event `neovim:event` 推送给前端插件。
3. **内置引导 Lua 脚本（Bootstrap）**
   - 启动后自动执行一段轻量内置 Lua 初始化脚本，开启 `nvim_ui_attach`（启用 `ext_cmdline = true`、`ext_messages = true`、`ext_hlstate = false`），关闭 Neovim 内置磁盘写冲突（将 MDReader 管理的 Buffer 设为 `buftype=acwrite` 或由自定义 `BufWriteCmd` 拦截 `:w` 通知宿主保存，防止 Neovim 与 MDReader 同时写文件触发冲突）。

### 6.3 前端 CodeMirror 6 ↔ Neovim 双向同步机制

这是整个 `mdreader-neovim` 体验成败的关键，借鉴 VSCode Neovim 的成熟工程实践并针对 Markdown 场景做专项优化：

```mermaid
sequenceDiagram
    participant User as 用户按键 / 中文 IME
    participant CM as CodeMirror 6 (EditorView)
    participant Plugin as mdreader-neovim 插件
    participant Bridge as Rust Msgpack-RPC
    participant Nvim as 本地 Neovim

    alt Normal / Visual / Operator / Cmdline 模式
        User->>CM: 按键 (如 dw / ci" / :w)
        CM->>Plugin: keydown 拦截并阻止默认输入
        Plugin->>Bridge: nvim_input("<keys>")
        Bridge->>Nvim: Msgpack-RPC Request
        Nvim-->>Bridge: nvim_buf_lines_event + mode_change + cursor
        Bridge-->>Plugin: Tauri Event (neovim:event)
        Plugin->>CM: 带 FromNeovim 事务标记更新文档与选区
    else Insert 模式 (中文 IME 友好路径)
        User->>CM: 原生输入 / 拼音选词 (compositionstart..end)
        CM->>CM: CodeMirror 原生低延迟渲染
        CM->>Plugin: updateListener (非 FromNeovim 变更)
        Plugin->>Bridge: 节流/退出 Insert 时 nvim_buf_set_lines + 光标同步
        User->>CM: 按 Esc / Ctrl+[ (或用户自定义 jj)
        Plugin->>Bridge: 先刷入缓冲变更 -> 再发送 nvim_input("<Esc>")
        Nvim-->>Plugin: 切回 Normal 模式并回传精确光标位置
    end
```

#### 核心细节设计

1. **多标签页 Buffer 映射（`bufferSync.ts`）**
   - 维护 `Map<tabId, { bufHandle: number, lastTick: number }>`：
     - 首次打开或切到源码/分屏视图时，调用 `nvim_create_buf(true, false)` 创建 Buffer 并填充 `tab.content`，同时调用 `nvim_buf_attach(bufHandle, false, {})` 订阅变更。
     - 切换 MDReader 标签页时，自动 `nvim_set_current_buf(bufHandle)` 并同步当前光标位置。
     - 关闭标签页时，安全清理对应 Neovim Buffer（`nvim_buf_delete(bufHandle, { force: true })`）。
     - **外部热重载 / 全局批量替换兼容**：当 `tab.contentVersion` 变化（外部文件变更或搜索面板批量替换）时，自动以宿主内容刷新对应 Neovim Buffer，避免状态漂移。
2. **防回环事务标记（避免死循环与闪烁）**
   - 定义 CodeMirror `Annotation.define<boolean>()`（`fromNeovimAnnotation`）：
     - 凡是由 `nvim_buf_lines_event` 写回 CodeMirror 的 `dispatch`，一律附加 `fromNeovimAnnotation.of(true)`；
     - `EditorView.updateListener` 检测到该标记时，**不再反向推送回 Neovim**，仅正常触发 `onContentChange` 更新 `tabStore` 脏标记与分屏预览。
3. **Insert 模式中文 IME 输入法零冲突策略**
   - 这是在 Windows 上写中文 Markdown 最核心的体验痛点：如果在 Insert 模式下把每个键都转给 Neovim，拼音/五笔/双拼的 `composition` 选词会被彻底打断。
   - **解决方案**（同 VSCode Neovim）：
     - 在 **Insert / Replace 模式** 下，除退出键（`Esc`、`Ctrl+[`、`Ctrl+c` 以及用户在 `init.lua` 映射的特殊触发键）外，**完全交由 CodeMirror 6 与系统 IME 原生处理**；
     - 在 `compositionend` 结束或按下退出键回到 Normal 模式瞬间，把 Insert 期间的文本改动一次性同步进 Neovim Buffer（保持单次 Undo 块语义，让回到 Normal 模式按 `u` 能一次性撤销本次插入），再由 Neovim 接管后续 Normal 操作。
4. **模式视觉反馈与光标形态（`modeUi.ts`）**
   - 通过 CodeMirror `EditorView.theme` / CSS 类动态切换光标与高亮：
     - `Normal` / `Visual` / `Operator-Pending`：实心块状光标（Block Cursor），可选启用相对行号（`relativeLineNumbers`）。
     - `Insert`：细竖线光标（Line Cursor），自动切换为普通绝对行号或按用户偏好配置。
     - `Replace`：下划线光标（Underline Cursor）。
   - 底部状态栏实时展示当前模式胶囊（`NORMAL` / `INSERT` / `VISUAL` / `V-LINE` / `V-BLOCK` / `COMMAND`）、未完成的键序列（`showcmd`）及宏录制提示。
   - 借助 `ext_cmdline` 与 `ext_messages`，在编辑区底部呈现原生风格 `:` 命令行与 `/`、`?` 搜索输入浮条，以及 Neovim 输出消息托盘。
5. **常用 Ex 命令与 MDReader 工作台深度桥接（`exCommands.ts`）**
   - `:w` / `:write` → 触发 MDReader `saveTab(activeTab.id)`（不走 Neovim 直接写盘，保持自写入抑制与 Git 状态刷新一致）
   - `:q` / `:quit` → 触发 MDReader `requestCloseTab(activeTab)`（复用未保存变更二次确认保护）
   - `:wq` / `:x` → 先保存再关闭当前标签
   - `:q!` → 强制关闭当前标签
   - `gt` / `gT` / `:bn` / `:bp` → 切换 MDReader 下一个/上一个标签页
   - `zz` / `zt` / `zb` → 移动 CodeMirror 视口并联动触发分屏右侧预览区同步滚动
   - `:e <path>` → 在 MDReader 新标签页打开指定本地 Markdown 文件
6. **纯阅读模式（Reader View）Vim 导航增强（`readerNav.ts`，可开关）**
   - 当用户处于「纯阅读模式」（未聚焦编辑器、未打开弹窗/搜索框）时，可选响应 `j`/`k` 平滑滚动、`Ctrl+d`/`Ctrl+u` 半页翻页、`gg`/`G` 跳至顶部/底部、`/` 唤起文档内查找条、`i` 或 `e` 快速切到分屏编辑模式，让阅读与编辑操作一气呵成。

---

## 7. 分阶段实施路线图（Milestones）

由于本计划属于 `[BIG]` 级大工程，建议拆分为 **5 个可独立交付与验收的 Phase** 渐进推进：

| 阶段 | 里程碑主题 | 核心交付物 | 可独立发布性 |
| --- | --- | --- | --- |
| **Phase 1** | **插件市场重构 & 官方插件源上线** | ① 主题市场 Open VSX 严格兼容过滤与精选白名单<br/>② 「浏览扩展」改为「官方插件」对接静态 JSON 源（含 SHA-256、最低版本校验、更新检测、镜像配置）<br/>③ 仓库根目录新建 `Extension/` 目录与打包/索引校验脚本（可先放 1 个轻量声明式官方样式/Callout 插件跑通闭环） | 可独立作为 `v1.1.0` 发布 |
| **Phase 2** | **插件运行时 v2 与编辑器扩展点** | ① `mdreader-plugin.json` v2 清单与权限解析<br/>② CodeMirror `pluginCompartment` 热插拔、底部状态栏插槽、命令浮条挂点与插件设置页自动渲染<br/>③ 受控功能型插件加载器、Disposable 生命周期管理与故障回退隔离 | 内部主干合入（配合 Phase 3/4） |
| **Phase 3** | **Rust 后端 Neovim Msgpack-RPC 宿主桥接** | ① `src-tauri/src/plugins/neovim/` 模块（`nvim` 探测、版本校验、`CREATE_NO_WINDOW` 启动/优雅退出）<br/>② Msgpack-RPC 全双工异步通道、Tauri IPC 命令与 `neovim:event` 批量事件推送<br/>③ Rust 集成测试（对接本机 `nvim` 或 Mock RPC 管道） | 后端可独立单测验收 |
| **Phase 4** | **`mdreader-neovim` 核心插件开发与打磨** | ① 多标签 Buffer 映射与 `fromNeovimAnnotation` 防回环同步<br/>② Normal/Visual/Cmdline 键位转发 + Insert 模式中文 IME 零冲突策略<br/>③ 块状/竖线/下划线光标、相对行号、状态栏模式、Ex 命令行（`:w`/`:q`/`:wq`/`gt`/`gT`）与纯阅读导航 | 形成完整 `v1.1.0` / `v2.0.0` RC |
| **Phase 5** | **CI/CD 自动发布与全链路验收** | ① `.github/workflows/release-extensions.yml` 自动打包上传 Release 并同步 `extensions-index.json`<br/>② 官方插件开发文档（`Docs/`）与用户使用指南<br/>③ Windows 真机全链路验收（从商店一键安装 `mdreader-neovim` → 启用 → 使用用户 `init.lua` 编辑中文 Markdown → 分屏预览 → 保存 → 卸载清理） | 正式发布大版本 + 首款官方旗舰插件 |

---

## 8. 关键技术风险与应对策略

| 风险点 | 潜在影响 | 应对策略 |
| --- | --- | --- |
| **中文 IME 与 Insert 模式冲突** | 拼音/五笔打字吞字、候选框错位、重复上屏 | Insert 模式交由 CodeMirror + 浏览器原生 IME 处理，严格监听 `compositionstart`/`compositionend`，仅在安全时机和退出 Insert 时同步至 Neovim。 |
| **双向同步回环与 Undo 栈错乱** | 文档闪回、重复插入、按 `u` 行为异常 | 强制使用 CodeMirror `Annotation` 标记来源；Normal 模式下以 Neovim 为唯一真实数据源（Single Source of Truth），由 Neovim 统一维护 Undo 树，Insert 块合并同步。 |
| **Windows 路径/编码与黑框闪烁** | `nvim` 启动闪现 cmd 窗口、UTF-8 多字节字符（中文/Emoji）列偏移不一致 | Rust `Command` 设置 `CREATE_NO_WINDOW`；明确区分 Neovim 的 **UTF-8 字节列偏移（byte col）** 与 CodeMirror 的 **UTF-16 字符偏移（code unit offset）**，封装专用 `utf8ByteColToUtf16Offset` 双向转换工具并覆盖中英混排+Emoji 单测。 |
| **残留僵尸 `nvim.exe` 进程** | 关闭 MDReader 或禁用插件后后台进程泄露 | 维护全局 `Arc<Mutex<Option<NeovimSession>>>`，在插件禁用、卸载、重载及窗口 `RunEvent::Exit` 钩子中统一触发关闭与强杀兜底。 |
| **用户 `init.lua` 中重型 GUI 插件冲突** | 某些依赖终端 UI 的 Neovim 插件报错刷屏 | 注入 `vim.g.mdreader = true` 方便用户按需条件加载；提供一键切换「纯净模式（`--clean`）」与「指定独立 `init.lua`」配置项，以及一键重启 Neovim 实例按钮。 |
| **国内网络访问 GitHub Raw 不稳定** | 官方插件源加载慢或下载失败 | 默认内置 GitHub Raw 与 jsDelivr 镜像预设，自动继承用户「源/代理」中的 HTTP/SOCKS 代理配置，并支持离线 `.zip` 兜底导入。 |
| **功能型插件安全边界** | 恶意第三方 `.zip` 注入任意 JS 或滥用原生进程 | 官方插件源强校验 SHA-256；本地导入 `manifestVersion: 2` 功能型插件必须弹出高风险确认提示；Rust 侧原生桥接按能力白名单授权，不暴露通用任意 Shell 执行接口。 |

---

## 9. 总体验收清单（待实施时逐项勾选）

### A. 插件市场与官方源
- [ ] 「主题市场」仅展示完全兼容 MDReader 的 VS Code 配色主题，搜索常见主题（One Dark Pro、Tokyo Night、Catppuccin、Nord、Dracula、GitHub Theme）均可 100% 正常安装并即时生效，无纯图标包或报错扩展混入。
- [ ] 原「浏览扩展」已替换为「官方插件」，能够稳定拉取 `Extension/extensions-index.json`（支持代理与镜像切换），正确显示版本、简介、README、权限声明、最低软件版本校验与本地依赖探测。
- [ ] 通过「官方插件」一键安装、版本更新检测与 SHA-256 篡改拦截测试全部通过。

### B. `Extension/` 工程与自动化分发
- [ ] 根目录 `Extension/` 结构清晰，可通过单条构建脚本打包全部官方插件并生成/校验 `extensions-index.json`。
- [ ] `.github/workflows/release-extensions.yml` 可自动打包插件、发布 GitHub Releases 并生成正确校验信息，其他用户在新装 MDReader 上无需配置开发环境即可直接搜到并一键安装。

### C. 插件运行时 v2 与 `mdreader-neovim`
- [ ] 启用/禁用/卸载 `mdreader-neovim` 时，CodeMirror 扩展、底部状态栏与本地 `nvim.exe` 子进程均平滑热切换，禁用或退出软件后任务管理器无残留 `nvim.exe`。
- [ ] Normal / Visual / Visual-Line / Visual-Block / Operator-Pending / Replace / Command-Line 模式行为与本地 Neovim 一致，支持宏、寄存器、Text Objects、搜索替换及用户自定义 `init.lua`（`vim.g.mdreader == true`）。
- [ ] Windows 中文 IME（微软拼音等）在 Insert 模式下输入流畅无吞字、无重字，中英混排与 Emoji 行的光标定位（UTF-8 字节列 ↔ UTF-16 字符列）完全准确。
- [ ] 多标签页切换、分屏预览同步滚动、`:w` 保存、`:q`/`:wq` 未保存拦截、`gt`/`gT` 切标签以及外部文件热重载均协同正常。
- [ ] 未安装本地 `nvim` 或版本过低时，展示清晰的诊断引导与自定义路径设置，不影响 MDReader 默认编辑体验。
