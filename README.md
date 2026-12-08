# PRD 研发视图 · DSH / Antigravity / Orca 三端插件

在 **DeepSeek Harness (DSH)**、**Google Antigravity (AGY)** 与 **Orca** 中，将业务 PRD 文档与现有代码对照沉淀为一份结构化数据文件（`*.prdview.json`），提供可交互的研发视图面板（总览工作台、功能矩阵、新逻辑与影响脑图、关系流程图、冲突与改造清单、业务全貌、共用规则与 PRD 原文双向定位），支持 AI 聊天/终端实时联动与离线单文件 HTML 导出。

## 安装方式

### 方式一：DeepSeek Harness (DSH)

在 DSH 插件管理器中安装 npm 包 `dsh-prd-dev-view`，再确认 bundle 与插件启用状态（不要用普通 `npm install` 替代 DSH 的插件安装流程）。

- **环境要求**：DSH 版本 `>=0.2.2-rc.1 <0.3.0-0`（当前开发与宿主 API 核验基于 `0.2.2-rc.3`），支持桌面端与 Web 端；代码同步需要本机 Git。
- **源码本地安装与迁移**：可在 DSH 插件管理器中选择本项目本地目录安装。若曾安装旧包名 `@local/dsh-prd-dev-view`，迁移前请先移除旧的 bundle 安装记录再安装 `dsh-prd-dev-view`，避免重复注册工具或页签（移除插件不会删除项目目录中的视图数据，迁移前建议自行备份）。

### 方式二：Google Antigravity (AGY)

仓库根目录已内置完整的零依赖 Antigravity 运行产物（MCP Server、MCP App UI、Hooks、Rules 与 Skill），无需手动 `npm install`，任选一种方式即可安装：

1. **通过 `agy` CLI 从 GitHub 直接安装（推荐）**：
   ```sh
   agy plugin install https://github.com/guoyixing/dsh-prd-dev-view
   ```
2. **通过 `npx` 一键安装 / 更新到本机全局插件目录**：
   ```sh
   npx dsh-prd-dev-view install-agy
   ```
   - 安装到项目级共享目录（团队拉代码即生效）：`npx dsh-prd-dev-view install-agy --dir .agents/plugins/prd-dev-view`
   - 固定默认工作区：`npx dsh-prd-dev-view install-agy --workspace /path/to/repo`（不指定时自动按 MCP `roots/list` 与工作目录探测）
   - 查看安装状态 / 卸载：`npx dsh-prd-dev-view status` / `npx dsh-prd-dev-view uninstall-agy`

### 方式三：Orca (`stablyai/orca`)

仓库根目录已提供标准 Orca v2 插件清单（`orca-plugin.json`）及零依赖构建产物（右侧边栏面板、`.prdview.json` 自定义编辑器、后台 Worker 与内置 MCP Server，要求 Orca `>=1.4.291`）：

1. **通过 `orca` CLI 从 GitHub 直接安装（推荐）**：
   ```sh
   orca plugin install guoyixing/dsh-prd-dev-view
   ```
2. **本地开发目录加载**：
   - 在 Orca 桌面端打开 **`设置 → 插件 → 开发`**，添加本仓库根目录路径，审核启用即可。
   - 或在命令行运行：`orca plugin dev load /path/to/dsh-prd-dev-view`
3. **同步 Agent Skill（可选，推荐）**：
   ```sh
   npx dsh-prd-dev-view install-orca
   ```
   将 `prd-dev-view` Skill 同步到 `~/.agents/skills/prd-dev-view`，让 Orca 内运行的 Claude Code / Codex / OpenCode / Bot 自动遵循完整初始化与回写规范。

## 核心功能

- **六大视图页签**：总览工作台、功能（矩阵 / 列表双视图）、冲突与改造清单、业务全貌、共用规则矩阵、**PRD 原文**（托管原 Markdown 与内嵌原型图，支持双向行号跳转）。
- **新逻辑与影响脑图 + 关系流程图**：功能卡片支持「完整卡片 / 简版卡片」及「新逻辑与影响脑图 / 关系流程图」切换；脑图支持按「完整脑图 / 仅看新大逻辑 / 仅看变更影响」筛选、全部展开 / 收起二级、拖拽平移、缩放适应与**全屏查看**；点击节点直接弹出**气泡卡**查看方法逻辑、代码位置与变更影响，也可切至右侧详情栏。
- **AI 聊天深度联动与精准代码跳转**：
  - 面板当前所处视图、页签及选中功能/节点以紧凑胶囊实时同步至聊天上下文，无需手动复制背景说明。
  - 在功能卡片、脑图节点气泡与详情栏支持一键「附到消息 / 引用到输入框」或「问 AI」。
  - 点击代码证据标签可直接跳转编辑器并**自动定位到精确行号区间**。
- **AI 读写守卫与开发闭环**：提供双端只读/编辑工具与生命周期钩子（DSH：`prd_view` / `prd_view_edit`；Antigravity：`open_prd_view` / `prd_view_*` MCP App + `hooks.json` + `rules/AGENTS.md`），拦截 AI 手改 `.prdview.json`、导出 HTML 或托管 PRD，并在业务代码完成后引导同步进度、代码证据行号与 `card.impl` 脑图。
- **Git 多分支与代码基线追踪**：支持配置多分支及 `*` 通配符规则、统计代码自基线起的改动文件数、将受影响条目自动标为「待复核」、一键推进基线；已完成条目保留不删除，完整留存最近变更记录。
- **同源离线只读 HTML 导出**：导出与嵌入面板共享同一套前端渲染代码的单文件只读 HTML，完整包含总览、功能矩阵、脑图、关系流程图、筛选清单、PRD 原文与内嵌原型图，支持浅色/深色切换，浏览器直接离线打开评审。

## 界面预览

以下截图展示总览工作台、功能矩阵与详情抽屉、新逻辑与影响脑图及冲突与改造清单。图中本地路径、分支名、提交哈希、公司名及内部系统标识均已打码处理；业务文本仅作界面演示，不代表插件内置模板。

### 总览工作台

集中展示托管 PRD 状态与快速更新入口、Git 基线与改动统计、核心进度指标、「待推进功能」与「待复核」双栏清单、整体推进进度条及最近变更记录。

![总览工作台](docs/screenshots/overview-dashboard.png)

### 功能矩阵与关联详情

按「业务对象 × 能力」组织功能，支持矩阵 / 列表切换与多维筛选；选中功能后在右侧抽屉查看关联改造进度、PRD 要求、PRD 原文摘录定位、当前系统情况与待办事项，支持气泡/自动定位模式与一键引用到聊天输入框。

![功能矩阵与关联详情](docs/screenshots/feature-matrix.png)

### 完整功能卡片：新逻辑与影响脑图

在完整功能卡片中通过交互式脑图直观呈现方案结论、新完整大逻辑与核心影响风险，支持按维度筛选、展开/收起、缩放全屏、点击节点查看气泡详情并精确跳转代码行号，也可随时切换至关系流程图或简版卡片。

![新逻辑与影响脑图](docs/screenshots/feature-mindmap.png)

### 冲突与改造清单

统一汇总所有冲突、缺失与改造项，支持按类型、进度、阻塞、待复核筛选及多维度分组（不分组 / 按功能 / 按影响 / 按性质 / 按进度），点击关联功能直达卡片，已完成条目默认保留便于追溯。

![冲突与改造清单](docs/screenshots/issues-and-changes.png)

## 使用说明

### 在 DSH 中使用

1. **创建研发视图**：进入一个已选工作目录的会话，点击输入框上方分支选项旁的「研发视图」，打开原生右侧创建栏。
2. **托管 PRD 并生成**：选择 Markdown PRD、填写视图名称与保存位置（默认项目内 `.dsh/prd-views/<名称>/`），自动复制 PRD 原文及本地引用图片。检查预填的生成请求草稿后手动发送，模型会按阶段上报生成进度。
3. **绑定与评审**：通过会话头部右侧的「研发视图」选择器绑定视图（每个会话独立绑定，未绑定时不暴露编辑工具），在顶部「研发视图」页签评审矩阵、脑图、清单与 PRD 原文，并可一键引用条目到输入框。

### 在 Antigravity 中使用

1. **自动识别工作区**：安装启用插件后，MCP Server 会按 `PRD_VIEW_WORKSPACE` → MCP `roots/list` → 当前工作目录向上扫描 `.dsh/prd-views` / `.git` 的顺序自动发现项目中的视图，通常无需额外配置。
2. **打开面板或初始化视图**：直接在对话中要求 AI「打开研发视图」或「根据这份 PRD 生成研发视图」，AI 会调用 `open_prd_view` 在侧边栏打开交互面板，并通过 `prd_view_patch` 沉淀结构化视图与托管 PRD。
3. **边看视图边对话**：
   - 切换页签、点选功能或脑图节点时，面板焦点会自动同步到对话上下文胶囊（悬停可查看当前视图与位置详情）。
   - 点击节点气泡或详情栏中的「附到消息」/「问 AI」，可将目标条目、代码位置与待讨论列表直接带入当前会话。
   - 点击任意代码文件徽章，可自动打开文件并跳转到对应行号区间。
4. **开发完成自动闭环**：让 AI 完成功能开发或 Bug 修复后，插件规则与钩子会阻止 AI 直接编辑 `.prdview.json`，引导其通过 `prd_view_patch` / `prd_view_sync` 更新进度、精确代码行号证据以及 `card.impl`（方案结论、逻辑树、影响面与验收项），并自动聚焦到该功能的「新逻辑与影响脑图」供你验收。

### 在 Orca 中使用

1. **右侧边栏面板 + 自动跟随 Worktree**：启用插件后点击右侧活动栏的「研发视图」图标即可打开交互面板；切换不同 Git Worktree 工作区时，Worker 会自动切换对应的 `.dsh/prd-views/` 并监听文件变动实时刷新，底部状态栏同步展示当前进度与待复核数（无视图的工作区自动隐藏）。
2. **`.prdview.json` 自定义编辑器**：在 Orca 文件树中点击任意 `*.prdview.json` 文件将默认以完整研发视图标签页打开，随时可点右上角切换回 `Source` 查看原始 JSON；也兼容独立文件与远程只读文档。
3. **与 Agent 终端 & MCP 联动**：
   - 插件自动向 Orca 注册 `prd-dev-view` MCP Server（位于 **`设置 → MCP 服务器 → 来自插件`**）与 `agent.tool.before` 写守卫钩子，拦截 Agent 直接修改 `.prdview.json`、导出 HTML 或托管 PRD。
   - 点击代码证据徽章直接调用 Orca `editor.open` 打开源码文件；点击「引用到终端」将条目填入当前工作区 Agent 终端输入框（不自动提交），点击「问 AI」直接发给当前工作区 Agent（可在 **`设置 → 插件 → PRD 研发视图`** 调整是否自动回车）。
4. **命令面板快捷操作**：按命令面板快捷键即可运行「PRD 研发视图：同步代码基线 / 导出离线 HTML / 校验视图完整性 / 刷新工作区视图」。

### 日常研发协作（三端通用）

- **同步 PRD 变更**：原 PRD 文档更新后，在总览页点击「从原文件更新」或「更换 PRD...」，自动同步托管文档与本地图片，同时保持行号引用定位能力。
- **多分支与代码基线追踪**：点击总览页「管理分支」可配置关注分支或 `*` 通配符；代码提交或切分支后点击「同步代码」，系统按代码证据比对基线变动并自动将受影响条目标记为「待复核」；逐项核对后点击「推进基线」更新基线快照。
- **导出离线 HTML 评审稿**：点击右上角「导出 HTML」，在视图同目录生成与面板体验一致的离线单文件只读 HTML，可直接发给产品经理、测试或团队成员用浏览器打开查阅。

更详细的行为约定、生成状态机与进度语义见 [功能说明](docs/DETAIL.md)。

## 数据与隐私

- 视图数据（`*.prdview.json`）及托管 PRD 文档、图片存放在你选择的项目目录（默认 `.dsh/prd-views/`），便于随项目协作和版本管理。
- 会话绑定、PRD 原文件本机路径、创建任务与生成状态等个人配置保存在本机插件状态目录，不写入项目仓库。
- 对外共享视图或导出的 HTML 前，请先核查其中业务内容、代码证据与文件路径。本仓库 `.gitignore` 已忽略本地视图数据、缓存与临时文件；npm 发布采用 `files` 白名单，仅包含插件运行资源与文档。

## 开发与测试

建议使用 Node.js 22 或更高版本。克隆仓库后运行：

```sh
npm ci
npm test
npm pack --dry-run
```

修改 `client.js`、`antigravity/` 或 `orca/` 源码后，重新构建全部零依赖产物（Antigravity + Orca + 离线快照模板）：

```sh
cd antigravity && npm install && cd ..
npm run build
```

根仓库 `devDependencies`（React 18、jsdom）与 `antigravity/` 构建依赖（esbuild、MCP SDK）仅用于本地开发与构建，不随插件安装。测试覆盖模型/服务、创建任务、生成状态、Host 路由、界面行为与脱敏模板导出回归。

## 已知限制

- DSH 无会话的首页不显示创建入口，需先进入有工作目录的空会话。
- DSH 窄屏窗口下创建入口会就地提示扩宽窗口，不打开全屏遮罩。
- 通过 Shell 命令直接改写文件无法被模型文件编辑守卫拦截。
- 导出的 HTML 为与插件同源的离线只读快照，不支持在离线页面中直接写回 `.prdview.json`。

## 许可证

[MIT](LICENSE) © 2026 guoyixing
