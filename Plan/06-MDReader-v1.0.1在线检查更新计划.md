# MDReader v1.0.1 在线检查更新计划（方案 B：轻量提示 + 跳转下载）

> **目标版本**　`v1.0.1`（功能小版本迭代）
>
> **当前状态**　[v1.0.1 已正式发布](https://github.com/See-YouL/MDReader/releases/tag/v1.0.1)，已完成自动化验收，桌面人工复测范围见第 5 节
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md) · [MDReader v1.0 开源发布与文档升级计划](./05-MDReader-v1.0开源发布与文档升级计划.md)

---

## 1. 背景与方案定位

MDReader 已在 GitHub 公开仓库（`https://github.com/See-YouL/MDReader`）并采用 GitHub Releases 分发 Windows 安装包（`.exe` / `.msi`）。为了方便用户及时获知新版本并获取更新，同时保持**零签名密钥维护成本、极低入侵性与离线优先原则**，本计划采用**方案 B（轻量版在线检查更新）**：

- **离线优先不打扰**：所有在线检查均为可选能力，离线环境下静默失败（启动自动检查不弹窗报错），仅在用户手动点击「检查更新」时给出清晰网络提示。
- **零新增重型依赖**：直接复用 Rust 后端已有的 `reqwest`（HTTP 请求）与前端已有的 `@tauri-apps/plugin-opener`（拉起系统浏览器），无需引入 `tauri-plugin-updater` 或维护 minisign 签名私钥。
- **清晰升级路径**：当检测到新版本时，展示版本号对比、发布日期与更新日志摘要，并提供一键打开对应安装包下载链接或 GitHub Release 页面。

---

## 2. 核心功能与交互设计

### 2.1 检测数据源与版本比对规则

- **API 地址**：`https://api.github.com/repos/See-YouL/MDReader/releases/latest`
  - 必须携带标准 `User-Agent: MDReader/<current_version>` 请求头与 `Accept: application/vnd.github+json`。
  - 超时时间建议设为 `8` 秒，避免弱网环境下长时间阻塞。
  - 若用户在插件市场配置了代理（或系统环境变量存在代理），可选透传代理配置以提升国内网络连通性。
- **语义化版本比对（SemVer）**：
  - 自动剥离 GitHub `tag_name` 前缀 `v` / `V`（例如 `v1.0.2` → `1.0.2`）。
  - 按 `major.minor.patch` 数值逐段比较（例如 `1.0.10 > 1.0.2`，避免字符串字典序误判）；忽略 `draft` 与 `prerelease` 版本。

### 2.2 每次启动检查与手动检查

| 场景 | 检查时机与行为 |
| --- | --- |
| 启动 MDReader | 默认开启「每次启动时检查更新」。主窗口首次就绪且设置恢复后延迟 4 秒，在后台检查一次，不阻塞文档打开。完全退出后再启动，即使同一天也重新检查。 |
| 已有实例运行 | 再次双击文档、通过 VS Code 转交路径、恢复窗口或切换标签页均不触发。运行期间不定时轮询。 |
| 设置页手动检查 | 在「关于与更新」点击「检查更新」立即检查，关闭自动检查后仍可使用。显示当前版本、上次成功检查时间及检查结果。 |
| 关闭自动检查 | 取消尚未执行的启动任务，已发出的请求不再触发自动提醒。重新开启后从下次启动生效。 |

自动检查仅在发现未忽略的新版本时展示非阻塞通知。无更新、离线、超时或限流时保持静默，本次启动不自动重试。手动检查明确显示结果或失败原因。选择「忽略此版本」只隐藏该版本的自动提醒，手动检查仍显示该版本，后续更高版本正常提醒。

### 2.3 自动识别当前安装类型与覆盖升级

在 Windows 本地只读识别当前运行的 MDReader，不向 GitHub 发送安装路径或注册表信息。

1. 通过 `current_exe()` 获取当前程序路径，规范化后与安装记录比对。读取 HKCU、HKLM 下 `Software\MDReader\MDReader` 及对应卸载记录，兼顾 32/64 位注册表视图。仅考虑与当前程序目录一致的记录，避免误选其他安装副本。
2. NSIS 以安装目录默认值和指向该目录的 NSIS 卸载记录交叉确认。MSI 以 WiX 写入的 `InstallDir` 和对应 Windows Installer 产品注册信息交叉确认。只读取卸载信息，不执行卸载命令。不要仅凭主程序的 .exe 后缀、目录名或单个残留键判断。
3. 无匹配、证据冲突、读取失败或开发构建均返回 `unknown`，不影响版本检查。按当前应用构建架构、目标版本和安装类型匹配本次 Release 的 `assets[]`，仅在唯一匹配时提供直链。

| 识别结果 | Windows x64 推荐资产示例 | 更新详情主操作 |
| --- | --- | --- |
| NSIS | `MDReader_1.0.2_x64-setup.exe` | 下载 EXE 安装包 |
| MSI | `MDReader_1.0.2_x64_zh-CN.msi` | 下载 MSI 安装包 |
| 未知或同格式资产缺失、匹配不唯一 | 不推荐直链 | 前往 GitHub Release 页面手动选择 |

详情展示当前版本、目标版本、发布日期、更新摘要与安装类型，保留「查看发布页」「忽略此版本」。仅在用户点击后用系统浏览器打开本仓库的 HTTPS 发布页或对应发行资产。提示用户「请保存文档并退出 MDReader，再运行与原安装格式相同的新版安装包，按提示升级，无需提前卸载。」不自动运行安装包，不建议跨格式覆盖。

---

## 3. 技术实现架构

```mermaid
flowchart LR
    UI["设置页 / 启动静默调度<br/>SettingsView & WorkbenchShell"] --> IPC["Tauri IPC<br/>check_for_updates"]
    IPC --> RS["Rust 后端<br/>commands/updater.rs"]
    RS --> DET["本地识别 NSIS / MSI / unknown"]
    RS --> GH["GitHub Releases API<br/>/repos/See-YouL/MDReader/releases/latest"]
    GH --> RS
    RS -->|"返回 UpdateCheckResult"| UI
    UI -->|"用户点击下载 / 查看"| OPEN["@tauri-apps/plugin-opener<br/>打开系统默认浏览器"]
```

### 3.1 后端改动（Rust / `Project/src-tauri/`）

1. **新增 `Project/src-tauri/src/commands/updater.rs`**
   - 定义数据结构：
     - `UpdateAssetInfo { name, download_url, size }`
     - `UpdateCheckResult { current_version, latest_version, has_update, release_name, release_notes, published_at, release_url, installer_type, arch, recommended_download_url, assets }`
   - 实现 `detect_installer_type()`，返回 `nsis | msi | unknown`。将注册表读取与判定逻辑分离，按 2.3 节实现资产匹配，`recommended_download_url` 允许为空。
   - 实现纯函数 `compare_semver(current: &str, latest: &str) -> Ordering`（支持 `v` 前缀清理、三段数字比对）并编写完整单元测试。
   - 实现 `check_for_updates(proxy_url: Option<String>) -> Result<UpdateCheckResult, String>` Tauri 命令：
     - 请求 GitHub `releases/latest` 接口，处理 HTTP 403 限流、404 无正式 Release、超时及断网等错误，返回友好的中文错误信息。
2. **注册命令**
   - 在 `Project/src-tauri/src/commands/mod.rs` 导出 `pub mod updater;`。
   - 在 `Project/src-tauri/src/lib.rs` 的 `invoke_handler` 中注册 `commands::updater::check_for_updates`。

### 3.2 前端改动（React + TypeScript / `Project/src/`）

1. **IPC 封装（`Project/src/core/platform/ipc.ts`）**
   - 新增 `UpdateCheckResult` 类型与 `checkForUpdates(proxyUrl?: string)` 方法，以及 `openExternalUrl(url: string)` 复用 `@tauri-apps/plugin-opener`。
2. **持久化设置（`Project/src/stores/settingsStore.ts`）**
   - 新增三项持久化字段：
     - `autoCheckUpdates: boolean`（默认 `true`）
     - `ignoredUpdateVersion: string | null`（默认 `null`）
     - `lastUpdateCheckAt: number | null`（默认 `null`，仅展示最近一次成功检查时间，不参与调度）
3. **设置页「关于与更新」卡片（`Project/src/components/SettingsView.tsx`）**
   - 展示当前版本号、自动检查更新开关、手动「检查更新」按钮与结果状态区。
   - 发现新版本时展开更新日志与按 2.3 节动态生成的下载操作、「打开 Release 页面」「忽略此版本」操作按钮。
4. **启动静默检查与轻量提醒（`Project/src/app/WorkbenchShell.tsx`）**
   - 按 2.2 节调度，计时结束时复核 `autoCheckUpdates`。由 Rust 主进程维护一次性启动标记，防止组件重新挂载或窗口刷新重复请求。
   - 若用户在启动延迟内手动检查，则取消待执行的自动检查。并发检查共享同一请求，手动操作优先展示结果，避免重复通知。
   - 若 `has_update === true` 且 `latest_version !== ignoredUpdateVersion`，显示非阻塞轻量更新提示横幅/浮卡，点击可直达下载或前往设置页查看详情。
5. **样式补充（`Project/src/styles/workbench.css`）**
   - 为更新提示浮卡与设置页「关于与更新」卡片补充明暗双主题兼容样式（遵循现有 CSS Design Tokens）。

---

## 4. 版本升级与发布规划（`v1.0.1`）

`v1.0.0` 尚无在线检查功能，首次升级至 `v1.0.1` 需手动下载。自 `v1.0.1` 起可检查后续版本。保持产品名、发布者、应用标识、安装范围与 MSI UpgradeCode 稳定。完成代码实现与测试后按以下流程发布。

1. **同步升版至 `1.0.1`**
   - `Project/package.json` → `"version": "1.0.1"`
   - `Project/src-tauri/tauri.conf.json` → `"version": "1.0.1"`
   - `Project/src-tauri/Cargo.toml` → `version = "1.0.1"`（同步 `Cargo.lock`）
2. **自动化校验与打包**
   - 执行 `npm run typecheck`、`npm run build`、`cargo test`（含新增 SemVer 比对与资产匹配单测）。
   - 执行 `npm run tauri build` 生成 `MDReader_1.0.1_x64-setup.exe` 与 `MDReader_1.0.1_x64_zh-CN.msi`。
3. **更新文档与发布 Release**
   - 同步更新 `AGENTS.md` 工程目录结构、`Operation.md` 操作日志与 `README.md` 版本徽章/下载表格至 `v1.0.1`。
   - 推送 `main` 并通过 `gh release create v1.0.1` 发布新版 Release 与 Windows 双格式安装包。

---

## 5. 验收清单

本地运行 `node --test tests/updates.test.mjs`（在 Project 目录）验证调度、离线与忽略逻辑。通过 GitHub Actions 的 Windows upgrade check 分别测试两个版本的 EXE、MSI。工作流仅在手动触发时运行，使用独立 Windows 环境及测试文件检查升级后数据目录保留情况。

- [x] Rust 后端 `compare_semver` 与资产匹配单元测试全部通过（含 `v1.0.10 > v1.0.2`、同版本、降级版本、无资产兜底）
- [ ] 设置页「关于与更新」卡片可正常显示当前版本 `v1.0.1`、切换自动检查开关、手动点击检查更新
- [ ] 离线/断网环境下：启动自动检查完全静默无报错弹窗；手动点击检查更新显示清晰中文网络提示
- [ ] 同日完全退出并重启两次，每次主窗口就绪且设置恢复约 4 秒后各检查一次。转交文件、窗口刷新、组件重挂载不重复检查。
- [x] 关闭自动检查后重启无自动请求。延迟内手动检查或与自动检查并发时只产生一次请求，手动结果可见。
- [x] 模拟更高版本，验证忽略后重启不再提醒该版本，手动仍可查看，再发布更高版本时恢复提醒。
- [ ] 分别验证 NSIS、MSI、自定义目录及多副本场景。未知、冲突、缺包或架构不符时仅提供发布页，不默认推荐 EXE。
- [ ] 在隔离环境分别验证 EXE → EXE、MSI → MSI 覆盖升级。用模拟的下一版 Release 验证下载入口，升级后检查版本、设置、插件、文件关联和卸载项，确认无重复安装。
- [x] `npm run typecheck`、`npm run build`、`cargo test` 全部通过，成功打包并发布 `v1.0.1` Windows 安装包至 GitHub Releases

### 2026-12-17 验收记录

- `npm run typecheck`、`npm run build`、`cargo test --locked`（25 项）、`npm run tauri build` 均通过。前端 4 组测试覆盖模拟进程重启、计时、刷新、并发、忽略与离线逻辑，以及真实设置卡片的静态渲染、下载按钮和纯文本转义。
- [Windows 隔离升级验收](https://github.com/See-YouL/MDReader/actions/runs/49849090018) 两项通过。独立运行器分别从 1.0.0 升级至 1.0.1，核实带空格自定义路径、安装记录、版本、唯一卸载项、两类文档打开命令与用户目录测试文件。两版 MSI 的 UpgradeCode 一致。只读工作流需使用已公开的正式版或预发布版。
- GitHub 最新正式版接口返回 v1.0.1，标签指向 `6eae89f`。EXE 和 MSI 的 SHA-256 与本地一致。
- 未勾选项仍需完整桌面场景复测。设置卡片采用静态渲染，断网和重启通过模拟时钟及 IPC 验证，多副本冲突通过判定单测覆盖。升级测试使用设置与插件目录中的标记文件，未实际加载用户插件和偏好。
