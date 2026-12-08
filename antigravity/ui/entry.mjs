/**
 * Antigravity MCP App 前端入口
 *
 * 桥接最新版 DSH client.js 与 Antigravity 宿主能力：
 * 1. 通过 @modelcontextprotocol/ext-apps 握手并同步深浅色主题变量
 * 2. 将 DSH RPC 桥接到 app-only 工具 prd_view_rpc（与对话共用统一绑定）
 * 3. 根据宿主能力动态区分右侧辅助面板（附到下条消息 + 发给对话处理）与左侧全屏（复制引用）
 * 4. 接入 com.google.antigravity/toggle-aux-pane，点击代码证据/命中文件/PRD 直接在侧边栏打开文件
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
    App,
    applyDocumentTheme,
    applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import { z } from 'zod';
import '../../client.js';

const h = React.createElement;
const dshModule = globalThis.__PRD_VIEW_DSH_MODULE__;
const UNIFIED_SESSION_ID = 'active';
const toggleResultSchema = z.object({ isError: z.boolean().optional() }).passthrough();

function createMcpRpcBridge(app) {
    return {
        async call(_channel, method, payload) {
            const endpoint = String(method || '').replace(/^prd-view\./, '');
            const res = await app.callServerTool({
                name: 'prd_view_rpc',
                arguments: { endpoint, payload: payload || {} },
            });
            if (res?.structuredContent && typeof res.structuredContent === 'object') {
                return res.structuredContent;
            }
            const text = res?.content?.find((c) => c.type === 'text')?.text || '';
            try {
                return JSON.parse(text);
            } catch {
                return { ok: false, error: { message: text || 'RPC 响应格式异常' } };
            }
        },
    };
}

function createHostBridge(rpc) {
    const regs = [];
    const ctx = {
        sidebarRight: {
            mounted: { getSnapshot: () => UNIFIED_SESSION_ID, subscribe: () => () => {} },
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
    return {
        tabReg: regs.find((r) => r.opts.name === 'conversation.view'),
        pickerReg: regs.find((r) => r.opts.name === 'conversation.session.header.utilities'),
    };
}

function parseLineSpan(raw) {
    const firstSeg = String(raw || '').trim().split(/[;；,，]/)[0] || '';
    const m = firstSeg.match(/L?(\d+)(?:\s*[-–—~]\s*L?(\d+))?/i);
    if (!m) {
        return {};
    }
    const line = Number(m[1]);
    const lineEnd = m[2] ? Number(m[2]) : undefined;
    if (!Number.isFinite(line) || line <= 0) {
        return {};
    }
    return {
        line,
        ...(Number.isFinite(lineEnd) && lineEnd > line ? { lineEnd } : {}),
    };
}

function toFileUri(filePath, workspaceRoot) {
    const clean = String(filePath || '').trim().replace(/\\/g, '/');
    if (!clean) {
        return '';
    }
    if (/^file:\/\//i.test(clean)) {
        return clean;
    }
    const abs = /^[a-zA-Z]:\//.test(clean) || clean.startsWith('/')
        ? clean
        : `${String(workspaceRoot || '').replace(/\\/g, '/').replace(/\/+$/, '')}/${clean.replace(/^\/+/, '')}`;
    const encoded = abs
        .split('/')
        .map((seg, idx) => (idx === 0 && /^[a-zA-Z]:$/.test(seg) ? seg : encodeURIComponent(seg)))
        .join('/');
    return encoded.startsWith('/') ? `file://${encoded}` : `file:///${encoded}`;
}

function AgyPrdApp({ app, tabReg, pickerReg, caps }) {
    const [viewRequest, setViewRequest] = useState(null);
    const tabInjected = useMemo(() => tabReg.opts.inject(UNIFIED_SESSION_ID), [tabReg]);
    const pickerInjected = useMemo(() => pickerReg?.opts.inject(UNIFIED_SESSION_ID), [pickerReg]);

    const liveFocusRef = useRef({ viewTitle: '', label: '', detail: '' });
    const attachedRef = useRef([]);
    const focusTimerRef = useRef(null);
    const lastSentAtRef = useRef(0);

    useEffect(() => () => clearTimeout(focusTimerRef.current), []);

    useEffect(() => {
        app.ontoolresult = (result) => {
            const sc = result?.structuredContent;
            if (!sc) {
                return;
            }
            if (sc.view) {
                void tabInjected.store.refresh(UNIFIED_SESSION_ID);
            }
            if (sc.focus || sc.openCard || sc.layout || sc.mode === 'create') {
                setViewRequest({
                    view: 'prd-dev-view',
                    targetProject: sc.view || null,
                    mode: sc.mode || 'view',
                    focus: sc.focus || null,
                    openCard: Boolean(sc.openCard),
                    layout: sc.layout || null,
                    _ts: Date.now(),
                });
            }
        };
    }, [app, tabInjected]);

    const hasContext = Boolean(caps?.updateModelContext);
    const hasMessage = Boolean(caps?.message);

    // 通过 resource_link 让输入框胶囊只显示「研发视图：{视图名}」，详细信息展示在悬浮框并同步到 prd-view://focus 资源
    const syncModelContext = useCallback(() => {
        if (!hasContext) {
            return;
        }
        const focus = liveFocusRef.current;
        const attached = attachedRef.current;
        if (!focus?.detail && !attached.length) {
            return;
        }
        const viewName = focus.viewTitle || tabInjected.store.get(UNIFIED_SESSION_ID)?.value?.project?.title || '未绑定';
        const pillName = `研发视图：${viewName}`;
        const detailParts = [];
        if (focus?.detail) {
            detailParts.push(focus.detail);
        }
        if (attached.length) {
            const list = attached
                .map((item, idx) => `${idx + 1}. ${item.text}`)
                .join('\n');
            detailParts.push(`待讨论条目（${attached.length} 条）：\n${list}`);
        }
        const fullText = detailParts.join('\n\n');
        void app.callServerTool({
            name: 'prd_view_rpc',
            arguments: { endpoint: 'setContext', payload: { text: fullText } },
        }).catch(() => {});
        void Promise.resolve(app.updateModelContext({
            content: [
                {
                    type: 'resource_link',
                    uri: 'prd-view://focus',
                    name: pillName,
                    title: pillName,
                    description: fullText,
                    mimeType: 'text/plain',
                },
            ],
        })).catch((err) => {
            console.warn('[prd-dev-view] updateModelContext 失败:', err);
        });
    }, [app, hasContext, tabInjected]);

    const onFocusChange = useCallback((summary) => {
        if (!hasContext) {
            return;
        }
        const next = typeof summary === 'string'
            ? { viewTitle: '', label: '', detail: summary.trim() }
            : {
                viewTitle: String(summary?.viewTitle || '').trim(),
                label: String(summary?.label || '').trim(),
                detail: String(summary?.detail || '').trim(),
            };
        if (
            next.viewTitle === liveFocusRef.current.viewTitle
            && next.label === liveFocusRef.current.label
            && next.detail === liveFocusRef.current.detail
        ) {
            return;
        }
        liveFocusRef.current = next;
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = setTimeout(() => {
            syncModelContext();
        }, 250);
    }, [hasContext, syncModelContext]);

    const insertDraft = useCallback((text, explicit = true, meta) => {
        const clean = String(text || '').trim();
        if (!clean) {
            return 'blocked';
        }
        // AGY 无法直接写入聊天输入框草稿；非显式自动预填不再悄悄塞进「待讨论条目」，避免造成“未初始化却挂了一句草稿”的困惑
        if (explicit === false) {
            return 'blocked';
        }
        if (hasContext) {
            const key = String(meta?.key || clean);
            const next = attachedRef.current.filter((item) => item.key !== key);
            next.push({ key, text: clean });
            attachedRef.current = next.slice(-6);
            syncModelContext();
            if (meta?.copyAlso && navigator.clipboard?.writeText) {
                void navigator.clipboard.writeText(clean).catch(() => {});
            }
            return 'applied';
        }
        if (navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(clean).catch(() => {});
        }
        return 'applied';
    }, [hasContext, syncModelContext]);

    const getAttachedCount = useCallback(
        () => (hasContext ? attachedRef.current.length : 0),
        [hasContext],
    );

    const sendChat = useMemo(() => {
        // 只要处于对话关联面板（具备 message 或 updateModelContext 任一能力）就提供发送入口：
        // 优先尝试 ui/message 直发；若宿主当前表面未开放 message 或返回错误，自动降级为“附到 prd-view://focus 胶囊 + 复制到剪贴板”
        if (!hasMessage && !hasContext) {
            return undefined;
        }
        const fallbackAttachOrCopy = (clean) => {
            if (hasContext) {
                const key = `send:${clean.slice(0, 64)}`;
                const next = attachedRef.current.filter((item) => item.key !== key);
                next.push({ key, text: clean });
                attachedRef.current = next.slice(-6);
                syncModelContext();
            }
            if (navigator.clipboard?.writeText) {
                void navigator.clipboard.writeText(clean).catch(() => {});
            }
            return { ok: true, mode: hasContext ? 'attached' : 'copied' };
        };
        return async (text) => {
            const clean = String(text || '').trim();
            if (!clean) {
                return { ok: false, error: '消息内容为空' };
            }
            const now = Date.now();
            if (now - lastSentAtRef.current < 650) {
                return { ok: false, cooldown: true };
            }
            lastSentAtRef.current = now;
            try {
                const res = await app.sendMessage({
                    role: 'user',
                    content: [{ type: 'text', text: clean }],
                });
                if (res?.isError) {
                    return fallbackAttachOrCopy(clean);
                }
                if (attachedRef.current.length) {
                    attachedRef.current = [];
                    syncModelContext();
                }
                return { ok: true, mode: 'sent' };
            } catch {
                return fallbackAttachOrCopy(clean);
            }
        };
    }, [app, hasMessage, hasContext, syncModelContext]);

    const openFile = useCallback(async (rawPath, lineRange) => {
        const root = tabInjected.store.get(UNIFIED_SESSION_ID)?.value?.root || '';
        const baseUri = toFileUri(rawPath, root);
        if (!baseUri) {
            return;
        }
        const span = parseLineSpan(lineRange);
        const lineFrag = span.line
            ? `#L${span.line}${span.lineEnd ? `-L${span.lineEnd}` : ''}`
            : '';
        const targetUri = lineFrag ? `${baseUri}${lineFrag}` : baseUri;
        const copyFallback = lineRange ? `${rawPath}:${lineRange}` : rawPath;
        const openUri = async (uri) => app.request(
            { method: 'com.google.antigravity/toggle-aux-pane', params: { tabType: 'fileView', uri } },
            toggleResultSchema,
        );
        try {
            let res = await openUri(targetUri);
            // 若宿主不接受带 #L 行号片段的 file:// URI，自动回退到纯文件 URI 确保文件能正常打开
            if (res?.isError && targetUri !== baseUri) {
                res = await openUri(baseUri);
            }
            if (res?.isError && navigator.clipboard?.writeText) {
                void navigator.clipboard.writeText(copyFallback);
            }
        } catch {
            if (targetUri !== baseUri) {
                try {
                    const retry = await openUri(baseUri);
                    if (!retry?.isError) {
                        return;
                    }
                } catch {
                    // 回落到复制路径
                }
            }
            if (navigator.clipboard?.writeText) {
                void navigator.clipboard.writeText(copyFallback);
            }
        }
    }, [app, tabInjected]);

    const quoteLabel = hasContext ? '附到下条消息' : '复制引用';
    const TabComp = tabReg.Component;
    const PickerComp = pickerReg?.Component;
    const headerLeading = PickerComp
        ? h(PickerComp, { ...pickerInjected, sessionId: UNIFIED_SESSION_ID, compact: true })
        : null;

    return h(
        'div',
        { className: 'agy-pdv-shell' },
        h(
            'div',
            { className: 'agy-pdv-content' },
            h(TabComp, {
                ...tabInjected,
                sessionId: UNIFIED_SESSION_ID,
                headerLeading,
                viewRequest,
                completeViewRequest: () => setViewRequest(null),
                insertDraft,
                getAttachedCount,
                onFocusChange,
                sendChat,
                quoteLabel,
                openFile,
                enableCreate: true,
                allowEmptyPrd: true,
                openView() {},
            }),
        ),
    );
}

async function bootstrap() {
    const app = new App({ name: 'PRD 研发视图', version: '1.0.0' }, {});

    const applyTheme = (ctx) => {
        if (!ctx) {
            return;
        }
        if (ctx.theme) {
            applyDocumentTheme(ctx.theme);
            document.documentElement.dataset.theme = ctx.theme;
        }
        if (ctx.styles?.variables) {
            applyHostStyleVariables(ctx.styles.variables);
        }
    };

    app.onhostcontextchanged = applyTheme;

    const rpc = createMcpRpcBridge(app);
    const { tabReg, pickerReg } = createHostBridge(rpc);
    const root = createRoot(document.getElementById('root'));

    let caps = {};
    try {
        await app.connect();
        caps = app.getHostCapabilities?.() || {};
        applyTheme(app.getHostContext());
    } catch (err) {
        console.error('[prd-dev-view] MCP App 握手失败:', err);
    }

    root.render(h(AgyPrdApp, { app, tabReg, pickerReg, caps }));
}

void bootstrap();
