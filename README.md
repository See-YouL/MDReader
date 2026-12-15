# MDReader

该工程为一个Markdown阅读器，支持Markdown文件的解析和渲染

## 工程目录结构

```text
MDReader/
├── Docs/                                       # 编写的手册文件
│   └── 01-Windows开发环境搭建手册.md            # Windows 本地开发环境安装与验收指南
├── Plan/                                       # 计划文件
│   └── 01-MDReader架构设计与开发计划.md         # 产品架构、插件/主题设计与分阶段里程碑
├── Project/                                    # 工程文件（Tauri 2 + React + TS + Vite）
│   ├── src/                                    # React + TypeScript 前端源码
│   │   ├── app/                                # 应用入口与工作台外壳
│   │   │   ├── App.tsx                         # 根组件
│   │   │   └── WorkbenchShell.tsx              # 类 VS Code 活动栏/侧边栏/主标签区/状态栏骨架
│   │   ├── core/                               # 核心抽象层
│   │   │   └── platform/                       # 跨平台桥接封装
│   │   │       └── ipc.ts                      # Tauri IPC 强类型调用封装
│   │   ├── features/                           # 左侧活动栏四大内置功能面板
│   │   │   ├── explorer/                       # 资源管理器模块
│   │   │   │   └── ExplorerPanel.tsx           # 资源管理器 M0 骨架面板
│   │   │   ├── git/                            # Git 版本管理模块
│   │   │   │   └── GitPanel.tsx                # Git 版本管理 M0 骨架面板
│   │   │   ├── marketplace/                    # 插件市场模块
│   │   │   │   └── MarketplacePanel.tsx        # 插件市场 M0 骨架面板
│   │   │   └── search/                         # 搜索与替换模块
│   │   │       └── SearchPanel.tsx             # 搜索与替换 M0 骨架面板
│   │   ├── stores/                             # Zustand 状态管理
│   │   │   └── workbenchStore.ts               # 工作台面板、侧边栏宽/折叠、主题与 IPC 状态
│   │   ├── styles/                             # 样式与设计系统
│   │   │   ├── tokens.css                      # WCAG Light / WCAG Dark CSS Design Tokens
│   │   │   └── workbench.css                   # 工作台布局与组件样式
│   │   ├── main.tsx                            # 前端渲染入口
│   │   └── vite-env.d.ts                       # Vite 客户端类型声明
│   ├── src-tauri/                              # Rust / Tauri 2 后端源码
│   │   ├── capabilities/                       # Tauri 2 窗口权限配置
│   │   │   └── default.json                    # 主窗口默认权限声明
│   │   ├── icons/                              # 多平台应用图标资源（.ico/.icns/.png 等）
│   │   ├── src/                                # Rust 源码
│   │   │   ├── commands/                       # Tauri IPC 命令模块
│   │   │   │   ├── mod.rs                      # 命令模块导出
│   │   │   │   └── system.rs                   # M0 后端连通性 ping 与运行时信息命令及单测
│   │   │   ├── lib.rs                          # Tauri 应用初始化与 IPC 命令注册
│   │   │   └── main.rs                         # 桌面端可执行入口
│   │   ├── build.rs                            # Tauri 构建脚本
│   │   ├── Cargo.lock                          # Rust 依赖版本锁文件
│   │   ├── Cargo.toml                          # Rust 工程依赖配置
│   │   └── tauri.conf.json                     # Tauri 应用元数据、窗口与打包配置
│   ├── .gitignore                              # 工程忽略规则
│   ├── index.html                              # Vite HTML 入口模板
│   ├── package-lock.json                       # npm 依赖版本锁文件
│   ├── package.json                            # 前端依赖与开发构建脚本
│   ├── tsconfig.json                           # TypeScript 编译配置
│   ├── tsconfig.node.json                      # Vite/Node 侧 TypeScript 配置
│   └── vite.config.ts                          # Vite 开发服务器与构建配置
├── AGENTS.md                                   # AI Agent 规则文件（所有 AI 工具访问工程前必读）
├── MDReader.code-workspace                     # 工作区配置文件
├── Operation.md                                # AI Agent 操作日志文件
└── README.md                                   # 工程说明文档
```
