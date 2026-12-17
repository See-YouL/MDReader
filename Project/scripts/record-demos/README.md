# MDReader 演示动画素材脚本

本目录维护用于 `README.md`、`README.en.md` 以及应用内首次启动更新说明文档（`v1.1.0`）的演示动画图生成与替换说明。

## 一键生成 / 刷新默认演示动画

```powershell
node Project/scripts/record-demos/generate-demos.mjs
```

该脚本零外部依赖，会自动产出并同步以下 7 份素材至 `Assets/demos/` 与 `Project/src/assets/demos/`：

| 文件名 | 用途 |
| :--- | :--- |
| `hero-workbench-dark-light.png` | README 首屏 WCAG Dark / Light 双主题主视觉图 |
| `01-cross-project-reading.gif` | 跨工程集中阅读 Markdown 文档演示 |
| `02-auto-project-grouping.gif` | 按工程自动标签页分组演示 |
| `03-vscode-one-click.gif` | VS Code 一键配置默认打开演示 |
| `04-workspace-manager-resize.gif` | 多工作区设计（同窗口多工程管理）与可拖拽分栏演示 |
| `05-editor-diff-and-settings.gif` | 源码 Minimap、彩虹缩进、Markdown 渲染 Diff 与设置菜单演示 |
| `06-workspace-fold.gif` | v1.1.3 按工作区单独一键折叠/展开目录子树演示（另归档至 `Project/src/assets/demos/v1.1.3/workspace-fold.gif` 供应用内更新说明离线内嵌） |

## 手动实机录屏替换入口

如需用真实桌面录屏（例如 ScreenToGif、OBS + FFmpeg 或 Playwright 录制）替换任意动画图，只需保持相同文件名覆盖 `Assets/demos/<文件名>` 与 `Project/src/assets/demos/<文件名>` 即可直接生效，无需修改 Markdown 引用路径。

## 录制 v1.1.3 按工作区折叠素材

`06-workspace-fold.gif` 由**候选版实机**采集：

1. 使用脱敏样例工作区（`Sample-Project-Docs` / `Sample-API-Reference`），树内只出现示例目录名。
2. 运行候选版 `mdreader.exe`，按「悬停根目录行 → 悬停折叠按钮 → 点击折叠 → 再点击展开一级」分步截图。
3. 截图统一裁到侧边栏可用区域，把工作区文件名旁的绝对路径条带以工具栏背景色遮盖，再拼接为 6 帧动画。

替换素材时保持文件名不变即可，无需修改 README 与更新说明中的引用路径。
