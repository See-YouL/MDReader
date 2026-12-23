# MDReader v1.1.3 单工作区目录一键折叠计划

目标版本为 **v1.1.3**，当前处于规划阶段。以 [v1.1.2 计划](./12-MDReader-v1.1.2阅读排版与工作台交互升级计划.md) 第 9 节的发布验收和第 5 节的双语更新说明规范作为回归样本。以下路径相对于仓库根目录，前端模块简称相对于 `Project/src/`。

## 1. 需求与现状

资源管理器面板顶部栏已有「全部折叠」按钮，但它一次性清空 `expandedDirs`，会把**所有已挂载工作区**同时折叠。需求参考截图：每个单独工作区（每个根目录及其嵌套子目录）都要有自己的折叠入口，并且支持「一键折叠整棵子树」与「一键展开整棵子树」。

| 现状 | 问题 |
| --- | --- |
| `features/explorer/ExplorerPanel.tsx` 顶部栏 `ChevronsDownUp` 按钮直接 `setState({ expandedDirs: {}, selectedPath: null })` | 只支持全局折叠，无法只处理某一个工作区 |
| `stores/workspaceStore.ts` 仅有 `toggleDirExpanded(dirPath)` | 单目录逐个折叠；深层树需要点击很多次 |
| 根目录行（`mdr-multiroot-header`）只有单击展开/收起切换 | 没有「收起整棵子树」的独立入口 |

## 2. 交互设计

### 2.1 每个工作区的悬浮折叠按钮

- 在多根工作区列表中，每个根目录行（`mdr-multiroot-header`）右侧新增一个悬浮按钮，图标沿用 `lucide-react` 的 `ChevronsDownUp`，与顶部栏保持一致。
- 按钮默认弱化显示，悬停根目录行或键盘聚焦时显现，避免与目录名和右键菜单区争抢视觉权重。
- 点击行为：**只**折叠当前根目录及其所有子孙目录，其他工作区、已打开文档、大纲与当前选中项状态保持不变。
- 按钮仅在根目录行内出现，不参与单击行的「展开/收起」切换，需 `stopPropagation`，避免误触整行切换。
- 根目录已被折叠（或子树已全部收起）时，按钮切换为展开语义（`ChevronsUpDown`），点击后恢复该工作区上一级的展开层级（默认展开一级子目录，不递归展开全部）。

### 2.2 顶部栏按钮语义保留

顶部栏「全部折叠」保持现有行为，用于同时收起所有工作区，文案与图标不变。两个入口的差异需在按钮 `title` 与提示中写清楚：

| 位置 | 按钮 | 作用范围 |
| --- | --- | --- |
| 面板顶部栏 | 全部折叠 | 所有已挂载工作区 |
| 每个根目录行 | 折叠此工作区 / 展开此工作区 | 仅该根目录子树 |

### 2.3 键盘与可访问性

- 根目录行内新增按钮可通过 `Tab` 聚焦，`Enter` / `Space` 触发；焦点环与现有 `mdr-mini-btn` 一致。
- 按钮设置 `aria-label`（含根目录名）与 `aria-expanded`，阅读器能读出该工作区当前折叠状态的切换结果。
- 面板顶部栏的「全部折叠」补充 `aria-label` 与 `title` 的主题弱化说明。
- 折叠后若当前选中路径位于被折叠子树内，保留选中项本身，但滚动位置回到该根目录行，避免视图跳动到面板顶部。

## 3. 实现要点

### 3.1 状态层（`stores/workspaceStore.ts`）

新增两个动作，与现有 `toggleDirExpanded` 并列注册到 `WorkspaceState`：

- `collapseWorkspaceSubtree(rootPath: string)`：把 `rootPath` 本身及其全部前缀匹配的子孙目录在 `expandedDirs` 中置为 `false`（或直接删除键，与现有 `refreshDirectory` 的 `Object.keys(expandedDirs).filter(d => expandedDirs[d])` 语义保持一致，推荐删除键）。
- `expandWorkspaceTopLevel(rootPath: string)`：把根目录本身与（已加载过的）一级子目录置为 `true`；深层目录保持折叠，避免一次展开整个大仓库。

约束：

1. 子树判定必须使用 `normalizeComparePath` 统一大小写与分隔符后再比较前缀，并追加路径分隔符，防止 `D:/Docs` 误匹配 `D:/DocsExtra`。
2. `entriesByDir` 缓存不清空，保证重新展开时无需重复读盘；`selectedPath` 不变。
3. 新增 `<root>/core/layout/treeCollapse.ts` 纯逻辑模块，导出 `subtreeKeysOf(rootPath, expandedDirs)`、`collapseSubtree(expandedDirs, rootPath)`、`expandTopLevel(rootPath, dirs)`，store 与测试同时复用，避免逻辑写死在组件里。
4. 右侧工作区/资源管理器顶部栏的「全部折叠」继续走一次性清空逻辑，但改为调用 `collapseAllWorkspaces()` 以统一实现。

### 3.2 视图层（`features/explorer/ExplorerPanel.tsx`）

- 在根目录行内渲染折叠按钮，绑定上述 store 动作；根据 `expandedDirs[folder.path]` 与子树是否仍有展开目录切换图标与文案。
- 样式落在 `styles/workbench.css` 的 `.mdr-multiroot-header` 相关规则：绝对定位在行尾、`opacity` 过渡、`pointer-events` 与右键菜单区不重叠、窄栏下不与目录名文本重叠。
- 明暗主题与 WCAG 高对比主题下均需检查按钮的可见性与对比度，不得使用仅在深色下可见的颜色。

### 3.3 国际化

在 `core/i18n/zh-CN.ts` 与 `core/i18n/en-US.ts` 的 `explorer` 分组中补充键：

| 键 | 中文 | 英文 |
| --- | --- | --- |
| `collapseWorkspace` | 折叠此工作区 | Collapse This Workspace |
| `expandWorkspace` | 展开此工作区 | Expand This Workspace |
| `collapseAllHint` | 折叠所有工作区 | Collapse All Workspaces |

沿用 `v110.test.mjs` 已有的 i18n 键一致性检查，两侧键必须同时存在。

## 4. 边界与验收

### 4.1 必须覆盖的边界

- 单个工作区、两个及以上工作区混排时，只折叠其中一个，另一个的展开层级不变。
- 同名不同父目录（`A/src` 与 `A/lib/src`）、同前缀路径（`Docs` 与 `DocsArchive`）不得互相影响。
- 工作区根目录不存在或无权限时，按钮不抛错，沿用现有 `error` 提示通道。
- 通过「添加工作区」新挂载的目录默认展开一级，折叠状态不被上一次点击残留。
- 关闭全部工作区后重新打开，`expandedDirs` 从头重建，旧前缀不残留。

### 4.2 自动化测试

新增 `Project/tests/v113.test.mjs`：

1. `treeCollapse` 前缀匹配（含大小写、分隔符、同前缀反例）。
2. `collapseSubtree` 只影响目标子树，兄弟工作区键值不变。
3. `expandTopLevel` 只展开根与一级子目录。
4. i18n 中英键一致性包含新增的三个键。
5. 源码装配检查：`ExplorerPanel.tsx` 根目录行确实渲染了新按钮并调用新动作。

运行 `npm run test`（前端全量）与 `cargo test`（Rust），并在 `npm run build` 通过后再构建候选版。

## 5. 实机演示与更新说明（双语）

### 5.1 实机录制

使用 Windows 上运行的候选版与脱敏样例工程，按 `Project/scripts/record-demos/` 的流程录制，建议素材名 `Assets/demos/06-workspace-fold.gif`：

| 镜头 | 内容 |
| --- | --- |
| 1 | 两个工作区同时深度展开，点击第一个工作区行的折叠按钮 |
| 2 | 只有第一个工作区收起，第二个保持原状 |
| 3 | 再次点击恢复一级展开；悬停显示按钮提示文案 |

录制前关闭通知、隐藏私人路径与账号信息；逐张检查首帧、循环衔接与 README 实际显示尺寸下的可读性，只做裁剪、压缩与节奏调整。

### 5.2 中文版更新说明

在 `Project/src/assets/release-notes/` 编写 `v1.1.3.zh-CN.md`，每个用户可见项按「变化说明 → 操作入口 → 对应实机演示缩略图」编写，缩略图归档到 `Project/src/assets/demos/v1.1.3/`，并接入 `core/releaseNotes.ts` 的版本加载逻辑。保留 v1.1.0–v1.1.2 历史资源。

### 5.3 英文版更新说明

同步编写 `v1.1.3.en-US.md`，与中文版逐项对应，共用素材但提供本地化替代文本与操作名称。

### 5.4 中英文 README 同步更新

版本徽章已是动态 Shields.io，无需改版本号；仍需同步：

- `README.md`：在功能清单与「资源管理器」相关说明中加入按工作区一键折叠；核对下载入口仍指向 `releases/latest`。
- `README.en.md`：同步英文表述。
- 如替换 `Assets/demos/` 中的演示图，两份 README 的引用、说明与替代文本需同时核对。

### 5.5 发布检查

- 断网检查安装版首启、双击更新说明标签并从嵌入资源加载缩略图，确认双语切换正常。
- 自动检查更新说明中的资源引用可解析、文件非空、双语覆盖完整。

## 6. 版本号与发布验收

1. 实施时代码阶段先完成功能与测试；正式发版时统一把 `Project/package.json`、npm 锁文件、`Project/src-tauri/tauri.conf.json`、`Cargo.toml` 与 `Cargo.lock` 中的应用版本更新为 `1.1.3`，发布标签为 `v1.1.3`。
2. 运行 Rust 测试与前端全量测试，构建候选版。
3. 用候选版录制素材、完成双语更新说明与 README 更新后重新打包。
4. 分别验证 EXE 与 MSI 从 v1.1.2 **同格式**覆盖升级及全新安装，确认原有工作区收藏、展开状态与新按钮行为正常。
5. 在明暗主题、窄窗与宽窗、100% 与高缩放下复查第 2–4 节；记录测试环境、结果及未通过项，全部通过后再标记版本完成。
6. 完成文件改动后，在 `Operation.md` 顶部追加日志，并同步 `AGENTS.md` 中的工程目录结构。