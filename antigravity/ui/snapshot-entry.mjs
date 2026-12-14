/**
 * 离线单文件只读快照 HTML 前端入口
 *
 * 直接复用与嵌入插件同源的 client.js（PrdTab），无需 MCP SDK 或后端服务，
 * 双击本地导出的「xxx-研发视图.html」即可离线完整浏览总览、功能矩阵、脑图、关系流程图、清单、全貌、规则与 PRD 原文。
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../client.js';

const h = React.createElement;
const dshModule = globalThis.__PRD_VIEW_DSH_MODULE__;
const SNAPSHOT_SESSION_ID = 'snapshot';

function readEmbeddedSnapshot() {
    const el = document.getElementById('pdv-snapshot-data');
    if (!el) {
        throw new Error('未找到内嵌快照数据（#pdv-snapshot-data）。');
    }
    return JSON.parse(el.textContent || '{}');
}

function copyTextFallback(text) {
    const clean = String(text || '');
    if (!clean) {
        return false;
    }
    if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(clean).catch(() => {
            execCopy(clean);
        });
        return true;
    }
    return execCopy(clean);
}

function execCopy(text) {
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand?.('copy') ?? false;
        document.body.removeChild(ta);
        return ok;
    } catch {
        return false;
    }
}

function createOfflineRpc(snapshot) {
    const bindingValue = {
        sessionId: SNAPSHOT_SESSION_ID,
        root: '',
        viewsRel: '',
        source: 'snapshot',
        project: snapshot.project,
        candidates: snapshot.project ? [snapshot.project] : [],
    };
    return {
        bindingValue,
        async call(_channel, method) {
            const endpoint = String(method || '').replace(/^prd-view\./, '');
            switch (endpoint) {
                case 'binding':
                    return { ok: true, value: bindingValue };
                case 'load':
                    return { ok: true, value: snapshot.payload };
                case 'status':
                    return { ok: true, value: { revision: snapshot.payload?.data?.revision ?? 0 } };
                case 'codeStatus':
                    return { ok: true, value: snapshot.codeStatus || { configured: false } };
                case 'prdContent':
                    return {
                        ok: true,
                        value: snapshot.prdDoc || { available: false, reason: '当前快照未包含 PRD 原文' },
                    };
                case 'getGeneration':
                case 'generationProgress':
                    return { ok: true, value: { state: null } };
                case 'creationTasks':
                    return { ok: true, value: [] };
                case 'creationTask':
                    return { ok: true, value: { task: null } };
                default:
                    return { ok: false, error: { message: '只读快照不支持修改操作' } };
            }
        },
    };
}

function createHostBridge(rpc) {
    const regs = [];
    const ctx = {
        sidebarRight: {
            mounted: { getSnapshot: () => SNAPSHOT_SESSION_ID, subscribe: () => () => {} },
            openTab() {},
        },
        sidebarRightTabs: { register() { return () => {}; } },
        uiWorkspace: {},
        effect(fn) { fn(); },
        locale: { register() { return () => {}; }, bind: () => undefined },
        get(key) {
            if (key === 'connection') {
                return { rpc };
            }
            return undefined;
        },
        slots: {
            inject(_name, cb) { cb(); },
            register(opts, Component) { regs.push({ opts, Component }); },
        },
    };
    dshModule.apply(ctx);
    return regs.find((r) => r.opts.name === 'conversation.view');
}

function getInitialTheme() {
    try {
        const saved = localStorage.getItem('pdv:snapshot:theme');
        if (saved === 'dark' || saved === 'light') {
            return saved;
        }
    } catch {
        // file:// 下忽略存储异常
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)')?.matches) {
        return 'dark';
    }
    return 'light';
}

function createStaticStore(bindingValue) {
    const cell = { value: bindingValue, error: null, form: {}, task: null, draftResult: null, notices: new Map() };
    return {
        get: () => cell,
        subscribe: () => () => {},
        refresh: () => Promise.resolve(bindingValue),
        setCwd() {},
        resetCreation() {},
        patchForm() {},
        setDraftResult() {},
        notice(_sid, project) {
            const key = project || '__default';
            if (!cell.notices.has(key)) {
                cell.notices.set(key, {});
            }
            return cell.notices.get(key);
        },
        patchNotice(_sid, project, patch) {
            const entry = this.notice(_sid, project);
            Object.assign(entry, patch);
        },
        bind: () => Promise.resolve(bindingValue),
        create: () => Promise.reject(new Error('只读快照不支持新建视图')),
        retry: () => Promise.resolve(null),
        dispose() {},
    };
}

class SnapshotErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { error: null };
    }

    static getDerivedStateFromError(error) {
        return { error };
    }

    render() {
        if (this.state.error) {
            return h(
                'div',
                { style: { padding: '32px', fontFamily: 'sans-serif', color: '#dc2626' } },
                h('h3', null, '无法渲染 PRD 研发视图快照'),
                h('pre', { style: { whiteSpace: 'pre-wrap' } }, String(this.state.error?.message || this.state.error)),
            );
        }
        return this.props.children;
    }
}

function SnapshotApp({ snapshot, tabReg, bindingValue }) {
    const tabInjected = useMemo(() => tabReg.opts.inject(SNAPSHOT_SESSION_ID), [tabReg]);
    const staticStore = useMemo(() => createStaticStore(bindingValue), [bindingValue]);

    const [theme, setTheme] = useState(getInitialTheme);
    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        try {
            localStorage.setItem('pdv:snapshot:theme', theme);
        } catch {
            // 忽略存储异常
        }
    }, [theme]);

    const insertDraft = useCallback((text) => {
        copyTextFallback(text);
        return 'applied';
    }, []);

    const openFile = useCallback((rawPath, lineRange) => {
        const ref = lineRange ? `${rawPath}:${lineRange}` : rawPath;
        copyTextFallback(ref);
        return 'copied';
    }, []);

    const exportedTime = snapshot.exportedAt ? String(snapshot.exportedAt).slice(0, 16).replace('T', ' ') : '';
    const headerTrailing = h(
        React.Fragment,
        null,
        h('span', { className: 'pdv-badge', title: exportedTime ? `导出时间：${exportedTime}` : '离线只读快照' }, '只读快照'),
        h(
            'button',
            {
                type: 'button',
                className: 'pdv-btn',
                title: theme === 'dark' ? '切换为浅色主题' : '切换为深色主题',
                onClick: () => setTheme((cur) => (cur === 'dark' ? 'light' : 'dark')),
            },
            theme === 'dark' ? '☀ 浅色' : '☾ 深色',
        ),
    );

    const TabComp = tabReg.Component;
    return h(
        'div',
        { className: 'agy-pdv-shell' },
        h(
            'div',
            { className: 'agy-pdv-content' },
            h(TabComp, {
                ...tabInjected,
                store: staticStore,
                sessionId: SNAPSHOT_SESSION_ID,
                readOnly: true,
                headerTrailing,
                insertDraft,
                quoteLabel: '复制引用',
                openFile,
                openView() {},
            }),
        ),
    );
}

function bootstrap() {
    const rootEl = document.getElementById('root');
    if (!rootEl) {
        return;
    }
    try {
        const snapshot = readEmbeddedSnapshot();
        const title = snapshot.payload?.data?.meta?.title || snapshot.project?.title;
        if (title) {
            document.title = `${title} - 研发视图`;
        }
        const rpc = createOfflineRpc(snapshot);
        const tabReg = createHostBridge(rpc);
        const root = createRoot(rootEl);
        root.render(h(SnapshotErrorBoundary, null, h(SnapshotApp, { snapshot, tabReg, bindingValue: rpc.bindingValue })));
    } catch (err) {
        rootEl.innerHTML = `<div style="padding:32px;font-family:sans-serif;color:#dc2626"><h3>无法加载 PRD 研发视图快照</h3><pre>${String(err?.message || err)}</pre></div>`;
    }
}

bootstrap();
