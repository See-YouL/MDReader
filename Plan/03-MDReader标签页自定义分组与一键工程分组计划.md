# MDReader 标签页自定义分组与一键工程分组计划

> **目标版本**　0.2.0（功能迭代）
>
> **当前状态**　已完成全部四个阶段的代码实现与自动化验证（`npm run typecheck`、`npm run build`、`cargo test` 17/17 通过及高区分度随机选色验证通过）
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md)

---

## 1. 背景与交付目标

当用户在 MDReader 中同时打开多个项目（如软件工程、嵌入式固件、硬件 PCB 原理图文档等）下的 Markdown 文件时，扁平的标签栏容易迅速膨胀，难以区分文档归属。

本计划为 MDReader 引入**标签页自定义分组**与**一键按工程目录自动分组**能力，核心交付目标如下：

| 能力维度 | 预期体验与验收目标 |
| --- | --- |
| 自定义分组 | 支持用户手动创建分组、重命名、手动选色与高区分度随机换色、将标签移入/移出分组、在分组内/分组间排序、折叠或展开分组、解散分组及关闭整组标签 |
| 自定义标签页名称 | 支持为单个标签页设置自定义显示名称（别名），不修改磁盘真实文件名；顶部标签栏与左侧「已打开文档」同步展示，悬停仍可查看原文件名与完整路径，支持一键恢复默认文件名 |
| 分组颜色区分与随机选色 | 每个分组绑定独立色标（胶囊色块 + 组底强调线）；内置高区分度预设色板，新建分组、一键分组与「随机颜色」均采用感知色差最大化（Max-Min）随机算法，避免相邻或已有分组出现红与浅红等低区分度相近色 |
| 一键工程分组 | 顶部标签栏提供「一键分组」入口：默认**仅对当前未分组的标签页**按所属工程根目录自动归组，保留已有手动分组；右键/下拉菜单提供「重置并重新分组」选项，可将所有符合条件的标签重新按工程归组 |
| 多类型工作区识别 | 内置覆盖主流软件、嵌入式与 EDA 工程的识别规则（VS Code、Altium Designer、Keil MDK5、IAR、STM32CubeIDE/Eclipse、KiCad、Visual Studio、JetBrains、Git、Cargo/Node/CMake 等），并支持在设置页由用户自定义扩展规则 |
| 无工程标记兜底 | 若 Markdown 文件向上遍历无法命中任何工程/工作区标识，则按其**直接父目录名称**自动归组（无磁盘路径的未保存文档、设置页、插件详情页保持未分组） |
| 顶部与侧边栏同步 | 顶部 `TabBar` 与左侧资源管理器 `ExplorerPanel` 中的「已打开文档」列表共享同一份分组与折叠状态，任一处操作实时双向同步 |
| 重启持久化恢复 | 关闭并重启 MDReader 后，自动恢复上次会话的已打开文档、自定义/自动分组结构、色标与折叠状态（已失效/删除路径优雅降级跳过） |

---

## 2. 已确认的核心产品规则

1. **一键分组冲突策略**
   - 直接点击「一键分组」按钮：仅扫描当前 `groupId === null`（未分组）的标签页，按所属工程目录自动创建分组或并入已存在且绑定同一工程根路径（`projectRoot`）的分组，**不打散、不覆盖用户已有的手动分组**。
   - 点击「一键分组」旁的下拉菜单（或标签栏右键菜单）选择 **「重置并重新分组」**：清空所有现有分组归属，将全部可归组标签重新按工程目录规则聚类分组。
2. **标签类型与兜底规则**
   - **本地 Markdown 标签（`kind === "markdown"` 且有 `filePath`）**：参与工程目录识别；若命中工程标记，以工程目录归组；若未命中任何标记，以**直接父目录**作为兜底归组键。
   - **未保存新建文档（`kind === "markdown"` 且 `filePath === null`）**：一键分组时保持未分组（用户仍可手动将其拖入/移入任意自定义分组）；当其「另存为」落地磁盘后，下次触发一键分组即可被正常识别。
   - **Git Diff 标签（`kind === "diff"`）**：默认不强制打扰（或可选按 `diffData.repoRoot` 并入对应工程组；实施时默认保持未分组，允许用户手动移入分组）。
   - **系统功能标签（`settings` / `extension-detail`）**：不参与一键分组，默认保持在分组外。
3. **分组与折叠交互规则**
   - 折叠某个分组后，该组内的所有标签项在 `TabBar` 中收起，仅保留带色标、组名与标签数量角标（如 `MDReader · 4`）的分组胶囊；若组内存在未保存文件，分组胶囊上显示未保存指示点 `●`。
   - 若用户折叠了包含当前活动标签（`activeTabId`）的分组：
     - 保持当前文档继续展示在主内容区（不强制跳走，避免打断阅读），同时分组胶囊呈高亮激活态；
     - 若用户从外部（例如侧边栏目录树、全局搜索跳行、双击文件）激活了某个已折叠分组内的标签，**自动展开该分组**并高亮对应标签。
   - 标签页切换快捷键（`Ctrl+Tab` / `Ctrl+Shift+Tab`）按视觉顺序遍历所有打开的标签，若切换目标位于折叠组内，自动展开目标分组。
4. **自定义标签页显示名称规则**
   - 仅修改标签页在 UI 中的显示名称（`customTitle`），**不改动磁盘上的真实文件名**（与资源管理器中的文件重命名互不影响）。
   - 展示优先级为 `customTitle?.trim() || title`；未保存的新建文档同样支持自定义显示名称。
   - 当文件在侧边栏被重命名或执行「另存为」时，`title` 随新文件名更新；若已设置 `customTitle` 则默认保留别名（用户可随时右键选择「恢复默认文件名」清空 `customTitle`）。
   - 悬停标签时 Tooltip 显示完整信息：若存在自定义别名，显示 `别名（原文件名）\n完整路径`，避免用户迷失真实文件位置。
5. **分组颜色区分与高区分度随机选色规则**
   - 每个分组必须绑定一个色标，用于胶囊色块、组底贯穿指示线及侧边栏分组圆点，在浅色、暗色及外部 `.vsix` 主题下均保持清晰对比度。
   - **禁止低区分度相近色**：随机色候选池排除同色系浅/深变体（如不会同时存在「红」与「浅红/粉红」），并基于感知色差（OKLab）与色相角距离，确保连续随机出的多个分组颜色反差明显。
   - 新建分组、一键自动分组默认自动调用高区分度随机选色；用户也可在分组菜单中手动指定颜色或点击「随机颜色」重新抽取。

---

## 3. 工程 / 工作区目录识别引擎设计

目录探测涉及文件系统向上遍历与目录项扫描，统一放在 **Rust 后端**执行（新增独立模块 `Project/src-tauri/src/commands/project_detect.rs` 或归入 `commands/fs.rs`），前端通过单次批量 IPC 调用传入多个文件路径，避免逐文件频繁跨进程通信。

### 3.1 向上遍历与优先级匹配算法

给定一个本地文件路径 `file_path`：
1. 从 `file_path` 所在的直接父目录 `start_dir` 开始，逐级向上遍历至磁盘根目录（如 `C:\`），记录路径链 `[dir_0, dir_1, ..., root]`。
2. 为了防止误将用户主目录或盘符根目录当成工程（例如 `C:\` 下偶然有个标记文件），设置**停止边界**：
   - 不将磁盘根目录（如 `C:\`、`D:\`）或系统用户根目录（`%USERPROFILE%`）本身作为工程根（除非该目录显式存在高优先级的工作区文件如 `.code-workspace` / `.DsnWrk` / `.uvmpw`）。
   - 单次向上最大深度默认限制为 16 层。
3. **分层优先级策略（工作区级 > 单工程级 > 版本库/构建配置级 > 直接父目录兜底）**：
   - 在向上遍历路径链时，对每一层目录扫描其直接子项（不递归子目录，耗时极低，单目录毫秒级），按规则优先级匹配。
   - **就近与层级兼顾规则**：
     - 若某目录命中**多工程工作区文件**（如 `.code-workspace`、`.DsnWrk`、`.uvmpw`、`.eww`、`.sln`），优先以该工作区目录作为工程根（即使子目录内存在 `.uvprojx` 或 `.PrjPcb`，同一工作区下的多个子工程文档也能被归到同一个组）。
     - 若路径链中不存在工作区级标记，则取**最近的**单工程/IDE 标记目录（如 `.PrjPcb`、`.uvprojx`、`.ewp`、`.ioc`、`.vscode`、`.idea`）；
     - 若仍未命中，取**最近的**版本库/语言工程根（如 `.git`、`Cargo.toml`、`package.json`、`pyproject.toml`、`CMakeLists.txt`）；
     - 若整条路径链均未命中任何内置或自定义规则，触发**兜底策略**：以 `start_dir`（文件直接父目录）作为分组根，标记来源为 `fallback-parent-dir`。

### 3.2 内置工作区与工程识别规则表

| 优先级层级 | 适用生态 / IDE | 匹配标记（后缀 / 精确文件名 / 目录名） | 组名默认提取方式 |
| --- | --- | --- | --- |
| **P1 · 工作区级（最高）** | VS Code | `*.code-workspace` | 优先取工作区文件名（去后缀），若同目录有多个则取目录名 |
| | Altium Designer | `*.DsnWrk` | 优先取 `.DsnWrk` 文件名（去后缀） |
| | Keil MDK5 / uVision | `*.uvmpw`（多工程工作区） | 优先取 `.uvmpw` 文件名（去后缀） |
| | IAR Embedded Workbench | `*.eww`（工作区） | 优先取 `.eww` 文件名（去后缀） |
| | Visual Studio | `*.sln` | 优先取 `.sln` 文件名（去后缀） |
| | Cargo Workspace / Monorepo | `pnpm-workspace.yaml`、`lerna.json` | 目录名 |
| **P2 · 单工程 / EDA / 嵌入式级** | Altium Designer | `*.PrjPcb`、`*.PrjFpg`、`*.PrjScr` | 工程文件名（去后缀）或目录名 |
| | Keil MDK5 / uVision | `*.uvprojx`、`*.uvproj` | 工程文件名（去后缀）或目录名 |
| | IAR Embedded Workbench | `*.ewp` | 工程文件名（去后缀）或目录名 |
| | STM32CubeIDE / CubeMX / Eclipse | `*.ioc`、`.cproject`、`.project` | 目录名 |
| | KiCad | `*.kicad_pro`、`*.pro` | 工程文件名（去后缀）或目录名 |
| | 立创 EDA / 嘉立创 | `*.epro`、`*.eprj` | 工程文件名（去后缀）或目录名 |
| | VS Code 单目录 / JetBrains | `.vscode`（目录）、`.idea`（目录） | 目录名 |
| | Xcode / Unity / Unreal | `*.xcodeproj`、`*.xcworkspace`、`ProjectSettings`、`*.uproject` | 工程文件名或目录名 |
| **P3 · 版本库与通用构建级** | Git / SVN / Hg | `.git`（目录或文件）、`.svn`、`.hg` | 目录名 |
| | Rust / Node / Python / C/C++ / Go / Java | `Cargo.toml`、`package.json`、`pyproject.toml`、`CMakeLists.txt`、`go.mod`、`pom.xml`、`build.gradle`、`Makefile` | 目录名 |
| **P4 · 兜底级** | 普通文档文件夹 | 无匹配标记 | 文件所在直接父目录名 |

> **说明**：Windows 路径与扩展名匹配统一采用**大小写不敏感**（例如 `.DsnWrk` 与 `.dsnwrk`、`.PrjPcb` 与 `.prjpcb` 等价），路径归一键复用现有的 `normalize_path` 规范化逻辑，确保同路径不同大小写不会拆成两组。

### 3.3 VS Code `.code-workspace` 多根目录增强（可选进阶）

标准 `.code-workspace` 文件是一个 JSONC，内部可能包含 `"folders": [{ "path": "../other-repo" }]`：
- **基础实现（M1 必做）**：以 `.code-workspace` 所在目录作为工程根，该目录及其所有子目录下的 Markdown 文件归为一组。
- **增强能力（M2 可选）**：若用户主动打开过某个 `.code-workspace` 或在遍历中遇到 `.code-workspace`，可尝试解析其 `folders` 相对路径；当待分组文件恰好落在同一 `.code-workspace` 引用的兄弟目录时，也能归入同一工作区组。

### 3.4 同名分组消歧

当两个不同工程目录恰好同名（例如 `D:\Work\Docs` 和 `E:\Backup\Docs` 均回退到父目录 `Docs`，或两个不同路径下都有同名工程）时：
- 归组唯一键使用规范化后的 `projectRoot` 完整路径（保证不会错误合并到同一组）；
- 展示名称在检测到重名时，自动补充上一级父目录后缀进行区分，例如 `Docs (Work)` 与 `Docs (Backup)`。

### 3.5 用户自定义工程识别规则

在设置页（`SettingsView.tsx`）新增 **「标签页分组与工程识别规则」** 区块，持久化至 `settingsStore.ts`：
- 展示内置规则分组列表（支持按生态分类查看与开关启用/禁用）；
- 支持用户**新增/删除自定义规则**，每条自定义规则包含：
  - `id`：唯一标识
  - `name`：规则名称（如“自研工具工程”）
  - `pattern`：匹配模式（支持扩展名 `*.myproj`、精确文件名 `project.yaml` 或目录名 `.myide`）
  - `targetType`：`file` | `dir` | `any`
  - `priority`：`workspace`（P1） | `project`（P2） | `vcs`（P3）
  - `enabled`：`boolean`
- 一键分组调用 Rust 后端时，将生效的规则列表一并传给后端执行匹配。

---

## 4. 数据模型与状态设计

### 4.1 前端状态模型（`Project/src/stores/tabStore.ts`）

```ts
export type TabGroupColor =
  | "red"      // 鲜红
  | "blue"     // 钴蓝
  | "green"    // 翠绿
  | "amber"    // 琥珀黄/金橙
  | "purple"   // 紫罗兰
  | "cyan"     // 青蓝
  | "magenta"  // 品红/洋红
  | "lime"     // 酸橙绿
  | "orange"   // 亮橙
  | "indigo";  // 靛蓝

export interface TabGroup {
  id: string;
  name: string;
  color: TabGroupColor;
  collapsed: boolean;
  /** 区分手动创建还是自动工程识别，便于「一键分组」增量合并与视觉标识 */
  source: "manual" | "auto";
  /** 仅自动分组绑定规范化后的工程根路径（小写规范路径），用于增量并入 */
  projectRoot: string | null;
  /** 命中规则标签，如 "VS Code Workspace" / "Altium Designer" / "Keil MDK5" / "父目录" */
  matchedRuleLabel?: string | null;
  createdAt: number;
}
```

在现有 `TabItem` 中补充字段：
```ts
export interface TabItem {
  // ...保留现有全部字段
  groupId: string | null;     // null 表示未分组
  customTitle: string | null; // 自定义标签显示名称（null 表示使用默认 title）
}
```

在 `TabStoreState` 中新增状态与动作：
- **状态**：`groups: TabGroup[]`
- **标签名称动作**：
  - `renameTabDisplayTitle(tabId: string, customTitle: string | null): void`（去首尾空白，空字符串视为恢复默认 `null`）
  - `resetTabDisplayTitle(tabId: string): void`
- **分组管理动作**：
  - `createGroup(options: { name: string; color?: TabGroupColor; initialTabIds?: string[]; source?: "manual" | "auto"; projectRoot?: string | null; matchedRuleLabel?: string | null }): TabGroup`（未传 `color` 时自动调用高区分度随机选色器）
  - `renameGroup(groupId: string, nextName: string): void`
  - `setGroupColor(groupId: string, color: TabGroupColor): void`
  - `randomizeGroupColor(groupId: string): TabGroupColor`（避开当前颜色及其他已有分组相近色，抽取高区分度随机色）
  - `toggleGroupCollapsed(groupId: string): void`
  - `setAllGroupsCollapsed(collapsed: boolean): void`
  - `assignTabToGroup(tabId: string, groupId: string | null): void`（传 `null` 即移出分组）
  - `ungroupTabs(groupId: string): void`（解散分组，组内标签保留并变为未分组）
  - `closeGroupTabs(groupId: string): void`（关闭整组内所有未修改标签，若有脏标签触发统一确认弹窗）
  - `moveTab(tabId: string, targetIndex: number, targetGroupId: string | null): void`（支持拖拽排序与跨组移动）
  - `autoGroupTabsByProject(mode: "ungrouped-only" | "reset-all"): Promise<AutoGroupSummary>`

> **空组自动清理规则**：当某分组内的最后一个标签被关闭或移出时，自动移除该空分组，避免标签栏残留无效空胶囊。

### 4.2 高区分度分组色板与随机选色算法（`Project/src/core/tabs/groupColorAllocator.ts`）

1. **双主题适配的高区分度色板**
   - 预设 10 个核心语义色，每个色标同时提供 `light`（浅色主题前景/强调色）与 `dark`（暗色主题前景/强调色）两组经过对比度校验的 Hex 值，以及统一用于距离计算的基准 sRGB / OKLab 坐标。
   - **严格排除低区分度变体**：色板中不并存「红 + 浅红/粉红」「蓝 + 浅蓝」等相近色。
2. **最大最小感知色差（Max-Min Distance）随机算法**
   - 定义输入：`existingColors: TabGroupColor[]`（当前已存在的分组颜色，手动点击「随机颜色」时还将当前组原色纳入排斥列表）。
   - **当 `existingColors` 为空时**：从高区分度首发集合（如红、蓝、绿、琥珀、紫、青）中均匀随机抽取一个。
   - **当存在未使用的候选色时**：
     1. 对每个未使用候选色 $c$，计算它与所有 `existingColors` 中颜色 $e$ 的综合差异度 $D(c, e)$：
        - 将颜色转换到感知均匀空间 **OKLab**，计算欧氏色差 $\Delta E_{\text{OKLab}}(c, e)$；
        - 叠加色相环最小夹角惩罚（若两色色相角差 $< 35^\circ$，大幅降低得分，彻底杜绝“红 → 橙红/浅红”的误选）；
     2. 取候选色 $c$ 的最短板距离：$d_{\min}(c) = \min_{e \in \text{existing}} D(c, e)$；
     3. 找出全场最大值 $d_{\max} = \max_c d_{\min}(c)$，收集所有满足 $d_{\min}(c) \ge 0.85 \times d_{\max}$ 的**高区分度候选池**（若仅 1 个满足则直接选中，否则在候选池中均匀随机抽取一个）。
     - *效果示例*：若第 1 组随机到 `red`（红），第 2 组调用随机颜色时，`orange` / `magenta` 因与 `red` 色相差较小被排除出高分池，系统会从 `cyan`、`green`、`blue`、`indigo` 等与红色反差最大的颜色中随机抽取；第 3 组则会自动避开前两色（例如避开红与青，从 `amber`、`purple`、`green` 等剩余反差最大色中随机抽取）。
   - **当分组数超过 10 个（所有预设色均已用过至少一次）时**：
     - 先筛选使用次数最少的颜色集合，再对集合内颜色相对**左右相邻分组颜色**执行同样的 Max-Min 色差随机抽取，保证相邻分组不撞色、低频色优先复出。

### 4.3 重启持久化设计（会话与分组恢复）

在 `localStorage`（或 Tauri 应用数据目录 JSON 文件，推荐沿用现有 `settingsStore` 的本地存储方案，先用 `localStorage` 版本化 Key `mdreader.session.v1`）中防抖保存（如 300ms debounce）以下快照：

```ts
interface PersistedSessionV1 {
  version: 1;
  activeTabKey: string | null; // 对应 normalizedKey
  groups: Array<{
    id: string;
    name: string;
    color: TabGroupColor;
    collapsed: boolean;
    source: "manual" | "auto";
    projectRoot: string | null;
    matchedRuleLabel?: string | null;
  }>;
  tabs: Array<{
    filePath: string;
    normalizedKey: string;
    groupId: string | null;
    customTitle: string | null;
    viewMode: DocumentViewMode;
  }>;
}
```

**恢复流程（应用启动初始化阶段）**：
1. 读取 `PersistedSessionV1`，过滤掉磁盘上已不存在的 `filePath`；
2. 逐个静默加载仍存在的 Markdown 文件（复用 `openFileTab` 核心逻辑，保持原有顺序与 `groupId`、`viewMode`）；
3. 恢复仍包含至少 1 个有效标签的 `groups` 及其 `collapsed` 折叠状态；
4. 若启动时附带命令行参数（例如双击 `.md` 文件打开），在恢复会话后激活该文件标签（若它已在某个折叠组内，自动展开该组）；
5. 未保存的新建文档、Diff 标签、Settings 标签不写入磁盘会话快照。

---

## 5. UI / UX 交互设计

### 5.1 顶部标签栏（`Project/src/components/TabBar.tsx`）

1. **分组渲染结构（参考 Chrome / Edge 标签组视觉，融入 MDReader 主题 Token）**：
   - 将视觉顺序中的连续同组标签包裹在一个 `.mdr-tab-group` 容器内（组内标签按同一 `groupId` 聚拢展示，拖拽入组时自动调整相邻位置）。
   - 分组左侧为一个紧凑的**分组胶囊（Group Pill）**：
     - 展示：色标圆点/色条 + 折叠箭头（`ChevronRight` / `ChevronDown`）+ 分组名称 + 折叠态或始终显示的计数角标（如 `3`）；
     - 组内存在未保存文档且处于折叠态时，胶囊右上角或名称旁显示未保存红点/亮色圆点 `●`；
     - 展开态下，整个分组底部（或顶部）有一条与分组色标一致的 2px 强调色细线贯穿该组所有标签，视觉归属一目了然。
   - **分组胶囊交互**：
     - **单击**：切换折叠 / 展开；
     - **右键**：弹出分组菜单（重命名、色标选择点阵 + **「随机颜色（高区分度）」**按钮、新建标签到此组、展开/折叠全部组、解散分组、关闭整组标签）；
     - **悬停 Tooltip**：显示完整分组名、匹配来源（如 `VS Code Workspace` / `Keil MDK5` / `手动分组`）及绑定的 `projectRoot` 完整路径。
2. **标签展示与右键菜单扩展**：
   - 标签标题展示 `tab.customTitle ?? tab.title`；若设置了自定义别名，悬停 Tooltip 同时提示原文件名与完整路径；支持双击标签标题或通过右键菜单触发行内重命名输入框（`Enter` 保存、`Esc` 取消）。
   - 右键菜单新增：
     - 「重命名标签显示名…」
     - 「恢复默认文件名」（仅在 `customTitle !== null` 时显示）
     - 「添加到新分组…」
     - 「移动到分组 ▶」（二级列表展示现有分组及其色标圆点）
     - 「移出当前分组」（仅在当前标签已归属某分组时显示）
3. **顶部工具栏「一键分组」组合按钮（位于 `mdr-tabbar-actions` 区域）**：
   - 主按钮：图标（如 `FolderKanban` / `Layers`）+ Tooltip `一键按工程目录分组（仅未分组标签）`；点击后执行 `autoGroupTabsByProject("ungrouped-only")`，并在状态栏或轻量 Toast 给出结果反馈（例如：`已将 5 个文档归入 2 个工程组` 或 `当前没有需要分组的未分组文档`）。
   - 紧邻的小下拉箭头按钮（`ChevronDown`）：展开菜单提供：
     - `仅对未分组标签一键分组`
     - `重置并重新按工程分组`（全量重排）
     - `新建空分组…` / `将当前标签新建分组`
     - `全部展开分组` / `全部折叠分组`
     - `解散所有分组`
     - `管理工程识别规则…`（直达设置页对应区块）
4. **拖拽交互**：
   - 支持 HTML5 Drag & Drop（或 Pointer Drag）实现：
     - 拖动单个标签到另一个分组的胶囊或组内区域 → 移入该分组并排序；
     - 拖动单个标签到分组外空白/未分组区域 → 移出分组；
     - 拖动分组胶囊本身 → 整组左右调整位置。

### 5.2 左侧资源管理器「已打开文档」同步视图（`Project/src/features/explorer/ExplorerPanel.tsx`）

- 现有的「已打开文档」折叠区块中，改为与 `TabBar` 共享 `useTabStore` 的 `groups` 和 `tabs`：
  - **已分组标签**：以带色标小圆点与折叠箭头的分组头展示，点击分组头同样调用 `toggleGroupCollapsed(groupId)`，与顶部标签栏实时同步；组内缩进展示对应文档列表（同步显示 `customTitle ?? title`、未保存标记 `●` 与关闭按钮 `×`）。
  - **未分组标签**：直接平铺展示在分组区块下方（或上方），同样同步显示自定义标签名称。
  - 在「已打开文档」区块标题栏右侧可附带一个迷你「一键分组」与「全部折叠/展开」快捷图标，方便用户在侧边栏直接整理大量文档。

### 5.3 设置页规则配置（`Project/src/components/SettingsView.tsx`）

- 新增「标签页分组与工程识别」设置卡片：
  - 开关：「启动时自动恢复上次打开的标签页与分组」（默认开启）；
  - 开关：「点击一键分组时，未命中工程标记的文件按直接父目录兜底归组」（默认开启，方便用户未来可按需调整）；
  - 内置规则一览（按 VS Code / EDA 硬件 / 嵌入式 / 通用软件分组展示，支持单项启停）；
  - 自定义规则表格：支持添加/编辑/删除自定义匹配模式（如 `*.myws`、`project.toml`），并附带一行“测试路径”输入框（可输入本地路径实时验证会命中哪条规则与工程名）。

---

## 6. 后端 Rust IPC 接口设计

在 `Project/src-tauri/src/commands/` 下新增 `project_detect.rs`（并在 `commands/mod.rs`、`lib.rs` 注册）：

### 6.1 请求与响应结构

```rust
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRuleInput {
    pub id: String,
    pub name: String,
    pub pattern: String,      // 例如 "*.code-workspace", "*.PrjPcb", ".git"
    pub target_type: String,  // "file" | "dir" | "any"
    pub priority: u8,         // 1 = workspace, 2 = project, 3 = vcs
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedProjectResult {
    pub file_path: String,
    pub normalized_file_key: String,
    pub project_root: String,           // 原始工程根路径
    pub normalized_project_key: String, // 规范化小写唯一键
    pub project_name: String,           // 推导出的工程展示名
    pub rule_id: String,                // 命中的规则 ID，兜底为 "fallback-parent-dir"
    pub rule_label: String,             // 规则说明，如 "Altium Designer" / "Keil MDK5" / "直接父目录"
    pub matched_marker: Option<String>, // 实际命中的文件名/目录名
    pub is_fallback: bool,
}
```

### 6.2 暴露命令

- `detect_projects_for_files(file_paths: Vec<String>, rules: Vec<ProjectRuleInput>, fallback_to_parent: bool) -> Result<Vec<DetectedProjectResult>, String>`
  - 内部对同一批次文件做**目录扫描缓存**（`HashMap<PathBuf, Vec<(String, bool)>>`），即使同时打开同一工程下的 50 个 Markdown 文件，每个目录也只读取一次磁盘，保证一键分组瞬时完成。
  - 前端在 `Project/src/core/platform/ipc.ts` 封装对应的 `detectProjectsForFiles(...)` 方法。

---

## 7. 涉及文件与分阶段实施计划

> 按 [AGENTS.md](../AGENTS.md) 规则，每个阶段开始修改文件前均需先向用户确认具体文件清单，完成后同步更新 `Operation.md`、`README.md` 与 `AGENTS.md`。

### 阶段一：Rust 工程识别引擎与单元测试
- **涉及文件**：
  - 新增 `Project/src-tauri/src/commands/project_detect.rs`
  - 修改 `Project/src-tauri/src/commands/mod.rs`、`Project/src-tauri/src/lib.rs`
  - 修改 `Project/src/core/platform/ipc.ts`
- **交付内容**：
  - 实现向上遍历、P1/P2/P3 分层优先级、目录扫描缓存、Windows 大小写不敏感匹配与直接父目录兜底；
  - 编写完整 Rust 单元测试覆盖：VS Code `.code-workspace`、Altium `.DsnWrk`/`.PrjPcb`（嵌套优先级验证）、Keil `.uvmpw`/`.uvprojx`、IAR `.eww`/`.ewp`、STM32CubeIDE `.ioc`、Git `.git`、自定义规则覆盖以及无标记文件父目录兜底。

### 阶段二：分组状态模型、高区分度随机选色、自定义标签名与会话持久化
- **涉及文件**：
  - 新增 `Project/src/core/tabs/projectRules.ts`（内置工程识别规则定义）
  - 新增 `Project/src/core/tabs/groupColorAllocator.ts`（高区分度双主题色板、OKLab Max-Min 感知色差随机选色算法）
  - 修改 `Project/src/stores/tabStore.ts`
  - 修改 `Project/src/stores/settingsStore.ts`
  - 修改 `Project/src/app/WorkbenchShell.tsx`（启动恢复会话、关闭整组未保存确认、快捷键兼容）
- **交付内容**：
  - 实现 `TabGroup` 全部 CRUD、高区分度随机选色（含单测验证连续分配色差与防相近色）、单标签 `customTitle` 别名读写与重置、折叠/展开、一键分组（增量模式 & 重置重分模式）、同名工程组消歧、`localStorage` 防抖持久化与启动恢复。

### 阶段三：顶部标签栏、侧边栏同步与设置页 UI
- **涉及文件**：
  - 修改 `Project/src/components/TabBar.tsx`
  - 修改 `Project/src/features/explorer/ExplorerPanel.tsx`
  - 修改 `Project/src/components/SettingsView.tsx`
  - 修改 `Project/src/styles/workbench.css`
- **交付内容**：
  - 实现顶部标签栏分组胶囊、色标底线、色板选择器与「随机颜色」入口、单标签自定义显示名行内编辑与恢复默认、折叠/展开、右键菜单、拖拽排序/跨组、「一键分组」组合按钮与反馈提示；
  - 实现侧边栏「已打开文档」同步分组视图（含分组色标与自定义标签名同步）；
  - 实现设置页自定义工程识别规则管理与路径测试工具；
  - 兼容内置浅色/暗色主题及外部 `.vsix` 主题配色。

### 阶段四：联调验证与文档收尾
- 执行 `npm run typecheck`、`npm run build`、`cargo test`；
- 端到端手动验收全部场景并记录验收结果。

---

## 8. 验收检查清单

- [ ] **自定义分组基础操作**：右键新建分组、重命名、手动切换 10 种高区分度色标、将标签移入/移出分组、解散分组、关闭整组（含未保存文档弹窗拦截）。
- [ ] **高区分度随机颜色**：连续新建或一键生成多个分组，以及在分组菜单点击「随机颜色」时，新颜色与已有分组颜色视觉反差明显（例如第 1 组随机到红色后，第 2 组不会随机到浅红/橙红等相近色）；超过 10 个分组时相邻分组不撞色。
- [ ] **自定义标签页名称**：右键重命名单个标签显示名（如将两个 `README.md` 分别改为「主控说明」「硬件说明」），顶部标签栏与左侧「已打开文档」同步生效、磁盘真实文件名未被修改、Tooltip 保留原文件名与路径，支持一键恢复默认文件名且重启后保持别名。
- [ ] **折叠与展开联动**：在 `TabBar` 折叠/展开分组时，`ExplorerPanel`「已打开文档」同步折叠/展开；反之亦然。激活折叠组内文档时自动展开该组。
- [ ] **一键分组（增量模式）**：先手动建好一个自定义分组，再打开多个来自 VS Code / Altium / Keil 工程的 Markdown 文件，点击「一键分组」，手动分组保持原样，仅未分组文档按各自工程归组。
- [ ] **一键分组（重置重分）**：通过下拉菜单点击「重置并重新分组」，全部本地 Markdown 标签按工程目录重新聚类。
- [ ] **多工作区优先级**：同时存在上层 `.DsnWrk`（或 `.uvmpw` / `.code-workspace`）和下层 `.PrjPcb`（或 `.uvprojx` / `.git`）时，同一工作区下的不同子工程文档能正确合并为同一工作区组。
- [ ] **无工程标记兜底**：打开桌面或普通文件夹下的多个 Markdown 文档，无工程标记时按直接父目录名称自动归组；未保存的新建文档与设置页标签不被强行归组。
- [ ] **自定义规则生效**：在设置页新增一条自定义后缀规则（如 `*.myprj`），一键分组能正确识别该目录并以此命名分组。
- [ ] **重启持久化**：关闭 MDReader 后重新启动，原有打开的文档、分组、色标与折叠状态完整恢复；外部删除其中某个文件后重启不会报错。
- [ ] **主题适配**：在 WCAG Light、WCAG Dark 及至少一款 `.vsix` 主题下，分组胶囊、色标和文字对比度清晰可读。
