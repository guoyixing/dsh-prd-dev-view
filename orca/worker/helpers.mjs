/**
 * Orca 插件 Worker 纯逻辑辅助模块（便于单元测试与 Worker 复用）
 */

import crypto from 'node:crypto';
import path from 'node:path';

export const toPosix = (p) => String(p || '').replace(/\\/g, '/');

const WRITE_TOOL_RE = /(?:^|[_.:/-])(write|edit|multiedit|multi_edit|replace|patch|create|save|notebookedit|notebook_edit|delete|remove|move|rename)(?:$|[_.:/-])/i;
const READ_ONLY_TOOL_RE = /^(read|read_file|view|view_file|grep|search|glob|find|list|ls|get|stat|inspect|cat|head|tail|prd_view_)/i;

/** 判断 Agent 工具名是否为文件写/改类工具（避免误拦 Read/View/MCP 工具）。 */
export function isWriteToolName(toolName) {
    const clean = String(toolName || '').trim();
    if (!clean) {
        return false;
    }
    const lower = clean.toLowerCase();
    if (lower.startsWith('mcp__') || lower.includes('prd_view_')) {
        return false;
    }
    if (READ_ONLY_TOOL_RE.test(lower)) {
        return false;
    }
    return WRITE_TOOL_RE.test(lower);
}

/** 从各类 Agent 工具参数对象中提取目标文件路径。 */
export function extractToolTargetPath(input) {
    if (!input || typeof input !== 'object') {
        return '';
    }
    const keys = [
        'file_path',
        'filePath',
        'path',
        'Path',
        'TargetFile',
        'target_file',
        'targetFile',
        'destination',
        'new_path',
        'notebook_path',
    ];
    for (const key of keys) {
        if (typeof input[key] === 'string' && input[key].trim()) {
            return input[key].trim();
        }
    }
    if (Array.isArray(input.edits) && input.edits.length > 0) {
        for (const edit of input.edits) {
            const nested = extractToolTargetPath(edit);
            if (nested) {
                return nested;
            }
        }
    }
    return '';
}

/** 判断目标路径是否属于 PRD 研发视图受保护产物（禁止 Agent 直接手改）。 */
export function isProtectedPrdPath(targetPath) {
    const norm = toPosix(targetPath).toLowerCase();
    if (!norm) {
        return false;
    }
    if (norm.endsWith('.prdview.json') || norm.endsWith('-研发视图.html')) {
        return true;
    }
    if (norm.includes('/.dsh/prd-views/') || norm.startsWith('.dsh/prd-views/')) {
        if (norm.endsWith('.md') || norm.includes('.assets/')) {
            return true;
        }
    }
    return false;
}

export const GUARD_DENY_REASON =
    '禁止直接编辑 PRD 研发视图数据文件（.prdview.json）、导出 HTML 或托管的 PRD 文档/图片。'
    + '请改用 prd_view_patch MCP 工具安全更新（自动校验代码证据行号、递增 revision 并重新导出 HTML）。';

/** 评估 agent.tool.before 钩子是否应拦截。必须是纯同步判断，避免钩子超时。 */
export function evaluateToolBeforeGuard(event, guardEnabled = true) {
    if (!guardEnabled || !event || typeof event !== 'object') {
        return null;
    }
    if (!isWriteToolName(event.tool)) {
        return null;
    }
    const target = extractToolTargetPath(event.input);
    if (isProtectedPrdPath(target)) {
        return { deny: GUARD_DENY_REASON };
    }
    return null;
}

/** 判断 Orca 工作区是否为本机可直接读写的目录（排除 SSH/WSL/远程主机）。 */
export function isLocalReadableWorkspace(ws) {
    if (!ws || typeof ws.path !== 'string' || !ws.path.trim()) {
        return false;
    }
    const hostId = ws.hostId ?? null;
    if (hostId !== null && hostId !== 'local') {
        return false;
    }
    const lower = ws.path.trim().toLowerCase();
    if (
        lower.startsWith('\\\\wsl.localhost\\')
        || lower.startsWith('\\\\wsl$\\')
        || lower.startsWith('//wsl.localhost/')
        || lower.startsWith('//wsl$/')
    ) {
        return false;
    }
    return true;
}

/** 将文件绝对或相对路径转为适合 Orca editor.open 的相对路径候选。 */
export function resolveEditorPathCandidates(rawPath, workspaceRoot) {
    const clean = String(rawPath || '').trim();
    if (!clean) {
        return [];
    }
    const root = workspaceRoot ? path.resolve(workspaceRoot) : '';
    const abs = path.isAbsolute(clean) ? path.resolve(clean) : (root ? path.resolve(root, clean) : path.resolve(clean));
    const list = [];
    if (root) {
        const rel = toPosix(path.relative(root, abs));
        if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
            list.push(rel);
        }
    }
    const normClean = toPosix(clean).replace(/^\.\//, '');
    if (normClean && !path.isAbsolute(normClean) && !normClean.startsWith('..') && !list.includes(normClean)) {
        list.push(normClean);
    }
    const normAbs = toPosix(abs);
    if (!list.includes(normAbs)) {
        list.push(normAbs);
    }
    return list;
}

/** 在候选 Agent 终端中挑选最适合接收消息的终端。 */
export function pickTargetTerminal(agents = [], terminals = []) {
    const validAgents = (Array.isArray(agents) ? agents : []).filter((a) => a && a.terminalId);
    const waiting = validAgents.find((a) => a.state === 'waiting' || a.state === 'done');
    if (waiting) {
        return { terminalId: waiting.terminalId, title: waiting.title || waiting.agent || 'Agent', agent: waiting.agent || null };
    }
    const blocked = validAgents.find((a) => a.state === 'blocked');
    if (blocked) {
        return { terminalId: blocked.terminalId, title: blocked.title || blocked.agent || 'Agent', agent: blocked.agent || null };
    }
    if (validAgents[0]) {
        return { terminalId: validAgents[0].terminalId, title: validAgents[0].title || validAgents[0].agent || 'Agent', agent: validAgents[0].agent || null };
    }
    const firstTerm = (Array.isArray(terminals) ? terminals : []).find((t) => t && t.id);
    if (firstTerm) {
        return { terminalId: firstTerm.id, title: firstTerm.title || 'Terminal', agent: null };
    }
    return null;
}

/** 根据研发视图统计生成 Orca 状态栏更新参数。 */
export function buildStatusBarPatch({ visible, viewTitle, revision, branch, counts }) {
    if (!visible || !counts) {
        return { id: 'prd-summary', visible: false };
    }
    const needDev = Number(counts.featuresNeedDev || 0);
    const done = Number(counts.featuresDone || 0);
    const review = Number(counts.review || 0);
    const block = Number(counts.issuesBlockOpen || 0);
    const total = Number(counts.features || 0);

    const progressStr = needDev > 0 ? `${done}/${needDev}` : `${total}项`;
    const parts = [`PRD ${progressStr}`];
    if (block > 0) {
        parts.push(`${block}阻塞`);
    } else if (review > 0) {
        parts.push(`${review}待复核`);
    }

    let tone = 'neutral';
    if (block > 0) {
        tone = 'danger';
    } else if (review > 0) {
        tone = 'warning';
    } else if (needDev > 0 && done >= needDev) {
        tone = 'success';
    }

    const tipParts = [
        `研发视图：${viewTitle || '未命名'}（r${revision ?? 0}）`,
        needDev > 0 ? `开发进度：${done}/${needDev}（总功能 ${total}）` : `总功能：${total}`,
    ];
    if (block > 0) tipParts.push(`阻塞问题：${block}`);
    if (review > 0) tipParts.push(`待复核：${review}`);
    if (branch) tipParts.push(`分支：${branch}`);
    tipParts.push('点击同步代码基线');

    return {
        id: 'prd-summary',
        text: parts.join(' · ').slice(0, 64),
        icon: 'layers',
        tone,
        tooltip: tipParts.join(' | ').slice(0, 256),
        visible: true,
    };
}

/** 将自定义编辑器收到的 JSON 文档指纹与本地发现的研发视图进行匹配。 */
export function matchDocumentToViews(docHint, candidates = []) {
    if (!docHint || !Array.isArray(candidates) || candidates.length === 0) {
        return null;
    }
    const hintTitle = String(docHint.title || '').trim();
    const hintUpdatedAt = String(docHint.updatedAt || '').trim();
    const hintRevision = Number.isFinite(Number(docHint.revision)) ? Number(docHint.revision) : null;
    const hintIds = Array.isArray(docHint.featureIds) ? docHint.featureIds.join(',') : '';

    let best = null;
    let bestScore = 0;
    for (const cand of candidates) {
        let score = 0;
        if (hintTitle && cand.title === hintTitle) score += 4;
        if (hintUpdatedAt && cand.updatedAt && cand.updatedAt === hintUpdatedAt) score += 5;
        if (hintRevision !== null && Number(cand.revision) === hintRevision) score += 2;
        if (hintIds && Array.isArray(cand.featureIds) && cand.featureIds.join(',') === hintIds) score += 4;
        if (score > bestScore) {
            bestScore = score;
            best = cand;
        }
    }
    return bestScore >= 4 ? best : null;
}

/**
 * 超大响应分片暂存器：Orca plugin.request 单次响应上限 1 MiB，
 * 含大量 base64 原型图的 prdContent 等响应超过阈值时自动透明分片。
 */
export class ChunkStore {
    constructor({ maxBytes = 720 * 1024, chunkChars = 220000, ttlMs = 60000, maxEntries = 8 } = {}) {
        this.maxBytes = maxBytes;
        this.chunkChars = chunkChars;
        this.ttlMs = ttlMs;
        this.maxEntries = maxEntries;
        this.entries = new Map();
    }

    prune(now = Date.now()) {
        for (const [id, entry] of this.entries) {
            if (now - entry.createdAt > this.ttlMs) {
                this.entries.delete(id);
            }
        }
        while (this.entries.size > this.maxEntries) {
            const oldestKey = this.entries.keys().next().value;
            this.entries.delete(oldestKey);
        }
    }

    pack(envelope) {
        const serialized = JSON.stringify(envelope);
        if (Buffer.byteLength(serialized, 'utf8') <= this.maxBytes) {
            // 通过 JSON 往返剥离 undefined 等非严格 JSON 字段，避免 Orca 严格 JSON 校验报错
            return JSON.parse(serialized);
        }
        this.prune();
        const chunks = [];
        for (let i = 0; i < serialized.length; i += this.chunkChars) {
            chunks.push(serialized.slice(i, i + this.chunkChars));
        }
        const id = crypto.randomBytes(8).toString('hex');
        this.entries.set(id, { chunks, createdAt: Date.now() });
        return { __pdvChunked: true, id, total: chunks.length };
    }

    take(id, index) {
        this.prune();
        const entry = this.entries.get(id);
        if (!entry) {
            throw new Error('分片数据已过期，请刷新重试。');
        }
        const idx = Number(index);
        if (!Number.isInteger(idx) || idx < 0 || idx >= entry.chunks.length) {
            throw new Error(`无效的分片索引：${index}`);
        }
        const data = entry.chunks[idx];
        if (idx === entry.chunks.length - 1) {
            this.entries.delete(id);
        }
        return { data, index: idx, total: entry.chunks.length };
    }
}
