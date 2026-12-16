# MDReader 应用图标设计与安装包制作计划

> **目标版本**　0.1.1 · Windows 10/11 x64 · 简体中文
>
> **当前状态**　已选定 B2 烟灰玻璃，已接入应用与文档图标。打包与验证结果见第 8 节。
>
> **关联计划**　[MDReader 架构设计与开发计划](./01-MDReader架构设计与开发计划.md) 的 M5 安装包交付部分

## 1. 交付目标

先展示三张原创应用 Logo，由用户选定一张。以定稿为基础制作一枚应用图标和两枚文档图标，再交付 NSIS EXE 与 WiX MSI 两种安装包，分别验证从 0.1.0 升级到 0.1.1。

| 对象 | 用户应看到的效果 |
| --- | --- |
| MDReader 应用 | 程序文件、窗口、任务栏、开始菜单及已创建的桌面快捷方式使用同一枚应用图标 |
| 欢迎页 | 无活动标签时，标题旁展示同款 Logo，保留现有说明和快捷操作 |
| `.md` 与 `.markdown` | 两枚文档图标与应用同属一套设计。隐藏扩展名后，仍可凭形状分辨两种文档 |
| 安装程序 | EXE 使用新应用图标。MSI 核对产品图标、安装后的应用条目和快捷方式，允许资源管理器对安装文件本身显示系统通用图标 |

## 2. 设计与选稿

### 2.1 三张候选稿

以下为建议的创作方向。三稿使用相同画布和展示比例，便于比较轮廓、留白和缩小后的辨识度。

| 稿件 | 构图与配色建议 | 重点检查 |
| --- | --- | --- |
| A · 书页 M | 蓝青双色，左右翻开的书页在中央形成字母 M | 缩小后书脊仍清楚，字母两侧笔画不粘连 |
| B · 折角文档 | 蓝紫渐变，以折角和向下箭头的留白表现 Markdown | 箭头与折角能同时辨认，避免看起来像下载按钮 |
| C · 几何 MD | 深浅双色，用共用笔画连接 M 与 D，外轮廓紧凑 | D 的内孔在小尺寸下保留，明暗背景均能看清边缘 |

**出图要求**　每稿提供 1024 × 1024 透明背景正方形 PNG。主体四周建议留约 10% 空间，不放完整产品名、水印或场景背景。保留原始设计文件，若采用矢量绘制，同时保存 SVG。

**选稿方式**　将 A、B、C 并排放在浅色和深色背景上，分别展示 256、48、32、16 像素效果，另给出任务栏和欢迎页预览。用户可选定一稿并提出调整。记录最终稿号、颜色与修改意见，确认后再覆盖工程资源。

### 2.2 从定稿派生两枚文档图标

统一使用折角纸张外框，沿用定稿的主色和笔画。建议 `.md` 用实心 M，`.markdown` 用向下箭头与横线。若与定稿主体过于相似，调整内部符号。两者都应能在不依赖颜色或微小文字的情况下辨认。

将应用、`.md`、`.markdown` 三枚图标并排以 16、32、48 像素显示，检查灰度、浅色与深色背景。若无法分辨，先简化内部图形，再导出整套资源。

## 3. 替换前准备

1. 按 [AGENTS.md](../AGENTS.md) 确认实施批次的文件清单。记录工作区已有改动，保存原图标、安装配置和版本文件的可恢复副本。每批变更后同步两份目录树并在操作日志顶部记录。
2. 保留旧版安装包用于升级测试。将下表文件复制到构建目录之外已确认的备份位置，复核 SHA-256 并保留原件。若校验值不同，先查明基线版本。
3. 使用 [Windows 开发环境搭建手册](../Docs/01-Windows开发环境搭建手册.md) 核对 Node、Rust MSVC、WebView2、NSIS 和 WiX。准备独立的测试环境或虚拟机快照，避免影响日常默认应用。

以下路径相对于 `Project/src-tauri/target/release/bundle/`，校验值取自 2026-12-16 本地现有文件。

| 0.1.0 基线文件 | SHA-256 |
| --- | --- |
| `nsis/MDReader_0.1.0_x64-setup.exe` | `CAC1F3F804B38A70904FF3CF59364FC5AAEC8169410BBAF394D5B6A002719480` |
| `msi/MDReader_0.1.0_x64_zh-CN.msi` | `F20F1714D927DBB8D97D34E8D26DFF05E4E2C31B74DF9AB5D256B30907A4F1C0` |

## 4. 资源生成与应用接入

本节路径相对于 `Project/`。新增文件名为建议值，实施时随清单确认。

1. **生成应用图标**。将定稿母版保存在 `src-tauri/icons/MDReader.png`。从 `Project/` 运行下列命令，将生成结果先放在临时目录，避免覆盖其他平台资源。

   ```powershell
   npm run tauri -- icon ./src-tauri/icons/MDReader.png --output ./src-tauri/target/icon-preview/app
   ```

2. **核对并替换**。按 [Tauri 图标规范](https://v2.tauri.app/develop/icons/) 检查 `icon.ico` 含 16、24、32、48、64、256 像素图层。核对 `src-tauri/icons/` 下的 `32x32.png`、`64x64.png`、`128x128.png`、`128x128@2x.png`、`icon.png` 及桌面打包引用的 `icon.icns`。逐项替换获准的资源，保留原路径。此次只交付 Windows 包，不批量覆盖 Android、iOS 目录。
3. **生成文档图标**。用两张文档母版分别执行同样的转换，指定各自的临时目录。将两个输出的 `icon.ico` 分别命名为 `document-md.ico` 与 `document-markdown.ico`，检查图层并防止文件互相覆盖。
4. **接入欢迎页**。在 `src/app/WorkbenchShell.tsx` 的欢迎页标题旁加载本地图标，建议显示为 48 × 48 像素。沿用文字标题，装饰图使用空替代文本。将 `src/styles/workbench.css` 的新增样式限定在 `.mdr-welcome` 内，避免影响复用标题样式的设置页。验证浅色、深色、800 × 560 最小窗口和离线启动。

## 5. 两种安装包的文件关联

0.1.0 的 [tauri.conf.json](../Project/src-tauri/tauri.conf.json) 将两个扩展名放在同一条关联中。检查 0.1.0 生成的安装脚本发现，NSIS 共用 `MDReader.Markdown` 并读取主程序图标，WiX 分别注册 `MDReader.md` 和 `MDReader.markdown`，未指定独立文档图标。当前本地 Tauri CLI 的 `FileAssociation` 配置没有单独的图标字段。

**实施方案**　把两种扩展名拆成两条关联，保留中文说明、`text/markdown` 和打开命令。分别核对生成脚本中的文件类型标识（ProgID），确保其实际指向下表。Windows 对标识的大小写不作区分，不能只靠字母大小写区分文件类型。

| 扩展名 | 目标 ProgID | 对应资源 |
| --- | --- | --- |
| `.md` | `MDReader.md` | `document-md.ico` |
| `.markdown` | `MDReader.Markdown` | `document-markdown.ico` |

- **NSIS**　保留当前用户安装、简体中文和 `installerIcon` 配置。将两枚文档 ICO 随包安装，通过 [NSIS 安装钩子](https://v2.tauri.app/reference/config/#installerhooks) 在关联注册完成后，分别设置两个 ProgID 的 `DefaultIcon`。引用安装目录中的实际文件，检查包含空格的路径和卸载清理。
- **WiX**　保留产品图标及现有升级标识。使用与当前 Tauri 版本匹配的 WiX 模板，将两枚文档图标分别写入 [Icon 表](https://learn.microsoft.com/en-us/windows/win32/msi/icon-table)，在对应的 [ProgId 表](https://learn.microsoft.com/en-us/windows/win32/msi/progid-table) 条目中引用。检查成品 MSI 的映射。不要直接修改 `target/` 下构建时重新生成的脚本。
- **旧关联迁移**　重点测试旧 NSIS 用户将 `.md` 绑定到共用标识的情况。若升级后仍沿用旧选择，记录实际图标和打开行为，验证通过 Windows 默认应用设置重新选择后的结果。不得强写 `UserChoice`，也不得把手动重选后的结果记为自动迁移通过。

## 6. 升版与构建

将 `package.json`、`package-lock.json` 的根项目版本、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml` 和 `Cargo.lock` 中的本应用版本同步至 `0.1.1`。复核 `src-tauri/src/plugins/openvsx.rs` 中的客户端版本标识。保留独立插件和第三方依赖的版本号。

保持产品名 `MDReader`、应用标识 `com.mdreader.desktop` 及现有安装范围。比对旧 MSI 的 UpgradeCode（`cd95d7cf-3aff-5d29-a1ff-0499c961e6d5`）。沿用 [WebView2 引导下载模式](https://v2.tauri.app/distribute/windows-installer/)，缺少运行时时需联网。

在 Windows x64 MSVC 环境的 `Project/` 下依次执行，任一步失败先修复并重测。依赖已按锁文件准备好时可跳过第一行。

```powershell
npm ci
npm run typecheck
cargo test --locked --manifest-path ./src-tauri/Cargo.toml
npm run tauri -- build
```

现有构建配置会执行 `npm run build` 并生成两种安装包。核对构建时间、版本、架构、语言及签名状态，记录实际文件大小与 SHA-256。预期输出如下。

```text
Project/src-tauri/target/release/bundle/
├── nsis/MDReader_0.1.1_x64-setup.exe
└── msi/MDReader_0.1.1_x64_zh-CN.msi
```

## 7. 安装与升级验收

在 Windows 10 和 11 x64 分别执行下表，每条路径使用独立环境或还原快照。升级前用旧版打开两个测试文件、设置非默认主题并记录快捷方式和默认应用。升级时直接运行同格式新版安装包，保留旧版安装状态。

| 路径 | 操作 | 通过标准 |
| --- | --- | --- |
| EXE 全新安装 | 当前用户安装 0.1.1 | 简体中文向导、安装程序图标、主程序及两个文档图标正确 |
| MSI 全新安装 | 安装 0.1.1 MSI | 产品图标、快捷方式、文档图标及应用版本正确 |
| EXE 升级 | 0.1.0 EXE → 0.1.1 EXE | 仅保留一个应用条目，设置和文档保留，核查旧共用关联迁移 |
| MSI 升级 | 0.1.0 MSI → 0.1.1 MSI | 正确识别旧产品，无并存旧版，两个文件类型各自显示新图标 |

每条路径都需完成以下检查，逐项记录通过、失败或未测。

- [ ] 在 100% 和 150% 缩放下检查任务栏、窗口、快捷方式与欢迎页。确认无裁切、模糊白边或旧图标，设置页布局不变。
- [ ] 以 MDReader 为默认应用时，在同一目录放置 `阅读 样例.md` 和 `阅读 样例.markdown`。隐藏扩展名检查图标，再显示扩展名核对映射。依次双击，应在同一进程的不同标签中打开正确文件。
- [ ] 另测已有其他默认应用的场景，尊重原有选择。若图标异常，先检查实际关联、图标资源与路径，再刷新资源管理器复查，保留前后截图。
- [ ] 验证阅读、分屏编辑、保存与重新打开。卸载后检查本应用快捷方式、图标文件及专属关联清理情况，保留用户文档及其他应用关联。

**交付与回退**　交付定稿母版、三枚图标、两种安装包、校验清单和验收记录。记录系统版本、安装路径、预期与实际结果、截图及未测项。若升级或关联失败，暂停分发，在测试快照复现并修复，重新构建受影响的包并复测。需要回退时恢复本批次变更前的文件和测试快照，保留 0.1.0 安装包与用户数据。

## 8. 0.1.1 实施与核验记录（2026-12-16）

用户选定 **B2 烟灰玻璃**。应用保留白色 M↓，去掉原候选 B 的折角与蓝紫渐变，改用半透明烟灰色圆角底板。以 B2 预览的透明度导出 [1024 像素母版](../Project/src-tauri/icons/MDReader.png)，底板采样不透明度约 76%。两枚文档图标保留纸张轮廓，分别使用 [M](../Project/src-tauri/icons/document-md.svg) 和 [下箭头与横线](../Project/src-tauri/icons/document-markdown.svg)。

| 交付文件（相对第 6 节输出目录） | 字节 | SHA-256 |
| --- | ---: | --- |
| `nsis/MDReader_0.1.1_x64-setup.exe` | 7,247,553 | `2A2A6AE383404210F3019283B019A3B48408A63DCA3069D8C18DA37FBB9940A9` |
| `msi/MDReader_0.1.1_x64_zh-CN.msi` | 8,888,320 | `6D660B58F848EDFC302CFD2FB7EDBC1B6630BC6F77393F94DBD100A31C4B2E76` |

两个安装包均未签名。0.1.0 原包保留在原位，校验与第 3 节一致。备份包和变更前的源码压缩包位于本机 `Project/backup-0.1.0.local/`。备份、构建产物和截图按原忽略规则保留在本机。

| 检查项 | 结果与证据 |
| --- | --- |
| 构建 | TypeScript 类型检查、14 项 Rust 单元测试及 Tauri 双包构建通过。Vite 提示部分产物超过 500 kB |
| 应用图标 | 三份 ICO 均含 16、24、32、48、64、256 像素图层。两包中解出的主程序均为 x64，包含全部六层 B2 图标。NSIS 安装器也包含六层图标 |
| 前端预览 | 800 × 560 深浅主题下标题与 Logo 无重叠。截图位于 `Project/src-tauri/target/icon-preview/` 的 `light.png`、`dark.png`。浏览器预览无 Tauri IPC，未验证原生窗口行为 |
| NSIS | 核对简体中文、当前用户安装模式、两个 ProgID、钩子引用和两个文档 ICO 的解包哈希。钩子运行效果待实装验证 |
| MSI | 读取成品的 Extension、ProgId、Icon 表。两个扩展名分别关联独立图标，三个图标数据流与源 ICO 完全一致。与 0.1.0 的 UpgradeCode 相同，ProductCode 已更换 |
| 第 7 节实装验收 | 未找到可用的隔离 Windows 环境。Windows 10/11 的全新安装、升级、默认应用保留、双击打开、任务栏与缩放、编辑保存及卸载均未实测。未更改日常系统的应用关联 |
