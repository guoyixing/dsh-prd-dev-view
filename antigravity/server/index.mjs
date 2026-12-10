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
    getGenerationState,
    getWorkspaceRoot,
    importViewData,
    inspectPrdFile,
    isPluginInternalDir,
    lintView,
    listCreateTasks,
    listPrdCandidates,
    loadViewPayload,
    readJsonSafe,
    readPrdContent,
    reportGenerationState,
    resolveView,
    setActiveWorkspace,
    setDetectedWorkspaceRoot,
    setPluginDataDir,
    setPreferCwdWorkspace,
    setViewPrd,
    syncViewWithCode,
} from './store.mjs';

const dataDirArg = process.argv.find((a) => a.startsWith('--data-dir='));
if (dataDirArg) {
    setPluginDataDir(dataDirArg.slice('--data-dir='.length));
}
const hostArg = process.argv.find((a) => a.startsWith('--host='));
const HOST_MODE = hostArg ? hostArg.slice('--host='.length).trim().toLowerCase() : '';
const IS_ORCA_HOST = HOST_MODE === 'orca';
const PREFER_CWD = IS_ORCA_HOST || process.argv.includes('--cwd-first');
if (PREFER_CWD) {
    setPreferCwdWorkspace(true);
}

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

const SERVER_INSTRUCTIONS = [
    'PRD 研发视图（.dsh/prd-views/）专用工具集。',
    '调用边界（必须严格遵守）：',
    '1. 仅当满足以下任一条件时才调用本组工具：（a）用户明确提及“研发视图 / PRD 视图 / prdview”、要求基于 PRD 新建/初始化/同步视图，或引用视图条目编号（如 F01/Q03/A02/G01）；（b）已确认当前项目根目录（或其 Git 主仓库）实际存在 `.dsh/prd-views/` 目录。',
    '2. 在普通代码开发、排查或提交任务中，若当前项目不存在 `.dsh/prd-views/`，严禁为了“确认有没有研发视图”而主动探测调用 `prd_view_list` / `prd_view_summary` / `open_prd_view` 等任何工具。',
    '3. 当需要同步多个条目、代码证据或功能卡片 `card.impl` 时，优先合并在单次 `prd_view_patch` 调用中完成，减少重复调用。',
].join('\n');

const server = new Server(
    { name: 'prd-dev-view', version: '1.0.0' },
    { capabilities: { tools: {}, resources: {} }, instructions: SERVER_INSTRUCTIONS },
);

let rootsReadyPromise = Promise.resolve();
async function refreshRootsFromClient() {
    if (process.env.PRD_VIEW_WORKSPACE) {
        return;
    }
    try {
        const res = await server.listRoots();
        const roots = Array.isArray(res?.roots) ? res.roots : [];
        const paths = roots
            .filter((r) => typeof r?.uri === 'string' && r.uri.startsWith('file://'))
            .map((r) => {
                try { return fileURLToPath(r.uri); } catch { return ''; }
            })
            .filter((p) => p && fs.existsSync(p) && !isPluginInternalDir(p));
        if (paths.length === 0) {
            return;
        }
        // 优先匹配当前进程所在的真实工作区目录，避免多工作区场景跨项目误选其他仓库的 .dsh/prd-views
        const cwdAbs = path.resolve(process.cwd());
        const cwdMatch = !isPluginInternalDir(cwdAbs)
            ? paths.find((p) => {
                const rp = path.resolve(p).toLowerCase();
                const rc = cwdAbs.toLowerCase();
                return rc === rp || rc.startsWith(`${rp}${path.sep}`);
            })
            : '';
        const picked = cwdMatch || paths[0];
        if (picked) {
            setDetectedWorkspaceRoot(picked);
        }
    } catch {
        // 宿主不支持 roots/list 时自动回退到 cwd 探测或钩子同步状态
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

const READ_ONLY_ANNOTATIONS = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
};

const IDEMPOTENT_WRITE_ANNOTATIONS = {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
};

const WRITE_ANNOTATIONS = {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
};

const TOOLS = [
    {
        name: 'open_prd_view',
        title: 'PRD 研发视图',
        description: '打开或刷新 PRD 研发视图交互面板（侧边面板 / 左侧全屏入口），可选指定视图名、定位条目 ID（如 F05、Q03、A04），直接打开功能卡片脑图/流程图，或传入 mode="create" 直接进入新建视图表单。仅在用户明确要求打开视图或当前项目存在 .dsh/prd-views/ 时调用。',
        annotations: READ_ONLY_ANNOTATIONS,
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：指定要打开的研发视图名称' },
                workspace: { type: 'string', description: '可选：切换当前工作区项目根目录绝对路径（多项目切换或自动探测未命中时使用）' },
                mode: { type: 'string', enum: ['view', 'create'], description: '可选：传 create 可在面板中直接打开「新建研发视图」表单' },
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
        annotations: WRITE_ANNOTATIONS,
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
        name: 'prd_view_create',
        title: '新建研发视图',
        description: '在工作区 .dsh/prd-views/<视图名>/ 下新建一份 PRD 研发视图并自动绑定到当前会话。可选传入 prdPath（支持工作区相对路径或绝对路径的 .md 文件），自动托管 PRD 文档与其引用的本地图片并返回 prdFile/prdImages；不传 prdPath 时创建空视图（后续可在总览关联 PRD）。',
        annotations: WRITE_ANNOTATIONS,
        inputSchema: {
            type: 'object',
            properties: {
                title: { type: 'string', description: '视图名称；若已提供 prdPath 且省略 title，自动取 PRD 文件名' },
                prdPath: { type: 'string', description: '可选：PRD Markdown（.md）文件路径，支持工作区相对路径或绝对路径' },
                branch: { type: 'string', description: '可选：关联 Git 分支（支持多分支或 * 通配符），省略则默认当前分支' },
                location: { type: 'string', description: '可选：保存目录，默认工作区 .dsh/prd-views' },
                workspace: { type: 'string', description: '可选：指定目标项目根目录绝对路径' },
            },
        },
    },
    {
        name: 'prd_view_import',
        title: '整包初始化或导入研发视图',
        description: '向已存在的绑定视图一次性写入完整或骨架研发视图数据（objs/caps/features/issues/adjustments/rules/modules/objects/chain/lifecycle/objMap/cards），支持从草稿 JSON / 旧版 HTML 文件路径导入（source）或直接内联对象写入（data）。自动保留已托管的 meta.prd 与 creationTaskId、执行防删守卫、输出 lint 检查报告并重导出 HTML。',
        annotations: WRITE_ANNOTATIONS,
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：目标视图名称，省略使用当前绑定视图' },
                source: { type: 'string', description: '可选：草稿 JSON（文件名勿以 .prdview.json 结尾）或旧版 HTML 文件路径（支持相对或绝对路径）' },
                data: { type: 'object', description: '可选：内联研发视图数据对象（兼容 prd-dev-view/2 与旧版常量字段）；与 source 二选一' },
                summary: { type: 'string', description: '可选：本次导入摘要（写入 log）' },
                branch: { type: 'string', description: '可选：覆盖或补充代码分支说明' },
                actor: { type: 'string', description: '默认 model' },
            },
        },
    },
    {
        name: 'prd_view_lint',
        title: '校验研发视图完整性',
        description: '对当前研发视图执行完整语义、引用关系、状态主线覆盖及功能卡片完整度检查（cardProblems），返回 errors、warnings 与逐卡片缺失项清单。',
        annotations: READ_ONLY_ANNOTATIONS,
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：指定视图名称' },
            },
        },
    },
    {
        name: 'prd_view_generation',
        title: '查询或上报初始化分析阶段',
        description: '查询或上报 PRD 研发视图的真实初始化分析阶段（reading/code/cards/checking/complete/failed/interrupted），进度持久化并实时展示在面板顶部。上报 complete 时会强制运行 lint 与全量卡片完整性门禁检查，不通过将拒绝标记完成。',
        annotations: IDEMPOTENT_WRITE_ANNOTATIONS,
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：指定视图名称' },
                phase: { type: 'string', enum: ['reading', 'code', 'cards', 'checking', 'complete', 'failed', 'interrupted'], description: '省略则仅查询当前状态；传入则上报新阶段' },
                detail: { type: 'string', description: '上报阶段时必填：当前真实工作内容或完成摘要（不虚构进度）' },
                featureIds: { type: 'array', items: { type: 'string' }, description: '可选：已确定的完整计划功能编号列表（每次传完整清单，不传增量）' },
                completedFeatureIds: { type: 'array', items: { type: 'string' }, description: '可选：本批已写入并核对完整的卡片功能编号（累计去重）' },
                error: { type: 'string', description: '可选：phase 为 failed/interrupted 时的失败或中断原因' },
            },
        },
    },
    {
        name: 'prd_view_list',
        title: '列出研发视图',
        description: '列出当前工作区 .dsh/prd-views/ 下全部研发视图及当前绑定状态；可选传 workspace 切换到指定项目目录。注意：仅在用户明确提及研发视图或已知项目存在 .dsh/prd-views/ 时调用，不要在无关项目中主动探测。',
        annotations: READ_ONLY_ANNOTATIONS,
        inputSchema: {
            type: 'object',
            properties: {
                workspace: { type: 'string', description: '可选：切换到指定项目根目录绝对路径后再列出视图' },
            },
        },
    },
    {
        name: 'prd_view_bind',
        title: '绑定研发视图',
        description: '绑定当前研发视图（面板、对话与 Orca Bot 实时同步，不动 DSH 原 creationTaskId 字段）；可选传 workspace 切换目标项目/工作树根目录；传空字符串可取消绑定。',
        annotations: IDEMPOTENT_WRITE_ANNOTATIONS,
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '目标视图名称；传空表示解除绑定' },
                workspace: { type: 'string', description: '可选：先切换到指定项目/工作树根目录绝对路径后再绑定（适合 Orca Bot 或多项目切换）' },
            },
        },
    },
    {
        name: 'prd_view_summary',
        title: '研发视图总览',
        description: '读取研发视图的统计概览、阻塞问题、待复核清单与最近修订日志。仅在已确认当前项目存在 .dsh/prd-views/ 时调用。',
        annotations: READ_ONLY_ANNOTATIONS,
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
        annotations: READ_ONLY_ANNOTATIONS,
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
        annotations: READ_ONLY_ANNOTATIONS,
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
        description: '以结构化补丁安全更新 .prdview.json（自动校验代码证据行号、递增 revision、写 log/history 并自动重导出 HTML；多条更新请尽量合并在单次调用中）。重要约束：features[].status 表示需求改动类型（new 新增 / change 改造 / minor 小改 / ok 无需改 / pending 待定），ok 意为“无需改”而非“已完成”；功能开发完成后禁止将 status 从 new/change/minor 改为 ok，应保持 status 不变，并更新关联 adjustments[].progress 为 done/verified（无关联改造项时更新 features[].progress 为 todo/doing/done/verified）。',
        annotations: WRITE_ANNOTATIONS,
        inputSchema: {
            type: 'object',
            properties: {
                view: { type: 'string', description: '可选：指定视图名称' },
                summary: { type: 'string', description: '本次修订摘要（写入 log）' },
                actor: { type: 'string', description: '默认 model' },
                meta: { type: 'object', description: '可选：更新 meta 局部字段' },
                objs: { type: 'array', description: '可选：更新功能矩阵业务对象行（objs）' },
                caps: { type: 'array', description: '可选：更新功能矩阵能力类型列（caps）' },
                chain: { type: 'array', description: '可选：更新核心数据链（chain）' },
                lifecycle: { type: 'object', description: '可选：更新状态主线（lifecycle）' },
                objMap: { type: 'object', description: '可选：更新业务对象关系图（objMap）' },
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
        annotations: IDEMPOTENT_WRITE_ANNOTATIONS,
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

const EXPOSED_TOOLS = IS_ORCA_HOST
    ? TOOLS.filter((t) => t.name !== 'prd_view_rpc')
    : TOOLS;

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: EXPOSED_TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
    await rootsReadyPromise;
    const { name, arguments: args = {} } = req.params;
    try {
        if (name === 'open_prd_view') {
            if (args.workspace) {
                setActiveWorkspace(args.workspace);
            }
            return handleOpenPrdView(args);
        }
        if (name === 'prd_view_rpc') {
            return await handleAppRpc(args.endpoint, args.payload || {});
        }
        if (name === 'prd_view_create') {
            if (args.workspace) {
                setActiveWorkspace(args.workspace);
            }
            const task = await createViewTask({
                title: args.title,
                prdPath: args.prdPath,
                branch: args.branch,
                location: args.location,
            });
            return okJson({
                ok: true,
                view: task.view,
                title: task.title,
                dataFile: task.dataFile,
                prdFile: task.prdFile,
                prdImages: task.prdImages,
                prd: task.prd,
                branch: task.form.branch,
                nextStep: task.prdFile
                    ? '视图已创建并自动绑定。接下来可按初始化分析流程：先调 prd_view_generation(phase="reading")，通读托管 PRD 与图片并对照代码，再通过 prd_view_import + 分批 prd_view_patch 写入内容。'
                    : '空视图已创建并自动绑定。可结合代码或用户需求通过 prd_view_import / prd_view_patch 填充内容，或由用户在面板总览关联 PRD 文档。',
            });
        }
        if (name === 'prd_view_import') {
            return okJson(importViewData(args.view, {
                source: args.source,
                data: args.data,
                summary: args.summary,
                actor: args.actor || 'model',
                branch: args.branch,
            }));
        }
        if (name === 'prd_view_lint') {
            return okJson(lintView(args.view));
        }
        if (name === 'prd_view_generation') {
            if (!args.phase) {
                return okJson(getGenerationState(args.view));
            }
            return okJson(reportGenerationState(args.view, {
                phase: args.phase,
                detail: args.detail,
                featureIds: args.featureIds,
                completedFeatureIds: args.completedFeatureIds,
                error: args.error,
            }));
        }
        if (name === 'prd_view_list') {
            if (args.workspace) {
                setActiveWorkspace(args.workspace);
            }
            const state = getBindingState();
            const views = discoverViews();
            return okJson({
                workspace: getWorkspaceRoot(),
                hasViews: views.length > 0,
                binding: state,
                views,
                ...(views.length === 0
                    ? { note: '当前工作区未关联任何 PRD 研发视图（不存在 .dsh/prd-views/）。若用户未明确要求新建视图，请勿继续调用其他 prd_view_* 工具。' }
                    : {}),
            });
        }
        if (name === 'prd_view_bind') {
            if (args.workspace) {
                setActiveWorkspace(args.workspace);
            }
            const state = bindSession(undefined, args.view || null);
            return okJson(state);
        }
        if (name === 'prd_view_summary') {
            const payload = loadViewPayload(args.view);
            const generation = getGenerationState(payload.project.id);
            const lintRes = lintView(payload.project.id);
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
                prdFile: payload.prdFile,
                prdImages: payload.prdImages,
                prdMissing: payload.prdMissing,
                meta: payload.data.meta,
                counts: payload.derived.counts,
                generation: {
                    phase: generation.phase,
                    detail: generation.detail,
                    done: generation.done,
                    total: generation.total,
                    error: generation.error,
                    updatedAt: generation.updatedAt,
                },
                lintSummary: {
                    errors: lintRes.errors.length,
                    warnings: lintRes.warnings.length,
                    cardProblemCount: lintRes.cardProblemCount,
                },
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
                    objs: args.objs,
                    caps: args.caps,
                    chain: args.chain,
                    lifecycle: args.lifecycle,
                    objMap: args.objMap,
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
        mode: args.mode || 'view',
        focus: args.focus || null,
        openCard: Boolean(args.openCard),
        layout: args.layout || null,
        source: state.source,
        availableViews: state.candidates.map((c) => c.id),
    };
    const summaryText = args.mode === 'create'
        ? '已在研发视图面板打开「新建研发视图」表单。'
        : state.project
            ? `已打开研发视图面板：「${state.project.title}」（修订 ${state.project.revision}）${args.focus ? `，定位条目 ${args.focus}${args.openCard ? '（进入完整卡片）' : ''}` : ''}。`
            : '已打开研发视图面板（当前工作区暂无已绑定视图，请在面板中选择或新建）。';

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
        case 'binding': {
            if (isPluginInternalDir(getWorkspaceRoot())) {
                await Promise.race([
                    refreshRootsFromClient(),
                    new Promise((resolve) => setTimeout(resolve, 250)),
                ]);
            }
            return getBindingState(sid);
        }
        case 'setWorkspace':
            setActiveWorkspace(payload.workspace);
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
        case 'listPrdCandidates':
            return listPrdCandidates(payload.limit);
        case 'setPrd':
            return setViewPrd(payload.project, payload.path || undefined, sid);
        case 'lint':
            return lintView(payload.project, sid);
        case 'createTask':
            return createViewTask({ ...payload, sessionId: sid });
        case 'creationTasks':
            return listCreateTasks(sid);
        case 'retryCreation':
            return listCreateTasks(sid).find((t) => t.id === payload.id) || null;
        case 'setContext':
            latestFocusContext = String(payload.text || '');
            return { ok: true };
        case 'getGeneration':
            return getGenerationState(payload.project, sid);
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
