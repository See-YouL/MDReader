# MDReader v1.1.4 阅读模式缩放修复与发布计划

目标版本为 **v1.1.4**（基于当前仓库 `v1.1.2` 直接跃升发布），聚焦修复 Markdown **阅读模式** 下无法通过 `Ctrl + 滚轮` 与 `Ctrl + -` / `+` / `0` 进行缩放的问题，并完成测试验证、双语文档与实机演示更新、安装包构建及版本发布推送。以下路径相对于仓库根目录，前端模块简称相对于 `Project/src/`。

---

## 1. 问题根因定位

对比「分屏 / 源码模式可缩放」与「阅读模式不可缩放」的实机差异，核心原因如下：

1. **阅读模式容器不可聚焦，键盘缩放（`Ctrl + -` / `+` / `0`）落到文档作用域外**
   - `app/WorkbenchShell.tsx` 中键盘缩放通过 `isTargetInsideDocumentScope(document.activeElement) || pointerInsideDocRef.current` 判定是否处于文档作用域。
   - 在分屏/源码模式下，CodeMirror 编辑区（`.cm-content`）是可聚焦元素，切入或点击后 `document.activeElement` 位于 `[data-zoom-scope="document"]` 内。
   - 在纯阅读模式下，`components/MarkdownReaderView.tsx` 的 `.mdr-reader-scroll` 与 `.mdr-markdown-body` 未设置 `tabIndex`，用户从工具栏切换「阅读」、从侧边栏打开文件或点击正文后，焦点仍停留在工具栏/侧边栏（或回退到 `document.body`）；且 `pointerInsideDocRef` 仅在 `mousemove` 时更新，导致 `Ctrl + -` / `+` / `0` 无法稳定命中文档字号缩放。

2. **滚轮事件阶段与目标节点判定不够稳健**
   - `app/WorkbenchShell.tsx` 当前在冒泡阶段注册 `window.addEventListener("wheel", onWheel, { passive: false })`，未在捕获阶段（`capture: true`）拦截，也未在 `pointerdown` / `wheel` 时同步刷新 `pointerInsideDocRef`。
   - `core/layout/fontScale.ts` 的 `isTargetInsideDocumentScope` 仅判定 `target instanceof Element`，未对非 `Element` 节点（如 `Text` 节点通过 `parentElement` 向上查找）做兜底。

3. **阅读模式部分排版元素使用固定 `px` 字号**
   - `styles/workbench.css` 中 `.mdr-markdown-body table`（`14px`）与 `.mdr-markdown-body .mdr-callout-title`（`13.5px`）使用固定像素值，文档字号缩放时表格与 Callout 标题未能随 `--mdr-doc-font-size` 等比变化。

---

## 2. 修复方案与实施细则

### 2.1 阅读容器焦点与作用域同步
- **文件**：`components/MarkdownReaderView.tsx`、`styles/workbench.css`
- 为 `.mdr-reader-scroll` 容器增加 `tabIndex={-1}`，并在 CSS 中设置 `.mdr-reader-scroll:focus { outline: none; }`，确保点击阅读区域正文、空白处或滚动条附近即可将焦点纳入 `[data-zoom-scope="document"]`，同时不破坏视觉外观。
- 当用户通过工具栏从源码/分屏切换至「阅读」模式，或打开 Markdown 标签页进入阅读模式时，确保文档缩放作用域识别准确（避免焦点停留在工具栏按钮导致后续 `Ctrl + -` 误判为窗口缩放）。

### 2.2 捕获阶段 `Ctrl + 滚轮` 与 `Node` 级作用域判定
- **文件**：`app/WorkbenchShell.tsx`、`core/layout/fontScale.ts`
- 在 `core/layout/fontScale.ts` 的 `isTargetInsideDocumentScope` 中兼容 `Node`：`target instanceof Element ? target : target instanceof Node ? target.parentElement : null`，确保任意文本或子孙节点都能准确回溯到 `[data-zoom-scope="document"]`。
- 将 `WorkbenchShell.tsx` 中的 `wheel` 监听改为捕获阶段 `{ capture: true, passive: false }`，在 `Ctrl` / `Meta` 按下时优先于 WebView2 原生缩放及子容器拦截并调用 `event.preventDefault()`；同时在 `pointerdown` 与 `wheel` 触发时同步更新 `pointerInsideDocRef.current`，保证切换模式或点击后无需再次晃动鼠标即可准确识别。
- 核查阅读模式、分屏模式、源码模式及更新说明只读标签页下 `Ctrl + 滚轮`、`Ctrl + -`、`Ctrl + =` / `+`、`Ctrl + 0` 的双向同步（均正确更新 `--mdr-doc-font-size` 并弹出当前字号 Toast，且文档外区域仍保持整窗 60%–200% 等比缩放）。

### 2.3 阅读模式全要素相对字号适配
- **文件**：`styles/workbench.css`
- 将 `.mdr-markdown-body table` 的固定 `font-size: 14px` 调整为相对单位（如 `0.93em`），将 `.mdr-markdown-body .mdr-callout-title` 的固定 `font-size: 13.5px` 调整为相对单位（如 `0.92em`），并检查代码块、引用、脚注等子元素，保证阅读模式下缩放时全文排版比例协调一致。

---

## 3. 测试与实机验收

1. **自动化测试**
   - 在 `Project/tests/` 补充针对 `isTargetInsideDocumentScope`（含文本节点与嵌套节点）、阅读模式容器可聚焦与缩放逻辑的单元测试。
   - 运行 `npm run typecheck`、前端全量测试（`node --test tests/*.test.mjs`）及 Rust 后端测试（`cargo test`），确保全部通过。
2. **实机交互验收（Windows Tauri WebView2 运行环境）**
   - 打开任意 `.md` 文件进入**纯阅读模式**：
     - 不移动鼠标或点击正文后直接按 `Ctrl + -`、`Ctrl + +`、`Ctrl + 0`，确认正文、标题、表格、代码块、Callout 同步缩放/重置，Toast 显示 `文档字号：XXpx`。
     - 悬停阅读区滚动 `Ctrl + 滚轮`（上下方向），确认文档字号平滑步进且不触发页面滚动或整窗缩放。
   - 切换**分屏模式**与**源码模式**回归验证：确认原有缩放与同步滚动均不受影响。
   - 鼠标移至侧边栏/顶部栏后使用 `Ctrl + 滚轮` 或 `Ctrl + -`，确认仍按预期触发整窗等比缩放（60%–200%）。

---

## 4. 中英文 README、双语更新说明与实机演示动图

> 按 `AGENTS.md` 第 5、6 条规则，以下三项为本版本发布必选项，缺一不可：

1. **同步检查与更新中英文 README**
   - 检查并同步更新中文版 [README.md](../README.md) 与英文版 [README.en.md](../README.en.md)，核对阅读模式交互说明、版本徽章（自动指向 Latest Release `v1.1.4`）与演示素材引用，确保中英文内容一致且无过期描述。
2. **编写中英文版本更新说明**
   - 新增中文版更新说明：`Project/src/assets/release-notes/v1.1.4.zh-CN.md`。
   - 新增英文版更新说明：`Project/src/assets/release-notes/v1.1.4.en-US.md`。
   - 在 `core/releaseNotes.ts` 中注册 `v1.1.4` 更新说明与离线素材映射。
3. **录制实际运行中的应用并制作演示动图**
   - 使用运行中的 `v1.1.4` 候选版本录制实机演示动图（展示阅读模式下 `Ctrl + 滚轮` 与 `Ctrl + -` / `+` / `0` 缩放及字号提示），脱敏后归档至 `Project/src/assets/demos/v1.1.4/`（如 `reader-zoom-demo.gif`），并在双语更新说明中引用，确保离线安装包内可正常播放。

---

## 5. 版本号升级、打包与推送 `v1.1.4`

1. **统一升级应用版本号至 `1.1.4`**
   - `Project/package.json`
   - `Project/package-lock.json`
   - `Project/src-tauri/tauri.conf.json`
   - `Project/src-tauri/Cargo.toml`
   - `Project/src-tauri/Cargo.lock`
2. **构建与安装包验收**
   - 执行 `npm run build` 与 `npm run tauri build` 生成 `1.1.4` 的 NSIS（`.exe`）与 WiX（`.msi`）安装包，使用安装包/运行版复验阅读模式缩放与首启更新说明动图离线显示。
3. **日志、目录同步与 Git 推送**
   - 同步更新 `AGENTS.md` 工程目录结构与 `Operation.md` 顶部操作日志。
   - 提交变更、创建 `v1.1.4` 标签并推送至远程仓库（以及按仓库发布流程发布 `v1.1.4` Release）。
