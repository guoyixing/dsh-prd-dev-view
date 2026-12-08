#!/usr/bin/env node
/**
 * 统一构建脚本：从唯一前端源码 ../client.js 与各宿主适配源码一次生成全部零依赖运行产物：
 * 1. dist/app.html                     — Antigravity MCP App 交互视图
 * 2. assets/template/snapshot-app.html — DSH / Antigravity / Orca 共用的新版离线只读 HTML 模板
 * 3. dist/mcp-server.mjs               — Antigravity 与 Orca 共用的零依赖单文件 MCP Server
 * 4. dist/orca-panel.html              — Orca 右侧边栏交互面板
 * 5. dist/orca-editor.html             — Orca *.prdview.json 自定义编辑器
 * 6. dist/orca-worker.mjs              — Orca 后台 Worker（零依赖 ESM，含事件/钩子/命令/状态栏）
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CLIENT_SRC = path.join(REPO_ROOT, 'client.js');
const APP_ENTRY_SRC = path.join(__dirname, 'ui', 'entry.mjs');
const SNAPSHOT_ENTRY_SRC = path.join(__dirname, 'ui', 'snapshot-entry.mjs');
const SERVER_ENTRY_SRC = path.join(__dirname, 'server', 'index.mjs');
const ORCA_PANEL_ENTRY_SRC = path.join(REPO_ROOT, 'orca', 'ui', 'panel-entry.mjs');
const ORCA_EDITOR_ENTRY_SRC = path.join(REPO_ROOT, 'orca', 'ui', 'editor-entry.mjs');
const ORCA_WORKER_ENTRY_SRC = path.join(REPO_ROOT, 'orca', 'worker', 'main.mjs');

const DIST_DIR = path.join(REPO_ROOT, 'dist');
const OUT_APP_HTML = path.join(DIST_DIR, 'app.html');
const OUT_SNAPSHOT_HTML = path.join(REPO_ROOT, 'assets', 'template', 'snapshot-app.html');
const OUT_MCP_SERVER = path.join(DIST_DIR, 'mcp-server.mjs');
const OUT_ORCA_PANEL_HTML = path.join(DIST_DIR, 'orca-panel.html');
const OUT_ORCA_EDITOR_HTML = path.join(DIST_DIR, 'orca-editor.html');
const OUT_ORCA_WORKER = path.join(DIST_DIR, 'orca-worker.mjs');

const NODE_SEARCH_PATHS = [
    path.join(__dirname, 'node_modules'),
    path.join(REPO_ROOT, 'node_modules'),
    ...(process.env.AGY_BUILD_NODE_MODULES ? process.env.AGY_BUILD_NODE_MODULES.split(path.delimiter) : []),
].filter((p) => p && fs.existsSync(p));

function loadEsbuild() {
    for (const nm of NODE_SEARCH_PATHS) {
        const candidate = path.join(nm, 'esbuild');
        if (fs.existsSync(candidate)) {
            const req = createRequire(path.join(nm, '_resolver.js'));
            return req('esbuild');
        }
    }
    throw new Error(
        '未找到 esbuild。请先在 antigravity/ 目录执行 `npm install`（或通过环境变量 AGY_BUILD_NODE_MODULES 指定 node_modules 路径）。',
    );
}

const esbuild = loadEsbuild();

const BASE_STYLES = `
:root {
  color-scheme: light;
  /* 浅色模式：完整还原 DSH 原版明亮高对比色板 */
  --dsw-alias-label-primary: #111827;
  --dsw-alias-label-secondary: #475569;
  --dsw-alias-label-tertiary: #64748b;
  --dsw-alias-bg-base: #ffffff;
  --dsw-alias-card-fill: #f6f7f9;
  --dsw-alias-interactive-bg-hover: rgba(15, 23, 42, .05);
  --dsw-alias-border-l2: rgba(15, 23, 42, .08);
  --dsw-alias-border-l3: rgba(15, 23, 42, .14);
  --dsw-alias-border-l4: rgba(15, 23, 42, .22);
  --dsw-alias-brand-primary: #111827;
  --dsw-alias-state-business-primary: #2563eb;
  --dsw-alias-state-error-primary: #dc2626;
  --dsw-alias-state-warn-primary: #d97706;
  --dsw-alias-state-success-primary: #16a34a;
  --dsw-alias-state-done-primary: #7c3aed;
  --dsw-alias-state-idle-primary: #94a3b8;
}
:root[data-theme="dark"] {
  color-scheme: dark;
  /* 深色模式：底色跟随宿主，同时保持高饱和明亮语义色与清晰对比度 */
  --dsw-alias-label-primary: var(--color-text-primary, #f1f5f9);
  --dsw-alias-label-secondary: var(--color-text-secondary, #cbd5e1);
  --dsw-alias-label-tertiary: var(--color-text-tertiary, #94a3b8);
  --dsw-alias-bg-base: var(--color-background-primary, #141820);
  --dsw-alias-card-fill: var(--color-background-secondary, #1c222d);
  --dsw-alias-interactive-bg-hover: rgba(255, 255, 255, .07);
  --dsw-alias-border-l2: rgba(255, 255, 255, .09);
  --dsw-alias-border-l3: rgba(255, 255, 255, .16);
  --dsw-alias-border-l4: rgba(255, 255, 255, .24);
  --dsw-alias-brand-primary: #f8fafc;
  --dsw-alias-state-business-primary: #60a5fa;
  --dsw-alias-state-error-primary: #f87171;
  --dsw-alias-state-warn-primary: #fbbf24;
  --dsw-alias-state-success-primary: #4ade80;
  --dsw-alias-state-done-primary: #a78bfa;
  --dsw-alias-state-idle-primary: #94a3b8;
}
html, body, #root {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: var(--font-sans, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);
}
.agy-pdv-shell {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
}
.agy-pdv-content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
`;

const ORCA_EXTRA_STYLES = `
:root {
  --dsw-alias-label-primary: var(--orca-foreground, #111827);
  --dsw-alias-label-secondary: var(--orca-muted-foreground, #475569);
  --dsw-alias-label-tertiary: color-mix(in srgb, var(--orca-muted-foreground, #64748b) 85%, var(--orca-background, #ffffff));
  --dsw-alias-bg-base: var(--orca-background, #ffffff);
  --dsw-alias-card-fill: color-mix(in srgb, var(--orca-foreground, #111827) 3.5%, var(--orca-background, #ffffff));
  --dsw-alias-interactive-bg-hover: color-mix(in srgb, var(--orca-foreground, #111827) 6%, transparent);
  --dsw-alias-border-l2: color-mix(in srgb, var(--orca-foreground, #111827) 8%, transparent);
  --dsw-alias-border-l3: color-mix(in srgb, var(--orca-foreground, #111827) 14%, transparent);
  --dsw-alias-border-l4: color-mix(in srgb, var(--orca-foreground, #111827) 22%, transparent);
  --dsw-alias-brand-primary: var(--orca-primary, #111827);
  --font-sans: var(--orca-font-sans, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);
  --font-mono: var(--orca-font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
}
:root[data-theme="dark"], html.dark {
  color-scheme: dark;
  /* 对齐 Orca 右侧边栏柔和深灰基底（与 Orca --sidebar 一致，避免纯黑底造成过强对比） */
  --dsw-alias-bg-base: color-mix(in srgb, var(--orca-foreground, #e5e7eb) 6%, var(--orca-background, #141518));
  --dsw-alias-card-fill: color-mix(in srgb, var(--orca-foreground, #e5e7eb) 9.5%, var(--orca-background, #141518));
  --dsw-alias-label-primary: color-mix(in srgb, var(--orca-foreground, #f1f5f9) 90%, var(--orca-background, #141518));
  --dsw-alias-label-secondary: var(--orca-muted-foreground, #a1a1aa);
  --dsw-alias-label-tertiary: color-mix(in srgb, var(--orca-muted-foreground, #a1a1aa) 78%, var(--orca-background, #141518));
  --dsw-alias-interactive-bg-hover: color-mix(in srgb, var(--orca-foreground, #f1f5f9) 7%, transparent);
  --dsw-alias-border-l2: color-mix(in srgb, var(--orca-foreground, #f1f5f9) 9%, transparent);
  --dsw-alias-border-l3: color-mix(in srgb, var(--orca-foreground, #f1f5f9) 14%, transparent);
  --dsw-alias-border-l4: color-mix(in srgb, var(--orca-foreground, #f1f5f9) 22%, transparent);
  --dsw-alias-brand-primary: color-mix(in srgb, var(--orca-primary, #e5e7eb) 90%, var(--orca-background, #141518));
  --dsw-alias-state-business-primary: #60a5fa;
  --dsw-alias-state-error-primary: #e87979;
  --dsw-alias-state-warn-primary: #e6b450;
  --dsw-alias-state-success-primary: #4ec27a;
  --dsw-alias-state-done-primary: #a78bfa;
  --dsw-alias-state-idle-primary: #8b95a5;
}
:root[data-theme="dark"] select,
html.dark select {
  color-scheme: dark;
  background-color: var(--dsw-alias-card-fill);
  color: var(--dsw-alias-label-primary);
}
:root[data-theme="dark"] select option,
:root[data-theme="dark"] select optgroup,
html.dark select option,
html.dark select optgroup {
  background-color: #1f2228;
  color: #e5e7eb;
}
.orca-pdv-shell {
  position: relative;
}
.orca-pdv-toast {
  position: fixed;
  right: 14px;
  bottom: 14px;
  z-index: 9998;
  max-width: min(380px, calc(100vw - 28px));
  padding: 8px 12px;
  border-radius: var(--orca-radius, 8px);
  border: 1px solid var(--orca-border, rgba(148, 163, 184, .35));
  background: var(--orca-popover, var(--dsw-alias-card-fill));
  color: var(--orca-popover-foreground, var(--dsw-alias-label-primary));
  font-size: 12px;
  line-height: 1.45;
  box-shadow: 0 8px 24px rgba(0, 0, 0, .22);
  pointer-events: none;
}
.orca-pdv-toast.is-error {
  border-color: var(--dsw-alias-state-error-primary);
}
.orca-pdv-confirm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, .48);
  padding: 16px;
}
.orca-pdv-confirm-dialog {
  width: min(420px, 100%);
  border-radius: calc(var(--orca-radius, 8px) + 2px);
  border: 1px solid var(--orca-border, var(--dsw-alias-border-l3));
  background: var(--orca-popover, var(--dsw-alias-bg-base));
  color: var(--orca-popover-foreground, var(--dsw-alias-label-primary));
  padding: 16px 18px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, .35);
}
.orca-pdv-confirm-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 8px;
}
.orca-pdv-confirm-body {
  font-size: 13px;
  line-height: 1.55;
  color: var(--dsw-alias-label-secondary);
  white-space: pre-wrap;
  margin-bottom: 16px;
}
.orca-pdv-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.orca-pdv-btn {
  padding: 6px 12px;
  border-radius: var(--orca-radius, 6px);
  border: 1px solid var(--orca-border, var(--dsw-alias-border-l3));
  background: var(--orca-secondary, var(--dsw-alias-card-fill));
  color: var(--orca-secondary-foreground, var(--dsw-alias-label-primary));
  font-size: 12px;
  cursor: pointer;
}
.orca-pdv-btn-primary {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-primary);
  color: #ffffff;
}
.orca-pdv-status-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: 24px;
  box-sizing: border-box;
  text-align: center;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
}
.orca-pdv-status-screen.is-error {
  color: var(--dsw-alias-state-error-primary);
}
.orca-pdv-status-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 8px;
}
.orca-pdv-status-detail {
  max-width: 480px;
  color: var(--dsw-alias-label-secondary);
  line-height: 1.5;
}
`;

function wrapHtml(jsBundle, extraHead = '', extraCss = '') {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>PRD 研发视图</title>
<style>${BASE_STYLES}${extraCss}</style>
</head>
<body>
<div id="root"></div>
${extraHead}<script>${jsBundle}</script>
</body>
</html>
`;
}

// 直接为根目录唯一的 client.js 生成临时 ESM 桥接，彻底消除双份拷贝
const shimPath = path.join(__dirname, 'ui', '.client-shim.mjs');
const clientCode = fs.readFileSync(CLIENT_SRC, 'utf8');
const shimCode = `
import React from 'react';
import ReactDOM from 'react-dom';
const moduleRegistry = { react: React, 'react-dom': ReactDOM };
globalThis.__ModuleLoader__ = {
    load(mod) {
        globalThis.__PRD_VIEW_DSH_MODULE__ = mod.factory((name) => {
            if (moduleRegistry[name]) return moduleRegistry[name];
            throw new Error('Unsupported module in client.js: ' + name);
        });
    },
};
${clientCode}
`;
fs.writeFileSync(shimPath, shimCode, 'utf8');

function findSingleReactRoot() {
    for (const nm of NODE_SEARCH_PATHS) {
        if (fs.existsSync(path.join(nm, 'react', 'package.json')) && fs.existsSync(path.join(nm, 'react-dom', 'package.json'))) {
            return nm;
        }
    }
    throw new Error('未找到 react / react-dom 依赖。请先执行 npm install。');
}

const SINGLE_REACT_NODE_MODULES = findSingleReactRoot();
const reactResolver = createRequire(path.join(SINGLE_REACT_NODE_MODULES, '_resolver.js'));

async function buildUiBundle(entryPoint) {
    const result = await esbuild.build({
        entryPoints: [entryPoint],
        bundle: true,
        write: false,
        format: 'iife',
        platform: 'browser',
        target: ['es2020'],
        minify: true,
        nodePaths: NODE_SEARCH_PATHS,
        define: {
            'process.env.NODE_ENV': '"production"',
        },
        plugins: [
            {
                name: 'root-client-shim',
                setup(build) {
                    build.onResolve({ filter: /^(?:\.\.\/\.\.\/client\.js|\.\/vendor-client\.js)$/ }, () => ({ path: shimPath }));
                },
            },
            {
                name: 'singleton-react',
                setup(build) {
                    build.onResolve({ filter: /^react(?:-dom)?(?:\/.*)?$/ }, (args) => ({
                        path: reactResolver.resolve(args.path),
                    }));
                },
            },
        ],
    });
    return result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
}

function sanitizeBundlePaths(code) {
    let out = code;
    for (const nm of NODE_SEARCH_PATHS) {
        const posix = path.resolve(nm).replace(/\\/g, '/').replace(/\/+$/, '');
        const win = path.resolve(nm).replace(/\//g, '\\').replace(/\\+$/, '');
        const escapedWin = win.replace(/\\/g, '\\\\');
        for (const prefix of new Set([posix, win, escapedWin])) {
            if (!prefix) continue;
            const re = new RegExp(prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
            out = out.replace(re, 'node_modules');
        }
    }
    return out;
}

async function buildNodeBundle(entryPoint, outFile, { shebang = false } = {}) {
    const bannerLines = [];
    if (shebang) {
        bannerLines.push('#!/usr/bin/env node');
    }
    bannerLines.push(
        'import { createRequire as __pdvCreateRequire } from "node:module";',
        'const require = __pdvCreateRequire(import.meta.url);',
    );
    const result = await esbuild.build({
        entryPoints: [entryPoint],
        write: false,
        bundle: true,
        format: 'esm',
        platform: 'node',
        target: ['node18'],
        minify: false,
        absWorkingDir: REPO_ROOT,
        nodePaths: NODE_SEARCH_PATHS,
        banner: { js: bannerLines.join('\n') },
    });
    const sanitized = sanitizeBundlePaths(result.outputFiles[0].text);
    fs.writeFileSync(outFile, sanitized, 'utf8');
}

try {
    fs.mkdirSync(DIST_DIR, { recursive: true });
    fs.mkdirSync(path.dirname(OUT_SNAPSHOT_HTML), { recursive: true });

    const appJs = await buildUiBundle(APP_ENTRY_SRC);
    const appHtml = wrapHtml(appJs);
    fs.writeFileSync(OUT_APP_HTML, appHtml, 'utf8');
    console.log(`[build] 生成 ${path.relative(REPO_ROOT, OUT_APP_HTML)} (${(Buffer.byteLength(appHtml, 'utf8') / 1024).toFixed(1)} KB)`);

    const snapJs = await buildUiBundle(SNAPSHOT_ENTRY_SRC);
    const snapHtml = wrapHtml(
        snapJs,
        '<script id="pdv-snapshot-data" type="application/json">__PDV_SNAPSHOT_JSON__</script>\n',
    );
    fs.writeFileSync(OUT_SNAPSHOT_HTML, snapHtml, 'utf8');
    console.log(`[build] 生成 ${path.relative(REPO_ROOT, OUT_SNAPSHOT_HTML)} (${(Buffer.byteLength(snapHtml, 'utf8') / 1024).toFixed(1)} KB)`);

    await buildNodeBundle(SERVER_ENTRY_SRC, OUT_MCP_SERVER, { shebang: true });
    console.log(`[build] 生成 ${path.relative(REPO_ROOT, OUT_MCP_SERVER)} (${(fs.statSync(OUT_MCP_SERVER).size / 1024).toFixed(1)} KB)`);

    const orcaPanelJs = await buildUiBundle(ORCA_PANEL_ENTRY_SRC);
    const orcaPanelHtml = wrapHtml(orcaPanelJs, '', ORCA_EXTRA_STYLES);
    fs.writeFileSync(OUT_ORCA_PANEL_HTML, orcaPanelHtml, 'utf8');
    console.log(`[build] 生成 ${path.relative(REPO_ROOT, OUT_ORCA_PANEL_HTML)} (${(Buffer.byteLength(orcaPanelHtml, 'utf8') / 1024).toFixed(1)} KB)`);

    const orcaEditorJs = await buildUiBundle(ORCA_EDITOR_ENTRY_SRC);
    const orcaEditorHtml = wrapHtml(orcaEditorJs, '', ORCA_EXTRA_STYLES);
    fs.writeFileSync(OUT_ORCA_EDITOR_HTML, orcaEditorHtml, 'utf8');
    console.log(`[build] 生成 ${path.relative(REPO_ROOT, OUT_ORCA_EDITOR_HTML)} (${(Buffer.byteLength(orcaEditorHtml, 'utf8') / 1024).toFixed(1)} KB)`);

    await buildNodeBundle(ORCA_WORKER_ENTRY_SRC, OUT_ORCA_WORKER, { shebang: false });
    console.log(`[build] 生成 ${path.relative(REPO_ROOT, OUT_ORCA_WORKER)} (${(fs.statSync(OUT_ORCA_WORKER).size / 1024).toFixed(1)} KB)`);
} finally {
    fs.rmSync(shimPath, { force: true });
}
