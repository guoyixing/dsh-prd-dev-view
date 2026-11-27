#!/usr/bin/env node
/**
 * 统一构建脚本：从唯一前端源码 ../client.js 与 antigravity/ 源码一次生成全部零依赖运行产物：
 * 1. dist/app.html                     — Antigravity MCP App 交互视图
 * 2. assets/template/snapshot-app.html — DSH 与 Antigravity 共用的新版离线只读 HTML 模板
 * 3. dist/mcp-server.mjs               — Antigravity 零依赖单文件 MCP Server（支持 agy plugin install 免 npm install 运行）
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

const DIST_DIR = path.join(REPO_ROOT, 'dist');
const OUT_APP_HTML = path.join(DIST_DIR, 'app.html');
const OUT_SNAPSHOT_HTML = path.join(REPO_ROOT, 'assets', 'template', 'snapshot-app.html');
const OUT_MCP_SERVER = path.join(DIST_DIR, 'mcp-server.mjs');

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

function wrapHtml(jsBundle, extraHead = '') {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>PRD 研发视图</title>
<style>${BASE_STYLES}</style>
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

async function buildServerBundle() {
    const result = await esbuild.build({
        entryPoints: [SERVER_ENTRY_SRC],
        write: false,
        bundle: true,
        format: 'esm',
        platform: 'node',
        target: ['node18'],
        minify: false,
        absWorkingDir: REPO_ROOT,
        nodePaths: NODE_SEARCH_PATHS,
        banner: {
            js: [
                '#!/usr/bin/env node',
                'import { createRequire as __pdvCreateRequire } from "node:module";',
                'const require = __pdvCreateRequire(import.meta.url);',
            ].join('\n'),
        },
    });
    const sanitized = sanitizeBundlePaths(result.outputFiles[0].text);
    fs.writeFileSync(OUT_MCP_SERVER, sanitized, 'utf8');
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

    await buildServerBundle();
    const srvKb = (fs.statSync(OUT_MCP_SERVER).size / 1024).toFixed(1);
    console.log(`[build] 生成 ${path.relative(REPO_ROOT, OUT_MCP_SERVER)} (${srvKb} KB)`);
} finally {
    fs.rmSync(shimPath, { force: true });
}
