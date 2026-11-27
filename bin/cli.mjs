#!/usr/bin/env node
/**
 * dsh-prd-dev-view CLI：支持一键安装/更新/卸载 Antigravity（AGY）插件。
 *
 * 用法：
 *   npx dsh-prd-dev-view install-agy [--dir <目标目录>] [--workspace <默认工作区路径>]
 *   npx dsh-prd-dev-view uninstall-agy [--dir <目标目录>]
 *   npx dsh-prd-dev-view status [--dir <目标目录>]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_AGY_DIR = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'prd-dev-view');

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
    console.log(`dsh-prd-dev-view · PRD 研发视图双端工具（DSH + Antigravity）

用法：
  npx dsh-prd-dev-view install-agy [选项]     安装或更新 Antigravity 插件
  npx dsh-prd-dev-view uninstall-agy [选项]   卸载已安装的 Antigravity 插件
  npx dsh-prd-dev-view status [选项]          查看 Antigravity 插件安装状态

选项：
  --dir <路径>        指定插件安装目录（默认：${DEFAULT_AGY_DIR}）
                      例如安装到项目级共享：--dir .agents/plugins/prd-dev-view
  --workspace <路径>  可选：写入 PRD_VIEW_WORKSPACE 作为固定默认工作区目录
                      （不传时自动通过 MCP roots / 当前工作目录识别）

提示：
  - DSH 用户请在 DSH 插件管理器中安装 dsh-prd-dev-view。
  - Antigravity CLI 用户也可直接运行：agy plugin install https://github.com/guoyixing/dsh-prd-dev-view`);
}

function copyEntry(relPath, targetDir) {
    const src = path.join(PKG_ROOT, relPath);
    if (!fs.existsSync(src)) {
        throw new Error(`缺少插件运行时文件：${relPath}（请先在源码仓库运行 npm run build:agy）`);
    }
    const dest = path.join(targetDir, relPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(src, dest, { recursive: true, force: true });
}

function handleInstall(flags) {
    const targetDir = path.resolve(flags.dir || DEFAULT_AGY_DIR);
    fs.mkdirSync(targetDir, { recursive: true });

    for (const rel of RUNTIME_ENTRIES) {
        copyEntry(rel, targetDir);
    }

    // 若用户显式传了 --workspace，写入安装目录的 mcp_config.json（绝不修改包内模板）
    if (flags.workspace) {
        const ws = path.resolve(flags.workspace).replace(/\\/g, '/');
        const mcpPath = path.join(targetDir, 'mcp_config.json');
        const cfg = JSON.parse(fs.readFileSync(mcpPath, 'utf8'));
        cfg.mcpServers = cfg.mcpServers || {};
        cfg.mcpServers['prd-dev-view'] = cfg.mcpServers['prd-dev-view'] || {
            command: 'node',
            args: ['${PLUGIN_ROOT}/dist/mcp-server.mjs'],
        };
        cfg.mcpServers['prd-dev-view'].env = {
            ...(cfg.mcpServers['prd-dev-view'].env || {}),
            PRD_VIEW_WORKSPACE: ws,
        };
        fs.writeFileSync(mcpPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
    }

    const manifest = JSON.parse(fs.readFileSync(path.join(targetDir, 'plugin.json'), 'utf8'));
    console.log(`已安装/更新 Antigravity 插件「${manifest.displayName || manifest.name}」v${manifest.version || ''}`);
    console.log(`安装目录：${targetDir}`);
    if (flags.workspace) {
        console.log(`默认工作区：${path.resolve(flags.workspace)}`);
    }
    console.log('后续步骤：在 Antigravity 插件管理器中启用或重载 prd-dev-view 即可使用（无需额外 npm install）。');
}

function handleUninstall(flags) {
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

function handleStatus(flags) {
    const targetDir = path.resolve(flags.dir || DEFAULT_AGY_DIR);
    const manifestPath = path.join(targetDir, 'plugin.json');
    if (!fs.existsSync(manifestPath)) {
        console.log(`状态：未安装（默认目录：${targetDir}）`);
        return;
    }
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const hasServer = fs.existsSync(path.join(targetDir, 'dist', 'mcp-server.mjs'));
    const hasApp = fs.existsSync(path.join(targetDir, 'dist', 'app.html'));
    const hasHook = fs.existsSync(path.join(targetDir, 'hooks', 'prd-hook.mjs'));
    console.log(`状态：已安装（${manifest.displayName || manifest.name} v${manifest.version || 'unknown'}）`);
    console.log(`目录：${targetDir}`);
    console.log(`组件：MCP Server=${hasServer ? 'OK' : '缺失'}, UI=${hasApp ? 'OK' : '缺失'}, Hooks=${hasHook ? 'OK' : '缺失'}`);
}

const { command, flags } = parseArgs(process.argv.slice(2));
try {
    if (flags.help || command === 'help') {
        printHelp();
    } else if (command === 'install-agy' || command === 'install') {
        handleInstall(flags);
    } else if (command === 'uninstall-agy' || command === 'uninstall') {
        handleUninstall(flags);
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
