# MDReader v1.1.0 工作台多工作区、双语国际化与视觉体验全面升级计划

> **目标版本**　`v1.1.0`（因本次涵盖多根/多窗口工作区、双语国际化、源码编辑器视觉跃升与全站交互重构等 24 项大幅升级，版本号由 `v1.0.4` 正式跃升至 `v1.1.0` 发布）
>
> **当前状态**　全部 25 项代码实现、演示素材生成、双语文档改造、31 项 Rust 单测与 18 项前端单测均已通过，已完成 `v1.1.0` NSIS (`.exe`, 7.12 MiB) 与 MSI (`.msi`, 8.87 MiB) 双格式安装包构建
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md) · [MDReader v1.0.1 在线检查更新计划](./06-MDReader-v1.0.1在线检查更新计划.md) · [MDReader v1.0.2 仿 VS Code 一体化顶部栏与文件菜单计划](./07-MDReader-v1.0.2仿VSCode一体化顶部栏与文件菜单计划.md) · [[BIG] MDReader 官方插件生态与 Neovim 原生集成计划](./[BIG]-08-MDReader官方插件生态与Neovim原生集成计划.md) · [MDReader v1.0.3 仿 VS Code Git 版本管理与 Diff 体验升级计划](./09-MDReader-v1.0.3仿VSCode-Git版本管理与Diff体验升级计划.md)

---

## 1. 版本目标与需求全景总览

`v1.1.0` 聚焦 **「跨工程多文档阅读体验」「VS Code 级工作台精细与极简交互」「源码编辑器视觉跃升」「安装更新闭环」「中英双语国际化」与「真实 WCAG 视觉校色」** 六大维度，共涵盖 **25 项核心改造任务**：

| 编号 | 需求模块 | 核心交付与已核对决策 |
| :---: | :--- | :--- |
| **#01** | **侧边栏栏目块自由拖动大小** | 「资源管理器」与「源代码管理 (Git)」下所有手风琴栏目块支持拖拽分隔条自由调节高度、折叠自适应与尺寸持久化。 |
| **#02** | **仿 VS Code 设置二级菜单与分类设置页** | 点击左下角齿轮先弹出仿 VS Code 分组二级菜单；打开的「设置」标签页同步重构为「左侧分类导航 + 右侧配置面板」。 |
| **#03** | **网络与系统代理（Proxy）设置** | 设置中新增统一代理配置，**默认跟随系统代理**，支持「跟随系统 / 自定义代理 / 直连」三态并统一作用于检查更新与后续网络模块。 |
| **#04** | **暂时屏蔽插件市场入口** | 通过特性开关暂时隐藏活动栏「插件市场」按钮及快捷键，保留底层代码与已安装主题兼容，待 `[BIG]-08` 完成后一键恢复。 |
| **#05** | **修复一键分组下拉菜单重叠 Bug** | 根治 `.mdr-dropdown-menu` 引用未定义变量 `--mdr-ui-bg-elevated` 导致背景透明与下方文字穿透重叠的问题，并审计全站浮层层级。 |
| **#06** | **修复更新说明 Markdown 渲染** | 将 `UpdateCard.tsx` 中的纯文本更新说明升级为完整 Markdown 安全渲染管线（支持标题、列表、粗体、行内代码与外链浏览器打开）。 |
| **#07** | **安装时检测并提示关闭运行中的 MDReader** | NSIS（`.exe`）与 MSI（`.msi`）安装前自动检测 `MDReader.exe` 进程，提供「由安装程序自动关闭并继续」与「手动关闭后重试」双路径。 |
| **#08** | **更新后首次启动展示带动画图的更新说明文档** | 升级后首次启动自动以只读标签页打开当前版本更新说明 Markdown 文档（随界面语言适配中/英文），内嵌离线演示动画图。 |
| **#09** | **README 视觉化改版（动图/截图主导）** | 以演示动画图和高清截图为核心重塑产品介绍，头号突出 **跨工程阅读 Markdown 文档**，重点宣传 **多工作区设计（多工程文档同窗口统一管理）**、**按工程标签分组** 与 **VS Code 一键配置**。 |
| **#10** | **README 中英双语版本与一键切换** | `README.md` 保持默认中文版，新增 `README.en.md` 英文版，顶部醒目提供 `简体中文 \| English` 互切入口。 |
| **#11** | **应用内中/英文界面语言切换（i18n）** | 内置类型安全中/英双语词典，支持在齿轮二级菜单及设置页实时切换全工作台界面语言并持久化。 |
| **#12** | **删除欢迎界面，改为极简淡色 Logo 画布** | 彻底移除原欢迎大卡片、快捷按钮、IPC 诊断与快捷键列表；无打开标签时主内容区**仅居中展示极简淡色 Logo 水印，不放任何文字**。 |
| **#13** | **资源管理器顶部新增「工作区管理器」** | 位于「已打开文档」上方，支持保存当前工作区方案、重命名、一键切换、删除、增删目录与在新窗口打开。 |
| **#14** | **实现多开工作区（多根 + 多窗口双支持）** | **单窗口支持多根工作区**（同时挂载多个工程目录，联动目录树/`Ctrl+P`/Git），同时**支持多窗口多开**（新建独立窗口运行独立工作区）。 |
| **#15** | **校准 WCAG Light / Dark 主题色感** | 对齐 VS Code 插件 **WCAG Themes（Michael J. Calkins）** 的 `WCAG Light Theme` 与 `WCAG Dark Theme` 真实配色与高对比度色感，消除视觉偏差。 |
| **#16** | **分区字体缩放（`Ctrl+ +/-` 与 `Ctrl+滚轮`）** | 支持 `Ctrl + =/+`、`Ctrl + -`、`Ctrl + 0` 与 `Ctrl + 滚轮` 缩放：指针/焦点在文档内部时调节**文档字体大小**，在文档外部时调节**全局 UI 字体大小**。 |
| **#17** | **精简文档工具栏右侧（仅保留「导出 PDF」）** | 移除文档顶部工具栏右侧的「查找」「已保存/保存」「另存为」按钮，仅保留「导出 PDF」，释放路径显示空间。 |
| **#18** | **极简底部状态栏** | 底部状态栏左侧仅保留 **Git 状态**，右侧仅保留 **主题状态**，移除侧边栏宽、标签/标题计数、视图、`Tauri 2` 与版本号等冗余信息。 |
| **#19** | **取消 Git 更改区域横向滚动条** | 强制消除源代码管理面板「更改」列表底部出现的横向滚动条，改为单行省略号截断 + 完整路径悬停提示。 |
| **#20** | **取消左侧活动栏「搜索与替换」按钮** | 移除左侧活动栏搜索图标及面板入口，文内查找统一通过 `Ctrl+F` / `Ctrl+H` 唤起文档浮条，跨文件检索使用顶部 `Ctrl+P`。 |
| **#21** | **源码 / 分屏模式新增右侧代码缩略图（Minimap）** | 在源码与分屏视图的源码区最右侧添加仿 VS Code 代码缩略图，支持实时可视滑块、点击定位与拖拽平滑滚动。 |
| **#22** | **Markdown 源码高对比度鲜艳语法高亮** | 重构 CodeMirror 6 Markdown 语法配色方案，提升标题、标记符号、粗斜体、链接、代码块、列表与引用等语义色鲜艳度与对比度。 |
| **#23** | **源码行首空格 / TAB 彩虹色缩进层次** | 仿 VS Code `indent-rainbow` 在源码编辑器行首空格与 TAB 缩进列渲染柔和彩虹背景色阶，直观展示缩进层级。 |
| **#24** | **全局悬浮式自动隐藏滚动条（竖向 + 横向）** | 全应用所有竖向及可能出现的横向滚动条默认透明自动隐藏，仅在鼠标指针移入/聚焦对应区域或滚轮/滚动操作时平滑显示，停止操作后淡出隐藏。 |
| **#25** | **Git Diff 切换双栏 Markdown 渲染预览对比** | 在 Git Diff 界面针对 `.md`/`.markdown` 文件新增「渲染对比」模式切换，支持将左右源码对比一键切换为两侧 Markdown 完整渲染后的富文本双栏对比，并保留变更红/绿块标注、同步滚动与右侧缩略图联动。 |

---

## 2. 源码根因诊断与专项设计方案

### 2.1 工作台交互重构（#01 / #02 / #04 / #05 / #12）

#### A. 可自由拖动大小的侧边栏栏目块（#01）

- **现状定位**：[ExplorerPanel.tsx](file:///c:/Personal/Project/MDReader/Project/src/features/explorer/ExplorerPanel.tsx)（已打开文档 / 工作区目录树 / 大纲）与 [GitPanel.tsx](file:///c:/Personal/Project/MDReader/Project/src/features/git/GitPanel.tsx)（存储库 / 更改 / 时间线）目前使用固定 `flex` / `max-height` 堆叠，栏目之间没有垂直分割拖拽条（Sash），用户无法自由分配各块高度。
- **架构设计**：
  1. 抽象通用垂直分割容器组件 `Project/src/components/ResizablePaneStack.tsx`（含纯布局算法 `Project/src/core/layout/paneSizing.ts`）：
     - 每个子栏目声明 `id`、`title`、`headerActions`、`expanded`、`minHeight`（如折叠头 28px，展开最小内容高 64px）、`defaultWeight`。
     - 相邻两个**均处于展开状态**的栏目之间渲染 4px 热区（视觉 1px 高亮线）的水平分隔条（`cursor: ns-resize`）。
     - 拖拽分隔条时，实时按像素调整上下两栏高度，严格遵守最小高度边界，绝不挤压溢出或出现双层死滚动条；双击分隔条恢复默认高度比例。
     - 当某一栏目折叠时，将其已占高度按权重动态分配给其余展开栏目；重新展开时按记录的比例无跳变恢复。
     - 容器尺寸变化（窗口缩放）时按比例等比缩放各展开栏目高度。
  2. **覆盖范围**：
     - **资源管理器（4 栏）**：`工作区管理器`、`已打开文档`、`工作区目录树`、`大纲 (Outline)`。
     - **源代码管理（3 栏）**：`存储库`、`更改`、`时间线`。
  3. **状态持久化**：按面板 ID 持久化各栏目展开态与相对权重至 `localStorage`（如 `mdreader.layout.panes.v1`）。

#### B. 仿 VS Code 设置二级弹出菜单与分类设置页（#02）

- **点击左下角齿轮按钮的弹出菜单（已核对分组）**：
  ```text
  ┌─────────────────────────────────────────┐
  │  设置 (全部设置)                 Ctrl+, │
  ├─────────────────────────────────────────┤
  │  外观与主题                           ▸ │  → 跟随系统 / 浅色 / 暗色 / 定时切换 / 打开主题设置
  │  显示语言 (Language)                  ▸ │  → 简体中文 / English
  ├─────────────────────────────────────────┤
  │  标签页与工程分组...                    │  → 打开设置并直达「标签页与工程分组」分类
  │  外部编辑器集成 (VS Code)...            │  → 打开设置并直达「外部编辑器集成」分类
  │  网络与代理 (Proxy)...                  │  → 打开设置并直达「网络与代理」分类
  │  源代码管理 (Git)...                    │  → 打开设置并直达「Git」分类
  ├─────────────────────────────────────────┤
  │  更新日志 (What's New)...               │  → 打开当前版本带动画图的更新说明文档
  │  检查更新...                            │  → 触发手动检查更新并直达「关于与更新」分类
  └─────────────────────────────────────────┘
  ```
- **交互细节**：
  - 组件化抽离为 `Project/src/components/SettingsMenuPopover.tsx`，锚定于活动栏左下角齿轮按钮右侧上方弹出，自动做视口碰撞检测，防止超出底部或右侧。
  - 二级子菜单（「外观与主题」「显示语言」）支持鼠标悬停延迟展开、点击切换、方向键导航与 `Esc` 关闭；当前生效项左侧显示勾选标记（`✓`）。
- **设置标签页重构（`SettingsView.tsx`）**：
  - 由单列长页面重构为仿 VS Code 的**双栏分类布局**：
    - **左侧分类导航栏（200px）**：`常规与语言`、`外观与主题`、`标签页与工程分组`、`外部编辑器集成`、`网络与代理`、`源代码管理 (Git)`、`关于与更新`（顶部支持简洁关键词筛选）。
    - **右侧配置内容区**：按选中分类渲染对应设置卡片，消除长页滚动定位偏移；同时保留原有 `openSettingsTab(sectionId?)` 能力，从齿轮菜单、状态栏、顶部更新提示或一键分组菜单跳转时精准激活对应分类。

#### C. 暂时屏蔽插件市场入口（#04）

- **设计原则**：**隐藏入口，保留资产，一键可恢复**，与 [[BIG] MDReader 官方插件生态与 Neovim 原生集成计划](./[BIG]-08-MDReader官方插件生态与Neovim原生集成计划.md) 无缝衔接。
- **具体改造**：
  1. 在 `Project/src/core/config/featureFlags.ts` 定义集中特性开关：
     ```ts
     /**
      * Temporarily hidden until Plan/[BIG]-08 (Official Plugin Ecosystem & Neovim) is completed.
      */
     export const ENABLE_MARKETPLACE_UI = false;
     ```
  2. 当 `ENABLE_MARKETPLACE_UI === false` 时：
     - 左侧活动栏 `ACTIVITY_ITEMS` 过滤掉 `marketplace` 按钮；
     - 屏蔽 `Ctrl+Shift+X` 快捷键打开市场面板；
     - 若用户旧缓存中 `activeView === "marketplace"`，启动时自动回退至 `"explorer"`；
     - 拖入 `.vsix`/`.zip` 文件不再强制跳转已隐藏的市场视图（给出温和提示或保持静默不切面板）；
     - 后端 `plugins/*` 命令、前端 `pluginStore` 与已安装的本地主题加载管线**全部保留不删**，避免老用户已安装主题失效。

#### D. 修复一键分组下拉菜单与下方文字重叠 Bug（#05）

- **根因已确认**：
  - [workbench.css](file:///c:/Personal/Project/MDReader/Project/src/styles/workbench.css#L3124-L3138) 中 `.mdr-dropdown-menu` 使用了 `background: var(--mdr-ui-bg-elevated);`，但该变量在 [tokens.css](file:///c:/Personal/Project/MDReader/Project/src/styles/tokens.css) 与 [vscodeThemeAdapter.ts](file:///c:/Personal/Project/MDReader/Project/src/core/theme/vscodeThemeAdapter.ts) 中**从未定义**，导致菜单背景计算为 `transparent`，下方 `.mdr-doc-toolbar` 中的「已保存 / 保存 / 另存为」文字直接穿透并与首行菜单项「仅对未分组标签一键分组」重叠。
- **根治方案**：
  1. 将 `.mdr-dropdown-menu` 背景统一替换为 `var(--mdr-ui-menu-bg)`，边框替换为 `var(--mdr-ui-menu-border)`，文字颜色设为 `var(--mdr-ui-menu-fg)`，并适当提高 `z-index`（如 `120`）确保始终盖在文档工具栏和 CodeMirror 编辑器之上。
  2. 全面扫描 `workbench.css` 中所有 `var(--mdr-*)` 引用，编写自动化静态校验测试确保**零未定义 CSS 变量**，从根源杜绝同类背景透明或颜色丢失问题。

#### E. 删除欢迎界面，改为极简淡色 Logo 水印画布（#12）

- **现状定位**：[WorkbenchShell.tsx](file:///c:/Personal/Project/MDReader/Project/src/app/WorkbenchShell.tsx#L871-L1012) 在无激活标签页时渲染包含标题、4 个快捷按钮、运行时与 Rust IPC 状态卡片、常用快捷键卡片的 `mdr-welcome` 区域。
- **改造方案（按已核对决策）**：
  - 彻底删除整个 `mdr-welcome` 区块与相关无用状态展示（IPC 探测仅作内部初始化检查或并入「设置 → 关于与更新」底部的单行技术信息）。
  - 无任何打开标签页时，主内容区仅渲染一个居中容器 `.mdr-empty-stage`：
    - 仅包含一个低透明度（如 `opacity: 0.14` ~ `0.18`）的极简淡色 MDReader Logo 水印（尺寸约 `96px × 96px`，采用灰度/单色滤镜自适应明暗主题）；
    - **不渲染任何文字、按钮或快捷键列表**；
    - 保留窗口级文件/文件夹拖拽响应，拖入 Markdown 文件或目录即可直接打开。

---

### 2.2 工作区管理器与多开工作区架构（#13 / #14）

结合已核对的 **「单窗口多根工作区 + 多窗口独立多开」双模式**，对工作区模型与 Tauri 多窗口生命周期进行系统升级：

```mermaid
flowchart LR
    subgraph Manager["工作区管理器 (Explorer 顶部栏目)"]
        ActiveWS["当前工作区<br/>(未命名 / 已保存方案名)"]
        SavedList["已保存工作区列表<br/>保存 · 重命名 · 切换 · 删除 · 新窗口打开"]
    end

    subgraph SingleWin["模式 A：单窗口多根工作区"]
        F1["根目录 1: MDReader/"]
        F2["根目录 2: Firmware-STM32/"]
        F3["根目录 3: Hardware-Docs/"]
        Sync["联动模块:<br/>目录树 · Ctrl+P 快速检索 · Git 仓库切换"]
    end

    subgraph MultiWin["模式 B：多窗口独立多开"]
        W1["Window: main<br/>工作区 A + 独立标签会话"]
        W2["Window: win-2<br/>工作区 B + 独立标签会话"]
        Shared["共享全局状态:<br/>主题 · 语言 · 代理 · 已保存工作区列表"]
    end

    Manager --> SingleWin
    Manager --> MultiWin
```

#### A. 多根工作区数据模型与工作区管理器（#13 + #14A）

1. **数据结构升级**（`Project/src/stores/workspaceStore.ts`）：
   ```ts
   export interface WorkspaceFolder {
     id: string;
     path: string;          // 规范化绝对路径
     name: string;          // 默认取目录名，支持自定义显示别名
   }

   export interface SavedWorkspace {
     id: string;
     name: string;          // 用户自定义工作区名称（支持随时重命名）
     folders: WorkspaceFolder[];
     updatedAt: number;
   }
   ```
   - 向后兼容迁移：首次升级读取旧 `mdreader.workspace.lastRoot.v1`，自动转换为单根目录的当前工作区，老用户无感升级。
2. **工作区管理器 UI（位于资源管理器最顶部栏目块）**：
   - 标题栏操作按钮：`保存当前工作区`、`添加文件夹到工作区`、`新建空白工作区`。
   - 列表项展示每个已保存工作区名称、包含目录数（如 `3 个目录`）与当前激活标记；悬停/右键操作支持：
     - **单击**：在当前窗口切换至该工作区；
     - **在新窗口打开**（外链窗口图标）：直接启动独立 MDReader 窗口加载该工作区；
     - **重命名**：行内输入框直接重命名工作区方案；
     - **更新保存 / 删除**：将当前目录变更覆盖保存或删除方案（仅删除方案记录，不删除磁盘文件）。
3. **多根工作区全链路联动**：
   - **资源管理器目录树**：依次展示所有已挂载的根目录节点，每个根目录支持独立折叠、新建文件/文件夹、刷新、从工作区移除；
   - **顶部标题栏与 `Ctrl+P` 快速搜索**：单根时显示目录名，多根时优先显示已保存工作区名（否则显示 `目录1 等 N 个目录`）；`Ctrl+P` 并发索引全部根目录下的 `.md` 文档并标注所属工程目录名；
   - **源代码管理（`GitPanel.tsx`）**：在「存储库」栏目自动扫描所有已挂载根目录对应的 Git 仓库，支持一键切换当前操作的活跃仓库（并在无 Git 仓库的目录中优雅跳过）。

#### B. 多窗口独立多开机制（#14B）

1. **Rust 后端多窗口支持**（`Project/src-tauri/src/commands/window.rs` & `lib.rs`）：
   - 新增 `open_new_window(args: OpenWindowArgs)` IPC 命令，通过 `tauri::WebviewWindowBuilder` 动态创建无边框、与主窗口配置一致的新窗口（`label: "win-<timestamp>"`，URL 查询参数携带 `?winId=...&workspaceId=...` 或 `?folder=...`），并同步初始化主题外观。
   - **单实例插件行为精细化**（`tauri-plugin-single-instance`）：
     - 从资源管理器或 VS Code 桥接插件双击打开 `.md` 文件时，优先聚焦**最近活跃的窗口**并打开标签页，避免每次点文件都弹出无数新窗口；
     - 当命令行显式传入 `--new-window` 或用户在应用内触发「文件 → 新建窗口 / 在新窗口打开文件夹」「工作区管理器 → 在新窗口打开」时，创建全新独立窗口。
2. **多窗口状态隔离与共享**：
   - **按窗口隔离**：当前打开的标签页会话、当前加载的工作区根目录、搜索结果、当前活跃 Git 仓库；
   - **跨窗口实时共享**：主题切换、界面语言、Proxy 代理设置、已保存工作区列表、工程分组规则（通过 Tauri `app.emit("mdreader://prefs-updated", ...)` 广播，所有已打开窗口即时同步，关闭任一窗口互不干扰）。

---

### 2.3 网络代理、双语国际化与更新闭环（#03 / #06 / #07 / #08 / #11）

#### A. 统一 Proxy 代理模块（默认跟随系统代理）（#03）

- **前端偏好模型**（`settingsStore.ts`）：
  ```ts
  export type ProxyMode = "system" | "custom" | "direct";

  export interface ProxySettings {
    mode: ProxyMode;        // 默认 "system"
    customUrl: string;      // 如 "http://127.0.0.1:7890" 或 "socks5://127.0.0.1:7890"
  }
  ```
- **Rust 后端系统代理探测与统一 HTTP 客户端**（新增 `Project/src-tauri/src/core/http.rs`）：
  1. 在 `Cargo.toml` 中检查并补齐 `reqwest` 特性（启用 `socks` 以完整支持 `socks5://` / `socks5h://` 代理协议，保留 `native-tls` 与 `json`）。
  2. **Windows 系统代理精准读取**（`mode == "system"`）：
     - 优先读取标准环境变量（`HTTPS_PROXY` / `HTTP_PROXY` / `ALL_PROXY`）；
     - 若环境变量未设置，读取 Windows 注册表 `HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings`：
       - 当 `ProxyEnable == 1` 时解析 `ProxyServer`（兼容 `127.0.0.1:7890` 全局格式与 `http=...;https=...;socks=...` 分协议格式）及 `ProxyOverride` 绕过列表；
       - 仅返回脱敏后的代理摘要给设置页展示（如「已检测到系统代理：`http://127.0.0.1:7890`」或「系统未开启代理，当前直连」）。
  3. **自定义模式**（`mode == "custom"`）：校验协议头与主机端口合法性后显式注入 `reqwest::Proxy::all`。
  4. **直连模式**（`mode == "direct"`）：调用 `builder.no_proxy()` 彻底绕过环境变量与系统代理。
  5. **统一接入**：改造 `commands/updater.rs` 的 `check_for_updates` 与 `plugins/openvsx.rs` 全部改用该统一 HTTP 客户端；新增 `get_system_proxy_status` 与 `test_proxy_connection` 命令供设置页一键诊断；平滑迁移旧 `pluginStore.proxyUrl` 数据。

#### B. 更新说明 Markdown 完整渲染（#06）

- **根因定位**：[UpdateCard.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/UpdateCard.tsx#L60) 将 `result.releaseNotes` 作为纯文本塞入 `<div className="mdr-update-notes">`，且 CSS 设为 `white-space: pre-wrap`，导致 `##`、`**粗体**`、`` `代码` ``、`- 列表` 全部原样裸露。
- **修复方案**：
  - 使用 `useMemo` 调用项目内置的 `renderMarkdown(result.releaseNotes || ...)`（底层经 `markdown-it` + `DOMPurify` 安全过滤）生成 HTML 并以 `.mdr-markdown-body.is-compact` 紧凑阅读样式渲染。
  - 在容器上绑定点击委托：拦截所有 `a[href^="http"]` 外部链接点击，阻止默认 WebView 跳转并改用 `openExternalUrl(href)` 在系统默认浏览器打开。
  - 适当放宽 `.mdr-update-notes` 的最大高度与内边距，优化深/浅主题下的代码块与标题层次感。

#### C. 安装时检测并提醒关闭正在运行的 MDReader（#07）

- **场景痛点**：若用户未退出正在运行的 MDReader 直接覆盖安装新版，Windows 文件锁会导致覆盖失败、安装中断或旧进程残留。
- **双格式安装包完整方案**：
  1. **NSIS 安装包（`Project/src-tauri/installer-hooks.nsh`）**：
     - 在 `NSIS_HOOK_PREINSTALL` 中新增进程检测循环（使用 Windows 原生 `tasklist /FI "IMAGENAME eq MDReader.exe"` 或 NSIS 进程检测宏，兼容所有已打开的多开窗口实例）：
     - 检测到 `MDReader.exe` 正在运行时，弹出中文三态对话框（`MB_YESNOCANCEL | MB_ICONEXCLAMATION`）：
       > 「检测到 MDReader 正在运行。请先保存尚未保存的文档再继续安装。
       > - 点击【是】：由安装程序自动关闭 MDReader 并继续安装；
       > - 点击【否】：我已手动关闭 MDReader，重新检测；
       > - 点击【取消】：退出安装。」
     - 选择【是】时：先发送 `taskkill /IM MDReader.exe`（触发优雅退出），等待最多 3 秒；若仍存在残留再执行 `taskkill /F /IM MDReader.exe /T`，确认进程清空后继续安装。
     - 选择【否】时：重新跳回检测循环；若用户确实已手动关闭则立即进入安装流程，否则再次提示。
     - 选择【取消】时：调用 `Abort` 安全中止安装。
     - 静默安装模式（`/S`）下跳过弹窗并直接执行关闭后覆盖，确保自动化升级验收脚本与无人值守部署稳定运行。
  2. **MSI 安装包（`Project/src-tauri/installer.wxs`）**：
     - 启用并验证 Windows Installer 原生 Restart Manager 机制（`MSIRESTARTMANAGERCONTROL` + `WixUtilExtension` / `util:CloseApplication` 或自定义前置检测动作），在交互式安装时由标准 `MsiRMFilesInUse` / 自定义提示框给予用户清晰选择：**自动关闭正在运行的 MDReader 后继续**，或**先手动关闭再重试**；确保不会出现直接报错退出。
  3. **同步更新验收工作流**：验证覆盖升级时运行中进程能被可靠识别与优雅关闭。

#### D. 更新后首次启动自动展示带演示动画图的更新说明文档（#08）

- **触发策略**：
  - 在 `settingsStore.ts` 中持久化 `lastSeenAppVersion: string | null`（存储键 `mdreader.app.lastSeenVersion.v1`）。
  - **判断逻辑**（区分「升级后首次启动」与「全新安装」）：
    - 当 `lastSeenAppVersion` 非空且 `compareSemver(lastSeenAppVersion, currentAppVersion) < 0` 时，判定为**版本升级后首次启动**；
    - 对于从 `v1.0.3` 及更早版本升级（尚未写入 `lastSeenAppVersion`，但已有历史 `mdreader.settings.*` / `mdreader.workspace.*` 任意本地存储键）的老用户，同样判定为**升级后首次启动**；
    - 仅在完全干净的首次安装时，直接记录当前版本号不强弹（或按需要保持干净界面），避免打扰初次双击打开单个 `.md` 的用户；用户任何时候均可从「设置二级菜单 → 更新日志 (What's New)」手动打开。
- **文档内容与离线动画图承载**：
  - 在 `Project/src/assets/release-notes/` 维护随版本打包的双语更新说明：
    - `v1.1.0.zh-CN.md`
    - `v1.1.0.en-US.md`
  - 配套离线演示动画图存放于 `Project/src/assets/demos/`（由 Vite 静态资源管线内联/打包至 `dist/assets/`，通过占位符或资源 URL 映射注入 Markdown 渲染器，**100% 离线播放**，无外网依赖）。
  - 在 `tabStore.ts` 中新增只读文档打开方法 `openReleaseNotesTab(version)`：
    - 标题显示为 `更新说明 v1.1.0` / `What's New in v1.1.0`；
    - 锁定为纯阅读模式（隐藏编辑/保存/另存为冲突提示），支持大纲跳转、语言切换即时刷新对应语种版本，且不计入未保存关闭拦截。

#### E. 应用内中/英文双语国际化（i18n）（#11）

- **架构设计**（`Project/src/core/i18n/`）：
  - `types.ts`：定义强类型翻译键（TypeScript 编译期校验中英文词条 100% 对齐，杜绝漏翻与拼写错误）。
  - `zh-CN.ts` 与 `en-US.ts`：按功能域分组维护词条（`common`、`titlebar`、`activity`、`explorer`、`workspaceManager`、`tabs`、`document`、`search`、`git`、`diff`、`settings`、`update`、`dialogs`、`statusbar`）。
  - `index.ts`：导出 `useI18n()` Hook 与非 React 上下文可用的 `t(key, params?)`（供 Zustand Store 状态提示、错误消息使用）。
- **语言偏好持久化**：
  - 存入 `settingsStore.ts`（`locale: "zh-CN" | "en-US"`，默认 `"zh-CN"`）；
  - 切换语言即时生效，无需重启窗口，同时同步 `document.documentElement.lang` 与多窗口广播。

---

### 2.4 真实 WCAG Light / WCAG Dark 主题 1:1 视觉校色（#15）

- **色差根因确认**：
  - 当前 [wcag-dark.json](file:///c:/Personal/Project/MDReader/Project/src/core/theme/builtins/wcag-dark.json) 实际采用的是偏灰蓝的 GitHub Dark 色值（`editor.background: #12151a`、`sideBar.background: #161b22`、`activityBar.background: #0d1117`、`statusBar.background: #1f6feb`），而 [wcag-light.json](file:///c:/Personal/Project/MDReader/Project/src/core/theme/builtins/wcag-light.json) 采用的是 GitHub Light 色值（`editor.background: #ffffff`、`sideBar.background: #f6f8fa`、`editor.foreground: #1f2328`），与 VS Code 插件 **WCAG Themes（`michaeljcalkins.wcag-themes`，作者 Michael J. Calkins）** 的实际肉眼色感存在明显差异。
- **1:1 校色实施步骤**：
  1. **权威色源核对**：在实施阶段获取并核验 `michaeljcalkins.wcag-themes` 中 `WCAG Dark Theme` 与 `WCAG Light Theme` 的真实主题 JSON（同时在文档与代码中清晰注明配色灵感/规范来源并核查开源许可证兼容性）。
  2. **全工作台 Token 精准补全与映射校准**：
     - 补全 `wcag-dark.json` 与 `wcag-light.json` 覆盖的 VS Code 标准键：
       - 核心画布与文字：`editor.background`、`editor.foreground`、`descriptionForeground`、`foreground`；
       - 顶栏/活动栏/侧边栏/标签栏/状态栏：`titleBar.*`、`activityBar.*`、`sideBar.*`、`sideBarSectionHeader.*`、`editorGroupHeader.*`、`tab.*`、`statusBar.*`（含无文件夹态与常规态区分）；
       - 交互与列表：`list.hoverBackground`、`list.activeSelectionBackground`、`list.inactiveSelectionBackground`、`focusBorder`、`button.*`、`input.*`、`menu.*`、`dropdown.*`；
       - 边框与分割线：`panel.border`、`sideBar.border`、`tab.border`、`titleBar.border`、`contrastBorder`；
       - Markdown & 代码语法高亮：`tokenColors`（标题、粗体、斜体、链接、引用、代码、关键字、字符串、函数、注释、常量），确保对比度严格满足 WCAG AAA（≥7:1 / 8:1）且与 VS Code 肉眼观感一致。
  3. **消除渲染层色偏**：
     - 审查 `vscodeThemeAdapter.ts`、`workbench.css`、`codemirrorTheme.ts` 与 `shikiHighlighter.ts`：
       - 移除在暗色/浅色主题下对侧边栏、卡片、按钮、表头施加的额外硬编码半透明灰膜（如固定 `rgba(...)` 叠加导致的发灰、发蓝色偏）；
       - 确保 CodeMirror 6 编辑器背景、选区、光标、行号与 Shiki 代码块底色/语法色均严格消费校准后的主题 Token。
  4. **同屏实测对比验收**：将 MDReader 与安装了 `WCAG Themes` 的 VS Code 同屏并排截屏对比，逐区校验 `WCAG Light` 与 `WCAG Dark` 肉眼色感一致性。

---

### 2.5 演示动画图自动化录制与 README 中英双版视觉重构（#09 / #10）

#### A. 演示动画图资源体系与半自动录制管线

- **资产目录约定**：
  - 仓库根目录 `Assets/demos/`：供 `README.md` 与 `README.en.md` 直接引用（GitHub 原生加载）；
  - `Project/src/assets/demos/`：存放精选轻量版动画图供 `v1.1.0` 首次启动更新说明文档离线内嵌。
- **核心演示素材清单（拟规划 5~6 组高价值动图/截图）**：

| 文件名 | 展示场景 | 用途 |
| :--- | :--- | :--- |
| `01-cross-project-reading.gif` | **跨工程集中阅读 Markdown**：同时挂载多个软硬件工程目录，快速切换跨工程文档与多窗口并排对照 | README 头号主打 + 更新说明 |
| `02-auto-project-grouping.gif` | **按工程自动标签页分组**：杂乱打开 6~8 个跨工程 `.md` → 一键按工程自动识别归组 + 彩色胶囊折叠/展开 | README 重点卖点 A |
| `03-vscode-one-click.gif` | **VS Code 一键配置联动**：MDReader 设置页一键开启 → 在 VS Code 点击 `.md` 秒级唤起 MDReader 阅读 | README 重点卖点 B |
| `04-workspace-manager-resize.gif` | **多工作区设计（多工程文档同窗口管理）& 自由拖拽栏目大小**：同一窗口同时挂载多个工程目录、保存/重命名多工作区方案、一键新窗口并行 + 拖拽调整侧边栏栏目高度 | README 重点卖点 C + 更新说明 v1.1.0 |
| `05-git-diff-and-settings.gif` | **源代码管理与 Diff 缩略图 / 仿 VS Code 齿轮菜单与双语切换**：展示 Diff 整块阴影 + 齿轮二级菜单实时切换中英文与 WCAG 主题 | README + 更新说明 v1.1.0 |
| `hero-workbench-dark-light.png` | **WCAG Dark / Light 双主题工作台总览拼接图** | README 首屏主视觉 |

- **半自动录制脚本方案**（`Project/scripts/record-demos/`）：
  - 编写基于 Playwright（针对固定 1280×780 视口与预置 Demo 工程样本目录）的自动化演示脚本，按预设节奏执行点击、拖拽与切换动作并输出帧序列/视频，调用 `ffmpeg` 调色板优化导出流畅、低体积（单图控制在 1.5~3 MB 以内）的循环 GIF；
  - 对于涉及真实 Windows 桌面跨应用联动（如 VS Code 点击 `.md` 跳转 MDReader），脚本保留标准化的**手动录屏替换入口**（按约定文件名覆写 `Assets/demos/*.gif` 即可无缝生效）。

#### B. `README.md`（中文默认）与 `README.en.md`（英文）信息架构

- **顶部语言切换条**：
  - `README.md` 顶部：`**简体中文** | [English](./README.en.md)`
  - `README.en.md` 顶部：`[简体中文](./README.md) | **English**`
- **视觉化章节编排（少文字、强动图）**：
  1. **Hero 首屏**：Logo + 一句话精准定位（**「专为跨工程阅读 Markdown 文档打造的纯本地轻量工作台」**）+ Badge + 语言切换 + `WCAG Dark/Light` 双主题全景大图。
  2. **核心痛点直击：为什么跨工程读 Markdown 需要 MDReader？**（配 `01-cross-project-reading.gif` + 3 条极简对比要点：告别同时开 4 个 IDE 吃满内存、多工程文档同窗口一站式管理、秒开纯离线阅读）。
  3. **王牌特性 A：多工作区设计——多个工程的文档在同一窗口下统一管理**（配 `04-workspace-manager-resize.gif` + 单窗口同时挂载多个软硬件工程目录、工作区管理器保存/重命名/一键切换、同步支持多窗口独立并行的核心卖点展示）。
  4. **王牌特性 B：一键按工程自动标签页分组**（配 `02-auto-project-grouping.gif` + 26+ 软硬件工程规则一行概览）。
  5. **王牌特性 C：VS Code 一键配置默认打开**（配 `03-vscode-one-click.gif` + 零网络依赖 4.7 KB 桥接插件与随时一键恢复说明）。
  6. **更多工作台利器（精简图文卡片网格）**：三态分屏阅读/KaTeX/Mermaid/Shiki、源码 Minimap & 彩虹缩进、仿 VS Code Git & Diff 缩略图（`05`）、原生矢量 PDF 导出、WCAG 双主题与中英双语切换。
  7. **下载与安装（v1.1.0 EXE/MSI）**、**常用快捷键**、**本地构建**、**开源协议（GPL-3.0）**。

---

### 2.6 工作台极致精简、自动隐藏滚动条与分区字体缩放（#16 / #17 / #18 / #19 / #20 / #24）

#### A. 分区字体大小缩放（`Ctrl + +/-` 与 `Ctrl + 滚轮`）（#16）

- **核心交互规则**：
  - 统一在顶层监听 `keydown`（`Ctrl + =` / `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` / 小键盘 `NumpadAdd` / `NumpadSubtract`）与非被动 `wheel`（`e.ctrlKey === true`，调用 `e.preventDefault()` 拦截浏览器/WebView2 默认整页位图缩放，保持界面排版清晰锐利）。
  - **作用域自动判定函数**（`Project/src/core/layout/fontScale.ts`）：
    - 滚轮事件以 `e.target` 是否落在文档内容容器（`[data-zoom-scope="document"]`，挂载于阅读视图 `.mdr-reader`、源码编辑器 `.mdr-editor-pane` 与 Diff 编辑器 `.mdr-diff-host`）内判定；
    - 快捷键事件优先以当前聚焦元素 `document.activeElement` 是否位于文档内容容器内判定（若焦点在 `body` 上，可结合最近指针悬停区域或当前是否处于激活的文档区域，确保阅读态按 `Ctrl + +/-` 顺手调节文档字号，在侧边栏/设置/工作台外部聚焦或悬停时调节全局 UI 字号）。
  - **两套独立持久化缩放参数**（存于 `settingsStore.ts`，并同步至多窗口）：
    1. **文档字体大小（`docFontSize`）**：默认 `15px`（源码 `14px` 同比例联动，偏移量 `-1px`），范围 `11px ~ 28px`，每次步进 `1px`，通过 `--mdr-doc-font-size` 与 `--mdr-editor-font-size` 实时生效，同时动态更新 CodeMirror 编辑器字号；
    2. **全局 UI 字体大小（`uiFontScale`）**：默认 `100%`（基准 `13px`），范围 `80% ~ 140%`，每次步进 `5%`，通过根元素 CSS 变量 `--mdr-ui-font-scale`（以及关键布局字号采用相对缩放计算）平滑缩放顶部栏、侧边栏、标签栏、菜单、设置页与状态栏，同时在「设置 → 外观与主题」提供滑块/重置按钮与短暂缩放百分比 Toast 提示。

#### B. 精简文档工具栏右侧按钮（仅保留「导出 PDF」）（#17）

- **现状定位**：[DocumentWorkspaceView.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/DocumentWorkspaceView.tsx) 中 `.mdr-doc-toolbar-right` 当前包含 4 个按钮：`查找`、`已保存 / 保存`、`导出 PDF`、`另存为`。
- **改造方案**：
  - 删除右侧「查找」「已保存 / 保存」「另存为」三个按钮，**仅保留「导出 PDF」按钮**；
  - 所有高频操作无损保留快捷键与既有入口：查找/替换使用 `Ctrl+F` / `Ctrl+H`，保存/另存为使用 `Ctrl+S` / `Ctrl+Shift+S` 及顶部「文件(F)」菜单，未保存状态继续由标签页脏点清晰指示。

#### C. 极简底部状态栏（#18）

- **现状定位**：[WorkbenchShell.tsx](file:///c:/Personal/Project/MDReader/Project/src/app/WorkbenchShell.tsx#L1017-L1075) 底部 `.mdr-statusbar` 当前左右共展示 8 项信息。
- **改造方案**：
  - **左侧**：仅保留 **Git 状态**（当前分支名、变更或同步状态；点击快捷切到源代码管理面板；当前无 Git 仓库时保持空白整洁）；
  - **右侧**：仅保留 **主题状态**（如 `主题：WCAG Dark (跟随系统)`，点击快捷打开「外观与主题」设置）；
  - 移除侧边栏宽度、标签/分组计数、视图模式、标题计数、`Tauri 2` 与 `M5 · v1.0.x`。

#### D. 消除 Git「更改」列表横向滚动条（#19）

- **根因定位**：[GitPanel.tsx](file:///c:/Personal/Project/MDReader/Project/src/features/git/GitPanel.tsx) 中更改列表位于 `.mdr-accordion-body`（`overflow: auto`）内，`.mdr-git-row` 与文件名/路径子元素未严格约束 `min-width: 0; overflow: hidden;`，长文件名或悬浮操作按钮会将行宽撑出侧边栏，从而触发原生横向滚动条。
- **修复方案**：
  - 对 `.mdr-git-panel` 及其内所有折叠体（存储库、更改、时间线）统一设置 `overflow-x: hidden; overflow-y: auto;`；
  - 强化 `.mdr-git-row`、`span.mdr-git-filename` 与 `span.mdr-git-dir` 的弹性截断（`flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;`），保留 `title` 完整相对路径提示；
  - 行内悬浮操作按钮（打开原文件 / 放弃 / 暂存）设为 `flex-shrink: 0`，未悬浮时可通过绝对定位右对齐覆盖或折叠宽度（`display: none` → `:hover` 展示），确保任意侧边栏宽度下均**绝对不出现横向滚动条**。

#### E. 取消左侧活动栏「搜索与替换」按钮（#20）

- **改造方案**：
  - 从左侧活动栏 `ACTIVITY_ITEMS` 中移除 `search`（「搜索与替换」）入口（配合 #04 暂隐插件市场后，活动栏精简为「资源管理器」与「源代码管理」两大核心入口，界面极其干练）；
  - 屏蔽 `Ctrl+Shift+F` 切出左侧搜索侧边栏；用户旧持久化状态若停留在 `activeView === "search"`，启动时自动回退至 `"explorer"`；
  - 文档内查找与替换保持 `Ctrl+F` / `Ctrl+H` 唤起文档浮条 `FindReplaceBar`；顶部栏 `Ctrl+P` 移除「在工作区全局搜索中查找」跳转侧边栏分支，聚焦文档与工作区快速检索。

#### F. 全局竖向与横向滚动条按需显示、自动隐藏（#24）

- **体验目标**：全应用所有可滚动区域（阅读视图、CodeMirror 源码与 Diff 编辑器、左侧资源管理器/工作区管理器/已打开文档/大纲、Git 面板、顶部标签栏横向滚动、设置页、代码块横向滚动、表格横向滚动与弹窗列表等）的**竖向及可能出现的横向滚动条**，平时完全隐形保持界面极简纯净，仅在**鼠标指针悬停/聚焦该区域**或**执行滚轮/滚动操作时**平滑显现，离开或停止滚动约 `800ms` 后自动淡出隐藏。
- **技术实现方案**（适配 Windows WebView2 Chromium 内核，杜绝显隐切换导致内容宽度抖动）：
  1. **统一细轨无抖动样式**（`Project/src/styles/workbench.css`）：
     - 全局定义统一 `::-webkit-scrollbar`（竖向宽度 / 横向高度约 `8px`，圆角滑块，轨道 `background: transparent`），配合 `scrollbar-gutter` 控制策略（或透明占位滑块 `background-color: transparent`），保证滑块显隐时**绝不挤压重排正文布局**；
     - 滑块颜色默认设为 `transparent`（完全隐藏）；
     - 仅当滚动容器处于 `:hover`、`:focus-within` 或携带 `.mdr-scrolling` 活跃状态类时，通过主题变量 `--mdr-ui-scrollbar-thumb` 与 `--mdr-ui-scrollbar-thumb-hover` 平滑显示半透明滑块（适配 WCAG Dark 与 WCAG Light 双主题高对比可见度）。
  2. **全局轻量滚动捕获监听**（`Project/src/core/layout/autoHideScrollbars.ts`）：
     - 在 `window` 注册捕获阶段（`capture: true, passive: true`）的 `scroll` 与 `wheel` 监听：当任意元素发生滚动时，立即为其添加 `.mdr-scrolling` 类并刷新防抖定时器（约 `800ms` 后移除）；
     - 兼容键盘翻页（`PageUp`/`PageDown`/方向键）与触控板/鼠标滚轮触发：即使鼠标指针未停留在滚动条附近，滚动瞬间也会浮现滚动条提供位置反馈，停止后自动隐去。
  3. **标签栏与特殊容器精细适配**：
     - 顶部标签栏（`.mdr-tabs-scroll`）与代码块（`pre`）/表格容器横向滚动条同样纳入该规则，平时零视觉干扰，悬停或横向滚动时精准呈现。

---

### 2.7 源码编辑器与 Git Diff 视觉体验升级：Minimap、鲜艳语法高亮、彩虹缩进与 Markdown 渲染对比（#21 / #22 / #23 / #25）

#### A. 源码右侧代码缩略图（Minimap）（#21）

- **适用范围**：在「纯源码（`source`）」与「分屏（`split`）」模式下，于 CodeMirror 6 编辑器最右侧挂载独立缩略图面板 `Project/src/components/CodeMinimap.tsx`（宽度约 `68px ~ 80px`，紧贴编辑器右边缘，不挤压预览区）。
- **核心技术方案**（自研零重依赖高帧率 Canvas Minimap，与 `DiffOverviewRuler` 设计语言统一）：
  1. **实时微缩渲染**：监听 CodeMirror 文档更新与主题切换，将全文按行绘制到高 DPI（`devicePixelRatio`）`<canvas>` 上：
     - 每行按字符位置与语法类型着色绘制 2px 高的微缩像素条（标题行使用鲜明标题色并加粗、代码块行着色、普通正文使用柔化前景色、保留前导缩进留白），真实还原文档结构轮廓；
     - 长文档自动按比例缩放至画布高度（或仿 VS Code 支持超长文档的平滑跟随窗口滚动）。
  2. **实时可视视口滑块（Viewport Overlay）**：
     - 读取 `view.scrollDOM.scrollTop` / `clientHeight` / `scrollHeight`，精准计算并绘制半透明高亮滑块，随源码滚动 60fps 同步移动。
  3. **点击跳转与拖拽定位**：
     - 在缩略图任意位置 `mousedown` 点击，立即将源码平滑/精准滚动到对应行居中位置；
     - 按住滑块或轨道上下拖拽时，实时计算目标 `scrollTop` 驱动编辑器流畅滚动（同步联动分屏预览滚动），松手恢复。
  4. **可配置开关**：在设置页「外观与主题」提供「在源码编辑器右侧显示代码缩略图（Minimap）」开关（默认开启）。

#### B. Markdown 源码高对比度、更鲜艳语法高亮（#22）

- **现状诊断**：当前 [codemirrorTheme.ts](file:///c:/Personal/Project/MDReader/Project/src/core/editor/codemirrorTheme.ts#L133-L146) 仅配置了 12 条粗粒度 Lezer Highlight 规则，配色偏灰暗单调、语法元素间区分度不足。
- **升级方案**：
  - 全面扩展 `HighlightStyle.define(...)` 覆盖 Markdown 全量 Lezer 语义标签及内嵌代码块语法：
    - **标题层级与标记**：`heading1`~`heading6` 与 `processingInstruction`（`#`、`##`、`>`、`-`、`*`、`` ``` `` 围栏标记）赋予高辨识度鲜艳语义色并加粗；
    - **文本强调与结构**：`strong`（鲜明暖金/橙黄加粗）、`emphasis`（鲜艳紫红/青紫斜体）、`strikethrough`、`quote`（高可读柔青/翠绿）、`contentSeparator`（水平分割线高亮）；
    - **链接与代码**：`link`（亮青/钴蓝）、`url`（下划线亮蓝/青绿）、`monospace`（高对比暖橙/翡翠绿配极淡底纹，行内 `` `code` `` 一眼醒目）；
    - **代码块与元信息**：补全 `keyword`、`operator`、`string`、`function`、`variableName`、`propertyName`、`typeName`、`number`、`bool`、`tagName`、`attributeName`、`comment`、`meta`。
  - 分别针对 **WCAG Dark**（极黑底色配高明度荧光级青、绿、金、粉、紫、蓝）与 **WCAG Light**（纯白底色配高饱和深钴蓝、深翠绿、品红、深琥珀、紫罗兰）调优色板，确保全部语法前景色满足 WCAG 高对比度标准且视觉鲜艳通透。

#### C. 行首空格 / TAB 彩虹色缩进层次（Indent Rainbow）（#23）

- **实现方案**：新增 CodeMirror 6 扩展模块 `Project/src/core/editor/indentRainbow.ts`：
  1. 使用 `ViewPlugin.fromClass` + `Decoration.mark` 仅遍历当前 `view.visibleRanges` 中的可见行（大文档毫秒级开销、无滚动掉帧）。
  2. 解析每行前导空白字符序列（空格 `' '` 与制表符 `'\t'`）：
     - 按缩进单元切分每一层级（默认 `tabSize = 2` 个空格或单个 `\t` 为一级，支持在设置页配置 `2` / `4` 空格步长）；
     - 为第 `k` 层缩进区间（`k = 0, 1, 2, 3, ...`）依次施加循环样式类 `.cm-indent-rainbow-0` ~ `.cm-indent-rainbow-5`；
     - 仿照 VS Code `indent-rainbow` 视觉风格（如图 6），为每层渲染柔和半透明的彩色垂直色带（暖黄 → 柔绿 → 淡紫 → 青蓝 → 柔橙 → 柔粉），并针对 Dark 与 Light 双主题独立调校透明度（暗色约 `0.11~0.15`，浅色约 `0.10~0.14`）及极细左边界提示线 + 可选轻量空格小圆点，做到层次分明又不干扰阅读源码文字。
  3. 同步纳入 `editorStateCache.ts` 扩展栈，并在设置页提供「源码彩虹缩进层次」开关（默认开启）。

#### D. Git Diff 支持切换双栏 Markdown 渲染预览对比（#25）

- **场景价值**：阅读与评审 Markdown 文档的历史修改时，纯源码 Diff 难以直观感受表格、数学公式、流程图、标题结构与排版变化；提供一键切换「两侧渲染后对比」，让文档评审体验远超传统代码编辑器。
- **交互与技术方案**：
  1. **工具栏模式切换**（[GitDiffView.tsx](file:///c:/Personal/Project/MDReader/Project/src/components/GitDiffView.tsx)）：
     - 自动检测当前对比文件是否为 Markdown（`.md` / `.markdown`，忽略大小写）；
     - 为 Markdown 文件的 Diff 顶部工具栏扩展三态切换按钮：**`并排对比`** | **`行内对比`** | **`渲染对比`**（非 Markdown 文件保持仅源码并排/行内对比）；切换状态支持在同标签页内无缝往返且不丢失对比数据。
  2. **双栏 Markdown 富文本 Diff 组件**（新增 `Project/src/components/MarkdownRenderedDiffView.tsx` + 行块映射纯逻辑 `Project/src/core/git/renderedDiff.ts`）：
     - **完整复用离线渲染管线**：左右两栏（左：`暂存区 / HEAD / 历史父提交` 旧版原文；右：`工作区 / 目标提交` 新版原文）均调用 `renderMarkdown` 渲染完整富文本（含 GFM 表格/任务列表、KaTeX 公式、Mermaid 图表、Shiki 代码高亮、Callout 与 `data-source-line` 源码行号锚点）。
     - **语义块级红/绿差异标注**：复用 `@codemirror/merge` 计算出的行级 `Chunk` 列表，将受影响的源码行区间精准映射至左右渲染 DOM 的 `data-source-line` 对应块元素（标题、段落、列表项、表格行、代码块、引用块）：
       - 左侧删除或变更前内容块：施加红色整块背景阴影（`--mdr-diff-removed-line-bg`）与左侧红竖条；
       - 右侧新增或变更后内容块：施加绿色整块背景阴影（`--mdr-diff-inserted-line-bg`）与左侧绿竖条。
     - **双向同步滚动与全局交互联动**：
       - 左右两栏基于 `data-source-line` 锚点插值实现平滑双向同步滚动，确保对应章节与变更块始终对齐；
       - 顶部工具栏 **`↑` / `↓` 变更跳转**、变更计数器以及最右侧 **`DiffOverviewRuler` 红/绿/黄缩略图导航条** 全面适配渲染对比模式，支持点击直达对应高亮渲染块；
       - 同步支持 `#16` 文档区域字体缩放（`data-zoom-scope="document"`）与 `#24` 自动隐藏滚动条。

---

## 3. 涉及改造文件清单（预计）

| 模块层 | 新增文件 | 修改文件 |
| :--- | :--- | :--- |
| **前端核心层 (`src/core/`)** | `config/featureFlags.ts`<br/>`layout/paneSizing.ts`、`layout/fontScale.ts`、`layout/autoHideScrollbars.ts`<br/>`editor/indentRainbow.ts`<br/>`git/renderedDiff.ts`<br/>`i18n/types.ts`、`i18n/zh-CN.ts`、`i18n/en-US.ts`、`i18n/index.ts` | `platform/ipc.ts`<br/>`titlebar/quickOpen.ts`<br/>`theme/builtins/wcag-dark.json`<br/>`theme/builtins/wcag-light.json`<br/>`theme/vscodeThemeAdapter.ts`<br/>`editor/codemirrorTheme.ts`、`editor/editorStateCache.ts` |
| **状态管理 (`src/stores/`)** | — | `workspaceStore.ts`（多根工作区 + 已保存工作区 CRUD）<br/>`settingsStore.ts`（语言、Proxy、lastSeenVersion、设置分类、文档/全局字号缩放、Minimap/彩虹缩进开关）<br/>`tabStore.ts`（只读更新说明标签 + 窗口隔离会话）<br/>`gitStore.ts`（多根多仓库切换）<br/>`updateStore.ts`（切换至统一 Proxy 配置）<br/>`workbenchStore.ts`（市场开关与移除搜索面板兜底） |
| **前端组件与面板 (`src/components/`, `src/features/`, `src/app/`)** | `components/ResizablePaneStack.tsx`<br/>`components/SettingsMenuPopover.tsx`<br/>`components/CodeMinimap.tsx`<br/>`components/MarkdownRenderedDiffView.tsx`<br/>`features/explorer/WorkspaceManagerSection.tsx`<br/>`assets/release-notes/v1.1.0.zh-CN.md`<br/>`assets/release-notes/v1.1.0.en-US.md`<br/>`assets/demos/*` | `app/WorkbenchShell.tsx`（去欢迎页极简 Logo、极简状态栏、移除搜索与暂隐市场按钮、设置菜单、分区缩放监听、自动隐藏滚动条挂载、首次更新日志检测、多窗口广播）<br/>`components/DocumentWorkspaceView.tsx`（工具栏右侧仅保留导出 PDF、缩放作用域标注）<br/>`components/MarkdownEditorPane.tsx`（集成 Minimap、彩虹缩进、字号联动）<br/>`components/GitDiffView.tsx`（新增 Markdown 渲染对比模式切换）<br/>`components/SettingsView.tsx`（左侧分类导航 + 代理/语言/缩放/编辑器配置）<br/>`components/UpdateCard.tsx`（Markdown 渲染）<br/>`components/TabBar.tsx`、`components/TitleBar.tsx`<br/>`features/explorer/ExplorerPanel.tsx`<br/>`features/git/GitPanel.tsx`（可拖拽分栏 + 取消横向滚动条）<br/>`styles/tokens.css`、`styles/workbench.css` |
| **Rust 后端与打包 (`src-tauri/`)** | `src/core/mod.rs`、`src/core/http.rs`（统一 Proxy + Windows 系统代理探测） | `Cargo.toml`、`src/lib.rs`<br/>`src/commands/window.rs`（新建独立窗口）<br/>`src/commands/updater.rs`、`src/plugins/openvsx.rs`<br/>`installer-hooks.nsh`、`installer.wxs`<br/>`tauri.conf.json`（版本号升至 `1.1.0`） |
| **测试、脚本与文档** | `Project/tests/v110.test.mjs`（布局算法、字体缩放边界、彩虹缩进解析、Proxy 解析、CSS 变量完整性、i18n 键一致性、工作区管理单测）<br/>`Project/scripts/record-demos/*`<br/>`Assets/demos/*`<br/>`README.en.md` | `README.md`<br/>`Project/package.json`（版本号升至 `1.1.0`）<br/>`AGENTS.md`、`Operation.md` |

---

## 4. 分阶段实施路线

### Phase 1：基础修复、界面极简精修、自动隐藏滚动条与真实 WCAG 主题校色（#04 / #05 / #06 / #12 / #15 / #17 / #18 / #19 / #20 / #24）
1. 修复一键分组下拉菜单背景透明重叠 Bug，并建立 CSS 变量静态一致性检查。
2. 修复 `UpdateCard.tsx` 更新说明 Markdown 完整渲染与安全外链打开。
3. 引入 `ENABLE_MARKETPLACE_UI = false` 暂隐插件市场入口；从左侧活动栏移除「搜索与替换」按钮（统一使用 `Ctrl+F` / `Ctrl+P`）。
4. 精简文档工具栏右侧（仅保留「导出 PDF」）与底部状态栏（左仅 Git 状态、右仅主题状态）；彻底消除 Git「更改」列表横向滚动条。
5. 实现全局竖向与横向滚动条按需显示与自动隐藏机制（`autoHideScrollbars.ts` + 主题滚动条样式）。
6. 删除原欢迎界面，改为仅居中展示极简淡色 Logo 的纯净画布。
7. 核对并 1:1 校准 `wcag-dark.json` / `wcag-light.json` 与 `vscodeThemeAdapter.ts`，消除与 VS Code `WCAG Themes` 的色感差异。

### Phase 2：侧边栏可拖拽分栏、设置二级菜单、分区字体缩放、源码编辑器增强与 Markdown 渲染 Diff（#01 / #02 / #16 / #21 / #22 / #23 / #25）
1. 实现 `paneSizing.ts` 与 `ResizablePaneStack.tsx`，接入「资源管理器」与「源代码管理」全部栏目块并持久化高度。
2. 实现仿 VS Code 齿轮二级弹出菜单 `SettingsMenuPopover.tsx`，将 `SettingsView.tsx` 重构为左侧分类导航 + 右侧配置面板。
3. 实现 `Ctrl + +/-`、`Ctrl + 0` 与 `Ctrl + 滚轮` 分区字体缩放（文档内调文档字号、文档外调全局 UI 字号）。
4. 升级源码编辑器：重构高对比度鲜艳 Markdown 语法高亮、实现 `indentRainbow.ts` 行首空格/TAB 彩虹缩进层次、实现 `CodeMinimap.tsx` 右侧可拖动/可点击跳转代码缩略图（适配纯源码与分屏模式）。
5. 扩展 `GitDiffView.tsx` 并新增 `MarkdownRenderedDiffView.tsx` 与 `renderedDiff.ts`，为 Markdown 文件提供「渲染对比」切换、语义红/绿块级高亮、左右同步滚动以及 `↑`/`↓` 与右侧缩略图联动。

### Phase 3：工作区管理器与多开工作区（多根 + 多窗口）（#13 / #14）
1. 升级 `workspaceStore.ts` 支持多根文件夹挂载、已保存工作区管理（保存/重命名/切换/删除）及旧配置无损迁移。
2. 在资源管理器顶部实现 `WorkspaceManagerSection.tsx`。
3. 联动改造目录树、顶部标题栏与 `Ctrl+P` 多根文档检索、多仓库 Git 面板。
4. 在 Rust 后端实现独立多窗口创建、窗口级会话隔离与跨窗口配置广播。

### Phase 4：系统 Proxy 代理、应用内中英双语国际化与安装关闭检测（#03 / #07 / #11）
1. 实现 Rust 侧统一 Proxy HTTP 客户端（默认跟随系统代理 + 自定义 + 直连 + 连通测试）并在设置页接入。
2. 建立 `src/core/i18n/` 中英双语词典并全量接入前端各视图与弹窗，支持齿轮菜单与设置页实时切换。
3. 改造 `installer-hooks.nsh`（NSIS）与 `installer.wxs`（MSI），加入运行中进程检测与「自动关闭继续 / 手动关闭重试」提示。

### Phase 5：演示动画图录制、更新日志自动展示、双语 README 与 `v1.1.0` 发布（#08 / #09 / #10）
1. 搭建演示动画录制脚本并产出全套 `Assets/demos/` 与离线内嵌 `Project/src/assets/demos/` 演示动图/截图（支持手动替换覆盖）。
2. 撰写 `v1.1.0` 中/英更新说明文档，实现升级后首次启动自动展示逻辑与菜单复看入口。
3. 重构 `README.md`（默认中文视觉化版）并新增 `README.en.md`（英文版）实现顶部一键互切。
4. 全量执行 Rust 单测、前端单测、TypeScript 类型检查、统一升版至 `1.1.0` 并构建 `v1.1.0` EXE/MSI 双格式安装包、验证运行中覆盖升级与同屏 WCAG 视觉对比，并发布 GitHub Release `v1.1.0`。

---

## 5. 验收清单（Definition of Done）

- [ ] **侧边栏拖拽**：资源管理器（4 栏）与 Git 面板（3 栏）均可流畅拖动分隔条调高、折叠自适应、双击复位且重启后保持比例。
- [ ] **设置入口与面板**：点击左下角齿轮先弹出仿 VS Code 分组二级菜单；点击任意项均可直达重构后的双栏分类设置页对应分组。
- [ ] **工作台极简化**：文档工具栏右侧仅留「导出 PDF」；状态栏左侧仅留 Git 状态、右侧仅留主题状态；左侧活动栏移除「搜索与替换」按钮且暂隐插件市场；Git「更改」列表在任意宽度下均无横向滚动条。
- [ ] **滚动条自动隐藏**：全应用所有竖向与可能出现的横向滚动条在静置未聚焦时完全隐藏，仅在鼠标指针移入/聚焦区域或滚轮滚动时柔和显示，停止后自动隐藏且不引起内容宽度抖动。
- [ ] **分区字体缩放**：在阅读/源码/分屏文档区域内按 `Ctrl + +/-` 或 `Ctrl + 滚轮` 仅缩放文档字号；在侧边栏/设置/工作台外部则缩放全局 UI 字号；`Ctrl + 0` 正常复位且重启持久化。
- [ ] **源码编辑器与渲染 Diff 升级**：纯源码与分屏模式下右侧均展示高清晰度代码缩略图（Minimap），支持点击跳行与拖拽滑块平滑滚动；Markdown 源码语法颜色高对比度、鲜艳层次清晰；行首空格与 TAB 正确呈现彩虹色缩进层级；Git Diff 查看 `.md` 文件时可一键切换「渲染对比」，左右双栏完整渲染 Markdown 富文本并精准标注红/绿变更块且同步滚动与缩略图联动正常。
- [ ] **代理系统**：默认启用「跟随系统代理」，可正确读取 Windows 系统代理完成 GitHub 更新检查；支持切换自定义代理与直连模式。
- [ ] **Bug 修复**：一键分组右侧倒三角下拉菜单背景不透明、无任何文字重叠；更新说明完整渲染 Markdown 标题/加粗/列表/代码与外链跳转。
- [ ] **安装进程检测**：在 MDReader 运行时启动 `v1.1.0` EXE 或 MSI 安装包，均可正确检测到运行中进程并支持「自动关闭继续」与「手动关闭后重试」。
- [ ] **升级首启更新日志**：模拟从 `v1.0.3` 升级至 `v1.1.0` 首次启动时，自动打开对应语言的只读更新说明文档且内嵌动画图离线流畅播放；再次重启不重复弹出。
- [ ] **欢迎页移除**：关闭所有标签后主内容区仅居中显示极简淡色 Logo，无任何文字或卡片。
- [ ] **工作区管理器与多开**：可在资源管理器顶部保存/重命名/切换/删除多根工作区；支持单窗口同时挂载多个工程目录（目录树/`Ctrl+P`/Git 全部正常联动）及多窗口独立多开运行。
- [ ] **中英双语**：应用内中/英文实时切换无残留硬编码中文；`README.md` 与 `README.en.md` 顶部一键切换正常，视觉动图重点突出展示「跨工程阅读 Markdown」「多工作区同窗口管理多工程文档」「按工程标签分组」「VS Code 一键配置」四大卖点。
- [ ] **WCAG 主题校色**：与 VS Code `WCAG Themes`（`WCAG Light Theme` / `WCAG Dark Theme`）同屏并排对比，底色、侧边栏、标题栏、状态栏与文字/代码高亮色感一致。
- [ ] **构建与测试**：`npm run typecheck`、前端自动化测试（含 CSS 变量与 i18n 键一致性检查）、`cargo test` 全部通过；成功产出 `MDReader_1.1.0_x64-setup.exe` 与 `MDReader_1.1.0_x64_zh-CN.msi`。
