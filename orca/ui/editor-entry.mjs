/**
 * Orca 自定义编辑器前端入口（dist/orca-editor.html）
 *
 * 接管任意 *.prdview.json 文件（默认以可视化研发视图打开，随时可在标签页右上角切回 Source 源码）：
 * 1. 首先通过 window.orca.document.session() 接入 Orca 文档缓冲与外部变更通知
 * 2. 自动向后台 Worker 匹配当前文件是否属于本地工作区的 .dsh/prd-views/ 视图：
 *    - 命中本地视图：开启完整能力（Git 基线同步、托管 PRD 原文联动、导出离线 HTML、点击代码跳转、联动 Agent 终端）
 *    - 未命中（如独立文件、SSH 远程工作区）：进入独立文档模式，纯前端解析渲染与修改，编辑直接通过 orca.document 写回缓冲区
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
    UNIFIED_SESSION_ID,
    applyStandaloneOps,
    buildStandalonePayload,
    copyTextSync,
    createHostBridge,
    createOrcaRpcBridge,
    installOrcaClipboardShim,
    syncOrcaTheme,
    useOrcaConfirm,
} from './shared.mjs';

const h = React.createElement;
const STANDALONE_SESSION_ID = 'orca-doc';

function parsePrdViewJson(text) {
    const clean = String(text || '').trim();
    if (!clean) {
        return { ok: false, error: '文件为空，暂无研发视图数据。' };
    }
    try {
        const parsed = JSON.parse(clean);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return { ok: false, error: 'JSON 根节点必须是对象。' };
        }
        return { ok: true, data: parsed };
    } catch (err) {
        return { ok: false, error: `JSON 解析失败：${err?.message || err}` };
    }
}

function createStandaloneDocumentRpc(docStateRef, onDocChange, orca) {
    const makeBinding = () => {
        const data = docStateRef.current.data;
        const title = data?.meta?.title || 'PRD 研发视图';
        const project = {
            id: 'document',
            title,
            relPath: '',
            dataFile: `${title}.prdview.json`,
            scope: 'document',
            branch: data?.meta?.branch || '',
            revision: data?.revision ?? 0,
        };
        return {
            sessionId: STANDALONE_SESSION_ID,
            root: '',
            viewsRel: '',
            source: 'document',
            project,
            candidates: [project],
        };
    };

    return {
        makeBinding,
        async call(_channel, method, payload) {
            const endpoint = String(method || '').replace(/^prd-view\./, '');
            const cur = docStateRef.current;
            switch (endpoint) {
                case 'binding':
                    return { ok: true, value: makeBinding() };
                case 'load':
                    return { ok: true, value: buildStandalonePayload(cur.data) };
                case 'status':
                    return { ok: true, value: { revision: cur.data?.revision ?? 0, updatedAt: cur.data?.updatedAt || '' } };
                case 'codeStatus':
                    return { ok: true, value: { configured: false } };
                case 'prdContent':
                    return { ok: true, value: { available: false, reason: '独立文件模式下无法读取工作区托管 PRD 原文，请在工作区右侧「研发视图」面板查看。' } };
                case 'getGeneration':
                case 'generationProgress':
                    return { ok: true, value: { state: null } };
                case 'creationTasks':
                    return { ok: true, value: [] };
                case 'apply': {
                    if (cur.readOnly) {
                        return { ok: false, error: { message: '当前文档为只读状态，无法保存修改。' } };
                    }
                    try {
                        const res = applyStandaloneOps(cur.data, payload?.ops || [], payload?.reason || '');
                        onDocChange(res.data);
                        return {
                            ok: true,
                            value: {
                                revision: res.data.revision,
                                changes: res.changes || [],
                                cascades: res.cascades || [],
                            },
                        };
                    } catch (err) {
                        return { ok: false, error: { message: err?.message || String(err) } };
                    }
                }
                case 'export': {
                    if (orca?.files?.saveAs) {
                        const title = cur.data?.meta?.title || 'prd-view';
                        const res = await orca.files.saveAs({
                            suggestedName: `${title}.prdview.json`,
                            mimeType: 'application/json',
                            data: `${JSON.stringify(cur.data, null, 1)}\n`,
                        });
                        return { ok: true, value: { file: res?.status === 'saved' ? '已另存为' : '已取消' } };
                    }
                    return { ok: false, error: { message: '独立文件模式下请在工作区右侧「研发视图」面板导出离线 HTML。' } };
                }
                default:
                    return { ok: false, error: { message: '独立文件模式下该操作暂不可用，请使用工作区右侧「研发视图」面板。' } };
            }
        },
    };
}

function MatchedEditorView({ orca, rpc, matchedViewId, docRevision }) {
    const { tabReg } = useMemo(() => createHostBridge(rpc), [rpc]);
    const tabInjected = useMemo(() => tabReg.opts.inject(UNIFIED_SESSION_ID), [tabReg]);
    const { confirmAction, confirmModal } = useOrcaConfirm();
    const [notice, setNotice] = useState(null);
    const noticeTimerRef = useRef(null);

    const flash = useCallback((text, isError = false) => {
        setNotice({ text, isError });
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(() => setNotice(null), 3200);
    }, []);

    useEffect(() => () => clearTimeout(noticeTimerRef.current), []);

    // 将目标视图设为当前视图并在文档外部更新时刷新
    useEffect(() => {
        let cancelled = false;
        void rpc.callEndpoint('bind', { project: matchedViewId }).then(() => {
            if (!cancelled) {
                void tabInjected.store.refresh(UNIFIED_SESSION_ID);
            }
        }).catch(() => {});
        return () => { cancelled = true; };
    }, [rpc, matchedViewId, docRevision, tabInjected]);

    useEffect(() => {
        let sub = null;
        try {
            if (typeof orca?.plugin?.on === 'function') {
                sub = orca.plugin.on('prd-view.updated', () => {
                    void tabInjected.store.refresh(UNIFIED_SESSION_ID);
                });
            }
        } catch {
            // ignore
        }
        return () => { try { sub?.dispose?.(); } catch { /* ignore */ } };
    }, [orca, tabInjected]);

    const insertDraft = useCallback((text, explicit = true) => {
        const clean = String(text || '').trim();
        if (!clean || explicit === false) return 'blocked';
        copyTextSync(clean);
        void rpc.callEndpoint('sendToAgent', { text: clean, enter: false })
            .then((res) => {
                const v = res?.ok ? res.value : res;
                flash(v?.ok ? `已填入终端「${v.title || 'Agent'}」输入框` : '已复制到剪贴板');
            })
            .catch(() => flash('已复制到剪贴板'));
        return 'applied';
    }, [rpc, flash]);

    const sendChat = useCallback(async (text) => {
        const clean = String(text || '').trim();
        if (!clean) return { ok: false, error: '消息内容为空' };
        copyTextSync(clean);
        try {
            const res = await rpc.callEndpoint('sendToAgent', { text: clean });
            const v = res?.ok ? res.value : res;
            if (v?.ok) {
                flash(v.enter ? `已发送到终端「${v.title || 'Agent'}」` : `已填入终端「${v.title || 'Agent'}」`);
                return { ok: true, mode: 'sent' };
            }
            flash('未找到活跃 Agent 终端，已复制到剪贴板');
            return { ok: true, mode: 'copied' };
        } catch {
            flash('已复制到剪贴板');
            return { ok: true, mode: 'copied' };
        }
    }, [rpc, flash]);

    const openFile = useCallback(async (rawPath, lineRange) => {
        const clean = String(rawPath || '').trim();
        if (!clean) return;
        const ref = lineRange ? `${clean}:${lineRange}` : clean;
        copyTextSync(ref);
        try {
            const res = await rpc.callEndpoint('openFile', { path: clean, lineRange: lineRange || '' });
            const v = res?.ok ? res.value : res;
            if (v?.opened && lineRange) {
                flash(`已打开 ${clean}（行号 ${lineRange} 已复制）`);
            } else if (!v?.opened) {
                flash(`已复制路径：${ref}`);
            }
        } catch {
            flash(`已复制路径：${ref}`);
        }
    }, [rpc, flash]);

    const TabComp = tabReg.Component;
    return h(
        'div',
        { className: 'agy-pdv-shell orca-pdv-shell' },
        notice ? h('div', { className: `orca-pdv-toast${notice.isError ? ' is-error' : ''}` }, notice.text) : null,
        h(
            'div',
            { className: 'agy-pdv-content' },
            h(TabComp, {
                ...tabInjected,
                sessionId: UNIFIED_SESSION_ID,
                insertDraft,
                sendChat,
                confirmAction,
                quoteLabel: '引用到终端',
                openFile,
                enableCreate: false,
                openView() {},
            }),
        ),
        confirmModal,
    );
}

function StandaloneEditorView({ orca, data, readOnly, docRev, onUpdateData }) {
    const docStateRef = useRef({ data, readOnly });
    docStateRef.current = { data, readOnly };

    const rpc = useMemo(
        () => createStandaloneDocumentRpc(docStateRef, onUpdateData, orca),
        [onUpdateData, orca],
    );
    const { tabReg } = useMemo(() => createHostBridge(rpc), [rpc]);
    const tabInjected = useMemo(() => tabReg.opts.inject(STANDALONE_SESSION_ID), [tabReg]);
    const { confirmAction, confirmModal } = useOrcaConfirm();

    const bindingValue = useMemo(() => rpc.makeBinding(), [rpc, data, docRev]);
    const staticStore = useMemo(() => {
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
                if (!cell.notices.has(key)) cell.notices.set(key, {});
                return cell.notices.get(key);
            },
            patchNotice(_sid, project, patch) {
                Object.assign(this.notice(_sid, project), patch);
            },
            bind: () => Promise.resolve(bindingValue),
            create: () => Promise.reject(new Error('独立文档模式不支持新建视图')),
            retry: () => Promise.resolve(null),
            dispose() {},
        };
    }, [bindingValue]);

    const insertDraft = useCallback((text) => {
        copyTextSync(text);
        return 'applied';
    }, []);

    const openFile = useCallback((rawPath, lineRange) => {
        const ref = lineRange ? `${rawPath}:${lineRange}` : rawPath;
        copyTextSync(ref);
        return 'copied';
    }, []);

    const headerTrailing = h(
        'span',
        { className: 'pdv-badge', title: readOnly ? '只读文档模式' : '独立文档模式（修改将同步到 Orca 编辑器缓冲区）' },
        readOnly ? '只读文档' : '文档模式',
    );

    const TabComp = tabReg.Component;
    return h(
        'div',
        { className: 'agy-pdv-shell orca-pdv-shell' },
        h(
            'div',
            { className: 'agy-pdv-content' },
            h(TabComp, {
                key: `standalone-${docRev}`,
                ...tabInjected,
                store: staticStore,
                sessionId: STANDALONE_SESSION_ID,
                readOnly,
                headerTrailing,
                insertDraft,
                confirmAction,
                quoteLabel: '复制引用',
                openFile,
                openView() {},
            }),
        ),
        confirmModal,
    );
}

function OrcaEditorApp({ orca }) {
    const rpc = useMemo(() => createOrcaRpcBridge(orca), [orca]);
    const [state, setState] = useState({
        loading: true,
        error: '',
        data: null,
        readOnly: false,
        matchedViewId: null,
        docRev: 0,
    });
    const sessionRef = useRef(null);

    const handleStandaloneChange = useCallback((nextData) => {
        setState((prev) => ({ ...prev, data: nextData, docRev: prev.docRev + 1 }));
        try {
            sessionRef.current?.change?.(nextData);
        } catch {
            // ignore
        }
    }, []);

    useEffect(() => {
        let disposed = false;
        let unsub = null;

        async function init() {
            try {
                let rawText = '';
                let readOnly = false;
                if (orca?.document && 'session' in orca.document) {
                    const session = await orca.document.session({
                        decode: (content) => (content?.kind === 'text' ? content.text : ''),
                        encode: (val) => ({
                            kind: 'text',
                            text: typeof val === 'string' ? val : `${JSON.stringify(val, null, 1)}\n`,
                        }),
                    });
                    sessionRef.current = session;
                    rawText = typeof session.value === 'string' ? session.value : '';
                    readOnly = Boolean(session.readOnly);
                    unsub = session.onReplace((nextText) => {
                        if (disposed) return;
                        const parsed = parsePrdViewJson(nextText);
                        if (parsed.ok) {
                            setState((prev) => ({
                                ...prev,
                                loading: false,
                                error: '',
                                data: parsed.data,
                                docRev: prev.docRev + 1,
                            }));
                        } else {
                            setState((prev) => ({ ...prev, loading: false, error: parsed.error }));
                        }
                    });
                } else if (orca?.document?.get) {
                    const doc = await orca.document.get();
                    rawText = doc?.content?.kind === 'text' ? doc.content.text : '';
                    readOnly = Boolean(doc?.readOnly);
                    unsub = orca.document.onDidChange?.((nextDoc) => {
                        if (disposed) return;
                        const nextText = nextDoc?.content?.kind === 'text' ? nextDoc.content.text : '';
                        const parsed = parsePrdViewJson(nextText);
                        if (parsed.ok) {
                            setState((prev) => ({
                                ...prev,
                                loading: false,
                                error: '',
                                data: parsed.data,
                                readOnly: Boolean(nextDoc?.readOnly),
                                docRev: prev.docRev + 1,
                            }));
                        }
                    });
                } else {
                    throw new Error('当前环境不支持 Orca 自定义编辑器文档接口（orca.document）。');
                }

                const parsed = parsePrdViewJson(rawText);
                if (!parsed.ok) {
                    if (!disposed) {
                        setState({ loading: false, error: parsed.error, data: null, readOnly, matchedViewId: null, docRev: 1 });
                    }
                    return;
                }

                const data = parsed.data;
                let matchedViewId = null;
                try {
                    const matchRes = await rpc.callEndpoint('matchDocument', {
                        title: data?.meta?.title || '',
                        revision: data?.revision ?? 0,
                        updatedAt: data?.updatedAt || '',
                        featureIds: Array.isArray(data?.features) ? data.features.map((f) => f.id) : [],
                    });
                    const v = matchRes?.ok ? matchRes.value : matchRes;
                    if (v?.matched && v.viewId) {
                        matchedViewId = v.viewId;
                    }
                } catch {
                    // Worker 未就绪或远程文件时优雅降级到独立文档模式
                }

                if (!disposed) {
                    setState({
                        loading: false,
                        error: '',
                        data,
                        readOnly,
                        matchedViewId,
                        docRev: 1,
                    });
                }
            } catch (err) {
                if (!disposed) {
                    setState({
                        loading: false,
                        error: err?.message || String(err),
                        data: null,
                        readOnly: true,
                        matchedViewId: null,
                        docRev: 1,
                    });
                }
            }
        }

        void init();
        return () => {
            disposed = true;
            try {
                if (typeof unsub === 'function') unsub();
                else unsub?.dispose?.();
            } catch {
                // ignore
            }
        };
    }, [orca, rpc]);

    if (state.loading) {
        return h('div', { className: 'orca-pdv-status-screen' }, '正在加载 PRD 研发视图…');
    }
    if (state.error || !state.data) {
        return h(
            'div',
            { className: 'orca-pdv-status-screen is-error' },
            h('div', { className: 'orca-pdv-status-title' }, '无法渲染 PRD 研发视图'),
            h('div', { className: 'orca-pdv-status-detail' }, state.error || '文件内容为空或格式无效，可切换右上角「Source」查看原始 JSON。'),
        );
    }
    if (state.matchedViewId) {
        return h(MatchedEditorView, {
            orca,
            rpc,
            matchedViewId: state.matchedViewId,
            docRevision: state.docRev,
        });
    }
    return h(StandaloneEditorView, {
        orca,
        data: state.data,
        readOnly: state.readOnly,
        docRev: state.docRev,
        onUpdateData: handleStandaloneChange,
    });
}

function bootstrap() {
    installOrcaClipboardShim();
    const orca = window.orca;
    syncOrcaTheme(orca);
    const rootEl = document.getElementById('root');
    if (!rootEl) {
        return;
    }
    const root = createRoot(rootEl);
    root.render(h(OrcaEditorApp, { orca }));
}

bootstrap();
