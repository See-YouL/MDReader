# MDReader v1.0.3 仿 VS Code Git 版本管理与 Diff 体验升级计划

> **目标版本**　`v1.0.3`（Git 源代码管理、Diff 视图与提交时间线专项体验升级）
>
> **当前状态**　代码实现、自动化测试与 `v1.0.3` 双格式安装包构建已完成，准备发布 GitHub Release `v1.0.3`
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md) · [MDReader v1.0.1 在线检查更新计划](./06-MDReader-v1.0.1在线检查更新计划.md) · [MDReader v1.0.2 仿 VS Code 一体化顶部栏与文件菜单计划](./07-MDReader-v1.0.2仿VSCode一体化顶部栏与文件菜单计划.md)

---

## 1. 背景与现存弊端诊断

MDReader 在 `v1.0.2` 已具备基础 Git 状态查看、暂存/提交、并排/行内 Diff 以及提交记录列表能力，但对比 VS Code「源代码管理（Source Control）」与文本差异编辑器，当前实现存在 **4 项明显体验弊端**：

| 编号 | 现存弊端现象 | 工程源码根因定位 |
| --- | --- | --- |
| **弊端 1** | **Git 面板交互与 VS Code 割裂，提交按钮强依赖手动暂存**：顶部按钮分散，主按钮显示「`提交 (0 个已暂存)`」且未暂存时直接禁用；无提交下拉组合菜单（提交并推送/同步/Amend 等）；「已暂存 (0)」「更改」「未跟踪」三栏常驻割裂，缺少快速打开原文件、同步更改、全部放弃等 VS Code 标准交互。 | `Project/src/features/git/GitPanel.tsx`（第 212–455 行）将提交按钮硬编码限制为 `(status?.staged.length ?? 0) === 0` 禁用，并将 `staged` / `changes` / `untracked` 拆为三个常驻手风琴区块。 |
| **弊端 2** | **Diff 变更使用细下划线标注而非大片色块阴影，视觉辨识度低**：在并排/行内查看更改时，新增或修改内容主要以底部 2px 下划线标出，整行背景几乎看不出绿色/红色区块阴影，对齐空位为空白，难以像 VS Code 那样一眼扫清大段增删改。 | `@codemirror/merge` 默认 `baseTheme` 对 `.cm-changedText` 使用 `linear-gradient(...) bottom/100% 2px no-repeat` 底部下划线，且 `.cm-changedLine` 默认背景透明度仅 `0.08`、`.cm-mergeSpacer` 无斜线填充；同时 `vscodeThemeAdapter.ts` 尚未映射 VS Code 标准 `diffEditor.*` 颜色 Token。 |
| **弊端 3** | **Diff 最右侧滚动条区域缺少红/绿/黄缩略图指引（Overview Ruler）**：查看长文档变更时，右侧滚动条轨道上没有任何颜色标记，无法快速感知全文有哪些位置发生新增、删除或修改，也无法拖动/点击缩略图直达目标变更块。 | `Project/src/components/GitDiffView.tsx` 仅直接挂载 `<div ref={hostRef} className="mdr-diff-host" />`，未消费 `@codemirror/merge` 的 `Chunk` 元数据绘制右侧 Overview Ruler 导航轨道。 |
| **弊端 4** | **底部提交历史（「时间线」）为静态只读列表，无法展开与查看对应提交文件**：只能看到提交标题与哈希，无法点击展开某次提交修改了哪些文件，也无法点击历史记录中的文件查看该次提交的 Diff 或快照内容。 | `Project/src-tauri/src/git/mod.rs` 仅提供扁平的 `git_get_log`（未返回 ref 徽标、无 `git_get_commit_files` 与 `git_get_commit_file_diff` 命令）；`GitPanel.tsx`（第 474–487 行）直接渲染无交互 `div.mdr-git-log-row`。 |

本次 `v1.0.3` 迭代将围绕以上 **4 项弊端** 对标 VS Code 源代码管理与文本差异编辑器进行全面修复与重构，并完成 `v1.0.3` Windows EXE/MSI 双格式安装包发布。

---

## 2. 核心设计方案

### 2.1 弊端 1 修复：仿 VS Code 源代码管理面板与统一「提交」分割按钮

完全参照 VS Code 左侧「源代码管理」面板的信息架构与操作流进行重构：

```text
┌────────────────────────────────────────────────┐
│ 源代码管理                                 [⋯] │
├────────────────────────────────────────────────┤
│ ⌄ 存储库                                       │
│   [📁] MDReader          [⎇ main*] [↻] [⋯]    │
├────────────────────────────────────────────────┤
│ ⌄ 更改                          [✓] [↻] [⋯]   │
│ ┌────────────────────────────────────────────┐ │
│ │ 消息 (Ctrl+Enter 在“main”提交)              │ │
│ └────────────────────────────────────────────┘ │
│ ┌───────────────────────────────────────┬────┐ │
│ │             ✓  提交                   │ ⌄  │ │  ← 统一主操作分割按钮
│ └───────────────────────────────────────┴────┘ │
│ ⌄ 暂存的更改                              (1)  │  ← 仅当 staged.length > 0 时显示
│   [M↓] README.md               [📄] [-]   M    │
│ ⌄ 更改                                    (3)  │  ← 合并工作区修改 + 未跟踪文件
│   [M↓] AGENTS.md          [📄] [↩] [+]    M    │
│   [M↓] Operation.md       [📄] [↩] [+]    M    │
│   [M↓] 09-MDReader...     [📄] [↩] [+]    U    │
├────────────────────────────────────────────────┤
│ ⌄ 时间线            [⎇ 自动] [↓] [↓] [↑] [↻]  │
│ ● 插件市场计划 T5A         (◉ main) (☁)       │  ← 点击展开变更文件列表
│ │  [M↓] AGENTS.md                         M    │
│ │  [M↓] Operation.md                      M    │
│ │  [M↓] [BIG]-08-MDReader...              A    │
│ ● feat: 实现仿 VS Code 顶部栏...  T5A          │
│ ● test: 验证更新卡片回退行为...   T5A          │
└────────────────────────────────────────────────┘
```

#### A. 统一「提交」分割按钮（Split Button）与智能提交策略

完全对标 VS Code 主按钮动态状态机与下拉菜单：

1. **主按钮默认形态与动态切换**：
   - **当存在未提交变更（`staged + changes + untracked > 0`）或已输入提交说明时**：
     - 主按钮统一显示 **`✓ 提交`**（不显示冗长的 `(0 个已暂存)` 计数，右侧带分隔线与下拉箭头 `| ⌄`）。
     - 若用户设置了默认提交后动作（如上次选择「提交并推送」或设置偏好），可保持「提交」为主操作，下拉菜单随时切换单次动作。
   - **当工作区完全干净（无任何暂存/更改/未跟踪文件）且当前分支与远端有差异时**（与 VS Code 一致）：
     - 若分支无上游跟踪分支（未发布）：主按钮切换为 **`☁ 发布分支`**（执行 `git push -u origin <branch>`）。
     - 若领先/落后远端（`ahead > 0 || behind > 0`）：主按钮切换为 **`⇅ 同步更改 (↓behind ↑ahead)`**（先 `pull --rebase` 或 `pull` 再 `push`），用户仍可通过右侧下拉 `⌄` 手动执行「拉取」「推送」「获取 (Fetch)」「提交 (Amend)」。
     - 若与远端完全同步且无变更：主按钮保持 **`✓ 提交`**（禁用态，悬停提示「当前无待提交的更改」）。
2. **VS Code 智能提交逻辑（Smart Commit）**：
   - **场景 1（已有暂存更改，`staged.length > 0`）**：点击「提交」或按 `Ctrl+Enter`，仅提交已暂存的变更。
   - **场景 2（无暂存更改，但工作区/未跟踪存在更改，`staged.length === 0 && (changes + untracked > 0)`）**：
     - 不再禁用提交按钮！点击「提交」或按 `Ctrl+Enter` 时，参照 VS Code `git.enableSmartCommit` 行为：
       - 若未填写提交说明，聚焦输入框并给出温和行内提示（`请输入提交消息以在“<branch>”上提交`）。
       - 若已填写提交说明，首次弹出轻量确认弹窗（提供「总是自动暂存所有更改并直接提交」复选框，持久化至 `settingsStore`，默认也可在设置中随时切换），确认后自动执行 `git add -A` 并 `git commit -m <msg>`，一步完成提交。
3. **右侧下拉箭头 `⌄` 完整动作菜单**：
   - `提交`（`Ctrl+Enter`）
   - `提交并推送`（提交成功后自动执行 `git push`）
   - `提交并同步`（提交成功后自动执行先 `pull` 再 `push`）
   - *(分割线)*
   - `提交（暂存全部）`（无论当前是否已有暂存，先 `git add -A` 再提交）
   - `提交（修改上次提交 / Amend）`（若输入框为空自动回填上次提交说明，执行 `git commit --amend`）
   - *(分割线)*
   - `撤销上次提交 (Soft Reset HEAD~1)`（仅在当前分支存在提交时可用，安全保留更改至暂存区）

#### B. 变更列表与顶部工具栏对齐 VS Code

1. **「存储库」紧凑摘要条**：
   - 显示当前仓库文件夹名、当前分支切换器（带 `*` 脏状态标识与 `↓behind ↑ahead` 指示，支持点击切换或新建本地分支）、一键同步按钮（`sync`）及「更多操作 `...`」菜单（拉取 Pull、推送 Push、获取 Fetch、新建分支、刷新状态）。
2. **变更列表结构精简**：
   - 合并原「更改」与「未跟踪」为单一 **`更改 (N)`** 分组（未跟踪文件以绿色 **`U`** 标记与工作区修改 **`M` / `D`** 同组排列，与 VS Code 图 2 完全一致）。
   - **`暂存的更改 (N)`** 分组仅在 `staged.length > 0` 时动态显示，消除空分组占空间问题；组头提供「全部取消暂存 (`-`)」。
   - **`更改 (N)`** 组头提供「全部放弃更改 (`↩`，带二次确认弹窗)」与「全部暂存 (`+`)」。
3. **文件行悬浮快捷操作（与 VS Code 图 2 一致）**：
   - 每一行默认显示文件类型图标 + 文件名 + 相对目录灰字 + 右侧状态码（`M` 黄色 / `U`、`A` 绿色 / `D` 红色 / `R` 蓝色）；
   - 鼠标悬停时显示行内操作图标：
     - **打开文件**（`<FileText />`）：直接在主标签栏打开该工作区文件进行阅读/编辑（不触发 Diff）；
     - **放弃更改**（`<Undo2 />`）：未暂存行支持放弃修改或移入回收站（复用 `ConfirmDialog`）；
     - **暂存 (`+`) / 取消暂存 (`-`)**：单文件快速暂存/取消暂存。
   - 点击文件行主体：打开对应的 Diff 标签页。

---

### 2.2 弊端 2 修复：VS Code 风格整块阴影 Diff 标注与主题融合

彻底告别 `@codemirror/merge` 默认的底部细下划线，实现与 VS Code 文本差异编辑器（图 3）一致的整块阴影视觉体验：

#### A. 主题 Token 映射扩展（内置主题 + 第三方 `.vsix` 自动适配）

在 `Project/src/core/theme/builtins/wcag-dark.json`、`wcag-light.json`、`Project/src/core/theme/vscodeThemeAdapter.ts` 与 `Project/src/styles/tokens.css` 中新增以下 VS Code 标准 Diff 颜色 Token 与 CSS 变量：

| CSS 变量 | VS Code 主题 Color Key 映射链 | WCAG Dark 默认值 | WCAG Light 默认值 |
| --- | --- | --- | --- |
| `--mdr-diff-inserted-line-bg` | `diffEditor.insertedLineBackground` → `diffEditor.insertedTextBackground` | `rgba(46, 160, 67, 0.22)` | `rgba(46, 160, 67, 0.16)` |
| `--mdr-diff-inserted-text-bg` | `diffEditor.insertedTextBackground` | `rgba(46, 160, 67, 0.42)` | `rgba(46, 160, 67, 0.34)` |
| `--mdr-diff-removed-line-bg` | `diffEditor.removedLineBackground` → `diffEditor.removedTextBackground` | `rgba(248, 81, 73, 0.22)` | `rgba(248, 81, 73, 0.16)` |
| `--mdr-diff-removed-text-bg` | `diffEditor.removedTextBackground` | `rgba(248, 81, 73, 0.42)` | `rgba(248, 81, 73, 0.32)` |
| `--mdr-diff-diagonal-fill` | `diffEditor.diagonalFill` | `rgba(204, 204, 204, 0.16)` | `rgba(34, 34, 34, 0.12)` |
| `--mdr-diff-gutter-inserted-bg` | `diffEditorGutter.insertedLineBackground` | `rgba(46, 160, 67, 0.30)` | `rgba(46, 160, 67, 0.24)` |
| `--mdr-diff-gutter-removed-bg` | `diffEditorGutter.removedLineBackground` | `rgba(248, 81, 73, 0.30)` | `rgba(248, 81, 73, 0.24)` |
| `--mdr-diff-overview-added` | `diffEditorOverview.insertedForeground` → `editorOverviewRuler.addedForeground` | `#3fb950` | `#2da44e` |
| `--mdr-diff-overview-deleted` | `diffEditorOverview.removedForeground` → `editorOverviewRuler.deletedForeground` | `#f85149` | `#cf222e` |
| `--mdr-diff-overview-modified` | `editorOverviewRuler.modifiedForeground` → `gitDecoration.modifiedResourceForeground` | `#d29922` | `#bf8700` |

> **关键透明度归一化处理**：部分第三方 `.vsix` 主题可能未在 `diffEditor.*` 中提供 alpha 通道或仅提供不透明色值；在 `vscodeThemeAdapter.ts` 中对 Diff 行背景色做安全回退与透明度保护，确保文字对比度在任意深浅主题下均清晰可读。

#### B. CodeMirror Merge 样式全面覆写（取代下划线）

在 `GitDiffView.tsx` 注入专用 `diffVisualTheme`（`EditorView.theme(...)` 高优先级扩展，压过 `@codemirror/merge` 的 `baseTheme`）并在 `workbench.css` 配合样式：

1. **彻底移除下划线**：
   - 覆写 `.cm-merge-a .cm-changedText`、`.cm-merge-b .cm-changedText`、`.cm-deletedChunk .cm-deletedText`：
     - 清除 `background: linear-gradient(...) bottom/100% 2px no-repeat`；
     - 改为纯色半透明块级背景（新增词 `--mdr-diff-inserted-text-bg`，删除词 `--mdr-diff-removed-text-bg`，配 `border-radius: 2px`）。
2. **整行大片色带阴影**：
   - `.cm-merge-b .cm-changedLine`、`.cm-inlineChangedLine`：整行填充 `--mdr-diff-inserted-line-bg`（右侧/新增大片绿色阴影）；
   - `.cm-merge-a .cm-changedLine`、`.cm-deletedChunk`：整行填充 `--mdr-diff-removed-line-bg`（左侧/删除大片红色阴影）；
   - `.cm-deletedChunk` 取消生硬边框，采用与右侧完全一致的行高、字号与等宽排版。
3. **对齐空位斜线填充（Diagonal Hatch，对标图 3 左侧斜纹块）**：
   - 对 `.cm-mergeSpacer` 应用 CSS 斜纹阴影：
     ```css
     background-image: repeating-linear-gradient(
       -45deg,
       var(--mdr-diff-diagonal-fill) 0px,
       var(--mdr-diff-diagonal-fill) 1px,
       transparent 1px,
       transparent 7px
     );
     ```
4. **行号槽 `+` / `-` 标识与差异色槽**：
   - 定制行号旁变更标记槽（或覆写 `.cm-changeGutter` / 自定义 `gutter` 扩展），在新增行显示绿色 `+` 与 `--mdr-diff-gutter-inserted-bg`，删除行显示红色 `-` 与 `--mdr-diff-gutter-removed-bg`（与图 3 的 `14+`、`15+` 视觉风格一致）。
5. **Diff 工具栏增强（对标 VS Code 图 3 顶部）**：
   - 新增 **上一处变更 (`↑`) / 下一处变更 (`↓`)** 跳转按钮（调用 `@codemirror/merge` 的 `goToPreviousChunk` / `goToNextChunk` 并显示当前变更序号如 `1 / 4`）；
   - 新增 **折叠/展开未变更行** 开关（驱动 `@codemirror/merge` 内置的 `collapseUnchanged: { margin: 3, minSize: 4 }`，点击折叠条即可展开隐藏上下文，样式汉化为「展开 N 个隐藏的行」）；
   - 保留 **并排对比 / 行内对比** 切换与 **打开原文件** 按钮（当查看历史提交中已删除文件时自动禁用或提示文件已不存在）。

---

### 2.3 弊端 3 修复：Diff 最右侧红/绿/黄变更缩略图导航条（Overview Ruler）

对应您图 4 中红框标注的最右侧区域，新增独立组件 **`Project/src/components/DiffOverviewRuler.tsx`**，挂载在 `GitDiffView` 的内容区最右侧（固定宽度 `14px`–`16px`，紧贴编辑器右边缘，与垂直滚动条一体化融合）：

#### A. 变更块分类与三色映射算法

新增纯逻辑模块 `Project/src/core/git/diffOverview.ts`（便于脱离 DOM 编写 Node 单元测试）：

1. 读取 `@codemirror/merge` 计算出的 `chunks: readonly Chunk[]`（并排模式取 `mergeView.chunks`，行内模式通过 `getChunks(unifiedView.state)?.chunks` 获取）。
2. 将每个 `Chunk` 分类为三种语义颜色：
   - **绿色（`added`）**：纯新增块 — `chunk.fromA === chunk.toA && chunk.fromB < chunk.toB`，渲染 `--mdr-diff-overview-added`；
   - **红色（`deleted`）**：纯删除块 — `chunk.fromA < chunk.toA && chunk.fromB === chunk.toB`，渲染 `--mdr-diff-overview-deleted`；
   - **黄色（`modified`）**：修改块（同一处既有旧内容删除又有新内容替换）— `chunk.fromA < chunk.toA && chunk.fromB < chunk.toB`，渲染 `--mdr-diff-overview-modified`。
3. **精准垂直坐标映射（支持自动换行与折叠未变更行）**：
   - 优先使用 CodeMirror `EditorView.lineBlockAt(pos)` 获取每个 Chunk 相对文档总高度 `contentHeight` 的真实像素比例 `topRatio = blockTop / totalHeight`、`heightRatio = blockHeight / totalHeight`（若某侧为空，如纯删除块在 B 侧，则取其在对齐位置处的锚点坐标，并保证最小可见高度 `>= 3px`）；
   - 当窗口大小变化（`ResizeObserver`）、展开隐藏行、或切换并排/行内模式时，通过 `requestAnimationFrame` 自动重算标记位置。

#### B. 进度拖动与视口滑块交互

```text
┌─────────────────────────────────────────────┬──┐
│                                             │  │
│  Diff 主内容区（并排或行内）                  │██│ ← 视口滑块框（半透明前景）
│                                             │🟩│ ← 绿色：新增块
│                                             │🟨│ ← 黄色：修改块
│                                             │  │
│                                             │🟥│ ← 红色：删除块
│                                             │  │
└─────────────────────────────────────────────┴──┘
```

1. **实时视口同步**：监听主滚动容器的 `scroll` 事件，动态更新 Overview Ruler 上的半透明视口滑块位置与高度（`viewportTop` / `viewportHeight`），拖动内容时色块与滑块同步联动。
2. **点击跳转 + 指针拖拽（Pointer Capture）**：
   - 在 Overview Ruler 轨道上 **按下或拖动鼠标** 时，即时按鼠标 Y 坐标比例计算目标 `scrollTop` 并同步滚动 Diff 容器（并排模式因 `.cm-mergeView` 外层统一滚动，左右两侧天然保持行对齐同步滚动）；
   - 点击任意红/绿/黄标记块时，平滑滚动使该变更块居中显示，同时可触发轻微高亮脉冲反馈。
3. **悬停提示（Tooltip）**：
   - 鼠标移至任意色块上时显示简洁提示（例如：`新增 · 第 14–24 行`、`修改 · 第 40–45 行`、`删除 · 第 88–92 行`）。
4. **滚动条整洁融合**：
   - 将原 Diff 主滚动容器滚动条收窄或隐藏原生宽轨道，由最右侧一体化的 `DiffOverviewRuler` 同时承担「滚动条滑块 + 红/绿/黄缩略图指引」职责，视觉完全贴合 VS Code 图 4 红框效果。

---

### 2.4 弊端 4 修复：可展开交互式「时间线」与历史提交文件 Diff 查看

参照 VS Code 图 2 与图 5，将原静态「提交历史」全面升级为可交互、可展开的 **「时间线（Timeline / Graph）」**：

#### A. 后端 Rust 命令扩展（`Project/src-tauri/src/git/mod.rs`）

1. **升级 `GitCommitLogItem` 与 `git_get_log`**：
   - 在现有字段（`hash`, `shortHash`, `author`, `relativeTime`, `subject`）基础上补充：
     - `parents: Vec<String>`（父提交哈希列表，便于识别首次根提交与合并提交）
     - `refs: Vec<GitRefBadge>`（解析 `%D` 装饰信息，拆分为 `head`、`localBranch`、`remoteBranch`、`tag` 类型，用于渲染图 2/5 中的 `(◉ main)` 与 `(☁)` 远端同步标记）
     - `isHead: bool`（标识当前 `HEAD` 所在提交，渲染空心蓝圆圈节点）
     - `timestamp: i64`（Unix 时间戳，便于悬浮展示精确提交日期时间）
   - 支持分页参数 `skip: Option<usize>` 与 `limit: Option<usize>`，默认加载 30 条并支持「加载更多提交」。
2. **新增 `git_get_commit_files(repo_root: String, commit_hash: String) -> Result<Vec<GitCommitFileItem>, String>`**：
   - 执行 `git diff-tree --no-commit-id --name-status -r -M --root <commit_hash>`（`--root` 确保仓库第 1 次初始提交也能正常列出所有 `A` 新增文件；`-M` 识别重命名 `R`）。
   - 解析每行输出返回 `GitCommitFileItem { path, originalPath, statusCode }`：
     - `A`（Added，绿色）、`M`（Modified，黄色）、`D`（Deleted，红色）、`R`（Renamed，蓝色，保留 `originalPath`）。
   - 对 `commit_hash` 做合法十六进制/ref 字符校验，拒绝以 `-` 开头的参数注入。
3. **新增 `git_get_commit_file_diff(repo_root, commit_hash, relative_path, original_path) -> Result<GitDiffContents, String>`**：
   - 通过 `git rev-parse --verify <commit_hash>^` 判断是否存在父提交：
     - 若存在父提交：左侧读取 `<commit_hash>^:<old_or_current_path>`（文件在本次提交为 `A` 新增时左侧为空字符串）；
     - 若为首个根提交（无父提交）：左侧为空字符串 `""`。
   - 右侧读取 `<commit_hash>:<relative_path>`（文件在本次提交为 `D` 删除时右侧为空字符串）。
   - 自动检测二进制内容（含 `\0` 字节或超大文件阈值），返回友好提示而非乱码。
   - 标签文案清晰标明对比版本：
     - `originalLabel`: `<parentShortHash>（父提交）` 或 `空文件（新增）`
     - `modifiedLabel`: `<commitShortHash>（<subject 截断>）` 或 `已删除`
4. **新增辅助命令（配合弊端 1 完整闭环）**：
   - `git_fetch(repo_root)`：执行 `git fetch --prune`
   - `git_sync(repo_root)`：依次执行拉取与推送（若当前分支无上游则自动执行 `git push -u origin <branch>`）
   - `git_commit_amend(repo_root, message)`：执行 `git commit --amend -m <msg>`
   - `git_undo_last_commit(repo_root)`：执行 `git reset --soft HEAD~1`（首次提交安全报错提示）
   - `git_discard_all(repo_root)`：放弃全部已跟踪工作区修改并将未跟踪文件安全移入系统回收站（复用 `trash::delete`）

#### B. 前端时间线树形展开与文件 Diff 打开（`GitPanel.tsx` / `gitStore.ts` / `tabStore.ts`）

1. **VS Code 风格时间线视觉布局（对标图 2 & 图 5）**：
   - 时间线区头提供快捷操作：拉取（Pull）、获取（Fetch）、推送（Push）、刷新（Refresh）。
   - 每条提交行左侧绘制连续的 **垂直轨道线 + 提交节点**（`HEAD` 为空心圆 `○`，其余提交为实心圆 `●`），中间单行紧凑显示 **提交标题 + 作者名**，右侧展示 **分支胶囊徽标**（如 `◉ main`）与 **远端同步云图标**（当该提交与 `origin/<branch>` 重合时显示紫色/主题色云朵徽标）。
2. **点击提交行展开/折叠变更文件**：
   - 在 `gitStore` 中维护：
     - `expandedCommitHashes: Record<string, boolean>`
     - `commitFilesCache: Record<string, GitCommitFileItem[]>`
     - `loadingCommitHash: Record<string, boolean>`
   - 点击任意提交行即可切换展开/折叠（支持同时展开多条或手风琴展开）；首次展开时懒加载调用 `gitGetCommitFiles` 并缓存，刷新仓库状态时自动清理失效缓存；
   - 展开后在提交下方以缩进竖线展示该次提交修改的所有文件（文件名、图标、相对路径提示、右侧 `M` / `A` / `D` / `R` 彩色状态码），与图 5 完全一致；
   - 提交行悬停时右侧可提供快捷操作（如「复制完整 Commit Hash」）。
3. **点击展开的文件查看历史提交 Diff**：
   - 扩展 `DiffTabData`（`Project/src/stores/tabStore.ts`）新增可选字段：
     - `mode: "working" | "staged" | "commit"`
     - `commitHash?: string`
     - `commitShortHash?: string`
     - `statusCode?: string`
     - `originalPath?: string | null`
   - `openDiffTab` 生成唯一 `diffKey` 时纳入 `commitHash`（`diff:${repoRoot}:${relativePath}:commit:${commitHash}`），使工作区 Diff 与不同历史提交的同文件 Diff 可同时在多个标签页中并存对照！
   - 标签标题清晰区分：`AGENTS.md (5e04b5c)`；
   - 点击时间线中任意文件行 → 调用 `openCommitFileDiff(commit, file)` → 直接打开 `GitDiffView` 展示该次提交的整块阴影 Diff 与右侧红/绿/黄缩略图；
   - 在历史文件行上悬浮也可提供「打开当前工作区文件」快捷图标（对未删除文件有效）。

---

## 3. 技术实现架构与改动清单

```mermaid
flowchart TB
    subgraph Left["左侧源代码管理面板 (GitPanel.tsx)"]
        REPO["存储库与分支条<br/>分支切换 / 新建 / 同步 / 刷新"]
        COMMIT["统一「提交」分割按钮<br/>主按钮动态态 + 下拉菜单 + 智能提交"]
        CHANGES["变更分组<br/>暂存的更改(按需) + 统一更改(M/D/U)"]
        TIMELINE["交互式时间线 (Timeline)<br/>轨道节点 / 分支云徽标 / 点击展开文件树"]
    end

    subgraph Center["主内容区 Diff 标签页 (GitDiffView.tsx)"]
        TOOLBAR["Diff 工具栏<br/>上/下一处变更 · 折叠未变更行 · 并排/行内 · 打开原文件"]
        CM["CodeMirror 6 MergeView / UnifiedMergeView<br/>整块绿红阴影 · 取消下划线 · 斜线填充 · +/- 行号槽"]
        RULER["DiffOverviewRuler.tsx<br/>最右侧红/绿/黄缩略图 + 视口滑块拖拽"]
    end

    subgraph Backend["Tauri Rust Git 后端 (src-tauri/src/git/mod.rs)"]
        CMD1["增强命令<br/>git_get_status / git_get_log(refs+parents)"]
        CMD2["新增历史命令<br/>git_get_commit_files / git_get_commit_file_diff"]
        CMD3["新增快捷命令<br/>git_fetch / git_sync / git_commit_amend<br/>git_undo_last_commit / git_discard_all"]
    end

    COMMIT -->|"smartCommit / commitAndPush / amend"| STORE["gitStore.ts & settingsStore.ts"]
    CHANGES -->|"openDiff / stage / discard / openFile"| STORE
    TIMELINE -->|"toggleCommitExpand / openCommitFileDiff"| STORE
    STORE -->|"Tauri IPC (ipc.ts)"| Backend
    STORE -->|"openDiffTab(working/staged/commit)"| TAB["tabStore.ts"]
    TAB --> Center
    CM <-->|"Chunk 坐标 & scrollTop 双向同步"| RULER
    THEME["vscodeThemeAdapter.ts<br/>diffEditor.* Tokens"] --> CM
    THEME --> RULER
```

### 3.1 后端改动清单（`Project/src-tauri/`）

| 文件 | 改动内容 |
| --- | --- |
| `Project/src-tauri/src/git/mod.rs` | 扩展 `GitCommitLogItem`（增加 `parents`、`refs`、`isHead`、`timestamp`）与 `git_get_log`（支持 `skip`/`limit` 及 `%D` ref 解析）；新增 `git_get_commit_files`、`git_get_commit_file_diff`、`git_fetch`、`git_sync`、`git_commit_amend`、`git_undo_last_commit`、`git_discard_all`；扩展 `GitStatusResponse` 增加 `hasUpstream` 字段（用于判断「发布分支」vs「同步更改」）；补全对应 Rust 单元测试（覆盖首次根提交、新增/修改/删除/重命名文件 Diff、ref 解析与安全参数校验）。 |
| `Project/src-tauri/src/lib.rs` | 在 `tauri::generate_handler!` 中注册所有新增 Git Tauri IPC 命令。 |

### 3.2 前端改动清单（`Project/src/`）

| 文件 | 改动内容 |
| --- | --- |
| `Project/src/core/platform/ipc.ts` | 同步新增/更新 `GitCommitLogItem`、`GitRefBadge`、`GitCommitFileItem`、`GitStatusResponse` 类型及对应 `invoke` 封装函数。 |
| `Project/src/core/git/diffOverview.ts`（新增） | 纯逻辑模块：将 `@codemirror/merge` `Chunk[]` 分类为 `added`（绿）/ `deleted`（红）/ `modified`（黄），计算比例坐标、合并过密色块及换算点击/拖拽滚动偏移。 |
| `Project/src/core/git/commitActionState.ts`（新增） | 纯逻辑模块：根据 `GitStatusResponse` 与提交说明计算 VS Code 统一提交主按钮的展示形态（`提交` / `发布分支` / `同步更改`）、禁用条件及智能提交判定规则（便于前端单测）。 |
| `Project/src/stores/settingsStore.ts` | 新增 `gitSmartCommit: "ask" | "always"` 持久化配置（默认 `"ask"`，确认弹窗勾选“不再询问”后切换为 `"always"`）。 |
| `Project/src/stores/tabStore.ts` | 扩展 `DiffTabData` 支持 `mode: "working" | "staged" | "commit"`、`commitHash`、`commitShortHash`、`statusCode`、`originalPath`；更新 `openDiffTab` 去重键与标签标题策略。 |
| `Project/src/stores/gitStore.ts` | 新增 `smartCommit`、`commitAndPush`、`commitAndSync`、`commitAmend`、`undoLastCommit`、`fetch`、`sync`、`discardAll`、时间线展开状态与文件列表懒加载缓存 `toggleCommitExpanded`、`openCommitFileDiff`、`loadMoreCommits`。 |
| `Project/src/features/git/GitPanel.tsx` | 全面重构为仿 VS Code 源代码管理面板：存储库摘要条、统一「提交」分割按钮与下拉菜单、智能提交确认弹窗、合并式「更改」+ 按需「暂存的更改」、行内「打开原文件/放弃/暂存」操作、可展开交互式「时间线」（含轨道线、节点圆点、分支/云端徽标与嵌套变更文件列表）。 |
| `Project/src/components/DiffOverviewRuler.tsx`（新增） | Diff 最右侧红/绿/黄变更缩略图导航条与实时视口滑块组件，支持点击直达、Pointer Capture 拖拽平滑滚动与变更悬停提示。 |
| `Project/src/components/GitDiffView.tsx` | 注入高优先级 VS Code 风格阴影主题（取消下划线、整行绿红阴影、词块高亮、斜线对齐空位、`+`/`-` 行号槽）；增加上/下一处变更导航、折叠未变更行开关；挂载右侧 `DiffOverviewRuler` 并实现与 `MergeView` / `unifiedMergeView` 的双向滚动与尺寸同步。 |
| `Project/src/core/theme/builtins/wcag-dark.json` & `wcag-light.json` | 补充标准 `diffEditor.*`、`diffEditorGutter.*`、`diffEditorOverview.*`、`editorOverviewRuler.*` 配色定义。 |
| `Project/src/core/theme/vscodeThemeAdapter.ts` & `Project/src/styles/tokens.css` | 映射 `--mdr-diff-*` 系列 CSS 变量并提供深浅默认回退值，确保内置主题与第三方 `.vsix` 主题一致美观。 |
| `Project/src/styles/workbench.css` | 更新 `.mdr-git-*`（分割按钮、下拉菜单、时间线轨道线、分支胶囊与嵌套文件树）及 `.mdr-diff-*`（阴影色带、斜线空位、隐藏原生宽滚动条、右侧 Overview Ruler 轨道与滑块）样式。 |
| `Project/tests/git.test.mjs`（新增） | 前端单元测试：覆盖 `commitActionState`（智能提交/同步/发布分支状态机）与 `diffOverview`（红/绿/黄 Chunk 分类、坐标归一化与拖拽偏移计算）。 |

---

## 4. 分阶段实施路线

### 阶段 1：后端 Git 能力补齐与 Rust 单元测试
1. 扩展 `Project/src-tauri/src/git/mod.rs`（`git_get_log` 升级 + `git_get_commit_files` + `git_get_commit_file_diff` + `git_fetch` / `git_sync` / `git_commit_amend` / `git_undo_last_commit` / `git_discard_all` + `hasUpstream`）。
2. 在 `Project/src-tauri/src/lib.rs` 注册新命令并在 `Project/src/core/platform/ipc.ts` 补齐 TypeScript 桥接。
3. 运行 `cargo test --locked` 验证全部后端单测通过。

### 阶段 2：Diff 阴影视觉重构与最右侧红/绿/黄缩略图导航（弊端 2 & 弊端 3）
1. 扩展 `wcag-dark.json`、`wcag-light.json`、`vscodeThemeAdapter.ts`、`tokens.css` 映射 `diffEditor.*` Token。
2. 编写 `Project/src/core/git/diffOverview.ts` 与 `Project/src/components/DiffOverviewRuler.tsx`。
3. 重构 `Project/src/components/GitDiffView.tsx` 与 `workbench.css`：取消下划线、应用大片绿/红阴影与斜线空位、`+`/`-` 行号槽、折叠未变更行、上/下一处变更跳转，并联调右侧缩略图双向滚动与拖拽定位。

### 阶段 3：仿 VS Code 源代码管理面板与可展开时间线（弊端 1 & 弊端 4）
1. 编写 `Project/src/core/git/commitActionState.ts`，扩展 `settingsStore.ts`、`tabStore.ts`、`gitStore.ts`。
2. 重构 `Project/src/features/git/GitPanel.tsx`：统一「提交」分割按钮、下拉提交动作菜单、智能提交弹窗、合并式「更改」列表、悬浮「打开文件」动作，以及可点击展开并查看历史文件 Diff 的交互式「时间线」。
3. 编写 `Project/tests/git.test.mjs` 完成核心前端逻辑测试。

### 阶段 4：`v1.0.3` 升版、全量校验与双格式安装包发布
1. 统一升版至 `1.0.3`（`Project/package.json`、`Project/package-lock.json`、`Project/src-tauri/tauri.conf.json`、`Project/src-tauri/Cargo.toml`、`Project/src-tauri/Cargo.lock`），保持 `productName`、`identifier`、`installMode` 与 MSI `UpgradeCode` 不变，确保 `v1.0.2 → v1.0.3` 同格式平滑覆盖升级。
2. 依次执行校验与打包命令（在 `Project/`）：
   - `npm run typecheck`
   - `npm run build`
   - `node --test tests/updates.test.mjs tests/titlebar.test.mjs tests/git.test.mjs`
   - `cargo test --locked`（在 `Project/src-tauri/`）
   - `npm run tauri build`（产物：`MDReader_1.0.3_x64-setup.exe` 与 `MDReader_1.0.3_x64_zh-CN.msi`）
3. 同步更新 [README.md](../README.md) 下载版本说明、[AGENTS.md](../AGENTS.md) 工程目录结构与 [Operation.md](../Operation.md) 顶部操作日志，并发布 GitHub Release `v1.0.3`。

---

## 5. 验收清单

- [ ] **统一「提交」分割按钮与 VS Code 一致体验（弊端 1）**：
  - 仅保留统一 `✓ 提交 | ⌄` 分割按钮；工作区有更改但 0 已暂存时按钮不再被禁用，支持一键智能提交（含确认/自动暂存偏好）；
  - 下拉菜单完整支持「提交」「提交并推送」「提交并同步」「暂存全部并提交」「修改上次提交 (Amend)」「撤销上次提交」；
  - 工作区干净且领先/落后远端时，主按钮自动切换为「同步更改」或「发布分支」；
  - 「更改」与「未跟踪」统一合并展示，「暂存的更改」仅在非空时出现，单文件支持悬浮「打开原文件 / 放弃更改 / 暂存或取消暂存」。
- [ ] **Diff 整块阴影标注替代下划线（弊端 2）**：
  - 并排对比与行内对比中均无下划线残留；新增内容呈现大片绿色半透明行阴影 + 更深绿色词块高亮，删除内容呈现大片红色半透明行阴影 + 更深红色词块高亮，空位对齐区域呈现斜线阴影填充，行号侧具备 `+`/`-` 标识；
  - 在 `WCAG Dark`、`WCAG Light` 与至少 1 款第三方 `.vsix` 主题下均保持清晰可读；
  - 支持「上一处/下一处变更」跳转与「折叠/展开未变更行」。
- [ ] **最右侧红/绿/黄缩略图指引（弊端 3）**：
  - Diff 编辑器最右侧清晰呈现按全文比例分布的绿色（新增）、红色（删除）、黄色（修改）缩略图色块及实时视口滑块；
  - 点击任意位置或拖动滑块可即时平滑滚动定位到对应变更处，并排与行内模式均准确联动，长文档与窗口缩放后无错位。
- [ ] **交互式时间线展开与历史文件查看（弊端 4）**：
  - 时间线以提交轨道线、节点圆点与分支/云端徽标展示提交记录；
  - 点击任意提交可展开/折叠该次提交涉及的全部变更文件（含 `A`/`M`/`D`/`R` 标记），首次根提交与含中文路径/重命名文件的提交均正常展开；
  - 点击任意展开的文件可打开该次提交的历史 Diff 标签页，并与工作区 Diff 共存互不覆盖。
- [x] **自动化测试与 `v1.0.3` 构建发布**：
  - `npm run typecheck`、`npm run build`、前端 11 项单元测试（`updates.test.mjs` + `titlebar.test.mjs` + `git.test.mjs`）与 Rust 28 项单元测试全部通过，成功产出 `MDReader_1.0.3_x64-setup.exe`（7.02 MiB）与 `MDReader_1.0.3_x64_zh-CN.msi`（8.75 MiB），并已完成 `README.md`、`AGENTS.md` 与 `Operation.md` 同步。

### 2026-12-17 构建与验收记录

- `cargo test --locked`（28/28 通过）、`npm run typecheck`、`node --test tests/updates.test.mjs tests/titlebar.test.mjs tests/git.test.mjs`（11/11 通过）、`npm run build` 与 `npm run tauri build` 全部通过。
- 构建产物：`Project/src-tauri/target/release/bundle/nsis/MDReader_1.0.3_x64-setup.exe`（7.02 MiB）与 `Project/src-tauri/target/release/bundle/msi/MDReader_1.0.3_x64_zh-CN.msi`（8.75 MiB）。
- 上述未勾选项需在 Windows 桌面实际运行 `v1.0.3` 安装包进行交互与视觉人工复测，确认后即可发布 GitHub Release `v1.0.3`。
