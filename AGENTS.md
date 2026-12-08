# dsh-prd-dev-view 仓库开发协作规范

本仓库是 **PRD 研发视图** 的三端插件源码库（同时支持 **DSH**、**Antigravity (AGY)** 与 **Orca**），前端交互界面以根目录 `client.js` 为唯一源码，数据核心位于 `lib/` 与 `antigravity/server/store.mjs`。

> 注意：`rules/AGENTS.md` 是随插件分发给业务项目的用户侧规则，**不要**将本仓库的构建、调试或本地打包说明写入 `rules/AGENTS.md`。

## 1. 构建与测试

修改 `client.js`、`lib/`、`antigravity/` 或 `orca/` 源码后，必须在仓库根目录重新构建零依赖产物并运行回归测试：

```sh
npm run build
npm test
```

- `npm run build` 会统一生成：
  - Antigravity：`dist/app.html`、`dist/mcp-server.mjs`
  - 离线只读 HTML 模板：`assets/template/snapshot-app.html`
  - Orca：`dist/orca-panel.html`、`dist/orca-editor.html`、`dist/orca-worker.mjs`

## 2. Orca 插件本地安装、刷新与校验规范

### 一键生成干净的本地安装包与同步 Skill

在**仓库根目录**执行（切勿在其他目录直接执行相对路径 `node bin/cli.mjs`）：

```sh
node bin/cli.mjs install-orca
```

该命令会自动完成两件事：
1. 将最新 Agent Skill 同步到 `~/.agents/skills/prd-dev-view`（Windows 默认 `C:\Users\<用户>\.agents\skills\prd-dev-view`）。
2. 生成不含 `node_modules/` 的干净本地 Orca 插件目录 `~/.agents/plugins/orca-prd-dev-view`（仅约 10 个文件、约 3 MB），并将其 `orca-plugin.json` 中的 `mcpServers` 自动指向该目录内的 `dist/mcp-server.mjs`（未发 npm 包前也能开箱即用）。

### 本地加载方式区分（避免触发 2000 文件限制）

- **方式 A：Orca「设置 → 插件 → 安装插件 → 本地文件夹」**
  - 必须填写干净目录：`~/.agents/plugins/orca-prd-dev-view`（例如 `C:\Users\Glaway\.agents\plugins\orca-prd-dev-view`）。
  - **禁止**在此入口直接填仓库根目录：本地文件夹安装会打包目录内全部文件，仓库中的 `node_modules/` 和 `antigravity/node_modules/` 会超过 Orca 的 2000 文件 / 大小限制。
  - 每次改代码并 `npm run build` 后，重新运行 `node bin/cli.mjs install-orca` 刷新干净目录即可。
- **方式 B：Orca 源码热重载开发模式**
  - 在 Orca 插件页右上角 **`⋯ → 开发文件夹`** 中添加仓库根目录（或执行 `orca plugin dev load .`）。开发模式会自动忽略 `node_modules/`、`.git/`、`.orca/`。
- **方式 C：Git 远端安装（发版后）**
  - 推送 GitHub 且发布含 `mcp` 子命令的 npm 包后，可直接通过 `orca plugin install guoyixing/dsh-prd-dev-view` 安装（根 `orca-plugin.json` 中的 `mcpServers` 使用 `npx -y dsh-prd-dev-view mcp`）。

### Orca CLI 校验命令

改动 `orca-plugin.json` 或 `orca/` 代码后，用本机 Orca CLI 验证通过（Windows 若未注册 PATH，可执行文件位于 `%LOCALAPPDATA%\Programs\Orca\resources\bin\orca.exe`）：

```sh
orca plugin validate .
orca plugin check .
orca plugin inspect ~/.agents/plugins/orca-prd-dev-view
```

## 3. Antigravity 本地刷新

修改源码并 `npm run build` 后，在仓库根目录执行：

```sh
node bin/cli.mjs install-agy
```

可通过 `node bin/cli.mjs status` 同时查看 Antigravity 与 Orca 两侧产物及 Skill 的安装状态。
