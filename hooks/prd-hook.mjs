#!/usr/bin/env node
/**
 * Antigravity PRD 研发视图生命周期钩子
 *
 * 1. PreToolUse：拦截直接编辑 .prdview.json / -研发视图.html / 托管 PRD 文档，强制走 prd_view_patch。
 * 2. PostToolUse：轻量记录本轮对话修改的项目业务代码文件（不输出噪音）。
 * 3. Stop：当本轮修改了业务代码且项目存在已绑定研发视图、但视图尚未更新时，仅提示一次闭环核对与回写 card.impl 脑图。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const toPosix = (p) => String(p || '').replace(/\\/g, '/');

function readStdinJson() {
    try {
        const raw = fs.readFileSync(0, 'utf8').trim();
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

function out(obj) {
    process.stdout.write(JSON.stringify(obj));
}

const ORCA_ACP_TEMP_CWD_RE = /\/orca\/acp-temp\/[^/]+\/[^/]+\/cwd(?:\/|$)/i;

function isPluginInternalDir(dir) {
    const norm = toPosix(dir).toLowerCase();
    return norm.includes('/.gemini/config/plugins/')
        || norm.includes('/.agents/plugins/')
        || ORCA_ACP_TEMP_CWD_RE.test(norm)
        || norm.endsWith('/.orca')
        || norm.includes('/.orca/');
}

function resolveWorkspaceRoot(payload) {
    const list = Array.isArray(payload.workspacePaths) ? payload.workspacePaths : [];
    const validPaths = list
        .map((p) => (typeof p === 'string' && p.trim() ? path.resolve(p.trim()) : ''))
        .filter((p) => p && !isPluginInternalDir(p));
    const cwd = typeof payload.cwd === 'string' && payload.cwd.trim() ? path.resolve(payload.cwd.trim()) : '';
    if (cwd && !isPluginInternalDir(cwd)) {
        const match = validPaths.find((p) => {
            const rp = p.toLowerCase();
            const rc = cwd.toLowerCase();
            return rc === rp || rc.startsWith(`${rp}${path.sep}`);
        });
        if (match) {
            return match;
        }
        if (validPaths.length === 0) {
            return cwd;
        }
    }
    return validPaths[0] || '';
}

function resolveSharedStateDirs() {
    const dirs = [];
    const seen = new Set();
    const push = (raw) => {
        const s = String(raw || '').trim();
        if (!s || s.includes('${')) return;
        const abs = path.resolve(s);
        const k = abs.toLowerCase();
        if (!seen.has(k)) {
            seen.add(k);
            dirs.push(abs);
        }
    };
    if (process.env.PRD_VIEW_STATE_DIR) {
        push(process.env.PRD_VIEW_STATE_DIR);
        return dirs;
    }
    push(process.env.PLUGIN_DATA);
    push(path.join(os.tmpdir(), 'agy-prd-dev-view-state'));
    return dirs;
}

function syncActiveWorkspace(payload) {
    const ws = resolveWorkspaceRoot(payload);
    if (!ws || isPluginInternalDir(ws) || !fs.existsSync(ws)) {
        return;
    }
    const stateDirs = resolveSharedStateDirs();
    const normWs = toPosix(ws);
    for (const stateDir of stateDirs) {
        try {
            const file = path.join(stateDir, 'active-workspace.json');
            let prev = { activeWorkspace: '', recentWorkspaces: [], updatedAt: '' };
            if (fs.existsSync(file)) {
                try {
                    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
                    if (parsed && typeof parsed === 'object') {
                        prev = parsed;
                    }
                } catch {
                    // 忽略损坏的旧状态
                }
            }
            const same = toPosix(prev.activeWorkspace || '').toLowerCase() === normWs.toLowerCase();
            const lastAt = prev.updatedAt ? Date.parse(prev.updatedAt) : 0;
            if (same && Number.isFinite(lastAt) && Date.now() - lastAt < 15000) {
                continue;
            }
            const recent = [
                normWs,
                ...(Array.isArray(prev.recentWorkspaces) ? prev.recentWorkspaces : [])
                    .map((x) => toPosix(x))
                    .filter((x) => x && x.toLowerCase() !== normWs.toLowerCase() && fs.existsSync(x)),
            ].slice(0, 12);
            fs.mkdirSync(stateDir, { recursive: true });
            const tmpFile = `${file}.${process.pid}.tmp`;
            fs.writeFileSync(tmpFile, `${JSON.stringify({
                activeWorkspace: normWs,
                recentWorkspaces: recent,
                conversationId: payload.conversationId || '',
                updatedAt: new Date().toISOString(),
            }, null, 2)}\n`, 'utf8');
            fs.renameSync(tmpFile, file);
        } catch {
            // 单个目录写入失败不影响其他目录与正常钩子执行
        }
    }
}

function extractTargetPath(args) {
    if (!args || typeof args !== 'object') {
        return '';
    }
    for (const key of ['Path', 'TargetFile', 'path', 'file_path', 'filePath']) {
        if (typeof args[key] === 'string' && args[key].trim()) {
            return args[key].trim();
        }
    }
    return '';
}

function isProtectedPrdPath(targetPath) {
    const norm = toPosix(targetPath).toLowerCase();
    if (!norm) {
        return false;
    }
    if (norm.endsWith('.prdview.json') || norm.endsWith('-研发视图.html')) {
        return true;
    }
    if (norm.includes('/.dsh/prd-views/') && (norm.endsWith('.md') || norm.includes('.assets/'))) {
        return true;
    }
    return false;
}

function trackerFile(conversationId, workspaceRoot) {
    const hash = crypto
        .createHash('sha1')
        .update(`${conversationId || 'default'}|${workspaceRoot.toLowerCase()}`)
        .digest('hex')
        .slice(0, 14);
    return path.join(os.tmpdir(), `agy-pdv-track-${hash}.json`);
}

function extractBoundViewId(entry) {
    if (entry === null) {
        return null;
    }
    if (typeof entry === 'string') {
        return entry;
    }
    if (entry && typeof entry === 'object' && 'view' in entry) {
        return entry.view;
    }
    return undefined;
}

function findActiveView(workspaceRoot, conversationId) {
    if (!workspaceRoot) {
        return null;
    }
    const viewsDir = path.join(workspaceRoot, '.dsh', 'prd-views');
    if (!fs.existsSync(viewsDir)) {
        return null;
    }
    const entries = fs.readdirSync(viewsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    const views = [];
    for (const dir of entries) {
        const dirPath = path.join(viewsDir, dir.name);
        const files = fs.readdirSync(dirPath).filter((f) => f.endsWith('.prdview.json'));
        for (const f of files) {
            views.push({ id: dir.name, jsonPath: path.join(dirPath, f) });
        }
    }
    if (views.length === 0) {
        return null;
    }
    const bindFile = path.join(viewsDir, '.session-bindings.json');
    if (fs.existsSync(bindFile)) {
        try {
            const raw = JSON.parse(fs.readFileSync(bindFile, 'utf8'));
            const candidates = [
                conversationId ? raw?.[conversationId] : undefined,
                raw?.active,
                raw?.sessions?.active,
            ];
            for (const cand of candidates) {
                const bound = extractBoundViewId(cand);
                if (bound === null) {
                    return null;
                }
                if (typeof bound === 'string' && bound) {
                    const hit = views.find((v) => v.id === bound);
                    if (hit) {
                        return hit;
                    }
                }
            }
        } catch {
            // 忽略绑定文件解析异常
        }
    }
    return views.length === 1 ? views[0] : null;
}

function isProjectSourceFile(absPath, workspaceRoot) {
    if (!absPath || !workspaceRoot) {
        return false;
    }
    const rel = toPosix(path.relative(workspaceRoot, absPath));
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
        return false;
    }
    const lower = rel.toLowerCase();
    const skipPrefixes = ['.dsh/', '.git/', '.gemini/', '.agents/', 'node_modules/', 'target/', 'dist/', 'build/'];
    if (skipPrefixes.some((p) => lower.startsWith(p))) {
        return false;
    }
    return true;
}

function handlePreToolUse(payload) {
    const target = extractTargetPath(payload.toolCall?.args);
    if (isProtectedPrdPath(target)) {
        out({
            decision: 'deny',
            reason:
                '禁止直接编辑 PRD 研发视图数据文件（.prdview.json）、导出 HTML 或托管的 PRD 文档/图片。'
                + '请改用 prd_view_patch MCP 工具安全更新（自动校验代码证据行号、递增 revision 并重新导出 HTML）。',
        });
        return;
    }
    out({ decision: 'allow' });
}

function handlePostToolUse(payload) {
    if (payload.error) {
        out({});
        return;
    }
    const workspaceRoot = resolveWorkspaceRoot(payload);
    const activeView = findActiveView(workspaceRoot, payload.conversationId);
    if (!activeView) {
        out({});
        return;
    }
    const rawTarget = extractTargetPath(payload.toolCall?.args);
    if (!rawTarget) {
        out({});
        return;
    }
    const absTarget = path.isAbsolute(rawTarget) ? path.resolve(rawTarget) : path.resolve(workspaceRoot, rawTarget);
    if (!isProjectSourceFile(absTarget, workspaceRoot)) {
        out({});
        return;
    }
    const rel = toPosix(path.relative(workspaceRoot, absTarget));
    const tf = trackerFile(payload.conversationId, workspaceRoot);
    let state = { firstEditAt: Date.now(), files: [] };
    if (fs.existsSync(tf)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(tf, 'utf8'));
            if (parsed && Array.isArray(parsed.files)) {
                state = parsed;
            }
        } catch {
            // 重新初始化
        }
    }
    if (!state.files.includes(rel)) {
        state.files.push(rel);
    }
    if (!state.firstEditAt) {
        state.firstEditAt = Date.now();
    }
    try {
        fs.writeFileSync(tf, JSON.stringify(state), 'utf8');
    } catch {
        // 忽略临时文件写入异常
    }
    out({});
}

function handleStop(payload) {
    // 严格防死循环：仅在正常结束且非续跑轮次时检查
    if (payload.terminationReason !== 'NO_TOOL_CALL' || payload.continuationActive) {
        out({});
        return;
    }
    const workspaceRoot = resolveWorkspaceRoot(payload);
    const tf = trackerFile(payload.conversationId, workspaceRoot);
    if (!fs.existsSync(tf)) {
        out({});
        return;
    }
    let state = null;
    try {
        state = JSON.parse(fs.readFileSync(tf, 'utf8'));
    } catch {
        state = null;
    }
    // 立即清理本轮记录，保证每轮最多触发一次
    try {
        fs.unlinkSync(tf);
    } catch {
        // 忽略清理异常
    }
    if (!state || !Array.isArray(state.files) || state.files.length === 0) {
        out({});
        return;
    }
    const activeView = findActiveView(workspaceRoot, payload.conversationId);
    if (!activeView) {
        out({});
        return;
    }
    // 若视图 JSON 在首次改代码之后已更新过，说明模型本轮已主动维护研发视图，直接放行
    try {
        const viewStat = fs.statSync(activeView.jsonPath);
        if (viewStat.mtimeMs >= Number(state.firstEditAt || 0) - 500) {
            out({});
            return;
        }
    } catch {
        out({});
        return;
    }

    const previewFiles = state.files.slice(0, 6).join('、') + (state.files.length > 6 ? ` 等 ${state.files.length} 个文件` : '');
    out({
        decision: 'continue',
        reason:
            `[PRD 研发视图自动闭环检查] 本轮修改了项目代码（${previewFiles}），但当前绑定的研发视图「${activeView.id}」尚未同步更新。`
            + '请快速判断本次改动是否属于该研发视图中的功能/改造/问题：'
            + '（1）若属于，请调用 prd_view_patch 更新对应条目的 progress（保持 features[].status 改动类型不变，禁止将 new/change/minor 改为 ok；有关联改造项时更新 adjustments[].progress，无改造项时更新 features[].progress）、evidence 代码行号，以及功能卡片的 card.impl（含 summary、logicTree、impacts、files、verify）以刷新「新逻辑与影响脑图」，完成后可调 open_prd_view({ focus: "Fxx", openCard: true }) 展示给用户验收；'
            + '（2）若本次修改与该研发视图无关，则无需修改视图，直接结束回复即可。',
    });
}

const payload = readStdinJson();
syncActiveWorkspace(payload);
switch (payload.hookEventName) {
    case 'SessionStart':
    case 'PreInvocation':
        out({});
        break;
    case 'PreToolUse':
        handlePreToolUse(payload);
        break;
    case 'PostToolUse':
        handlePostToolUse(payload);
        break;
    case 'Stop':
        handleStop(payload);
        break;
    default:
        out({});
        break;
}
