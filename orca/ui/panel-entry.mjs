/**
 * Orca 右侧边栏面板前端入口（dist/orca-panel.html）
 *
 * 完整复用根目录 client.js（总览工作台、功能矩阵、新逻辑与影响脑图、关系流程图、冲突改造清单、业务全貌、共用规则、PRD 原文），
 * 并深度融合 Orca 宿主能力：
 * - 自动跟随 Orca 当前聚焦 Worktree / 工作区并监听 .dsh/prd-views/ 文件变动实时刷新
 * - 点击代码证据徽章直接调用 Orca editor.open 在编辑器标签页打开源码（附带行号复制）
 * - 点击「引用到终端」将条目填入当前工作区 Agent 终端输入区（不自动回车）
 * - 点击「问 AI」直接发送指令给当前工作区 Agent 终端（自动回落剪贴板）
 * - 实时继承 Orca 浅色/深色主题变量（--orca-*）
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
    UNIFIED_SESSION_ID,
    copyTextSync,
    createHostBridge,
    createOrcaRpcBridge,
    installOrcaClipboardShim,
    syncOrcaTheme,
    useOrcaConfirm,
} from './shared.mjs';

const h = React.createElement;

function OrcaPanelApp({ orca, rpc, tabReg, pickerReg }) {
    const tabInjected = useMemo(() => tabReg.opts.inject(UNIFIED_SESSION_ID), [tabReg]);
    const pickerInjected = useMemo(() => pickerReg?.opts.inject(UNIFIED_SESSION_ID), [pickerReg]);
    const { confirmAction, confirmModal } = useOrcaConfirm();
    const lastSentAtRef = useRef(0);
    const [bannerNotice, setBannerNotice] = useState(null);
    const noticeTimerRef = useRef(null);

    const flashNotice = useCallback((text, isError = false) => {
        setBannerNotice({ text, isError });
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(() => setBannerNotice(null), 3200);
    }, []);

    useEffect(() => () => clearTimeout(noticeTimerRef.current), []);

    // 监听 Worker 广播的视图变更与 Orca 工作区切换事件，立即刷新面板
    useEffect(() => {
        const subs = [];
        const triggerRefresh = () => {
            void tabInjected.store.refresh(UNIFIED_SESSION_ID);
        };
        try {
            if (typeof orca?.plugin?.on === 'function') {
                subs.push(orca.plugin.on('prd-view.updated', triggerRefresh));
                subs.push(orca.plugin.on('prd-view.workspace-changed', triggerRefresh));
            }
        } catch {
            // 忽略旧版不支持的监听
        }
        try {
            if (typeof orca?.on === 'function') {
                subs.push(orca.on('workspace.changed', () => {
                    setTimeout(triggerRefresh, 120);
                }));
            }
        } catch {
            // 忽略无 workspace:read 权限时的订阅异常
        }
        return () => {
            for (const sub of subs) {
                try { sub?.dispose?.(); } catch { /* ignore */ }
            }
        };
    }, [orca, tabInjected]);

    const onFocusChange = useCallback((summary) => {
        const detail = typeof summary === 'string' ? summary.trim() : String(summary?.detail || '').trim();
        if (!detail) return;
        void rpc.callEndpoint('setContext', { text: detail }).catch(() => {});
    }, [rpc]);

    // 「引用到终端」：先在用户点击手势内同步复制兜底，再异步写入 Orca 当前工作区 Agent 终端（不自动回车）
    const insertDraft = useCallback((text, explicit = true) => {
        const clean = String(text || '').trim();
        if (!clean || explicit === false) {
            return 'blocked';
        }
        copyTextSync(clean);
        void rpc.callEndpoint('sendToAgent', { text: clean, enter: false })
            .then((res) => {
                const v = res?.ok ? res.value : res;
                if (v?.ok) {
                    flashNotice(`已填入终端「${v.title || 'Agent'}」输入框（同时已复制）`);
                } else {
                    flashNotice('当前工作区无活跃终端，已复制到剪贴板');
                }
            })
            .catch(() => {
                flashNotice('已复制到剪贴板');
            });
        return 'applied';
    }, [rpc, flashNotice]);

    // 「问 AI」：直接发送到当前工作区 Agent 终端，若无活跃终端自动回落剪贴板
    const sendChat = useCallback(async (text) => {
        const clean = String(text || '').trim();
        if (!clean) {
            return { ok: false, error: '消息内容为空' };
        }
        const now = Date.now();
        if (now - lastSentAtRef.current < 650) {
            return { ok: false, cooldown: true };
        }
        lastSentAtRef.current = now;
        copyTextSync(clean);
        try {
            const res = await rpc.callEndpoint('sendToAgent', { text: clean });
            const v = res?.ok ? res.value : res;
            if (v?.ok) {
                flashNotice(
                    v.enter
                        ? `已发送到终端「${v.title || 'Agent'}」`
                        : `已填入终端「${v.title || 'Agent'}」，请按回车提交`,
                );
                return { ok: true, mode: 'sent' };
            }
            flashNotice('未找到活跃 Agent 终端，已复制到剪贴板');
            return { ok: true, mode: 'copied' };
        } catch {
            flashNotice('发送终端失败，已复制到剪贴板', true);
            return { ok: true, mode: 'copied' };
        }
    }, [rpc, flashNotice]);

    // 点击代码证据：通过 Worker 调用 Orca editor.open 打开源码标签页，同时同步复制带行号的引用
    const openFile = useCallback(async (rawPath, lineRange) => {
        const clean = String(rawPath || '').trim();
        if (!clean) {
            return;
        }
        const ref = lineRange ? `${clean}:${lineRange}` : clean;
        copyTextSync(ref);
        try {
            const res = await rpc.callEndpoint('openFile', { path: clean, lineRange: lineRange || '' });
            const v = res?.ok ? res.value : res;
            if (v?.opened) {
                if (lineRange) {
                    flashNotice(`已打开 ${clean}（行号 ${lineRange} 已复制）`);
                }
            } else {
                flashNotice(`无法直接在编辑器打开，已复制路径：${ref}`);
            }
        } catch {
            flashNotice(`已复制路径：${ref}`);
        }
    }, [rpc, flashNotice]);

    const TabComp = tabReg.Component;
    const PickerComp = pickerReg?.Component;
    const headerLeading = PickerComp
        ? h(PickerComp, { ...pickerInjected, sessionId: UNIFIED_SESSION_ID, compact: true })
        : null;

    return h(
        'div',
        { className: 'agy-pdv-shell orca-pdv-shell' },
        bannerNotice
            ? h(
                'div',
                { className: `orca-pdv-toast${bannerNotice.isError ? ' is-error' : ''}` },
                bannerNotice.text,
            )
            : null,
        h(
            'div',
            { className: 'agy-pdv-content' },
            h(TabComp, {
                ...tabInjected,
                sessionId: UNIFIED_SESSION_ID,
                headerLeading,
                insertDraft,
                onFocusChange,
                sendChat,
                confirmAction,
                quoteLabel: '引用到终端',
                openFile,
                enableCreate: true,
                allowEmptyPrd: true,
                openView() {},
            }),
        ),
        confirmModal,
    );
}

function bootstrap() {
    installOrcaClipboardShim();
    const orca = window.orca;
    syncOrcaTheme(orca);
    const rpc = createOrcaRpcBridge(orca);
    const { tabReg, pickerReg } = createHostBridge(rpc);
    const rootEl = document.getElementById('root');
    if (!rootEl) {
        return;
    }
    const root = createRoot(rootEl);
    root.render(h(OrcaPanelApp, { orca, rpc, tabReg, pickerReg }));
}

bootstrap();
