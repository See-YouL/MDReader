# Windows 本地开发环境搭建手册

本手册用于为 **MDReader（Tauri 2 + Rust + React + TypeScript）** 搭建 Windows 10/11 本地开发与打包环境，并针对当前本机已检测的环境状态提供精确的安装与验收步骤。

---

## 1. 本机当前环境检查基线

> 检测基准环境：Windows（PowerShell 5.1）

| 依赖项 | 当前状态 | 说明 |
| :--- | :---: | :--- |
| **Node.js** | 已就绪 (`v24.19.0`) | 满足 Tauri 2 与 Vite 要求 |
| **npm** | 已就绪 (`11.17.0`) | 注意：当前 PowerShell 脚本策略限制 `npm.ps1`，需按步骤 1 放行或使用 `npm.cmd` |
| **Git** | 已就绪 (`2.55.0`) | 可正常使用 |
| **Visual Studio C++ Build Tools (MSVC)** | **未安装** | Tauri 在 Windows 编译 Rust 必需（提供 `link.exe` 与 Windows SDK） |
| **Rust 工具链 (`rustup` / `rustc` / `cargo`)** | **未安装** | Tauri 2 后端开发与打包必需 |
| **Microsoft Edge WebView2 Runtime** | 需核验 | Windows 11 默认自带，Windows 10 绝大多数已自带 |

---

## 2. 分步搭建指南

### 步骤 1：配置 PowerShell 脚本执行策略（解决 `npm.ps1` 被拦截）

当前系统默认的 PowerShell 执行策略会阻止运行 `npm.ps1`。以**当前用户**级别开启本地脚本运行权限（无需管理员权限）：

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

> 如果暂不修改系统策略，后续在 PowerShell 中也可以直接用 `npm.cmd` 代替 `npm`（例如 `npm.cmd install`、`npm.cmd run tauri dev`）。

---

### 步骤 2：安装 Visual Studio C++ Build Tools (MSVC)

Rust 在 Windows 上默认使用 MSVC 链接器，必须先安装 C++ 生成工具：

1. 访问微软官方下载页下载 **Build Tools for Visual Studio**：
   - https://visualstudio.microsoft.com/zh-hans/visual-cpp-build-tools/
2. 运行下载好的安装器（`vs_BuildTools.exe`）。
3. 在“工作负荷（Workloads）”选项卡中，勾选：
   - **使用 C++ 的桌面开发（Desktop development with C++）**
4. 在右侧“安装详细信息”中确认以下两项已默认勾选：
   - **MSVC v143 - VS 2022 C++ x64/x86 生成工具（最新）**（或对应最新版本）
   - **Windows 10 SDK** 或 **Windows 11 SDK**
5. 点击安装（磁盘需预留约 5–7 GB 空间），安装完成后**重启终端**（如提示重启系统请先重启）。

> **提示**：如果你本机以后也打算装完整版 Visual Studio Community，直接安装完整版并勾选“使用 C++ 的桌面开发”同样有效，无需重复安装 Build Tools。

---

### 步骤 3：安装 Rust 工具链（`rustup`）

1. 访问 Rust 官网下载 Windows 64 位安装程序（`rustup-init.exe`）：
   - https://rustup.rs/
2. *(可选，网络较慢时推荐)* 在启动 `rustup-init.exe` 前，先在当前 PowerShell 窗口配置镜像环境变量加速下载：
   ```powershell
   $env:RUSTUP_DIST_SERVER = "https://rsproxy.cn"
   $env:RUSTUP_UPDATE_ROOT = "https://rsproxy.cn/rustup"
   ```
3. 运行 `rustup-init.exe`：
   - 当出现安装选项菜单时，确认 `default host triple` 为 `x86_64-pc-windows-msvc`，直接按回车选择 `1) Proceed with standard installation (default)`。
4. 安装完成后**关闭并重新打开终端 / VS Code**，使 `%USERPROFILE%\.cargo\bin` 生效。

#### 可选：配置 Cargo 国内镜像加速依赖下载

如果后续编译 Tauri 时拉取 crates.io 依赖较慢，可在 `%USERPROFILE%\.cargo\config.toml` 中写入：

```toml
[source.crates-io]
replace-with = 'rsproxy-sparse'

[source.rsproxy-sparse]
registry = "sparse+https://rsproxy.cn/index/"

[net]
git-fetch-with-cli = true
```

---

### 步骤 4：确认 Windows WebView2 Runtime

Windows 11 及更新后的 Windows 10 通常已内置 WebView2。运行以下命令快速确认：

```powershell
$paths = @(
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
)
$paths | ForEach-Object { if (Test-Path $_) { (Get-ItemProperty $_).pv } }
```

- 如果输出版本号（例如 `131.0.xxxx.xx`），说明已就绪；
- 如果无输出，请前往微软官网下载并安装 **常青独立安装程序（Evergreen Standalone Installer, x64）**：
  - https://developer.microsoft.com/zh-cn/microsoft-edge/webview2/

---

### 步骤 5：推荐的开发工具与编辑器插件（可选）

1. **推荐 VS Code 扩展**：
   - `rust-analyzer`（Rust 语法补全、跳转与类型提示）
   - `Tauri`（`tauri.conf.json` 校验与快捷命令）
   - `Even Better TOML`（编辑 `Cargo.toml`）
   - `ESLint` / `Prettier`（React + TypeScript 格式化与检查）
2. **包管理器**：本项目直接使用内置 `npm` 即可；如果习惯 `pnpm`，可在完成步骤 1 后执行 `npm install -g pnpm`。

---

## 3. 一键环境验收脚本

完成上述安装并**重新打开一个全新的 PowerShell 窗口**后，执行以下命令进行全面自检：

```powershell
Write-Host "=== 1. Node & npm ===" -ForegroundColor Cyan
node -v
npm.cmd -v

Write-Host "`n=== 2. Rust & Cargo ===" -ForegroundColor Cyan
rustc --version
cargo --version
rustup target list --installed

Write-Host "`n=== 3. MSVC Build Tools ===" -ForegroundColor Cyan
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
if (Test-Path $vswhere) {
    & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property displayName
} else {
    Write-Warning "未检测到 vswhere.exe，请确认 MSVC Build Tools 是否安装完成"
}

Write-Host "`n=== 4. WebView2 Runtime ===" -ForegroundColor Cyan
$wv2 = @(
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
) | ForEach-Object { if (Test-Path $_) { (Get-ItemProperty $_).pv } }
if ($wv2) { Write-Host "WebView2 Version: $wv2" } else { Write-Warning "未检测到 WebView2 Runtime" }
```

### 预期正常输出示例

- `node -v`：`v24.19.0`
- `npm.cmd -v`：`11.17.0`
- `rustc --version`：`rustc 1.xx.x (...)`
- `cargo --version`：`cargo 1.xx.x (...)`
- `rustup target list --installed`：包含 `x86_64-pc-windows-msvc`
- `MSVC Build Tools`：输出 `Visual Studio Build Tools 2022`（或完整版 VS 名称）
- `WebView2 Version`：输出具体版本号

以上全部通过后，即可在 `Project/` 目录下初始化 Tauri 2 + React + TS 工程并启动开发。

---

## 4. 常见问题排查（FAQ）

### Q1：执行 `npm` 报错 `cannot be loaded because running scripts is disabled`
- **原因**：PowerShell 执行策略为 `Restricted`。
- **解决**：执行 `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`，或临时改用 `npm.cmd`。

### Q2：运行 `cargo build` 或 `tauri dev` 报错 `linker 'link.exe' not found`
- **原因**：未安装 MSVC 生成工具，或安装完成后未重开终端。
- **解决**：打开 Visual Studio Installer 确认“使用 C++ 的桌面开发”及 Windows SDK 已安装，完成后重新打开终端或重启 VS Code。

### Q3：首次执行 `tauri build` 打包 NSIS 安装包时卡在下载工具链
- **原因**：Tauri 首次构建 Windows 安装包会自动下载 NSIS / WiX 工具缓存至 `%LOCALAPPDATA%\tauri\`。
- **解决**：保证网络通畅（或配置终端代理环境变量 `HTTP_PROXY` / `HTTPS_PROXY`），下载完成后后续打包均直接复用本地缓存，无需重复下载。

### Q4：Windows 安全中心或杀毒软件误报自编译的 `.exe`
- **原因**：本地开发与未签名的测试二进制文件容易触发启发式扫描。
- **解决**：可将工作区目录（`c:\Personal\Project\MDReader\Project\src-tauri\target`）加入 Windows 安全中心的排除项，同时也能显著提升 Rust 增量编译速度。
