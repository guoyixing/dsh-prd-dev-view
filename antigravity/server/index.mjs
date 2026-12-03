/**
 * Antigravity PRD 研发视图 MCP App Server
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
    CallToolRequestSchema,
    ListResourcesRequestSchema,
    ListToolsRequestSchema,
    ReadResourceRequestSchema,
    RootsListChangedNotificationSchema,
} from '@modelcontextprotocol/sdk/types.js';
import {
    COLLECTIONS,
    FEATURE_PROGRESS_LABELS,
    FEATURE_STATUS_LABELS,
    advanceViewBaseline,
    applyPatch,
    applyUiOps,
    bindSession,
    computeDerived,
    createViewTask,
    discoverViews,
    exportViewHtml,
    getBindingState,
    getCodeStatus,
    inspectPrdFile,
    listCreateTasks,
    loadViewPayload,
    readJsonSafe,
    readPrdContent,
    resolveView,
    setDetectedWorkspaceRoot,
    setViewPrd,
    syncViewWithCode,
} from './store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_URI = 'ui://prd-dev-view/app.html';
const FOCUS_URI = 'prd-view://focus';
function resolveAppHtmlPath() {
    if (process.env.PRD_VIEW_APP_HTML) {
        return path.resolve(process.env.PRD_VIEW_APP_HTML);
    }
    const candidates = [
        path.resolve(__dirname, 'app.html'),
        path.resolve(__dirname, '../../dist/app.html'),
        path.resolve(__dirname, '../ui/dist/app.html'),
    ];
    return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}
const APP_HTML_PATH = resolveAppHtmlPath();
let latestFocusContext = '';

const server = new Server(
    { name: 'prd-dev-view', version: '1.0.0' },
    { capabilities: { tools: {}, resources: {} } },
);

let rootsReadyPromise = Promise.resolve();
async function refreshRootsFromClient() {
    if (process.env.PRD_VIEW_WORKSPACE) {
        return;
    }
    try {
        const res = await server.listRoots();
        const roots = Array.isArray(res?.roots) ? res.roots : [];
        const fileRoot = roots.find((r) => typeof r?.uri === 'string' && r.uri.startsWith('file://'));
        if (fileRoot) {
            const fsPath = fileURLToPath(fileRoot.uri);
            if (fsPath && fs.existsSync(fsPath)) {
                setDetectedWorkspaceRoot(fsPath);
            }
        }
    } catch {
        // 宿主不支持 roots/list 时自动回退到 process.cwd() 向上探测
    }
}

server.oninitialized = () => {
    rootsReadyPromise = Promise.race([
        refreshRootsFromClient(),
        new Promise((resolve) => setTimeout(resolve, 400)),
    ]);
};

server.setNotificationHandler(RootsListChangedNotificationSchema, async () => {
    await refreshRootsFromClient();
});

server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
        {
            uri: APP_URI,
            name: 'PRD 研发视图面板',
            description: '交互式 PRD 研发视图（总览、功能矩阵、完整卡片、问题改造清单、业务全貌、共用规则）',
            mimeType: 'text/html;profile=mcp-app',
            _meta: { ui: { prefersBorder: false } },
        },
        {
            uri: FOCUS_URI,
            name: '研发视图当前上下文',
            description: '当前研发视图面板位置、选中条目及用户附加的待讨论条目',
            mimeType: 'text/plain',
        },
    ],
}));

server.setRequestHandler(ReadResourceRequestSchema, async (req) => {
    if (req.params.uri === FOCUS_URI) {
        let text = latestFocusContext;
        if (!text) {
            try {
                const view = resolveView();
                const data = readJsonSafe(view.jsonPath);
                text = `视图：${data.meta?.title || view.title}（修订 ${data.revision ?? 0}）`;
            } catch {
                text = '当前未绑定研发视图。';
            }
        }
        return {
            contents: [
                {
                    uri: FOCUS_URI,
                    mimeType: 'text/plain',
                    text,
                },
            ],
        };
    }
    if (req.params.uri !== APP_URI) {
        throw new Error(`未知资源：${req.params.uri}`);
    }
    if (!fs.existsSync(APP_HTML_PATH)) {
        throw new Error(`面板前端尚未构建，缺少文件：${APP_HTML_PATH}`);
    }
    const html = fs.readFileSync(APP_HTML_PATH, 'utf8');
    return {
        contents: [
            {
                uri: APP_URI,
                mimeType: 'text/html;profile=mcp-app',
                text: html,
                _meta: { ui: { prefersBorder: false } },
            },
        ],
    };
});

const TOOLS = [
    {
        name: 'open_prd_view',
        title: 'PRD 研发视图',
        description: '打开或刷新 PRD 研发视图交互面板（侧边面板 / 左侧全屏入口），可选指定视图名、定位条目 ID（如 F05、Q03、A04），并支持直接打开功能卡片的脑图/流程图。',
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：指定要打开的研发视图名称' },
                focus: { type: 'string', description: '可选：打开后直接定位的条目 ID，如 F05 / Q03 / A04 / G01' },
                openCard: { type: 'boolean', description: '可选：当 focus 为功能 ID（如 F05）时，是否直接进入完整功能卡片页' },
                layout: { type: 'string', enum: ['mind', 'flow', 'simple'], description: '可选：配合 openCard=true 指定打开卡片子视图（mind=新逻辑与影响脑图，flow=关系流程图，simple=简版卡片）' },
            },
        },
        _meta: {
            ui: { resourceUri: APP_URI },
            'com.google.antigravity/ui': {
                entrypoints: [
                    { type: 'aux_pane', title: '研发视图' },
                    { type: 'global', title: 'PRD 研发视图' },
                ],
            },
        },
    },
    {
        name: 'prd_view_rpc',
        title: 'PRD View App RPC',
        description: '仅限前端研发视图面板调用的内部 RPC 桥接工具。',
        inputSchema: {
            type: 'object',
            properties: {
                endpoint: { type: 'string' },
                payload: { type: 'object' },
            },
            required: ['endpoint'],
        },
        _meta: {
            ui: { visibility: ['app'] },
        },
    },
    {
        name: 'prd_view_list',
        title: '列出研发视图',
        description: '列出当前工作区 .dsh/prd-views/ 下全部研发视图及当前绑定状态。',
        inputSchema: { type: 'object', properties: {} },
    },
    {
        name: 'prd_view_bind',
        title: '绑定研发视图',
        description: '绑定当前研发视图（面板与对话实时同步，不动 DSH 原 creationTaskId 字段）；传空字符串可取消绑定。',
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '目标视图名称；传空表示解除绑定' },
            },
        },
    },
    {
        name: 'prd_view_summary',
        title: '研发视图总览',
        description: '读取研发视图的统计概览、阻塞问题、待复核清单与最近修订日志。',
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：指定视图名称，不传则使用当前绑定视图' },
            },
        },
    },
    {
        name: 'prd_view_query',
        title: '查询研发视图条目',
        description: '按集合与条件筛选研发视图中的功能、问题、调整项、规则、模块或业务对象。查询 features 时同时返回改动类型（status）与开发进度（progress，自动结合关联改造项推导）。',
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：指定视图名称' },
                type: { type: 'string', enum: COLLECTIONS, description: '集合名称，默认 features' },
                status: { type: 'string', description: '按 status（改动类型/性质）过滤；features 取值 new(新增)/change(改造)/minor(小改)/ok(无需改，非已完成)/pending(待定)' },
                progress: { type: 'string', description: '按 progress（开发/处理进度）过滤；features 支持 todo(待开发)/doing(开发中)/done(已完成)/verified(已验证)/na(无需改)；issues 支持 open/answered/resolved/wontfix/superseded；adjustments 支持 todo/doing/done/verified/dropped/superseded' },
                sev: { type: 'string', description: '按严重度过滤（block/impact/low）' },
                review: { type: 'string', description: '按复核状态过滤（pending/none）' },
                search: { type: 'string', description: '关键字搜索' },
            },
        },
    },
    {
        name: 'prd_view_get',
        title: '读取研发视图单条详情',
        description: '按 ID（如 F05、Q03、A04、G01、M02、O01）读取完整条目内容，可选附带深度卡片。',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: '条目 ID' },
                view: { type: 'string', description: '可选：指定视图名称' },
                withCard: { type: 'boolean', description: '是否同时返回 cards[id] 深度卡片' },
            },
            required: ['id'],
        },
    },
    {
        name: 'prd_view_patch',
        title: '更新研发视图',
        description: '以结构化补丁安全更新 .prdview.json（自动校验代码证据行号、递增 revision、写 log/history 并自动重导出 HTML）。重要约束：features[].status 表示需求改动类型（new 新增 / change 改造 / minor 小改 / ok 无需改 / pending 待定），ok 意为“无需改”而非“已完成”；功能开发完成后禁止将 status 从 new/change/minor 改为 ok，应保持 status 不变，并更新关联 adjustments[].progress 为 done/verified（无关联改造项时更新 features[].progress 为 todo/doing/done/verified）。',
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：指定视图名称' },
                summary: { type: 'string', description: '本次修订摘要（写入 log）' },
                actor: { type: 'string', description: '默认 model' },
                meta: { type: 'object', description: '可选：更新 meta 局部字段' },
                updates: {
                    type: 'array',
                    items: { type: 'object' },
                    description: '更新条目数组，每项为 { collection, id, set, unset?, reason?, confirmNoChange? }。注意：禁止在功能开发完成后将 features[].status 改为 ok（除非确属需求核对勘误确认原本无需改动并显式传 confirmNoChange: true）',
                },
                adds: { type: 'array', items: { type: 'object' }, description: '新增条目数组，每项为 { collection, item, reason? }' },
                cards: { type: 'object', description: '可选：更新深度卡片映射（按功能 ID 局部合并，含 impl 新逻辑与影响脑图）' },
                skipEvidenceCheck: { type: 'boolean', description: '是否跳过代码证据存在性与行号校验' },
            },
            required: ['summary'],
        },
    },
    {
        name: 'prd_view_sync',
        title: '同步代码基线',
        description: '对比 Git 改动与代码证据，将受影响条目标记为待复核，并自动重导出 HTML；支持多分支与 * 通配符匹配；传入 advanceBaseline=true 可推进基线到当前 HEAD。',
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：指定视图名称' },
                force: { type: 'boolean', description: '分支不一致或仍有待复核项时是否强制执行，默认 false' },
                advanceBaseline: { type: 'boolean', description: '是否将代码基线推进到最新 Git HEAD（默认 false，执行常规代码同步）' },
            },
        },
    },
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
    await rootsReadyPromise;
    const { name, arguments: args = {} } = req.params;
    try {
        if (name === 'open_prd_view') {
            return handleOpenPrdView(args);
        }
        if (name === 'prd_view_rpc') {
            return await handleAppRpc(args.endpoint, args.payload || {});
        }
        if (name === 'prd_view_list') {
            const state = getBindingState();
            return okJson({ binding: state, views: discoverViews() });
        }
        if (name === 'prd_view_bind') {
            const state = bindSession(undefined, args.view || null);
            return okJson(state);
        }
        if (name === 'prd_view_summary') {
            const payload = loadViewPayload(args.view);
            const pendingReviews = [
                ...(payload.data.features || []).map((x) => ({ col: 'features', x })),
                ...(payload.data.issues || []).map((x) => ({ col: 'issues', x })),
                ...(payload.data.adjustments || []).map((x) => ({ col: 'adjustments', x })),
            ]
                .filter(({ x }) => x.review?.state === 'pending')
                .map(({ col, x }) => ({ collection: col, id: x.id, title: x.name || x.title || '' }));
            return okJson({
                view: payload.project.id,
                revision: payload.data.revision,
                updatedAt: payload.data.updatedAt,
                meta: payload.data.meta,
                counts: payload.derived.counts,
                pendingReviews,
                recentLogs: (payload.data.log || []).slice(-5),
            });
        }
        if (name === 'prd_view_query') {
            return handleModelQuery(args);
        }
        if (name === 'prd_view_get') {
            return handleModelGet(args);
        }
        if (name === 'prd_view_patch') {
            const res = applyPatch(
                args.view,
                {
                    summary: args.summary,
                    actor: args.actor || 'model',
                    meta: args.meta,
                    updates: args.updates,
                    adds: args.adds,
                    cards: args.cards,
                },
                { skipEvidenceCheck: Boolean(args.skipEvidenceCheck), autoExport: true },
            );
            return okJson(res);
        }
        if (name === 'prd_view_sync') {
            if (args.advanceBaseline === true) {
                return okJson(advanceViewBaseline(args.view, { force: args.force === true }));
            }
            return okJson(syncViewWithCode(args.view, { force: args.force === true }));
        }
        return errJson(`未知工具：${name}`);
    } catch (err) {
        return errJson(err instanceof Error ? err.message : String(err));
    }
});

function handleOpenPrdView(args) {
    if (args.view) {
        bindSession(undefined, args.view);
    }
    const state = getBindingState();
    const structured = {
        view: state.project?.id || null,
        title: state.project?.title || null,
        focus: args.focus || null,
        openCard: Boolean(args.openCard),
        layout: args.layout || null,
        source: state.source,
        availableViews: state.candidates.map((c) => c.id),
    };
    const summaryText = state.project
        ? `已打开研发视图面板：「${state.project.title}」（修订 ${state.project.revision}）${args.focus ? `，定位条目 ${args.focus}${args.openCard ? '（进入完整卡片）' : ''}` : ''}。`
        : '已打开研发视图面板（当前工作区暂无已绑定视图，请在面板中选择）。';

    return {
        content: [{ type: 'text', text: summaryText }],
        structuredContent: structured,
    };
}

async function handleAppRpc(endpoint, payload) {
    try {
        const value = await dispatchRpc(endpoint, payload);
        return {
            content: [{ type: 'text', text: JSON.stringify({ ok: true }) }],
            structuredContent: { ok: true, value },
        };
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
            content: [{ type: 'text', text: JSON.stringify({ ok: false, error: { message } }) }],
            structuredContent: { ok: false, error: { message } },
        };
    }
}

async function dispatchRpc(endpoint, payload) {
    // 面板统一不传写死的独立 sessionId，走统一活跃键，与对话 100% 同步
    const sid = undefined;
    switch (endpoint) {
        case 'binding':
            return getBindingState(sid);
        case 'bind':
            return bindSession(sid, payload.project);
        case 'projects':
            return discoverViews();
        case 'load':
            return loadViewPayload(payload.project, sid);
        case 'prdContent':
            return readPrdContent(payload.project, sid);
        case 'status': {
            const view = resolveView(payload.project, sid);
            const data = readJsonSafe(view.jsonPath);
            return { revision: data.revision, updatedAt: data.updatedAt };
        }
        case 'apply':
            return applyUiOps(payload.project, payload, sid);
        case 'codeStatus':
            return getCodeStatus(payload.project, sid);
        case 'sync':
            return syncViewWithCode(payload.project, { force: payload.force === true }, sid);
        case 'export': {
            const view = resolveView(payload.project, sid);
            return exportViewHtml(view);
        }
        case 'inspectPrd':
            return inspectPrdFile(payload.path);
        case 'setPrd':
            return setViewPrd(payload.project, payload.path || undefined, sid);
        case 'createTask':
            return createViewTask({ ...payload, sessionId: sid });
        case 'creationTasks':
            return listCreateTasks(sid);
        case 'retryCreation':
            return listCreateTasks(sid).find((t) => t.id === payload.id) || null;
        case 'setContext':
            latestFocusContext = String(payload.text || '');
            return { ok: true };
        case 'getGeneration': {
            const view = resolveView(payload.project, sid);
            const data = readJsonSafe(view.jsonPath);
            const hasContent = (data.features || []).length > 0;
            return {
                phase: hasContent ? 'complete' : 'pending',
                quiet: hasContent,
                updatedAt: data.updatedAt || null,
            };
        }
        default:
            throw new Error(`当前版本暂未开放面板端点：${endpoint}`);
    }
}

function handleModelQuery(args) {
    const view = resolveView(args.view);
    const data = readJsonSafe(view.jsonPath);
    const type = args.type || 'features';
    if (!COLLECTIONS.includes(type)) {
        throw new Error(`不支持的集合类型：${type}`);
    }
    const derived = type === 'features' ? computeDerived(data) : null;
    let items = data[type] || [];
    if (args.status) {
        items = items.filter((x) => x.status === args.status);
    }
    if (args.progress) {
        if (type === 'features') {
            items = items.filter((x) => (derived.featureProgress[x.id]?.state || 'todo') === args.progress);
        } else {
            items = items.filter((x) => x.progress === args.progress);
        }
    }
    if (args.sev) {
        items = items.filter((x) => x.sev === args.sev);
    }
    if (args.review) {
        items = items.filter((x) => (x.review?.state || 'none') === args.review);
    }
    if (args.search) {
        const kw = String(args.search).toLowerCase();
        items = items.filter((x) => JSON.stringify(x).toLowerCase().includes(kw));
    }
    const brief = items.map((x) => {
        if (type === 'features') {
            const fp = derived.featureProgress[x.id] || { state: 'todo', source: 'derived', adjDone: 0, adjTotal: 0 };
            return {
                id: x.id,
                title: x.name || x.title || '',
                status: x.status,
                statusLabel: FEATURE_STATUS_LABELS[x.status] || x.status,
                progress: fp.state,
                progressLabel: FEATURE_PROGRESS_LABELS[fp.state] || fp.state,
                progressSource: fp.source,
                adjProgress: fp.adjTotal ? `${fp.adjDone}/${fp.adjTotal}` : undefined,
                obj: x.obj,
                cap: x.cap,
                review: x.review?.state || null,
            };
        }
        return {
            id: x.id,
            title: x.name || x.title || '',
            status: x.status,
            progress: x.progress,
            sev: x.sev,
            obj: x.obj,
            cap: x.cap,
            review: x.review?.state || null,
        };
    });
    return okJson({ view: view.id, type, total: brief.length, items: brief });
}

function handleModelGet(args) {
    const view = resolveView(args.view);
    const data = readJsonSafe(view.jsonPath);
    for (const col of COLLECTIONS) {
        const found = (data[col] || []).find((x) => x.id === args.id);
        if (found) {
            const result = { view: view.id, collection: col, item: found };
            if (col === 'features') {
                const derived = computeDerived(data);
                const fp = derived.featureProgress[args.id];
                result.statusLabel = FEATURE_STATUS_LABELS[found.status] || found.status;
                result.derivedProgress = fp;
                result.progressLabel = FEATURE_PROGRESS_LABELS[fp?.state] || fp?.state;
                result.linkedAdjustments = derived.featureAdj[args.id] || [];
                result.linkedIssues = derived.featureQs[args.id] || [];
            }
            if (args.withCard && data.cards?.[args.id]) {
                result.card = data.cards[args.id];
            }
            return okJson(result);
        }
    }
    throw new Error(`在视图「${view.id}」中未找到条目：${args.id}`);
}

function okJson(obj) {
    return {
        content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }],
        structuredContent: obj,
    };
}

function errJson(message) {
    return {
        isError: true,
        content: [{ type: 'text', text: `[prd-dev-view] ${message}` }],
    };
}

const transport = new StdioServerTransport();
await server.connect(transport);
