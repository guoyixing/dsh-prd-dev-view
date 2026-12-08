/**
 * Orca 面板与自定义编辑器共享前端桥接工具
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { applyOps, derive, normalize } from '../../lib/model.js';
import '../../client.js';

const h = React.createElement;
export const UNIFIED_SESSION_ID = 'active';
export const dshModule = globalThis.__PRD_VIEW_DSH_MODULE__;

/** 在 Orca 隔离 Frame 中，navigator.clipboard 被禁用；同步 execCommand('copy') 可在用户点击手势内可靠复制。 */
export function copyTextSync(text) {
    const clean = String(text || '');
    if (!clean) {
        return false;
    }
    try {
        const ta = document.createElement('textarea');
        ta.value = clean;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand?.('copy') ?? false;
        document.body.removeChild(ta);
        if (ok) {
            return true;
        }
    } catch {
        // 回落到 navigator.clipboard
    }
    if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(clean).catch(() => {});
        return true;
    }
    return false;
}

/** 为 client.js 内部直接调用 navigator.clipboard.writeText 提供 Orca 隔离 Frame 兼容回落。 */
export function installOrcaClipboardShim() {
    try {
        const orig = navigator.clipboard?.writeText?.bind(navigator.clipboard);
        const polyfill = async (text) => {
            if (copyTextSync(text)) {
                return;
            }
            if (orig) {
                return orig(text);
            }
        };
        if (navigator.clipboard) {
            try {
                navigator.clipboard.writeText = polyfill;
            } catch {
                Object.defineProperty(navigator, 'clipboard', {
                    configurable: true,
                    value: { writeText: polyfill },
                });
            }
        } else {
            Object.defineProperty(navigator, 'clipboard', {
                configurable: true,
                value: { writeText: polyfill },
            });
        }
    } catch {
        // 忽略只读环境
    }
}

/** 同步 Orca 主题（light/dark class + orca.on('theme')）到 documentElement.dataset.theme。 */
export function syncOrcaTheme(orca) {
    const apply = (scheme) => {
        const next = scheme === 'dark' || scheme === 'light'
            ? scheme
            : (document.documentElement.classList.contains('dark') ? 'dark' : 'light');
        document.documentElement.dataset.theme = next;
    };
    apply();
    let sub = null;
    try {
        if (typeof orca?.on === 'function') {
            sub = orca.on('theme', (evt) => {
                apply(evt?.colorScheme);
            });
        }
    } catch {
        // 忽略事件订阅异常
    }
    const observer = new MutationObserver(() => apply());
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
        try { sub?.dispose?.(); } catch { /* ignore */ }
        observer.disconnect();
    };
}

/** 构造基于 Orca plugin.request 的 DSH RPC 桥接，自动清洗非纯 JSON 字段并支持超 1 MiB 响应透明分片重组。 */
export function createOrcaRpcBridge(orca) {
    function sanitizeJson(value) {
        if (value === undefined) {
            return {};
        }
        return JSON.parse(JSON.stringify(value));
    }

    async function requestWorker(name, input, timeoutMs = 30000) {
        const safeInput = sanitizeJson(input);
        if (typeof orca?.plugin?.request === 'function') {
            return await orca.plugin.request(name, safeInput, { timeoutMs });
        }
        if (typeof orca?.host?.call === 'function') {
            const res = await orca.host.call('plugin.request', { name, input: safeInput, timeoutMs });
            return res?.output;
        }
        throw new Error('未检测到 Orca 插件通信接口（window.orca）。');
    }

    async function callEndpoint(endpoint, payload = {}) {
        const res = await requestWorker('prd-view.rpc', { endpoint, payload });
        if (res && res.__pdvChunked && res.id && Number.isInteger(res.total)) {
            const parts = [];
            for (let i = 0; i < res.total; i += 1) {
                const chunk = await requestWorker('prd-view.chunk', { id: res.id, index: i });
                parts.push(String(chunk?.data || ''));
            }
            return JSON.parse(parts.join(''));
        }
        return res;
    }

    return {
        callEndpoint,
        async call(_channel, method, payload) {
            const endpoint = String(method || '').replace(/^prd-view\./, '');
            try {
                const res = await callEndpoint(endpoint, payload || {});
                if (res && typeof res === 'object' && 'ok' in res) {
                    return res;
                }
                return { ok: true, value: res };
            } catch (err) {
                return { ok: false, error: { message: err?.message || String(err) } };
            }
        },
    };
}

/** 桥接根目录唯一的 client.js，返回核心 Tab 与 Picker 组件注册项。 */
export function createHostBridge(rpc) {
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

/** Orca 隔离 Frame 禁用 window.confirm，提供轻量内嵌确认弹层。 */
export function useOrcaConfirm() {
    const [pending, setPending] = useState(null);
    const resolverRef = useRef(null);

    const confirmAction = useCallback((message) => new Promise((resolve) => {
        if (resolverRef.current) {
            resolverRef.current(false);
        }
        resolverRef.current = resolve;
        setPending({ message: String(message || '') });
    }), []);

    const settle = useCallback((result) => {
        const resolve = resolverRef.current;
        resolverRef.current = null;
        setPending(null);
        resolve?.(result);
    }, []);

    useEffect(() => {
        if (!pending) return undefined;
        const onKey = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                settle(false);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                settle(true);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [pending, settle]);

    const modal = pending
        ? h(
            'div',
            {
                className: 'orca-pdv-confirm-backdrop',
                onClick: () => settle(false),
            },
            h(
                'div',
                {
                    className: 'orca-pdv-confirm-dialog',
                    role: 'dialog',
                    'aria-modal': 'true',
                    onClick: (e) => e.stopPropagation(),
                },
                h('div', { className: 'orca-pdv-confirm-title' }, '请确认操作'),
                h('div', { className: 'orca-pdv-confirm-body' }, pending.message),
                h(
                    'div',
                    { className: 'orca-pdv-confirm-actions' },
                    h('button', { type: 'button', className: 'orca-pdv-btn', onClick: () => settle(false) }, '取消'),
                    h('button', { type: 'button', className: 'orca-pdv-btn orca-pdv-btn-primary', onClick: () => settle(true), autoFocus: true }, '确认'),
                ),
            ),
        )
        : null;

    return { confirmAction, confirmModal: modal };
}

/** 供自定义编辑器独立模式直接基于 lib/model.js 计算派生视图与执行局部操作。 */
export function buildStandalonePayload(rawData, viewTitle = 'PRD 研发视图') {
    const normalized = normalize(rawData || {});
    const derived = derive(normalized);
    const title = normalized.meta?.title || viewTitle;
    return {
        project: { id: 'document', title },
        data: normalized,
        derived,
        prdFile: normalized.meta?.prd?.file || null,
        prdMissing: Boolean(normalized.meta?.prd?.file),
        prdSource: null,
    };
}

export function applyStandaloneOps(rawData, ops, reason) {
    const base = normalize(rawData || {});
    const res = applyOps(base, ops || [], { actor: 'user', reason: reason || '界面更新' });
    return res;
}
