#!/usr/bin/env node
/**
 * dsh-prd-dev-view CLI：支持 Antigravity（AGY）与 Orca 插件安装、MCP Server 启动与状态检查。
 *
 * 用法：
 *   npx dsh-prd-dev-view mcp                                     启动 stdio MCP Server（供 Orca / Agent 使用）
 *   npx dsh-prd-dev-view install-agy [--dir <目录>] [--workspace <路径>]
 *   npx dsh-prd-dev-view uninstall-agy [--dir <目录>]
 *   npx dsh-prd-dev-view install-orca [--skill-dir <目录>]       安装 Orca Agent Skill 并输出插件加载命令
 *   npx dsh-prd-dev-view uninstall-orca [--skill-dir <目录>]
 *   npx dsh-prd-dev-view status [--dir <目录>]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_AGY_DIR = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'prd-dev-view');
const DEFAULT_ORCA_SKILL_DIR = path.join(os.homedir(), '.agents', 'skills', 'prd-dev-view');
const DEFAULT_ORCA_PLUGIN_DIR = path.join(os.homedir(), '.agents', 'plugins', 'orca-prd-dev-view');

const ORCA_BUNDLE_ENTRIES = [
    'orca-plugin.json',
    'README.md',
    'LICENSE',
    path.join('assets', 'orca-icon.png'),
    path.join('assets', 'template', 'snapshot-app.html'),
    path.join('dist', 'orca-panel.html'),
    path.join('dist', 'orca-editor.html'),
    path.join('dist', 'orca-worker.mjs'),
    path.join('dist', 'mcp-server.mjs'),
    path.join('dist', 'app.html'),
];

const RUNTIME_ENTRIES = [
    'plugin.json',
    'mcp_config.json',
    'hooks.json',
    'icon.svg',
    'hooks',
    'rules',
    'skills',
    path.join('dist', 'mcp-server.mjs'),
    path.join('dist', 'app.html'),
    path.join('assets', 'template', 'snapshot-app.html'),
];

function parseArgs(argv) {
    const positionals = [];
    const flags = {};
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === '--help' || arg === '-h') {
            flags.help = true;
        } else if (arg === '--dir' && argv[i + 1]) {
            flags.dir = argv[++i];
        } else if (arg.startsWith('--dir=')) {
            flags.dir = arg.slice(6);
        } else if (arg === '--skill-dir' && argv[i + 1]) {
            flags.skillDir = argv[++i];
        } else if (arg.startsWith('--skill-dir=')) {
            flags.skillDir = arg.slice(12);
        } else if (arg === '--orca-dir' && argv[i + 1]) {
            flags.orcaDir = argv[++i];
        } else if (arg.startsWith('--orca-dir=')) {
            flags.orcaDir = arg.slice(11);
        } else if (arg === '--workspace' && argv[i + 1]) {
            flags.workspace = argv[++i];
        } else if (arg.startsWith('--workspace=')) {
            flags.workspace = arg.slice(12);
        } else if (!arg.startsWith('-')) {
            positionals.push(arg);
        }
    }
    return { command: positionals[0] || 'help', flags };
}

function printHelp() {
    console.log(`dsh-prd-dev-view · PRD 研发视图三端工具（DSH + Antigravity + Orca）

用法：
  npx dsh-prd-dev-view mcp                     启动 stdio MCP Server（Orca 插件会自动调用）
  npx dsh-prd-dev-view install-agy [选项]      安装或更新 Antigravity 插件
  npx dsh-prd-dev-view uninstall-agy [选项]    卸载已安装的 Antigravity 插件
  npx dsh-prd-dev-view install-orca [选项]     同步 Orca Agent Skill 并展示 Orca 插件加载指南
  npx dsh-prd-dev-view uninstall-orca [选项]   卸载 Orca Agent Skill
  npx dsh-prd-dev-view status [选项]           查看 Antigravity 与 Orca 适配安装状态

选项：
  --dir <路径>        指定 Antigravity 插件安装目录（默认：${DEFAULT_AGY_DIR}）
                      例如安装到项目级共享：--dir .agents/plugins/prd-dev-view
  --skill-dir <路径>  指定 Orca Agent Skill 目录（默认：${DEFAULT_ORCA_SKILL_DIR}）
  --workspace <路径>  可选：写入 PRD_VIEW_WORKSPACE 作为固定默认工作区目录
                      （不传时自动通过 MCP roots / 当前工作目录识别）

提示：
  - DSH 用户请在 DSH 插件管理器中安装 dsh-prd-dev-view。
  - Antigravity CLI 用户也可直接运行：agy plugin install https://github.com/guoyixing/dsh-prd-dev-view
  - Orca 用户可在「设置 → 插件」或 CLI 运行：orca plugin install guoyixing/dsh-prd-dev-view`);
}

function copyEntry(relPath, targetDir) {
    const src = path.join(PKG_ROOT, relPath);
    if (!fs.existsSync(src)) {
        throw new Error(`缺少插件运行时文件：${relPath}（请先在源码仓库运行 npm run build）`);
    }
    const dest = path.join(targetDir, relPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(src, dest, { recursive: true, force: true });
}

function handleInstallAgy(flags) {
    const targetDir = path.resolve(flags.dir || DEFAULT_AGY_DIR);
    fs.mkdirSync(targetDir, { recursive: true });

    // 升级安装时保留用户此前已写入的 mcp_config.json 自定义环境变量（如 PRD_VIEW_WORKSPACE）
    const mcpPath = path.join(targetDir, 'mcp_config.json');
    let preservedEnv = null;
    if (fs.existsSync(mcpPath)) {
        try {
            const prevCfg = JSON.parse(fs.readFileSync(mcpPath, 'utf8'));
            const prevEnv = prevCfg?.mcpServers?.['prd-dev-view']?.env;
            if (prevEnv && typeof prevEnv === 'object' && Object.keys(prevEnv).length > 0) {
                preservedEnv = { ...prevEnv };
            }
        } catch {
            // 忽略损坏的旧配置，按新模板重建
        }
    }

    for (const rel of RUNTIME_ENTRIES) {
        copyEntry(rel, targetDir);
    }

    const nextEnv = { ...(preservedEnv || {}) };
    if (flags.workspace) {
        nextEnv.PRD_VIEW_WORKSPACE = path.resolve(flags.workspace).replace(/\\/g, '/');
    }
    if (Object.keys(nextEnv).length > 0) {
        const cfg = JSON.parse(fs.readFileSync(mcpPath, 'utf8'));
        cfg.mcpServers = cfg.mcpServers || {};
        cfg.mcpServers['prd-dev-view'] = cfg.mcpServers['prd-dev-view'] || {
            command: 'node',
            args: ['${PLUGIN_ROOT}/dist/mcp-server.mjs'],
        };
        cfg.mcpServers['prd-dev-view'].env = {
            ...(cfg.mcpServers['prd-dev-view'].env || {}),
            ...nextEnv,
        };
        fs.writeFileSync(mcpPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
    }

    const manifest = JSON.parse(fs.readFileSync(path.join(targetDir, 'plugin.json'), 'utf8'));
    console.log(`已安装/更新 Antigravity 插件「${manifest.displayName || manifest.name}」v${manifest.version || ''}`);
    console.log(`安装目录：${targetDir}`);
    if (nextEnv.PRD_VIEW_WORKSPACE) {
        console.log(`默认工作区：${nextEnv.PRD_VIEW_WORKSPACE}${!flags.workspace && preservedEnv?.PRD_VIEW_WORKSPACE ? '（已自动保留原有配置）' : ''}`);
    }
    console.log('后续步骤：在 Antigravity 插件管理器中启用或重载 prd-dev-view 即可使用（无需额外 npm install）。');
}

function handleUninstallAgy(flags) {
    const targetDir = path.resolve(flags.dir || DEFAULT_AGY_DIR);
    if (!fs.existsSync(targetDir)) {
        console.log(`未检测到已安装的插件目录：${targetDir}`);
        return;
    }
    const manifestPath = path.join(targetDir, 'plugin.json');
    if (!fs.existsSync(manifestPath)) {
        throw new Error(`目标目录不包含 plugin.json，为防止误删已中止：${targetDir}`);
    }
    fs.rmSync(targetDir, { recursive: true, force: true });
    console.log(`已卸载 Antigravity 插件：${targetDir}`);
}

function handleInstallOrca(flags) {
    const srcSkill = path.join(PKG_ROOT, 'skills', 'prd-dev-view');
    if (!fs.existsSync(srcSkill)) {
        throw new Error(`缺少技能目录：${srcSkill}`);
    }
    const targetSkill = path.resolve(flags.skillDir || DEFAULT_ORCA_SKILL_DIR);
    fs.mkdirSync(path.dirname(targetSkill), { recursive: true });
    fs.cpSync(srcSkill, targetSkill, { recursive: true, force: true });

    // 生成干净、不含 node_modules 的本地 Orca 插件目录（仅 ~10 个文件，可直接用于 Orca「安装插件 → 本地文件夹」）
    const targetOrcaDir = path.resolve(flags.orcaDir || DEFAULT_ORCA_PLUGIN_DIR);
    fs.rmSync(targetOrcaDir, { recursive: true, force: true });
    fs.mkdirSync(targetOrcaDir, { recursive: true });
    for (const rel of ORCA_BUNDLE_ENTRIES) {
        copyEntry(rel, targetOrcaDir);
    }

    // 本地安装目录的 MCP Server 直接指向内置 dist/mcp-server.mjs，无需提前发 npm 包即可开箱即用
    const targetManifestPath = path.join(targetOrcaDir, 'orca-plugin.json');
    const manifest = JSON.parse(fs.readFileSync(targetManifestPath, 'utf8'));
    const localMcpPath = path.join(targetOrcaDir, 'dist', 'mcp-server.mjs').replace(/\\/g, '/');
    manifest.contributes = manifest.contributes || {};
    manifest.contributes.mcpServers = [
        {
            name: 'prd-dev-view',
            command: 'node',
            args: [localMcpPath, '--host=orca'],
        },
    ];
    fs.writeFileSync(targetManifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

    console.log(`已准备好 Orca 本地插件包与 Agent Skill「${manifest.name}」v${manifest.version || ''}`);
    console.log(`  Orca 插件目录（可直接用于「本地文件夹」安装）：${targetOrcaDir}`);
    console.log(`  Agent Skill 目录：${targetSkill}`);
    console.log('');
    console.log('下一步在 Orca 中安装（任选一种）：');
    console.log('  1. 在 Orca「设置 → 插件 → 安装插件 → 本地文件夹」填入上方插件目录路径并点击安装');
    console.log(`  2. 或命令行安装：orca plugin install "${targetOrcaDir}"`);
    console.log('  3. 如果想走源码热重载开发，请在「设置 → 插件 → 开发」里添加源码根目录（不要用「安装插件」）。');
}

function handleUninstallOrca(flags) {
    const targetSkill = path.resolve(flags.skillDir || DEFAULT_ORCA_SKILL_DIR);
    if (!fs.existsSync(targetSkill)) {
        console.log(`未检测到已安装的 Orca Agent Skill：${targetSkill}`);
    } else if (!fs.existsSync(path.join(targetSkill, 'SKILL.md'))) {
        throw new Error(`目标目录不包含 SKILL.md，为防止误删已中止：${targetSkill}`);
    } else {
        fs.rmSync(targetSkill, { recursive: true, force: true });
        console.log(`已移除 Orca Agent Skill：${targetSkill}`);
    }
    const targetOrcaDir = path.resolve(flags.orcaDir || DEFAULT_ORCA_PLUGIN_DIR);
    if (fs.existsSync(path.join(targetOrcaDir, 'orca-plugin.json'))) {
        fs.rmSync(targetOrcaDir, { recursive: true, force: true });
        console.log(`已移除 Orca 本地插件包目录：${targetOrcaDir}`);
    }
    console.log('如需卸载 Orca 内已安装的插件，请运行：orca plugin uninstall local.prd-dev-view（或 guoyixing.prd-dev-view）。');
}

async function handleMcp() {
    const serverPath = path.join(PKG_ROOT, 'dist', 'mcp-server.mjs');
    if (!fs.existsSync(serverPath)) {
        throw new Error(`缺少 MCP Server 产物：${serverPath}（请先执行 npm run build）`);
    }
    await import(pathToFileURL(serverPath).href);
}

function handleStatus(flags) {
    const targetDir = path.resolve(flags.dir || DEFAULT_AGY_DIR);
    const manifestPath = path.join(targetDir, 'plugin.json');
    if (!fs.existsSync(manifestPath)) {
        console.log(`Antigravity：未安装（默认目录：${targetDir}）`);
    } else {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        const hasServer = fs.existsSync(path.join(targetDir, 'dist', 'mcp-server.mjs'));
        const hasApp = fs.existsSync(path.join(targetDir, 'dist', 'app.html'));
        const hasHook = fs.existsSync(path.join(targetDir, 'hooks', 'prd-hook.mjs'));
        console.log(`Antigravity：已安装（${manifest.displayName || manifest.name} v${manifest.version || 'unknown'}）`);
        console.log(`  目录：${targetDir}`);
        console.log(`  组件：MCP Server=${hasServer ? 'OK' : '缺失'}, UI=${hasApp ? 'OK' : '缺失'}, Hooks=${hasHook ? 'OK' : '缺失'}`);
    }

    const skillDir = path.resolve(flags.skillDir || DEFAULT_ORCA_SKILL_DIR);
    const hasOrcaSkill = fs.existsSync(path.join(skillDir, 'SKILL.md'));
    const hasOrcaManifest = fs.existsSync(path.join(PKG_ROOT, 'orca-plugin.json'));
    const hasOrcaWorker = fs.existsSync(path.join(PKG_ROOT, 'dist', 'orca-worker.mjs'));
    const hasOrcaPanel = fs.existsSync(path.join(PKG_ROOT, 'dist', 'orca-panel.html'));
    const hasOrcaEditor = fs.existsSync(path.join(PKG_ROOT, 'dist', 'orca-editor.html'));
    console.log(`Orca：Agent Skill=${hasOrcaSkill ? '已同步' : '未同步'}（${skillDir}）`);
    console.log(`  包内 Orca 产物：manifest=${hasOrcaManifest ? 'OK' : '缺失'}, worker=${hasOrcaWorker ? 'OK' : '缺失'}, panel=${hasOrcaPanel ? 'OK' : '缺失'}, editor=${hasOrcaEditor ? 'OK' : '缺失'}`);
}

const { command, flags } = parseArgs(process.argv.slice(2));
try {
    if (command === 'mcp') {
        await handleMcp();
    } else if (flags.help || command === 'help') {
        printHelp();
    } else if (command === 'install-agy' || command === 'install') {
        handleInstallAgy(flags);
    } else if (command === 'uninstall-agy' || command === 'uninstall') {
        handleUninstallAgy(flags);
    } else if (command === 'install-orca') {
        handleInstallOrca(flags);
    } else if (command === 'uninstall-orca') {
        handleUninstallOrca(flags);
    } else if (command === 'status') {
        handleStatus(flags);
    } else {
        console.error(`未知命令：${command}`);
        printHelp();
        process.exitCode = 1;
    }
} catch (err) {
    console.error(`[dsh-prd-dev-view] ${err?.message || err}`);
    process.exitCode = 1;
}
