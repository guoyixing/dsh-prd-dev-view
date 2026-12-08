/**
 * Orca PRD 研发视图插件后台 Worker
 *
 * 复用 antigravity/server/store.mjs 完整数据引擎（.prdview.json / Git 基线 / 托管 PRD / 离线 HTML 导出），
 * 对接 Orca Host API v1：
 * - 跟随 Orca 聚焦工作区（worktree / folder）自动切换工作目录并同步给 MCP Server
 * - 监听 .dsh/prd-views/ 文件变动，实时广播刷新所有打开的侧边面板与自定义编辑器
 * - 响应面板/编辑器 RPC（含超 1 MiB 响应透明分片）、editor.open 跳转代码、terminal.sendText 联动 Agent
 * - 注册 agent.tool.before 写守卫钩子，拦截直接编辑 .prdview.json / 导出 HTML / 托管 PRD
 * - 注册命令面板操作并维护底部状态栏进度指示器
 */

import fs from 'node:fs';
import path from 'node:path';
import {
    advanceViewBaseline,
    applyUiOps,
    bindSession,
    computeDerived,
    createViewTask,
    discoverViews,
    exportViewHtml,
    getBindingState,
    getCodeStatus,
    getGenerationState,
    getViewsDir,
    getWorkspaceRoot,
    inspectPrdFile,
    isPluginInternalDir,
    lintView,
    listCreateTasks,
    listPrdCandidates,
    loadViewPayload,
    readJsonSafe,
    readPrdContent,
    resolveView,
    setActiveWorkspace,
    setViewPrd,
    syncActiveBinding,
    syncViewWithCode,
} from '../../antigravity/server/store.mjs';
import {
    ChunkStore,
    buildStatusBarPatch,
    evaluateToolBeforeGuard,
    isLocalReadableWorkspace,
    matchDocumentToViews,
    pickTargetTerminal,
    resolveEditorPathCandidates,
    toPosix,
} from './helpers.mjs';

const UNIFIED_SESSION_ID = 'active';
let activeCleanup = null;

/** @param {import('orca/worker').OrcaWorkerApi} orca */
export default async function activate(orca) {
    const disposables = [];
    const chunkStore = new ChunkStore();

    let focusedContext = null;
    let focusedWorkspace = null;
    let manualWorkspaceOverride = '';
    let latestFocusContext = '';
    let watcher = null;
    let watchedDir = '';
    let watchTimer = null;
    let statusTimer = null;

    let settingsCache = {
        guardAgentWrites: true,
        sendToAgentEnter: true,
        showStatusBar: true,
    };

    const safeCall = async (method, params) => {
        try {
            if (typeof orca.host?.has === 'function' && !orca.host.has(method)) {
                return null;
            }
            return await orca.host.call(method, params);
        } catch {
            return null;
        }
    };

    const refreshSettings = async () => {
        const res = await safeCall('settings.get', {});
        const s = res?.settings && typeof res.settings === 'object' ? res.settings : {};
        settingsCache = {
            guardAgentWrites: s.guardAgentWrites !== false,
            sendToAgentEnter: s.sendToAgentEnter !== false,
            showStatusBar: s.showStatusBar !== false,
        };
        return settingsCache;
    };

    const closeWatcher = () => {
        if (watchTimer) {
            clearTimeout(watchTimer);
            watchTimer = null;
        }
        if (watcher) {
            try {
                watcher.close();
            } catch {
                // 忽略关闭异常
            }
            watcher = null;
        }
        watchedDir = '';
    };

    const postPanelEvent = (eventName, payload) => {
        try {
            if (typeof orca.panels?.post === 'function') {
                orca.panels.post(eventName, payload);
            }
        } catch {
            // 面板未打开或已关闭时忽略
        }
    };

    const getCurrentSessionId = () => (
        focusedContext?.workspaceId ? `orca-ws:${focusedContext.workspaceId}` : UNIFIED_SESSION_ID
    );

    const updateStatusBarNow = async () => {
        if (!settingsCache.showStatusBar) {
            await safeCall('statusBar.update', { id: 'prd-summary', visible: false });
            return;
        }
        try {
            const root = getWorkspaceRoot();
            if (!root || isPluginInternalDir(root)) {
                await safeCall('statusBar.update', { id: 'prd-summary', visible: false });
                return;
            }
            const sid = getCurrentSessionId();
            const state = getBindingState(sid);
            if (!state?.project) {
                await safeCall('statusBar.update', { id: 'prd-summary', visible: false });
                return;
            }
            const view = resolveView(state.project.id, sid);
            const data = readJsonSafe(view.jsonPath);
            const derived = computeDerived(data);
            const patch = buildStatusBarPatch({
                visible: true,
                viewTitle: data?.meta?.title || state.project.title,
                revision: data?.revision ?? 0,
                branch: state.currentBranch || data?.meta?.branch || '',
                counts: derived.counts,
            });
            await safeCall('statusBar.update', patch);
        } catch {
            await safeCall('statusBar.update', { id: 'prd-summary', visible: false });
        }
    };

    const scheduleRefresh = (reason, delayMs = 260) => {
        if (statusTimer) {
            clearTimeout(statusTimer);
        }
        statusTimer = setTimeout(() => {
            statusTimer = null;
            postPanelEvent('prd-view.updated', {
                reason,
                workspacePath: toPosix(getWorkspaceRoot()),
                ts: Date.now(),
            });
            void updateStatusBarNow();
        }, delayMs);
        statusTimer.unref?.();
    };

    const ensureWatcher = (workspaceRoot) => {
        const root = workspaceRoot ? path.resolve(workspaceRoot) : '';
        const resolvedViewsDir = getViewsDir();
        const targetDir = resolvedViewsDir && fs.existsSync(resolvedViewsDir)
            ? resolvedViewsDir
            : (root && fs.existsSync(path.join(root, '.dsh')) ? path.join(root, '.dsh') : '');

        if (!targetDir) {
            closeWatcher();
            return;
        }
        if (watchedDir && watchedDir.toLowerCase() === targetDir.toLowerCase() && watcher) {
            return;
        }
        closeWatcher();
        try {
            watcher = fs.watch(targetDir, { recursive: true }, (_eventType, filename) => {
                const name = String(filename || '').toLowerCase();
                if (name.endsWith('.tmp') || name.includes('.session-bindings.json')) {
                    return;
                }
                if (watchTimer) {
                    clearTimeout(watchTimer);
                }
                watchTimer = setTimeout(() => {
                    watchTimer = null;
                    scheduleRefresh('fs-watch', 80);
                }, 220);
                watchTimer.unref?.();
            });
            watcher.on('error', () => {
                closeWatcher();
            });
            watcher.unref?.();
            watchedDir = targetDir;
        } catch {
            // 某些平台不支持 recursive watch 时回落为浅层监听
            try {
                watcher = fs.watch(targetDir, () => {
                    if (watchTimer) clearTimeout(watchTimer);
                    watchTimer = setTimeout(() => {
                        watchTimer = null;
                        scheduleRefresh('fs-watch', 80);
                    }, 300);
                    watchTimer.unref?.();
                });
                watcher.on('error', () => closeWatcher());
                watcher.unref?.();
                watchedDir = targetDir;
            } catch {
                closeWatcher();
            }
        }
    };

    const syncFocusedWorkspace = async (contextOverride, { clearManual = false } = {}) => {
        const ctx = contextOverride !== undefined
            ? contextOverride
            : await safeCall('workspace.readContext', {});
        const prevWorkspaceId = focusedContext?.workspaceId || '';
        focusedContext = ctx || null;

        if (clearManual || (ctx?.workspaceId && ctx.workspaceId !== prevWorkspaceId)) {
            manualWorkspaceOverride = '';
        }

        let matched = null;
        if (ctx?.workspaceId) {
            const listRes = await safeCall('workspace.list', {});
            const list = Array.isArray(listRes?.workspaces) ? listRes.workspaces : [];
            matched = list.find((w) => w.id === ctx.workspaceId) || null;
        }
        focusedWorkspace = matched;

        if (!manualWorkspaceOverride && isLocalReadableWorkspace(matched) && fs.existsSync(matched.path)) {
            try {
                const current = getWorkspaceRoot();
                if (path.resolve(current).toLowerCase() !== path.resolve(matched.path).toLowerCase()) {
                    setActiveWorkspace(matched.path);
                }
                ensureWatcher(matched.path);
            } catch {
                // 忽略不可访问路径
            }
        } else if (manualWorkspaceOverride && fs.existsSync(manualWorkspaceOverride)) {
            ensureWatcher(manualWorkspaceOverride);
        }

        // 将当前工作树独立记住或按分支命中的视图同步到 active，供 MCP Server / Bot 自动跟随
        try {
            const wsState = getBindingState(getCurrentSessionId());
            if (wsState?.project?.id && (wsState.source === 'session' || wsState.source === 'branch')) {
                syncActiveBinding(wsState.project.id);
            }
        } catch {
            // 忽略无视图工作区
        }

        await updateStatusBarNow();
        return { context: focusedContext, workspace: focusedWorkspace };
    };

    const dispatchRpc = async (endpoint, payload = {}) => {
        const sid = getCurrentSessionId();
        switch (endpoint) {
            case 'binding': {
                await syncFocusedWorkspace(undefined);
                const state = getBindingState(sid);
                return {
                    ...state,
                    orcaWorkspaceId: focusedContext?.workspaceId || null,
                    orcaWorkspaceName: focusedContext?.displayName || focusedWorkspace?.name || '',
                    orcaHostId: focusedWorkspace?.hostId ?? 'local',
                };
            }
            case 'setWorkspace': {
                const abs = setActiveWorkspace(payload.workspace);
                manualWorkspaceOverride = abs;
                ensureWatcher(abs);
                await updateStatusBarNow();
                return getBindingState(sid);
            }
            case 'bind': {
                const res = bindSession(sid, payload.project);
                await updateStatusBarNow();
                return res;
            }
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
            case 'apply': {
                const res = applyUiOps(payload.project, payload, sid);
                scheduleRefresh('ui-apply', 120);
                return res;
            }
            case 'codeStatus':
                return getCodeStatus(payload.project, sid);
            case 'sync': {
                const res = syncViewWithCode(payload.project, { force: payload.force === true }, sid);
                scheduleRefresh('sync', 120);
                return res;
            }
            case 'advanceBaseline': {
                const res = advanceViewBaseline(payload.project, { force: payload.force === true }, sid);
                scheduleRefresh('advance-baseline', 120);
                return res;
            }
            case 'export': {
                const view = resolveView(payload.project, sid);
                return exportViewHtml(view);
            }
            case 'inspectPrd':
                return inspectPrdFile(payload.path);
            case 'listPrdCandidates':
                return listPrdCandidates(payload.limit);
            case 'setPrd': {
                const res = setViewPrd(payload.project, payload.path || undefined, sid);
                scheduleRefresh('set-prd', 120);
                return res;
            }
            case 'lint':
                return lintView(payload.project, sid);
            case 'createTask': {
                const res = await createViewTask({ ...payload, sessionId: sid });
                ensureWatcher(getWorkspaceRoot());
                scheduleRefresh('create-task', 120);
                return res;
            }
            case 'creationTasks':
                return listCreateTasks(sid);
            case 'retryCreation':
                return listCreateTasks(sid).find((t) => t.id === payload.id) || null;
            case 'setContext':
                latestFocusContext = String(payload.text || '');
                return { ok: true };
            case 'getContext':
                return { text: latestFocusContext };
            case 'getGeneration':
                return getGenerationState(payload.project, sid);
            case 'orcaInfo': {
                const settings = await refreshSettings();
                const ctx = focusedContext || await safeCall('workspace.readContext', {});
                const agentsRes = ctx?.workspaceId
                    ? await safeCall('agents.list', { workspaceId: ctx.workspaceId })
                    : await safeCall('agents.list', {});
                return {
                    workspaceId: ctx?.workspaceId || null,
                    displayName: ctx?.displayName || focusedWorkspace?.name || '',
                    branch: ctx?.branch || '',
                    workspacePath: toPosix(getWorkspaceRoot()),
                    hostId: focusedWorkspace?.hostId ?? 'local',
                    agents: Array.isArray(agentsRes?.agents) ? agentsRes.agents : [],
                    terminals: Array.isArray(ctx?.terminals) ? ctx.terminals : [],
                    settings,
                };
            }
            case 'openFile': {
                const ctx = focusedContext || await safeCall('workspace.readContext', {});
                const workspaceId = ctx?.workspaceId;
                if (!workspaceId) {
                    return { opened: false, reason: 'no_workspace' };
                }
                const root = getWorkspaceRoot();
                const candidates = resolveEditorPathCandidates(payload.path, root);
                for (const filePath of candidates) {
                    try {
                        const res = await orca.host.call('editor.open', { workspaceId, path: filePath });
                        if (res?.opened) {
                            return { opened: true, path: filePath, lineRange: payload.lineRange || '' };
                        }
                    } catch {
                        // 尝试下一个路径格式
                    }
                }
                return { opened: false, reason: 'open_failed' };
            }
            case 'sendToAgent': {
                const text = String(payload.text || '').trim();
                if (!text) {
                    return { ok: false, reason: 'empty' };
                }
                const settings = await refreshSettings();
                const ctx = focusedContext || await safeCall('workspace.readContext', {});
                const agentsRes = ctx?.workspaceId
                    ? await safeCall('agents.list', { workspaceId: ctx.workspaceId })
                    : await safeCall('agents.list', {});
                const target = pickTargetTerminal(agentsRes?.agents, ctx?.terminals);
                if (!target?.terminalId) {
                    return { ok: false, reason: 'no_terminal' };
                }
                const enter = typeof payload.enter === 'boolean' ? payload.enter : settings.sendToAgentEnter;
                const res = await orca.host.call('terminal.sendText', {
                    terminalId: target.terminalId,
                    text,
                    enter,
                });
                return {
                    ok: Boolean(res?.accepted),
                    terminalId: target.terminalId,
                    title: target.title,
                    agent: target.agent,
                    enter,
                };
            }
            case 'matchDocument': {
                await syncFocusedWorkspace(undefined);
                const buildCandidates = () => discoverViews().map((v) => {
                    let featureIds = [];
                    try {
                        const raw = readJsonSafe(v.jsonPath);
                        featureIds = Array.isArray(raw?.features) ? raw.features.map((f) => f.id) : [];
                    } catch {
                        // 忽略损坏视图
                    }
                    return {
                        id: v.id,
                        title: v.title,
                        revision: v.revision,
                        updatedAt: v.updatedAt,
                        featureIds,
                        workspacePath: toPosix(getWorkspaceRoot()),
                    };
                });
                let hit = matchDocumentToViews(payload, buildCandidates());
                if (hit) {
                    return { matched: true, viewId: hit.id, workspacePath: hit.workspacePath };
                }
                // 在当前工作区未命中时，扫描 Orca 其他本地工作区（例如用户从非聚焦工作区打开了 .prdview.json）
                const listRes = await safeCall('workspace.list', {});
                const list = Array.isArray(listRes?.workspaces) ? listRes.workspaces : [];
                const prevRoot = getWorkspaceRoot();
                for (const ws of list) {
                    if (!isLocalReadableWorkspace(ws) || !fs.existsSync(path.join(ws.path, '.dsh', 'prd-views'))) {
                        continue;
                    }
                    if (path.resolve(ws.path).toLowerCase() === path.resolve(prevRoot).toLowerCase()) {
                        continue;
                    }
                    try {
                        setActiveWorkspace(ws.path);
                        hit = matchDocumentToViews(payload, buildCandidates());
                        if (hit) {
                            manualWorkspaceOverride = path.resolve(ws.path);
                            ensureWatcher(ws.path);
                            return { matched: true, viewId: hit.id, workspacePath: hit.workspacePath };
                        }
                    } catch {
                        // 继续下一个工作区
                    }
                }
                if (prevRoot && fs.existsSync(prevRoot)) {
                    try {
                        setActiveWorkspace(prevRoot);
                    } catch {
                        // 忽略恢复异常
                    }
                }
                return { matched: false };
            }
            default:
                throw new Error(`当前 Orca 插件版本暂不支持端点：${endpoint}`);
        }
    };

    // ==================== 面板与自定义编辑器请求处理器 ====================

    orca.panels.handle('prd-view.rpc', async (input) => {
        const endpoint = String(input?.endpoint || '');
        const payload = input?.payload && typeof input.payload === 'object' ? input.payload : {};
        try {
            const value = await dispatchRpc(endpoint, payload);
            return chunkStore.pack({ ok: true, value });
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return { ok: false, error: { message } };
        }
    });

    orca.panels.handle('prd-view.chunk', async (input) => {
        return chunkStore.take(String(input?.id || ''), input?.index);
    });

    // ==================== Orca 事件订阅 ====================

    if (typeof orca.events?.on === 'function') {
        disposables.push(
            orca.events.on('workspace.changed', async (payload) => {
                await refreshSettings();
                await syncFocusedWorkspace(payload?.context ?? null, { clearManual: true });
                postPanelEvent('prd-view.workspace-changed', {
                    workspaceId: payload?.context?.workspaceId || null,
                    branch: payload?.context?.branch || '',
                    workspacePath: toPosix(getWorkspaceRoot()),
                    ts: Date.now(),
                });
            }),
        );

        disposables.push(
            orca.events.on('agent.status.changed', (payload) => {
                if (payload?.state === 'done' || payload?.state === 'waiting') {
                    scheduleRefresh('agent-status', 350);
                }
            }),
        );
    }

    // ==================== Agent 生命周期写守卫钩子 ====================

    if (typeof orca.hooks?.on === 'function') {
        disposables.push(
            orca.hooks.on('agent.tool.before', (event, next) => {
                // 严格同步决策，不在 deny 前 await 任何 host 调用
                const decision = evaluateToolBeforeGuard(event, settingsCache.guardAgentWrites);
                if (decision) {
                    orca.log?.(`[guard] 已拦截 ${event.agent || 'agent'} 的 ${event.tool} 直接写入受保护研发视图文件`);
                    return decision;
                }
                return next(event);
            }),
        );

        disposables.push(
            orca.hooks.on('agent.tool.after', (event) => {
                const tool = String(event?.tool || '').toLowerCase();
                if (tool.includes('prd_view_') || tool.includes('write') || tool.includes('edit')) {
                    scheduleRefresh('agent-tool-after', 300);
                }
            }),
        );
    }

    // ==================== 命令面板注册 ====================

    if (typeof orca.commands?.register === 'function') {
        disposables.push(
            orca.commands.register('prd-dev-view.sync', async () => {
                await syncFocusedWorkspace(undefined);
                const sid = getCurrentSessionId();
                const state = getBindingState(sid);
                if (!state?.project) {
                    return '当前工作区暂无已绑定的 PRD 研发视图。';
                }
                const res = syncViewWithCode(state.project.id, { force: false }, sid);
                scheduleRefresh('command-sync', 80);
                const summary = res?.note
                    ? `已为「${state.project.title}」初始化代码基线。`
                    : `已同步「${state.project.title}」：检测到 ${res?.files ?? 0} 个改动文件，新增 ${res?.newlyMarked ?? 0} 条待复核。`;
                await safeCall('notifications.show', { title: 'PRD 研发视图同步完成', body: summary });
                return summary;
            }),
        );

        disposables.push(
            orca.commands.register('prd-dev-view.export', async () => {
                await syncFocusedWorkspace(undefined);
                const view = resolveView(undefined, getCurrentSessionId());
                const res = exportViewHtml(view);
                const msg = `已导出离线 HTML：${res.file}（r${res.revision}）`;
                await safeCall('notifications.show', { title: 'PRD 研发视图导出完成', body: msg });
                return msg;
            }),
        );

        disposables.push(
            orca.commands.register('prd-dev-view.lint', async () => {
                await syncFocusedWorkspace(undefined);
                const sid = getCurrentSessionId();
                const view = resolveView(undefined, sid);
                const res = lintView(view.id, sid);
                const msg = `校验「${view.title}」：错误 ${res.errors.length}，警告 ${res.warnings.length}，卡片缺失 ${res.cardProblemCount}。`;
                await safeCall('notifications.show', { title: 'PRD 研发视图校验完成', body: msg });
                return msg;
            }),
        );

        disposables.push(
            orca.commands.register('prd-dev-view.refresh', async () => {
                await refreshSettings();
                await syncFocusedWorkspace(undefined, { clearManual: true });
                scheduleRefresh('command-refresh', 50);
                const state = getBindingState(getCurrentSessionId());
                return state?.project
                    ? `已刷新工作区「${state.root}」，当前绑定视图：${state.project.title}（r${state.project.revision}）`
                    : `已刷新工作区「${state?.root || ''}」（暂未检测到 .dsh/prd-views/ 视图）`;
            }),
        );
    }

    // ==================== 初始启动 ====================

    await refreshSettings();
    await syncFocusedWorkspace(undefined);
    orca.log?.(`PRD 研发视图 Worker 已就绪，当前工作区：${toPosix(getWorkspaceRoot())}`);

    activeCleanup = () => {
        closeWatcher();
        if (statusTimer) {
            clearTimeout(statusTimer);
            statusTimer = null;
        }
        for (const d of disposables) {
            try {
                d?.dispose?.();
            } catch {
                // 忽略清理异常
            }
        }
        disposables.length = 0;
    };
}

export async function deactivate() {
    if (activeCleanup) {
        activeCleanup();
        activeCleanup = null;
    }
}
