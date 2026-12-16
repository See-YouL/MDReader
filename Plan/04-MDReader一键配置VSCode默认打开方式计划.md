# MDReader 一键配置 VS Code 默认打开方式计划

> **目标版本**　0.3.0（功能迭代）
>
> **当前状态**　已完成全部三个阶段的代码实现与自动化验证（`npm run typecheck`、`npm run build`、`cargo test` 21/21 通过）
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md)

---

## 1. 背景与交付目标

在日常使用 VS Code 进行开发时，开发者经常需要浏览项目中的 `README.md`、架构文档或计划文档。由于 VS Code 原生的「配置默认编辑器（`workbench.editorAssociations`）」列表仅支持内置编辑器或插件注册的 `CustomEditor`，无法直接绑定外部可执行文件（如 `MDReader.exe`），用户无法直接通过 VS Code 界面实现「点击 `.md` 文件自动跳转至 MDReader」。

同时，MDReader 后端（`Project/src-tauri/src/lib.rs`）已原生具备**命令行传参打开文件**与**单实例窗口拉起（`tauri_plugin_single_instance`）**能力：外部只要执行 `MDReader.exe "<文件路径>"`，即可自动激活已运行的 MDReader 窗口并在新标签页打开目标文档。

本计划旨在将 **「一键配置 VS Code 默认使用 MDReader 打开 Markdown 文件」** 内置为 MDReader 设置页中的一个可视化开关/操作卡片，核心交付目标如下：

| 能力维度 | 预期体验与验收目标 |
| --- | --- |
| 一键配置生效 | 用户在 MDReader 设置页点击「设为 VS Code 默认打开方式」后，自动安装内置极简桥接插件并增量写入 VS Code 用户配置，无需手动编辑 JSON 或执行命令 |
| 点击自动跳转 | 在 VS Code 资源管理器点击 `.md` / `.markdown` 文件时，自动拉起或聚焦 MDReader 并打开该文件，同时自动关闭 VS Code 中的空占位标签页（可配置为保留提示页） |
| 保留编辑退路 | 用户仍可在 VS Code 中通过右键「打开方式 → 文本编辑器」或插件提供的快捷命令，随时在 VS Code 内直接编辑 Markdown 源码 |
| 实时状态检测 | 打开 MDReader 设置页自动检测本机 VS Code 安装状态、桥接插件是否已安装、`settings.json` 是否已绑定，以及绑定的 `MDReader.exe` 路径是否与当前运行版本一致 |
| 一键恢复默认 | 提供「取消集成 / 恢复 VS Code 默认」按钮，一键清理 `workbench.editorAssociations` 中的 MDReader 绑定项与路径配置，并卸载桥接插件 |
| 配置安全保障 | 修改 `%APPDATA%\Code\User\settings.json` 前自动备份；兼容 JSONC 注释与尾逗号，仅增量更新目标键，绝不覆盖或破坏用户原有 VS Code 设置 |

---

## 2. 整体架构与工作流

本功能由三部分协同完成：**内置极简 VS Code 桥接插件（`.vsix`）**、**Rust 后端探测与配置引擎**、**MDReader 设置页集成卡片**。

```mermaid
flowchart LR
    A["MDReader 设置页<br/>点击「一键配置」"] --> B["Tauri IPC<br/>vscode_enable_integration"]
    B --> C["Rust 后端<br/>1. 定位 code.cmd 与 settings.json<br/>2. 释放内嵌桥接 .vsix 并静默安装<br/>3. 备份并增量写入 JSONC 配置"]
    C --> D["VS Code 用户目录<br/>插件 + settings.json 生效"]
    D --> E["用户在 VS Code 点击 .md 文件"]
    E --> F["桥接插件 CustomReadonlyEditor<br/>spawn(MDReader.exe, filePath)"]
    F --> G["MDReader 单实例拉起窗口<br/>并在新标签页打开文档"]
```

### 关键设计决策

1. **为什么内置 `.vsix` 而不是只改 `settings.json`？**
   - VS Code 的 `workbench.editorAssociations` 只能指向合法的 `viewType`（内置编辑器或插件注册的 `customEditors`），无法直接写 `.exe` 路径。
   - 因此必须由一个极简的 VS Code 桥接插件注册 `viewType`（如 `mdreader.externalOpener`），并在打开回调中将文件路径交给 `MDReader.exe`。
2. **为什么采用「静态内置 `.vsix` 资源」而非在线下载？**
   - 保证 **100% 离线可用**，符合 MDReader 的离线优先设计原则，不依赖 VS Code Marketplace / Open VSX 网络连通性，且体积仅数 KB（无第三方运行时依赖）。
3. **当前版本路径自动同步**
   - Rust 后端通过 `std::env::current_exe()` 获取当前 `MDReader.exe` 的精确绝对路径并写入 `mdreader.executablePath`。
   - 若用户升级或迁移了 MDReader 安装目录，设置页会检测到「已绑定路径与当前程序路径不一致」，提供一键「更新路径」按钮。

---

## 3. 内置 VS Code 桥接插件设计

### 3.1 目录与打包规划

建议在工程中新增轻量独立目录（不侵入前端主应用依赖）：

```text
Project/
├── vscode-bridge/                   # 极简 VS Code 桥接插件源码（纯原生 Node + VS Code API，零第三方运行时依赖）
│   ├── package.json                 # 插件清单：注册 customEditors、commands、configuration
│   ├── extension.js                 # 核心逻辑（约 80~120 行，直接 CommonJS，无需复杂打包器）
│   └── build-vsix.mjs               # 轻量脚本：按标准 OPC/VSIX ZIP 结构打包生成 .vsix 至 src-tauri/resources/
└── src-tauri/
    └── resources/
        └── mdreader-vscode-bridge.vsix  # 随 Tauri 安装包一并打包（或通过 include_bytes! 内嵌）
```

> **说明**：由于桥接插件仅使用 VS Code 内置 API（`vscode`）与 Node 内置模块（`child_process`、`fs`），直接编写零依赖的 `extension.js` + 标准 `package.json` 并生成合规 `.vsix` 压缩包，体积可控制在 **10 KB 以内**，且无需在 CI/本地引入庞大的 `vsce` 依赖链。

### 3.2 插件清单关键声明（`package.json`）

- **插件标识**：`publisher: "mdreader"`、`name: "mdreader-vscode-bridge"`（完整 ID：`mdreader.mdreader-vscode-bridge`）
- **激活事件**：`onCustomEditor:mdreader.externalOpener`、`onCommand:mdreader.openInMDReader`
- **自定义编辑器声明（`contributes.customEditors`）**：
  - `viewType`: `"mdreader.externalOpener"`
  - `displayName`: `"MDReader"`
  - `selector`: `[{ "filenamePattern": "*.md" }, { "filenamePattern": "*.markdown" }]`
  - `priority`: `"option"`（不强制劫持用户；是否成为默认完全由 `settings.json` 中的 `workbench.editorAssociations` 控制）
- **配置项声明（`contributes.configuration`）**：
  - `mdreader.executablePath`（`string`）：`MDReader.exe` 绝对路径（由 MDReader 一键配置自动填入）。
  - `mdreader.autoClosePlaceholderTab`（`boolean`，默认 `true`）：成功唤起 MDReader 后自动关闭 VS Code 中的空占位标签页。
- **右键/命令面板快捷命令（`contributes.commands`）**：
  - `mdreader.openInMDReader`：「在 MDReader 中打开」——即使未设为默认编辑器，也可在资源管理器或编辑器右键菜单一键发送当前 `.md` 文件至 MDReader。

### 3.3 核心打开逻辑（`extension.js`）

当 VS Code 触发 `CustomReadonlyEditorProvider.resolveCustomEditor(document, webviewPanel)` 时：

1. 读取 `document.uri.fsPath` 与配置项 `mdreader.executablePath`。
2. 校验 `executablePath` 是否存在：
   - **存在**：使用 `child_process.spawn(executablePath, [filePath], { detached: true, stdio: "ignore", windowsHide: false })` 启动或唤醒 MDReader，并调用 `child.unref()` 释放子进程句柄。
   - **不存在 / 启动失败**：在 Webview 占位页内给出清晰报错提示，并提供「改用 VS Code 文本编辑器打开」按钮。
3. 标签页处理：
   - 若 `mdreader.autoClosePlaceholderTab === true`：延迟约 50~100ms（确保触发完成）后调用 `webviewPanel.dispose()` 关闭占位标签，避免在 VS Code 中残留空白页。
   - 若为 `false`：在 Webview 中渲染简洁的暗/浅自适应提示页，展示文件路径与两个按钮：**「重新在 MDReader 中打开」**、**「在 VS Code 文本编辑器中打开」**（调用 `vscode.commands.executeCommand("vscode.openWith", document.uri, "default")`）。

---

## 4. Rust 后端探测与安全配置引擎设计

新增模块：`Project/src-tauri/src/commands/vscode_integration.rs`，并在 `commands/mod.rs` 与 `lib.rs` 中注册 IPC 命令。

### 4.1 VS Code 环境探测规则（Windows）

1. **CLI 路径（`code.cmd`）探测顺序**：
   - `where code.cmd` / `PATH` 环境变量查找；
   - `%LOCALAPPDATA%\Programs\Microsoft VS Code\bin\code.cmd`（用户级默认安装路径）；
   - `C:\Program Files\Microsoft VS Code\bin\code.cmd`（系统级 64 位安装路径）；
   - `C:\Program Files (x86)\Microsoft VS Code\bin\code.cmd`（32 位兼容路径）；
   - 注册表回退（`HKCU/HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall` 中读取 VS Code `InstallLocation`）。
2. **用户配置文件路径**：
   - `%APPDATA%\Code\User\settings.json`（若目录不存在则说明未初始化或未安装 VS Code；首次写入时自动创建父目录与空 `{}`）。
3. **插件安装状态检测**：
   - 优先扫描 `%USERPROFILE%\.vscode\extensions\` 目录下是否存在 `mdreader.mdreader-vscode-bridge-*`（速度毫秒级，无需每次打开设置页都阻塞启动 `code.cmd --list-extensions`）；
   - 仅在执行安装/卸载时调用 `code.cmd --install-extension` / `--uninstall-extension`（Windows 下使用 `CREATE_NO_WINDOW` 避免闪烁黑框）。

### 4.2 JSONC 安全增量修改与自动备份策略

VS Code 的 `settings.json` 允许包含单行注释（`//`）、块注释（`/* */`）以及尾逗号（trailing comma）。为防止损坏用户配置：

1. **修改前自动备份**：每次写入前先将原 `settings.json` 备份为 `settings.json.mdreader.bak`（仅在存在原文件时）。
2. **解析与写入策略**：
   - 复用或扩展项目现有的 JSONC 清洗能力（参考 `Project/src-tauri/src/plugins/mod.rs` 中的 JSONC 解析工具），读取并校验当前配置对象；
   - **推荐实现**：采用基于 JSONC AST/文本定位的局部替换，或在保留结构的基础上安全合并以下两个字段：
     - `mdreader.executablePath`：设为当前 `MDReader.exe` 绝对路径；
     - `workbench.editorAssociations`：仅增改 `"*.md"` 与 `"*.markdown"` 两个键为 `"mdreader.externalOpener"`，保留其他扩展名的原有绑定。
   - **恢复默认（禁用集成）时**：
     - 仅当 `workbench.editorAssociations["*.md"] === "mdreader.externalOpener"` 时移除该键（避免误删用户手动改成其他插件的配置）；`*.markdown` 同理；
     - 若 `workbench.editorAssociations` 清空后变为空对象，则顺手移除该空键；
     - 移除 `mdreader.executablePath`；
     - 若文件写入后无法重新解析为合法 JSON，立即从 `.mdreader.bak` 回滚并返回错误。

### 4.3 IPC 接口设计

| IPC 命令名 | 入参 | 返回值 | 职责 |
| --- | --- | --- | --- |
| `vscode_get_integration_status` | 无 | `VsCodeIntegrationStatus` | 探测 VS Code 安装路径、`settings.json` 路径、桥接插件安装态、配置绑定态、当前 `MDReader.exe` 路径与绑定路径是否一致 |
| `vscode_enable_integration` | `{ includeMarkdownExt?: boolean; autoCloseTab?: boolean }` | `VsCodeIntegrationActionResult` | 释放内嵌 `.vsix` → 安装插件 → 备份并增量写入 `settings.json` → 返回最新状态与是否需要重载 VS Code 提示 |
| `vscode_disable_integration` | `{ uninstallExtension?: boolean }` | `VsCodeIntegrationActionResult` | 备份并清理 `settings.json` 中 MDReader 绑定 → 可选卸载桥接插件 → 返回最新状态 |

```ts
export interface VsCodeIntegrationStatus {
  vscodeDetected: boolean;
  codeCliPath: string | null;
  settingsJsonPath: string | null;
  extensionInstalled: boolean;
  extensionVersion: string | null;
  associationEnabled: boolean;       // *.md 是否指向 mdreader.externalOpener
  markdownExtEnabled: boolean;       // *.markdown 是否也已绑定
  configuredExePath: string | null;  // settings.json 中记录的 MDReader.exe 路径
  currentExePath: string;            // 当前正在运行的 MDReader.exe 路径
  exePathMismatch: boolean;          // 是否因搬家/升级/开发模式导致路径不一致
  isDevBuild: boolean;               // 是否为 target/debug 开发模式运行（用于 UI 温馨提示）
}
```

---

## 5. MDReader 设置页 UI 与状态机设计

在 `Project/src/components/SettingsView.tsx` 中新增独立的 **「外部编辑器集成（VS Code）」** 设置区块（位于「标签页与工程分组」下方）：

### 5.1 五种直观状态展示

| 状态 | 状态徽章 | 主操作按钮 | 辅助操作 |
| --- | --- | --- | --- |
| **未检测到 VS Code** | 灰色「未检测到 VS Code」 | 按钮禁用，提示安装 VS Code 或检查 `code` CLI | 「重新检测」 |
| **未集成** | 中性「未配置」 | 主按钮：**「一键设为 VS Code 默认打开方式」** | 可勾选是否同时绑定 `*.markdown`、是否自动关闭占位标签 |
| **已集成（正常）** | 绿色「已启用」 | 次按钮：**「恢复 VS Code 默认设置」** | 展示当前生效路径与「重新检测」 |
| **已集成（路径不一致）** | 琥珀色「路径需更新」 | 主按钮：**「更新为当前 MDReader 路径」** | 展示旧路径与当前路径对比 +「恢复默认」 |
| **部分异常（如插件缺失但配置存在）** | 琥珀色「配置不完整」 | 主按钮：**「一键修复集成」** | 「恢复默认」 |

### 5.2 操作反馈与引导

- 点击「一键设为 VS Code 默认打开方式」成功后，在卡片下方展示柔和提示条：
  > **已配置完成**：如果 VS Code 当前正在运行，请在 VS Code 中按 `Ctrl+Shift+P` 执行 **「Developer: Reload Window（重新加载窗口）」** 或重启 VS Code 一次即可生效。后续在 VS Code 中点击 `.md` 文件将自动跳转至 MDReader；如需临时在 VS Code 中编辑源码，右键文件选择 **「打开方式 → 文本编辑器」** 即可。
- 若检测到 `isDevBuild === true`（`tauri dev` 开发调试模式），在卡片内小字提示当前写入的是开发调试版路径（`target/debug/...`），正式安装后再次点击「更新路径」即可指向安装目录。

---

## 6. 边界场景与容错策略

1. **VS Code 工作区级配置覆盖**：若某个工程下的 `.vscode/settings.json` 单独配置了 `workbench.editorAssociations`，根据 VS Code 规则工作区配置优先级高于全局用户配置。在设置页帮助说明中简要标注该机制。
2. **`code.cmd` 安装插件超时或被安全软件拦截**：设置合理超时（如 20 秒），捕获 `stdout`/`stderr` 并格式化展示给用户，不让前端按钮永久处于 loading 状态。
3. **无黑框闪屏**：Rust 侧在 Windows 下通过 `std::os::windows::process::CommandExt::creation_flags(0x08000000)`（`CREATE_NO_WINDOW`）调用 `code.cmd`，保证点击按钮时界面安静流畅。
4. **重复点击幂等性**：多次点击「一键配置」使用 `--force` 覆盖安装最新内置桥接插件并覆盖更新 `mdreader.executablePath`，完全幂等，不会产生重复配置键。
5. **跨平台预留**：首版聚焦 Windows（与 MDReader 当前安装包目标一致），后端探测函数按 `#[cfg(target_os = "windows")]` 隔离，后续扩展 macOS（`~/Library/Application Support/Code/User/settings.json`）与 Linux（`~/.config/Code/User/settings.json`）时可直接平铺实现。

---

## 7. 分阶段实施路线

### 阶段一：极简 VS Code 桥接插件与 `.vsix` 打包脚本
- 创建 `Project/vscode-bridge/package.json`、`extension.js`、`build-vsix.mjs`。
- 验证生成的 `mdreader-vscode-bridge.vsix` 可被本机 `code --install-extension` 正常安装、点击 `.md` 可自动唤起 MDReader 并关闭占位标签、右键「打开方式 → 文本编辑器」可正常回退。

### 阶段二：Rust 后端探测、JSONC 安全修改与 IPC 注册
- 新增 `Project/src-tauri/src/commands/vscode_integration.rs`，实现环境探测、内嵌 `.vsix` 释放与静默安装/卸载、JSONC 备份与增量读写。
- 在 `Project/src-tauri/src/commands/mod.rs`、`lib.rs` 注册 3 个 IPC 命令，并在 `Project/src-tauri/tauri.conf.json` 配置资源打包（或使用 `include_bytes!` 内嵌）。
- 编写 Rust 单元测试覆盖：JSONC 注释/尾逗号解析、增量合并保留其他关联项、禁用时仅清理 MDReader 项、路径不一致检测。

### 阶段三：MDReader 设置页 UI 集成与端到端联调
- 在 `Project/src/core/platform/ipc.ts` 封装 3 个 IPC 调用及 TypeScript 类型。
- 在 `Project/src/components/SettingsView.tsx` 与 `Project/src/styles/workbench.css` 中实现「外部编辑器集成（VS Code）」卡片与完整状态机交互。
- 在 `npm run tauri dev` 与正式打包安装版下完成端到端验收。

---

## 8. 验收清单

- [ ] **状态检测准确**：未配置时显示「未配置」并正确识别本机 VS Code 与 `settings.json` 路径。
- [ ] **一键配置成功**：在 MDReader 设置页点击按钮后，无终端黑框闪烁，自动安装桥接插件并更新 `settings.json`（且生成 `.mdreader.bak` 备份）。
- [ ] **原有配置无损**：原 `settings.json` 中的其他配置项与非 Markdown 类型的 `workbench.editorAssociations` 完整保留。
- [ ] **点击自动跳转**：VS Code 重载后，在资源管理器点击 `.md` 文件自动拉起/聚焦已运行的 MDReader 并在新标签页打开该文件，VS Code 不残留空白占位标签。
- [ ] **回退编辑顺畅**：在 VS Code 中右键 `.md` 文件选择「打开方式 → 文本编辑器」，仍可正常在 VS Code 中编辑源码。
- [ ] **路径变更感知**：更换运行目录或从开发版切到安装版后，设置页能提示「路径需更新」并支持一键刷新。
- [ ] **一键恢复默认**：点击「恢复 VS Code 默认设置」后，`settings.json` 清理干净、桥接插件卸载，VS Code 点击 `.md` 恢复为默认内置文本编辑器打开。
- [ ] **自动化构建通过**：`npm run typecheck`、`npm run build`、`cargo test` 全部通过。
