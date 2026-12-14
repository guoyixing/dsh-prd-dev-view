// Orca 插件适配回归测试：校验清单结构、Worker 写守卫/分片/状态栏/文档匹配与真实 Worker 激活流程
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
    ChunkStore,
    buildStatusBarPatch,
    evaluateToolBeforeGuard,
    isLocalReadableWorkspace,
    isProtectedPrdPath,
    isWriteToolName,
    matchDocumentToViews,
    pickTargetTerminal,
    resolveEditorPathCandidates,
} from '../orca/worker/helpers.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. 清单与构建产物完整性校验
const manifestPath = path.join(REPO_ROOT, 'orca-plugin.json');
assert.ok(fs.existsSync(manifestPath), '缺少 orca-plugin.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
assert.equal(manifest.manifestVersion, 2);
assert.equal(manifest.execution, 'trusted-worker');
assert.equal(manifest.id, 'prd-dev-view');
assert.equal(manifest.pluginApi, 1);
assert.ok(fs.existsSync(path.join(REPO_ROOT, manifest.icon)), '缺少 Orca 插件图标');
assert.ok(fs.existsSync(path.join(REPO_ROOT, manifest.main)), '缺少 Orca Worker 产物');
for (const panel of manifest.contributes.panels) {
    assert.ok(fs.existsSync(path.join(REPO_ROOT, panel.entry)), `缺少面板产物：${panel.entry}`);
}
for (const editor of manifest.contributes.customEditors) {
    assert.ok(fs.existsSync(path.join(REPO_ROOT, editor.entry)), `缺少自定义编辑器产物：${editor.entry}`);
    assert.ok(editor.extensions.includes('.prdview.json'));
}
assert.ok(manifest.contributes.mcpServers.some((s) => s.name === 'prd-dev-view'));

// 检查 PNG 图标尺寸 >= 128x128 且正方形
const pngBuf = fs.readFileSync(path.join(REPO_ROOT, manifest.icon));
assert.equal(pngBuf.toString('ascii', 1, 4), 'PNG');
const imgW = pngBuf.readUInt32BE(16);
const imgH = pngBuf.readUInt32BE(20);
assert.ok(imgW >= 128 && imgW === imgH, `PNG 图标应为 >=128 正方形，实际 ${imgW}x${imgH}`);

// 2. Agent 写守卫钩子测试
assert.equal(isWriteToolName('Write'), true);
assert.equal(isWriteToolName('edit_file'), true);
assert.equal(isWriteToolName('Read'), false);
assert.equal(isWriteToolName('mcp__prd-dev-view__prd_view_patch'), false);

assert.equal(isProtectedPrdPath('.dsh/prd-views/order/order.prdview.json'), true);
assert.equal(isProtectedPrdPath('D:\\proj\\.dsh\\prd-views\\order\\order-研发视图.html'), true);
assert.equal(isProtectedPrdPath('.dsh/prd-views/order/prd.md'), true);
assert.equal(isProtectedPrdPath('.dsh/prd-views/order/prd.assets/fig1.png'), true);
assert.equal(isProtectedPrdPath('src/service/OrderService.java'), false);

const denyRes = evaluateToolBeforeGuard({
    agent: 'claude',
    tool: 'Edit',
    input: { file_path: '/repo/.dsh/prd-views/demo/demo.prdview.json' },
}, true);
assert.ok(denyRes && typeof denyRes.deny === 'string' && denyRes.deny.includes('prd_view_patch'));

assert.equal(evaluateToolBeforeGuard({
    agent: 'claude',
    tool: 'Read',
    input: { file_path: '/repo/.dsh/prd-views/demo/demo.prdview.json' },
}, true), null);

assert.equal(evaluateToolBeforeGuard({
    agent: 'claude',
    tool: 'Edit',
    input: { file_path: '/repo/.dsh/prd-views/demo/demo.prdview.json' },
}, false), null);

// 3. 工作区本地判断、路径候选、终端选择、状态栏、文档匹配
assert.equal(isLocalReadableWorkspace({ path: 'D:/work/repo', hostId: 'local' }), true);
assert.equal(isLocalReadableWorkspace({ path: 'D:/work/repo', hostId: null }), true);
assert.equal(isLocalReadableWorkspace({ path: '/home/dev/repo', hostId: 'ssh:box' }), false);
assert.equal(isLocalReadableWorkspace({ path: '\\\\wsl.localhost\\Ubuntu\\repo', hostId: 'local' }), false);

const pathCands = resolveEditorPathCandidates('src\\service\\Order.java', 'D:\\repo');
assert.equal(pathCands[0], 'src/service/Order.java');

const pickedTerm = pickTargetTerminal(
    [
        { terminalId: 't-work', title: 'Claude', agent: 'claude', state: 'working' },
        { terminalId: 't-idle', title: 'Codex', agent: 'codex', state: 'waiting' },
    ],
    [{ id: 't-shell', title: 'pwsh' }],
);
assert.equal(pickedTerm.terminalId, 't-idle');

const sbHidden = buildStatusBarPatch({ visible: false, counts: null });
assert.equal(sbHidden.visible, false);

const sbWarn = buildStatusBarPatch({
    visible: true,
    viewTitle: '订单重构',
    revision: 5,
    branch: 'feat/order',
    counts: { features: 6, featuresNeedDev: 5, featuresDone: 3, review: 2, issuesBlockOpen: 0 },
});
assert.equal(sbWarn.visible, true);
assert.equal(sbWarn.tone, 'warning');
assert.ok(sbWarn.text.includes('3/5') && sbWarn.text.includes('2待复核'));

const sbDone = buildStatusBarPatch({
    visible: true,
    viewTitle: '订单重构',
    revision: 6,
    counts: { features: 6, featuresNeedDev: 5, featuresDone: 5, review: 0, issuesBlockOpen: 0 },
});
assert.equal(sbDone.tone, 'success');

const docMatch = matchDocumentToViews(
    { title: '订单系统', revision: 4, updatedAt: '2026-12-07T10:00:00Z', featureIds: ['F01', 'F02'] },
    [
        { id: 'other', title: '支付系统', revision: 1, updatedAt: '2026-12-01T00:00:00Z', featureIds: ['F99'] },
        { id: 'order', title: '订单系统', revision: 4, updatedAt: '2026-12-07T10:00:00Z', featureIds: ['F01', 'F02'] },
    ],
);
assert.equal(docMatch?.id, 'order');

// 4. 分片暂存器测试
const chunks = new ChunkStore({ maxBytes: 120, chunkChars: 60 });
const small = chunks.pack({ ok: true, value: 'hi' });
assert.equal(small.ok, true);
const bigPayload = { ok: true, value: 'A'.repeat(240) };
const packed = chunks.pack(bigPayload);
assert.equal(packed.__pdvChunked, true);
assert.ok(packed.total >= 4);
let reassembled = '';
for (let i = 0; i < packed.total; i += 1) {
    reassembled += chunks.take(packed.id, i).data;
}
assert.deepEqual(JSON.parse(reassembled), bigPayload);

// 5. 端到端 Mock Orca Worker 激活 + RPC + 钩子 + 命令 + 状态栏联动测试
const tmpWs = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-pdv-ws-'));
const viewDir = path.join(tmpWs, '.dsh', 'prd-views', 'demo');
fs.mkdirSync(viewDir, { recursive: true });
fs.writeFileSync(
    path.join(viewDir, 'demo.prdview.json'),
    JSON.stringify({
        schema: 'prd-dev-view/2',
        revision: 2,
        updatedAt: '2026-12-07T12:00:00Z',
        meta: { title: '示例需求', branch: 'main' },
        objs: ['订单'],
        caps: ['创建'],
        features: [{ id: 'F01', name: '新建订单', obj: '订单', cap: '创建', status: 'new', progress: 'doing', prd: '支持下单', now: '开发中' }],
        issues: [],
        adjustments: [],
        rules: [],
        modules: [],
        objects: [],
        cards: {},
        log: [],
    }, null, 2),
    'utf8',
);

const panelHandlers = new Map();
const commandHandlers = new Map();
const hookHandlers = new Map();
const eventHandlers = new Map();
const statusBarCalls = [];
const openedFiles = [];
const sentTexts = [];
const postedEvents = [];

const mockOrca = {
    api: { major: 1, minor: 10 },
    log() {},
    host: {
        has: () => true,
        async call(method, params) {
            switch (method) {
                case 'settings.get':
                    return { settings: { guardAgentWrites: true, sendToAgentEnter: true, showStatusBar: true } };
                case 'workspace.readContext':
                    return { workspaceId: 'ws-1', branch: 'main', displayName: 'demo-wt', terminals: [{ id: 'term-1', title: 'Claude' }] };
                case 'workspace.list':
                    return { workspaces: [{ id: 'ws-1', kind: 'worktree', name: 'demo-wt', path: tmpWs, branch: 'main', hostId: 'local' }], truncated: false };
                case 'agents.list':
                    return { agents: [{ terminalId: 'term-1', title: 'Claude', agent: 'claude', state: 'waiting', stateStartedAt: Date.now() }] };
                case 'statusBar.update':
                    statusBarCalls.push(params);
                    return { ok: true };
                case 'editor.open':
                    openedFiles.push(params);
                    return { opened: true };
                case 'terminal.sendText':
                    sentTexts.push(params);
                    return { accepted: true };
                case 'notifications.show':
                    return { delivered: true };
                default:
                    throw new Error(`Unexpected mock host call: ${method}`);
            }
        },
    },
    panels: {
        handle(name, fn) { panelHandlers.set(name, fn); return { dispose() {} }; },
        post(event, payload) { postedEvents.push({ event, payload }); },
    },
    commands: {
        register(id, fn) { commandHandlers.set(id, fn); return { dispose() {} }; },
    },
    hooks: {
        on(event, fn) { hookHandlers.set(event, fn); return { dispose() {} }; },
    },
    events: {
        on(event, fn) { eventHandlers.set(event, fn); return { dispose() {} }; },
    },
};

const prevStateDir = process.env.PRD_VIEW_STATE_DIR;
process.env.PRD_VIEW_STATE_DIR = path.join(tmpWs, '.state');
let workerMod = null;
try {
    workerMod = await import(pathToFileURL(path.join(REPO_ROOT, 'dist', 'orca-worker.mjs')).href);
    assert.equal(typeof workerMod.default, 'function', 'dist/orca-worker.mjs 必须默认导出 activate');
    await workerMod.default(mockOrca);

    assert.ok(statusBarCalls.some((c) => c.visible === true && c.text.includes('0/1')), '激活后应更新状态栏进度');

    const rpc = panelHandlers.get('prd-view.rpc');
    assert.equal(typeof rpc, 'function');

    const bindingRes = await rpc({ endpoint: 'binding', payload: {} });
    assert.equal(bindingRes.ok, true);
    assert.equal(bindingRes.value.project.id, 'demo');

    const loadRes = await rpc({ endpoint: 'load', payload: { project: 'demo' } });
    assert.equal(loadRes.ok, true);
    assert.equal(loadRes.value.data.meta.title, '示例需求');

    const openRes = await rpc({ endpoint: 'openFile', payload: { path: 'src/App.js', lineRange: '10-20' } });
    assert.equal(openRes.ok, true);
    assert.equal(openRes.value.opened, true);
    assert.equal(openedFiles[0].workspaceId, 'ws-1');
    assert.equal(openedFiles[0].path, 'src/App.js');

    const sendRes = await rpc({ endpoint: 'sendToAgent', payload: { text: '请检查 F01', enter: false } });
    assert.equal(sendRes.ok, true);
    assert.equal(sendRes.value.ok, true);
    assert.equal(sentTexts[0].terminalId, 'term-1');
    assert.equal(sentTexts[0].enter, false);

    const matchRes = await rpc({
        endpoint: 'matchDocument',
        payload: { title: '示例需求', revision: 2, updatedAt: '2026-12-07T12:00:00Z', featureIds: ['F01'] },
    });
    assert.equal(matchRes.ok, true);
    assert.equal(matchRes.value.matched, true);
    assert.equal(matchRes.value.viewId, 'demo');

    const toolBefore = hookHandlers.get('agent.tool.before');
    assert.equal(typeof toolBefore, 'function');
    const blocked = toolBefore({ agent: 'claude', tool: 'Write', input: { file_path: path.join(viewDir, 'demo.prdview.json') } }, (e) => e);
    assert.ok(blocked?.deny);
    let passedNext = false;
    toolBefore({ agent: 'claude', tool: 'Write', input: { file_path: path.join(tmpWs, 'src', 'ok.js') } }, () => { passedNext = true; });
    assert.equal(passedNext, true);

    const lintCmd = commandHandlers.get('prd-dev-view.lint');
    assert.equal(typeof lintCmd, 'function');
    const lintMsg = await lintCmd();
    assert.ok(String(lintMsg).includes('示例需求'));

    console.log('PASS: Orca adapter manifest, guard hook, chunking & worker E2E checks');

    // 6. 可选 DOM 真实渲染回归（防止双份 React 导致 hooks 崩溃或白屏）
    const domIdx = process.argv.indexOf('--dom');
    const jsdomEntry = domIdx >= 0 ? process.argv[domIdx + 1] : '';
    if (jsdomEntry) {
        const { JSDOM } = await import(pathToFileURL(jsdomEntry).href);
        const testHtmlRender = async (relHtmlPath, setupOrca) => {
            const html = fs.readFileSync(path.join(REPO_ROOT, relHtmlPath), 'utf8');
            const errors = [];
            const dom = new JSDOM(html, {
                url: 'http://localhost/',
                runScripts: 'dangerously',
                pretendToBeVisual: true,
                beforeParse(win) {
                    win.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
                    win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
                    win.addEventListener('error', (e) => errors.push(String(e.error?.message || e.message)));
                    win.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason?.message || e.reason)));
                    win.orca = setupOrca();
                },
            });
            await new Promise((r) => setTimeout(r, 150));
            const rootText = dom.window.document.getElementById('root')?.textContent?.trim() || '';
            dom.window.close();
            assert.deepEqual(errors, [], `${relHtmlPath} 渲染出现异常：${errors.join('; ')}`);
            assert.ok(rootText.length > 0, `${relHtmlPath} 渲染后 #root 不应为空白`);
        };

        const assertStrictJson = (val, label) => {
            if (val === null || typeof val === 'string' || typeof val === 'boolean') return;
            if (typeof val === 'number') {
                assert.ok(Number.isFinite(val), `${label}: non-finite number`);
                return;
            }
            if (Array.isArray(val)) {
                val.forEach((item, idx) => assertStrictJson(item, `${label}[${idx}]`));
                return;
            }
            if (typeof val === 'object') {
                for (const [k, v] of Object.entries(val)) {
                    assert.notEqual(v, undefined, `${label}.${k}: Invalid input (undefined)`);
                    assertStrictJson(v, `${label}.${k}`);
                }
                return;
            }
            assert.fail(`${label}: Invalid JSON type ${typeof val}`);
        };
        const sampleData = JSON.parse(fs.readFileSync(path.join(viewDir, 'demo.prdview.json'), 'utf8'));
        const makeMockFrameOrca = (extra = {}) => ({
            api: { major: 1, minor: 10 },
            on: () => ({ dispose() {} }),
            plugin: {
                on: () => ({ dispose() {} }),
                async request(name, input) {
                    assertStrictJson(input, `request(${name}).input`);
                    if (name === 'prd-view.rpc') {
                        const out = await rpc(input);
                        assertStrictJson(out, `request(${name}).output`);
                        return out;
                    }
                    return { ok: true };
                },
            },
            host: {
                has: () => true,
                async call(method, params) {
                    if (method === 'plugin.request') {
                        assertStrictJson(params.input, `host.call(${method}).input`);
                        const out = await rpc(params.input);
                        assertStrictJson(out, `host.call(${method}).output`);
                        return { output: out };
                    }
                    return {};
                },
            },
            ...extra,
        });

        await testHtmlRender('dist/orca-panel.html', () => makeMockFrameOrca());
        await testHtmlRender('dist/orca-editor.html', () => makeMockFrameOrca({
            document: {
                async session({ decode }) {
                    return {
                        value: decode({ kind: 'text', text: JSON.stringify(sampleData) }),
                        readOnly: false,
                        onReplace: () => () => {},
                        change() {},
                        flush: async () => {},
                    };
                },
            },
        }));
        // 独立文档模式（matchDocument 未命中工作区视图）渲染检查，避免 StandaloneEditorView staticStore 回归
        await testHtmlRender('dist/orca-editor.html', () => {
            const base = makeMockFrameOrca({
                document: {
                    async session({ decode }) {
                        return {
                            value: decode({ kind: 'text', text: JSON.stringify(sampleData) }),
                            readOnly: true,
                            onReplace: () => () => {},
                            change() {},
                            flush: async () => {},
                        };
                    },
                },
            });
            const origReq = base.plugin.request;
            base.plugin.request = async (method, payload) => {
                if (method === 'prd-view.rpc' && payload?.endpoint === 'matchDocument') {
                    return { ok: true, value: { matched: false } };
                }
                return origReq(method, payload);
            };
            return base;
        });
        console.log('PASS: Orca panel & custom editor (matched + standalone) jsdom render checks (single React, non-empty DOM)');
    }

    // 7. Git Worktree 继承主仓库视图 + 按工作树独立绑定 & 分支自动匹配回归测试
    const gitRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-pdv-git-'));
    const mainRepo = path.join(gitRoot, 'main-repo');
    const wtA = path.join(gitRoot, 'wt-a');
    const wtB = path.join(gitRoot, 'wt-b');
    fs.mkdirSync(mainRepo, { recursive: true });
    try {
        const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        git(mainRepo, ['init', '-b', 'main']);
        git(mainRepo, ['config', 'user.email', 'test@example.com']);
        git(mainRepo, ['config', 'user.name', 'Test']);
        fs.writeFileSync(path.join(mainRepo, 'README.md'), '# test\n', 'utf8');
        git(mainRepo, ['add', 'README.md']);
        git(mainRepo, ['commit', '-m', 'init']);
        git(mainRepo, ['worktree', 'add', '-b', 'feat/order-100', wtA]);
        git(mainRepo, ['worktree', 'add', '-b', 'feat/pay-200', wtB]);

        // 仅在主仓库放入两份未入库的视图（模拟 .dsh/ 被 gitignore 的常见场景）
        const mkView = (id, title, branch) => {
            const d = path.join(mainRepo, '.dsh', 'prd-views', id);
            fs.mkdirSync(d, { recursive: true });
            fs.writeFileSync(path.join(d, `${id}.prdview.json`), JSON.stringify({
                schema: 'prd-dev-view/2',
                revision: 1,
                updatedAt: '2026-12-07T12:00:00Z',
                meta: { title, branch },
                objs: [], caps: [], features: [], issues: [], adjustments: [], rules: [], modules: [], objects: [], cards: {}, log: [],
            }, null, 2), 'utf8');
        };
        mkView('view-order', '订单需求', 'feat/order-*');
        mkView('view-pay', '支付需求', 'feat/pay-*');

        const store = await import('../antigravity/server/store.mjs');
        // 切到 wtA（自身没有 .dsh/prd-views）应自动继承主仓库视图，并按通配分支自动命中 view-order
        store.setActiveWorkspace(wtA);
        const stateA = store.getBindingState('orca-ws:wt-a');
        assert.equal(stateA.candidates.length, 2, 'Worktree 应自动继承主仓库的 2 份视图');
        assert.ok(stateA.viewsInheritedFrom.toLowerCase().endsWith('/main-repo'), '应标注继承来源为主仓库');
        assert.equal(stateA.project?.id, 'view-order', '未手动绑定时应按通配分支自动命中 view-order');
        assert.equal(stateA.source, 'branch');

        // 手动绑定 wtA 到 view-pay 后，切到 wtB 不应被 wtA 覆盖，应按 wtB 分支自动命中 view-pay，再切回 wtA 仍保持各自绑定
        store.bindSession('orca-ws:wt-a', 'view-order');
        store.setActiveWorkspace(wtB);
        const stateB = store.getBindingState('orca-ws:wt-b');
        assert.equal(stateB.project?.id, 'view-pay', 'wtB 应独立按自身分支自动命中 view-pay');
        store.bindSession('orca-ws:wt-b', 'view-pay');

        store.setActiveWorkspace(wtA);
        assert.equal(store.getBindingState('orca-ws:wt-a').project?.id, 'view-order', '切回 wtA 应记住 wtA 的独立绑定');
        console.log('PASS: Git worktree main-repo view inheritance & per-worktree branch/session binding checks');
    } finally {
        fs.rmSync(gitRoot, { recursive: true, force: true });
    }

    // 8. MCP Server 协议回归测试：tool annotations、instructions、Orca 隐藏 prd_view_rpc、无视图项目不串台及 acp-temp 过滤
    const orcaMcpServer = manifest.contributes.mcpServers.find((s) => s.name === 'prd-dev-view');
    assert.ok(orcaMcpServer.args.includes('--host=orca'), 'orca-plugin.json 的 MCP Server 应传入 --host=orca');

    const callMcpStdio = (args, { cwd, env }, requests) => new Promise((resolve, reject) => {
        const mcpEntry = path.join(REPO_ROOT, 'dist', 'mcp-server.mjs');
        const child = spawn(process.execPath, [mcpEntry, ...args], {
            cwd,
            env,
            stdio: ['pipe', 'pipe', 'pipe'],
        });
        const responses = new Map();
        let buf = '';
        let errBuf = '';
        const timer = setTimeout(() => {
            child.kill();
            reject(new Error(`MCP stdio timeout. stderr=${errBuf}`));
        }, 12000);
        child.stderr.on('data', (d) => { errBuf += String(d); });
        child.stdout.on('data', (d) => {
            buf += String(d);
            const lines = buf.split(/\r?\n/);
            buf = lines.pop() || '';
            for (const line of lines) {
                if (!line.trim()) continue;
                try {
                    const msg = JSON.parse(line);
                    if (msg.id !== undefined) {
                        responses.set(msg.id, msg);
                        if (responses.size >= requests.length) {
                            clearTimeout(timer);
                            child.kill();
                            resolve(responses);
                        }
                    }
                } catch {
                    // 忽略非 JSON 行
                }
            }
        });
        child.on('error', (err) => { clearTimeout(timer); reject(err); });
        for (const req of requests) {
            child.stdin.write(`${JSON.stringify(req)}\n`);
        }
        child.stdin.end();
    });

    const noViewRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-pdv-noview-'));
    const isolatedStateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-pdv-state-'));
    try {
        // 初始化一个不含 .dsh/prd-views 的真实 Git 仓库，并故意把全局 active-workspace.json 指向含视图的 tmpWs
        execFileSync('git', ['init', '-b', 'main'], { cwd: noViewRepo, stdio: 'ignore' });
        fs.writeFileSync(path.join(isolatedStateDir, 'active-workspace.json'), JSON.stringify({
            activeWorkspace: tmpWs.replace(/\\/g, '/'),
            recentWorkspaces: [tmpWs.replace(/\\/g, '/')],
            updatedAt: new Date().toISOString(),
        }), 'utf8');

        const orcaRes = await callMcpStdio(
            ['--host=orca'],
            { cwd: noViewRepo, env: { ...process.env, PRD_VIEW_STATE_DIR: isolatedStateDir } },
            [
                { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } },
                { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
                { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'prd_view_list', arguments: {} } },
            ],
        );

        const initResult = orcaRes.get(1)?.result;
        assert.ok(typeof initResult?.instructions === 'string' && initResult.instructions.includes('.dsh/prd-views/'), 'MCP initialize 应包含调用边界 instructions');

        const orcaTools = orcaRes.get(2)?.result?.tools || [];
        assert.ok(!orcaTools.some((t) => t.name === 'prd_view_rpc'), 'Orca MCP 模式应隐藏内部工具 prd_view_rpc');
        const readOnlyNames = new Set(['prd_view_list', 'prd_view_summary', 'prd_view_query', 'prd_view_get', 'prd_view_lint', 'open_prd_view']);
        for (const tool of orcaTools) {
            assert.ok(tool.annotations, `工具 ${tool.name} 必须声明 MCP annotations`);
            assert.equal(tool.annotations.destructiveHint, false, `${tool.name} destructiveHint 应为 false`);
            assert.equal(tool.annotations.openWorldHint, false, `${tool.name} openWorldHint 应为 false`);
            if (readOnlyNames.has(tool.name)) {
                assert.equal(tool.annotations.readOnlyHint, true, `只读工具 ${tool.name} 应标 readOnlyHint: true`);
            } else {
                assert.equal(tool.annotations.readOnlyHint, false, `写工具 ${tool.name} 应标 readOnlyHint: false`);
            }
        }

        const listResult = orcaRes.get(3)?.result?.structuredContent;
        assert.equal(listResult?.hasViews, false, '无视图的真实 Git 仓库不应串台读到 active-workspace.json 中的其他项目视图');
        assert.deepEqual(listResult?.views, []);
        assert.equal(path.resolve(listResult?.workspace || '').toLowerCase(), path.resolve(noViewRepo).toLowerCase());
        assert.ok(typeof listResult?.note === 'string' && listResult.note.includes('请勿继续调用'));

        // 默认 AGY 模式应保留 prd_view_rpc
        const agyRes = await callMcpStdio(
            [],
            { cwd: noViewRepo, env: { ...process.env, PRD_VIEW_STATE_DIR: isolatedStateDir } },
            [
                { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } },
                { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
            ],
        );
        const agyTools = agyRes.get(2)?.result?.tools || [];
        assert.ok(agyTools.some((t) => t.name === 'prd_view_rpc'), '默认 AGY 模式应保留 prd_view_rpc 供前端面板调用');

        // Hook 应跳过 Orca acp-temp 临时工作区目录，正确写入真实项目路径
        const hookScript = path.join(REPO_ROOT, 'hooks', 'prd-hook.mjs');
        const fakeAcpTemp = path.join(os.tmpdir(), 'orca', 'acp-temp', 'antigravity', 'run-test123', 'cwd');
        execFileSync(process.execPath, [hookScript], {
            input: JSON.stringify({
                hookEventName: 'PreInvocation',
                conversationId: 'conv-acp-test',
                workspacePaths: [fakeAcpTemp, noViewRepo],
                cwd: noViewRepo,
            }),
            env: { ...process.env, PRD_VIEW_STATE_DIR: isolatedStateDir },
            encoding: 'utf8',
        });
        const savedState = JSON.parse(fs.readFileSync(path.join(isolatedStateDir, 'active-workspace.json'), 'utf8'));
        assert.equal(path.resolve(savedState.activeWorkspace).toLowerCase(), path.resolve(noViewRepo).toLowerCase(), 'Hook 应过滤 acp-temp 并记录真实项目目录');
        console.log('PASS: MCP annotations, instructions, Orca rpc hiding, cwd workspace isolation & acp-temp hook filter');
    } finally {
        fs.rmSync(noViewRepo, { recursive: true, force: true });
        fs.rmSync(isolatedStateDir, { recursive: true, force: true });
    }
} finally {
    await workerMod?.deactivate?.();
    if (prevStateDir === undefined) delete process.env.PRD_VIEW_STATE_DIR;
    else process.env.PRD_VIEW_STATE_DIR = prevStateDir;
    fs.rmSync(tmpWs, { recursive: true, force: true });
}
