/**
 * PRD 研发视图核心数据层（兼容 DSH prd-dev-view/2 与最新版 client.js 协议）
 *
 * 特性：
 * - 面板与对话共用统一活跃绑定键（双向实时同步，不动 DSH 原 meta.creationTaskId）
 * - 跨 Git 分支代码同步保护（与 DSH 原仓库同步）
 * - 完整支持 inspectPrd / setPrd / createTask（零死按钮）
 * - 每次修改自动递增 revision、写 log/history 并同步重导出带准确 fingerprint 的 HTML
 */

import crypto from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { summarize as formatInspect, inspectPrd as rawInspectPrd, planPrd, samePrd, writePrd } from '../../lib/prd-doc.js';

const execFileAsync = promisify(execFile);
const discoverCache = new Map();
const prdContentCache = new Map();
const codeStatusCache = new Map();
let branchCache = { value: '', at: 0 };

export const COLLECTIONS = ['features', 'issues', 'adjustments', 'rules', 'modules', 'objects'];
export const CLOSED_PROGRESS = {
    feature: ['done', 'verified'],
    issue: ['resolved', 'wontfix', 'superseded'],
    adjustment: ['done', 'verified', 'dropped', 'superseded'],
};

export const FEATURE_STATUS_LABELS = {
    new: '新增',
    change: '改造',
    minor: '小改',
    ok: '无需改',
    pending: '待定',
};

export const FEATURE_PROGRESS_LABELS = {
    todo: '待开发',
    doing: '开发中',
    done: '已完成',
    verified: '已验证',
    na: '无需改',
};

const WORK_FEATURE_STATUSES = new Set(['new', 'change', 'minor']);

const ENUM_RULES = {
    features: {
        status: ['new', 'change', 'minor', 'ok', 'pending'],
        progress: ['todo', 'doing', 'done', 'verified'],
    },
    issues: {
        sev: ['block', 'impact', 'low'],
        progress: ['open', 'answered', 'resolved', 'wontfix', 'superseded', 'deferred'],
    },
    adjustments: {
        status: ['merge', 'new', 'change', 'pending', 'confirm', 'defer', 'ok'],
        progress: ['todo', 'doing', 'done', 'verified', 'dropped', 'superseded', 'deferred', 'wontfix'],
    },
};

const ACTIVE_SESSION_KEY = 'active';
const createTaskStore = new Map();
let detectedWorkspaceRoot = '';

export function setDetectedWorkspaceRoot(dir) {
    const clean = dir ? path.resolve(dir) : '';
    if (clean === detectedWorkspaceRoot) {
        return;
    }
    detectedWorkspaceRoot = clean;
    discoverCache.clear();
    prdContentCache.clear();
    codeStatusCache.clear();
    branchCache = { value: '', at: 0 };
}

function locateWorkspaceFromCwd(startDir) {
    let dir = path.resolve(startDir || process.cwd());
    for (;;) {
        if (fs.existsSync(path.join(dir, '.dsh', 'prd-views')) || fs.existsSync(path.join(dir, '.git'))) {
            return dir;
        }
        const parent = path.dirname(dir);
        if (parent === dir) {
            break;
        }
        dir = parent;
    }
    return path.resolve(startDir || process.cwd());
}

export function getWorkspaceRoot() {
    if (process.env.PRD_VIEW_WORKSPACE) {
        return path.resolve(process.env.PRD_VIEW_WORKSPACE);
    }
    if (detectedWorkspaceRoot) {
        return detectedWorkspaceRoot;
    }
    return locateWorkspaceFromCwd(process.cwd());
}

export function getViewsDir() {
    if (process.env.PRD_VIEWS_DIR) {
        return path.resolve(process.env.PRD_VIEWS_DIR);
    }
    return path.join(getWorkspaceRoot(), '.dsh', 'prd-views');
}

function getBindingsFile() {
    return path.join(getViewsDir(), '.session-bindings.json');
}

function getSourcesFile() {
    return path.join(getViewsDir(), '.prd-sources.json');
}

export function getConversationId(explicitSessionId) {
    const raw = String(explicitSessionId || process.env.ANTIGRAVITY_CONVERSATION_ID || '').trim();
    return raw || ACTIVE_SESSION_KEY;
}

export function toPosix(p) {
    return String(p || '').split(path.sep).join('/');
}

export function getCurrentGitBranch() {
    const now = Date.now();
    if (now - branchCache.at < 5000) {
        return branchCache.value;
    }
    try {
        const name = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
            cwd: getWorkspaceRoot(),
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        const val = name && name !== 'HEAD' ? name : '';
        branchCache = { value: val, at: now };
        return val;
    } catch {
        branchCache = { value: '', at: now };
        return '';
    }
}

async function execGitAsync(args) {
    try {
        const { stdout } = await execFileAsync('git', args, {
            cwd: getWorkspaceRoot(),
            encoding: 'utf8',
            maxBuffer: 8 * 1024 * 1024,
            windowsHide: true,
        });
        return String(stdout || '');
    } catch {
        return '';
    }
}

async function getCurrentGitBranchAsync() {
    const now = Date.now();
    if (now - branchCache.at < 5000) {
        return branchCache.value;
    }
    const name = (await execGitAsync(['rev-parse', '--abbrev-ref', 'HEAD'])).trim();
    const val = name && name !== 'HEAD' ? name : '';
    branchCache = { value: val, at: now };
    return val;
}

async function getChangedFilesSinceAsync(baseline) {
    if (!baseline) {
        return [];
    }
    const [diff, untracked] = await Promise.all([
        execGitAsync(['-c', 'core.quotepath=false', 'diff', '--name-only', baseline]),
        execGitAsync(['-c', 'core.quotepath=false', 'ls-files', '--others', '--exclude-standard']),
    ]);
    return [...new Set([...diff.split(/\r?\n/), ...untracked.split(/\r?\n/)].map((s) => s.trim()).filter(Boolean))];
}

export function parseAllowedBranches(meta) {
    const raw = [];
    if (typeof meta?.branch === 'string' && meta.branch.trim()) {
        raw.push(...meta.branch.split(/[,，;\n]+/));
    }
    if (Array.isArray(meta?.branches)) {
        raw.push(...meta.branches);
    }
    const seen = new Set();
    const list = [];
    for (const item of raw) {
        const s = String(item || '').trim();
        if (!s || /[\s，。；：、（）()]/.test(s) || seen.has(s)) {
            continue;
        }
        seen.add(s);
        list.push(s);
    }
    return list;
}

function matchBranchPattern(currentBranch, pattern) {
    if (!pattern) return false;
    if (pattern === currentBranch) return true;
    if (!pattern.includes('*')) return false;
    const re = new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
    return re.test(currentBranch);
}

export function isBranchMismatch(currentBranch, expectedBranchOrMeta) {
    if (!currentBranch) {
        return false;
    }
    const allowed = typeof expectedBranchOrMeta === 'string'
        ? parseAllowedBranches({ branch: expectedBranchOrMeta })
        : parseAllowedBranches(expectedBranchOrMeta);
    if (!allowed.length) {
        return false;
    }
    return !allowed.some((pat) => matchBranchPattern(currentBranch, pat));
}

export function getGitHead() {
    try {
        return execFileSync('git', ['rev-parse', 'HEAD'], {
            cwd: getWorkspaceRoot(),
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
    } catch {
        return '';
    }
}

export function getChangedFilesSince(baseline) {
    if (!baseline) {
        return [];
    }
    try {
        const diff = execFileSync('git', ['-c', 'core.quotepath=false', 'diff', '--name-only', baseline], {
            cwd: getWorkspaceRoot(),
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        });
        const untracked = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '--others', '--exclude-standard'], {
            cwd: getWorkspaceRoot(),
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        });
        return [...new Set([...diff.split(/\r?\n/), ...untracked.split(/\r?\n/)].map((s) => s.trim()).filter(Boolean))];
    } catch {
        return [];
    }
}

// ==================== 视图发现与绑定 ====================

export function discoverViews() {
    const viewsDir = getViewsDir();
    if (!fs.existsSync(viewsDir)) {
        return [];
    }
    const root = getWorkspaceRoot();
    const entries = fs.readdirSync(viewsDir, { withFileTypes: true });
    const list = [];
    for (const entry of entries) {
        if (!entry.isDirectory()) {
            // 跳过非视图目录
            continue;
        }
        const dirPath = path.join(viewsDir, entry.name);
        const files = fs.readdirSync(dirPath);
        const jsonFile = files.find((f) => f.endsWith('.prdview.json'));
        if (!jsonFile) {
            // 跳过不包含数据文件的目录
            continue;
        }
        const baseName = jsonFile.replace(/\.prdview\.json$/, '');
        const htmlFile = files.find((f) => f.endsWith('-研发视图.html')) || `${baseName}-研发视图.html`;
        const jsonPath = path.join(dirPath, jsonFile);
        const stat = fs.statSync(jsonPath);
        const cacheKey = `${stat.mtimeMs}:${stat.size}`;
        const cached = discoverCache.get(jsonPath);
        let metaInfo;
        if (cached && cached.key === cacheKey) {
            metaInfo = cached.metaInfo;
        } else {
            const data = readJsonSafe(jsonPath);
            metaInfo = {
                title: data?.meta?.title || entry.name,
                branch: data?.meta?.branch || '',
                revision: data?.revision ?? 0,
                updatedAt: data?.updatedAt || '',
            };
            discoverCache.set(jsonPath, { key: cacheKey, metaInfo });
        }
        list.push({
            id: entry.name,
            name: entry.name,
            title: metaInfo.title,
            branch: metaInfo.branch,
            revision: metaInfo.revision,
            updatedAt: metaInfo.updatedAt,
            dirPath,
            jsonPath,
            htmlPath: path.join(dirPath, htmlFile),
            dataFile: toPosix(jsonPath),
            relPath: toPosix(path.relative(root, jsonPath)),
            scope: 'project',
        });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
}

export function findView(query) {
    const views = discoverViews();
    if (!query) {
        return null;
    }
    const exact = views.find((v) => v.id === query || v.title === query);
    if (exact) {
        return exact;
    }
    const partials = views.filter((v) => v.id.includes(query) || v.title.includes(query));
    if (partials.length === 1) {
        return partials[0];
    }
    if (partials.length > 1) {
        throw new Error(`视图名「${query}」匹配到多个候选：${partials.map((v) => v.id).join('、')}`);
    }
    throw new Error(`未找到研发视图「${query}」。可用视图：${views.map((v) => v.id).join('、') || '（无）'}`);
}

export function readBindings() {
    const file = getBindingsFile();
    if (!fs.existsSync(file)) {
        return {};
    }
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        return {};
    }
}

export function writeBindings(bindings) {
    const file = getBindingsFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(bindings, null, 2)}\n`, 'utf8');
}

function readPrdSources() {
    const file = getSourcesFile();
    if (!fs.existsSync(file)) {
        return {};
    }
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        return {};
    }
}

function writePrdSource(viewId, sourcePath) {
    const file = getSourcesFile();
    const map = readPrdSources();
    map[viewId] = sourcePath;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(map, null, 2)}\n`, 'utf8');
}

export function getBindingState(sessionId) {
    const sid = getConversationId(sessionId);
    const views = discoverViews();
    const bindings = readBindings();
    const entry = bindings[sid] ?? bindings[ACTIVE_SESSION_KEY];
    const branch = getCurrentGitBranch();
    const candidates = views.map((v) => ({
        id: v.id,
        title: v.title,
        relPath: v.relPath,
        dataFile: v.dataFile,
        scope: v.scope,
        branch: v.branch,
        revision: v.revision,
    }));

    let project = null;
    let source = 'none';

    if (entry) {
        if (entry.view === null) {
            project = null;
            source = 'explicit-none';
        } else {
            const matched = candidates.find((c) => c.id === entry.view);
            if (matched) {
                project = matched;
                source = 'session';
            } else {
                source = 'missing';
            }
        }
    } else {
        const branchHits = branch ? candidates.filter((c) => c.branch === branch) : [];
        if (branchHits.length === 1) {
            project = branchHits[0];
            source = 'branch';
        } else if (candidates.length > 0) {
            const latest = [...views].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
            project = candidates.find((c) => c.id === latest.id) || candidates[0];
            source = 'default';
        }
    }

    return {
        sessionId: sid,
        root: toPosix(getWorkspaceRoot()),
        viewsRel: '.dsh/prd-views',
        currentBranch: branch,
        source,
        project,
        candidates,
    };
}

export function bindSession(sessionId, projectId) {
    const sid = getConversationId(sessionId);
    const bindings = readBindings();
    const record = !projectId
        ? { view: null, boundAt: new Date().toISOString() }
        : { view: findView(projectId).id, boundAt: new Date().toISOString() };
    bindings[sid] = record;
    // 同时更新统一活跃键，确保面板与对话始终指向同一份视图
    bindings[ACTIVE_SESSION_KEY] = record;
    writeBindings(bindings);
    return getBindingState(sid);
}

export function resolveView(explicitId, sessionId) {
    if (explicitId) {
        return findView(explicitId);
    }
    const state = getBindingState(sessionId);
    if (state.project) {
        return findView(state.project.id);
    }
    throw new Error('当前会话未绑定研发视图。请先选择或绑定一份研发视图。');
}

// ==================== 数据加载与派生计算 ====================

export function readJsonSafe(filePath) {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function writeViewJson(filePath, data) {
    fs.writeFileSync(filePath, `${JSON.stringify(data, null, 1)}\n`, 'utf8');
}

export function computeDerived(data) {
    const features = Array.isArray(data.features) ? data.features : [];
    const issues = Array.isArray(data.issues) ? data.issues : [];
    const adjustments = Array.isArray(data.adjustments) ? data.adjustments : [];
    const modules = Array.isArray(data.modules) ? data.modules : [];
    const rules = Array.isArray(data.rules) ? data.rules : [];

    const isIssueClosed = (q) => CLOSED_PROGRESS.issue.includes(q.progress);
    const isAdjClosed = (a) => CLOSED_PROGRESS.adjustment.includes(a.progress);

    const featureQs = {};
    const featureAdj = {};
    const featureMods = {};
    const featureRules = {};
    const featureObjects = {};
    const featureRemaining = {};
    const issueAdj = {};

    for (const f of features) {
        featureQs[f.id] = [];
        featureAdj[f.id] = [];
        featureMods[f.id] = [];
        featureRules[f.id] = {};
        featureObjects[f.id] = [];
        featureRemaining[f.id] = { qs: 0, adj: 0 };
    }

    for (const q of issues) {
        issueAdj[q.id] = [];
        const closed = isIssueClosed(q);
        for (const fid of q.features || []) {
            if (!featureQs[fid]) {
                featureQs[fid] = [];
                featureRemaining[fid] = featureRemaining[fid] || { qs: 0, adj: 0 };
            }
            featureQs[fid].push(q.id);
            if (!closed) {
                featureRemaining[fid].qs += 1;
            }
        }
    }

    for (const a of adjustments) {
        const closed = isAdjClosed(a);
        for (const fid of a.features || []) {
            if (!featureAdj[fid]) {
                featureAdj[fid] = [];
                featureRemaining[fid] = featureRemaining[fid] || { qs: 0, adj: 0 };
            }
            featureAdj[fid].push(a.id);
            if (!closed) {
                featureRemaining[fid].adj += 1;
            }
        }
        for (const qid of a.blocked || []) {
            if (!issueAdj[qid]) {
                issueAdj[qid] = [];
            }
            issueAdj[qid].push(a.id);
        }
    }

    for (const m of modules) {
        for (const fid of m.features || []) {
            if (!featureMods[fid]) {
                featureMods[fid] = [];
            }
            featureMods[fid].push(m.id);
        }
    }

    for (const g of rules) {
        for (const [fid, mark] of Object.entries(g.uses || {})) {
            if (!featureRules[fid]) {
                featureRules[fid] = {};
            }
            featureRules[fid][g.id] = mark;
        }
    }

    for (const o of data.objects || []) {
        for (const fid of o.features || []) {
            if (!featureObjects[fid]) {
                featureObjects[fid] = [];
            }
            if (!featureObjects[fid].includes(o.id)) {
                featureObjects[fid].push(o.id);
            }
        }
    }

    const issueById = new Map(issues.map((q) => [q.id, q]));
    const adjById = new Map(adjustments.map((a) => [a.id, a]));
    const featureProgress = {};
    for (const f of features) {
        const adjs = (featureAdj[f.id] || []).map((id) => adjById.get(id)).filter(Boolean);
        const qs = (featureQs[f.id] || []).map((id) => issueById.get(id)).filter(Boolean);
        const adjTotal = adjs.length;
        const adjDone = adjs.filter((a) => isAdjClosed(a)).length;
        const adjActive = adjs.filter((a) => a.progress !== 'dropped' && a.progress !== 'superseded');
        const qTotal = qs.length;
        const qDone = qs.filter((q) => isIssueClosed(q)).length;
        const qBlockOpen = qs.filter((q) => q.sev === 'block' && !isIssueClosed(q)).length;
        let state = 'todo';
        let source = 'derived';
        if (f.status === 'ok') {
            state = 'na';
            source = 'status';
        } else if (adjTotal > 0) {
            if (adjDone === adjTotal) {
                if (f.progress === 'verified') {
                    state = 'verified';
                    source = 'explicit';
                } else if (adjActive.length > 0 && adjActive.every((a) => a.progress === 'verified')) {
                    state = 'verified';
                    source = 'derived';
                } else {
                    state = 'done';
                    source = 'derived';
                }
            } else if (adjs.some((a) => a.progress === 'doing') || adjDone > 0) {
                state = 'doing';
                source = 'derived';
            } else if (f.progress === 'doing') {
                state = 'doing';
                source = 'explicit';
            } else {
                state = 'todo';
                source = 'derived';
            }
        } else if (ENUM_RULES.features.progress.includes(f.progress)) {
            state = f.progress;
            source = 'explicit';
        } else {
            state = 'todo';
            source = 'derived';
        }
        featureProgress[f.id] = { state, source, adjDone, adjTotal, qDone, qTotal, qBlockOpen };
    }

    const lastAt = (item) => {
        const hist = Array.isArray(item.history) ? item.history : [];
        return hist.length ? hist[hist.length - 1].at : data.updatedAt || '';
    };

    const rows = [
        ...issues.map((q) => ({
            id: q.id,
            kind: 'issue',
            type: q.type || '问题',
            sev: q.sev || 'impact',
            title: q.title || '',
            progress: q.progress || 'open',
            closed: isIssueClosed(q),
            features: q.features || [],
            review: q.review?.state === 'pending',
            blockedBy: [],
            lastChange: lastAt(q),
        })),
        ...adjustments.map((a) => ({
            id: a.id,
            kind: 'adjustment',
            nature: a.status || 'change',
            title: a.title || '',
            progress: a.progress || 'todo',
            closed: isAdjClosed(a),
            features: a.features || [],
            review: a.review?.state === 'pending',
            blockedBy: (a.blocked || []).filter((qid) => {
                const q = issueById.get(qid);
                return q && !isIssueClosed(q);
            }),
            lastChange: lastAt(a),
        })),
    ];

    const featureStates = Object.values(featureProgress);
    const featuresNeedDev = featureStates.filter((x) => x.state !== 'na').length;
    const featuresNoChange = featureStates.filter((x) => x.state === 'na').length;
    const featuresTodo = featureStates.filter((x) => x.state === 'todo').length;
    const featuresDoing = featureStates.filter((x) => x.state === 'doing').length;
    const featuresDone = featureStates.filter((x) => x.state === 'done' || x.state === 'verified').length;
    const issuesOpen = issues.filter((q) => !isIssueClosed(q)).length;
    const issuesBlockOpen = issues.filter((q) => q.sev === 'block' && !isIssueClosed(q)).length;
    const adjustmentsOpen = adjustments.filter((a) => !isAdjClosed(a)).length;
    const closed = (issues.length - issuesOpen) + (adjustments.length - adjustmentsOpen);
    const review = [...features, ...issues, ...adjustments].filter((x) => x.review?.state === 'pending').length;

    return {
        counts: {
            features: features.length,
            featuresNeedDev,
            featuresNoChange,
            featuresTodo,
            featuresDoing,
            featuresDone,
            issues: issues.length,
            issuesOpen,
            issuesBlockOpen,
            adjustments: adjustments.length,
            adjustmentsOpen,
            closed,
            review,
        },
        featureQs,
        featureAdj,
        featureMods,
        featureRules,
        featureObjects,
        featureProgress,
        featureRemaining,
        issueAdj,
        rows,
    };
}

export function loadViewPayload(viewId, sessionId) {
    const view = resolveView(viewId, sessionId);
    const data = readJsonSafe(view.jsonPath);
    const derived = computeDerived(data);
    const prdName = data.meta?.prd?.file;
    const prdFullPath = prdName ? path.join(view.dirPath, prdName) : null;
    const prdMissing = Boolean(prdFullPath && !fs.existsSync(prdFullPath));
    const savedSource = readPrdSources()[view.id];
    const prdSource = savedSource
        ? { path: savedSource, exists: fs.existsSync(savedSource) }
        : null;

    return {
        project: {
            id: view.id,
            title: view.title,
            relPath: view.relPath,
            dataFile: view.dataFile,
        },
        workspaceRoot: toPosix(getWorkspaceRoot()),
        data,
        derived,
        prdFile: prdFullPath ? toPosix(prdFullPath) : null,
        prdMissing,
        prdSource,
    };
}

const IMAGE_MIME = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.bmp': 'image/bmp',
};

/**
 * 读取视图托管的 PRD 原文、章节目录及内嵌本地原型图（data URI），供面板原文联动与摘录使用。
 */
export function readPrdContent(viewId, sessionId) {
    const view = resolveView(viewId, sessionId);
    const data = readJsonSafe(view.jsonPath);
    const prdMeta = data.meta?.prd;
    if (!prdMeta?.file) {
        return { available: false, reason: '未关联 PRD 文档' };
    }
    const mdPath = path.join(view.dirPath, prdMeta.file);
    if (!fs.existsSync(mdPath)) {
        return { available: false, reason: `PRD 文件不存在：${prdMeta.file}` };
    }
    const mdStat = fs.statSync(mdPath);
    const prdCacheKey = `${mdStat.mtimeMs}:${mdStat.size}:${prdMeta.updatedAt || ''}`;
    const prdCached = prdContentCache.get(mdPath);
    if (prdCached && prdCached.key === prdCacheKey) {
        return prdCached.value;
    }

    const raw = fs.readFileSync(mdPath, 'utf8').replace(/^\uFEFF/, '');
    const lines = raw.split(/\r?\n/);
    const headings = [];
    const imageRefs = new Set();
    let inFence = false;

    for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        if (/^\s*```/.test(line)) {
            inFence = !inFence;
            continue;
        }
        if (inFence) {
            continue;
        }
        const hm = line.match(/^(#{1,4})\s+(.+?)\s*#*$/);
        if (hm) {
            headings.push({ line: i + 1, level: hm[1].length, text: hm[2].trim() });
        } else {
            const t = line.trim();
            const bm = t.match(/^\*\*([^*\n]{2,48})\*\*$/);
            const nm = !bm ? t.match(/^(\d+(?:\.\d+)*)\\?\.\s+\*\*([^*\n]{2,48})\*\*$/) : null;
            if (bm && !/[。；;：:]$/.test(bm[1].trim())) {
                const title = bm[1].trim();
                const level = /^[一二三四五六七八九十]+[、.]/.test(title) ? 1 : /^\d+\.\d+/.test(title) ? 3 : 2;
                headings.push({ line: i + 1, level, text: title });
            } else if (nm) {
                const depth = nm[1].split('.').length;
                headings.push({ line: i + 1, level: Math.min(4, depth + 1), text: `${nm[1]} ${nm[2].trim()}` });
            }
        }
        for (const m of line.matchAll(/!\[[^\]]*\]\((?:<([^>]+)>|([^)\s]+))/g)) {
            const url = (m[1] || m[2] || '').trim();
            if (url && !/^(?:https?:|data:)/i.test(url)) {
                imageRefs.add(url);
            }
        }
        for (const m of line.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) {
            const url = (m[1] || '').trim();
            if (url && !/^(?:https?:|data:)/i.test(url)) {
                imageRefs.add(url);
            }
        }
    }

    // 读取托管目录下的本地原型图转为 data URI（单图上限 2 MiB，总上限 8 MiB）
    const images = {};
    let totalImgBytes = 0;
    const baseDir = path.dirname(mdPath);
    for (const rel of imageRefs) {
        if (totalImgBytes > 8 * 1024 * 1024) {
            // 超过总容量上限时跳过后续大图
            break;
        }
        const decoded = (() => {
            try { return decodeURIComponent(rel); } catch { return rel; }
        })();
        const abs = path.resolve(baseDir, decoded);
        if (!abs.toLowerCase().startsWith(baseDir.toLowerCase()) || !fs.existsSync(abs)) {
            continue;
        }
        const stat = fs.statSync(abs);
        if (!stat.isFile() || stat.size > 2 * 1024 * 1024) {
            continue;
        }
        const mime = IMAGE_MIME[path.extname(abs).toLowerCase()];
        if (!mime) {
            continue;
        }
        totalImgBytes += stat.size;
        images[rel] = `data:${mime};base64,${fs.readFileSync(abs).toString('base64')}`;
    }

    const payloadValue = {
        available: true,
        file: prdMeta.file,
        relPath: toPosix(path.relative(getWorkspaceRoot(), mdPath)),
        lineCount: lines.length,
        lines,
        headings,
        images,
        updatedAt: prdMeta.updatedAt || null,
    };
    prdContentCache.set(mdPath, { key: prdCacheKey, value: payloadValue });
    return payloadValue;
}

// ==================== PRD 托管与视图新建（复刻 DSH） ====================

export async function inspectPrdFile(inputPath) {
    const info = await rawInspectPrd(inputPath);
    return formatInspect(info);
}

export async function setViewPrd(viewId, newPath, sessionId) {
    const view = resolveView(viewId, sessionId);
    const data = readJsonSafe(view.jsonPath);
    const oldMeta = data.meta?.prd || null;
    const sourcePath = newPath || readPrdSources()[view.id];
    if (!sourcePath) {
        throw new Error('未找到原 PRD 文件路径，请使用「更换 PRD」重新指定。');
    }

    const info = await rawInspectPrd(sourcePath);
    const plan = planPrd(info);
    if (!newPath && samePrd(plan, oldMeta)) {
        return { unchanged: true, prdFile: oldMeta.file, prd: formatInspect(info), verb: '更新' };
    }

    const staged = await writePrd({
        dir: view.dirPath,
        plan,
        info,
        oldMeta,
        isProtected: (p) => path.resolve(p).toLowerCase() === path.resolve(view.jsonPath).toLowerCase(),
    });

    const verb = !oldMeta ? '关联' : newPath ? '更换' : '更新';
    const now = new Date().toISOString();
    try {
        data.meta = data.meta || {};
        data.meta.prd = staged.meta;
        data.revision = (Number(data.revision) || 0) + 1;
        data.updatedAt = now;
        data.log = data.log || [];
        data.log.push({ rev: data.revision, at: now, actor: 'user', summary: `${verb} PRD 文档：${staged.meta.file}`, ops: 1 });
        writeViewJson(view.jsonPath, data);
        await staged.commit();
        writePrdSource(view.id, info.source);
        exportViewHtml(view, data);
    } catch (err) {
        await staged.rollback().catch(() => {});
        throw err;
    }

    return {
        unchanged: false,
        verb,
        prdFile: staged.meta.file,
        prd: formatInspect(info),
    };
}

export async function createViewTask({ sessionId, requestId, title, branch, location, prdPath }) {
    const safeTitle = String(title || '').trim();
    if (!safeTitle) {
        throw new Error('请填写视图名称。');
    }
    const dirName = safeTitle.replace(/[\\/:*?"<>|]/g, '_').trim();
    if (!dirName) {
        throw new Error('视图名称包含非法字符。');
    }

    const baseDir = location
        ? (path.isAbsolute(location) ? path.resolve(location) : path.resolve(getWorkspaceRoot(), location))
        : getViewsDir();
    const targetDir = path.join(baseDir, dirName);
    const jsonPath = path.join(targetDir, `${dirName}.prdview.json`);
    const htmlPath = path.join(targetDir, `${dirName}-研发视图.html`);
    if (fs.existsSync(jsonPath)) {
        throw new Error(`目标位置已存在研发视图：${toPosix(jsonPath)}`);
    }

    const taskId = requestId || crypto.randomUUID();
    const now = new Date().toISOString();
    const info = await rawInspectPrd(prdPath);
    const plan = planPrd(info);
    fs.mkdirSync(targetDir, { recursive: true });

    const staged = await writePrd({
        dir: targetDir,
        plan,
        info,
        oldMeta: null,
        isProtected: () => false,
    });

    const data = {
        schema: 'prd-dev-view/2',
        revision: 0,
        meta: {
            title: safeTitle,
            branch: String(branch || getCurrentGitBranch() || '').trim(),
            badge: '',
            codeNote: '',
            scopeNote: '',
            baseline: getGitHead() || undefined,
            baselineAt: now,
            prd: staged.meta,
        },
        objs: [],
        caps: ['新增', '修改', '删除', '查询', '流程', '引用与关联', '导入导出', '自动处理', '生命周期'],
        features: [],
        issues: [],
        adjustments: [],
        rules: [],
        modules: [],
        objects: [],
        chain: [],
        lifecycle: { title: '', start: [], states: [], gaps: [], loops: [], always: [] },
        objMap: { width: 1200, height: 600, nodes: {}, edges: [] },
        cards: {},
        log: [{ rev: 0, at: now, actor: 'user', summary: `创建研发视图：${safeTitle}`, ops: 0 }],
        updatedAt: now,
    };

    try {
        writeViewJson(jsonPath, data);
        await staged.commit();
        writePrdSource(dirName, info.source);
        exportViewHtml({ id: dirName, dirPath: targetDir, jsonPath, htmlPath }, data);
    } catch (err) {
        await staged.rollback().catch(() => {});
        throw err;
    }

    const binding = bindSession(sessionId, dirName);
    const task = {
        id: taskId,
        sessionId: getConversationId(sessionId),
        status: 'completed',
        stage: 'complete',
        form: { title: safeTitle, branch: data.meta.branch, location, prdPath },
        created: binding.project,
        prdFile: toPosix(path.join(targetDir, staged.meta.file)),
        updatedAt: new Date().toISOString(),
        progress: { completed: plan.files.length, total: plan.files.length },
    };
    createTaskStore.set(taskId, task);
    return task;
}

export function listCreateTasks(sessionId) {
    const sid = getConversationId(sessionId);
    return [...createTaskStore.values()].filter((t) => t.sessionId === sid);
}

// ==================== 面板操作（apply / sync / export）与结构化 patch ====================

export function applyUiOps(viewId, { ops, reason, expectRevision, actor = 'user' }, sessionId) {
    const view = resolveView(viewId, sessionId);
    const data = readJsonSafe(view.jsonPath);

    if (expectRevision !== undefined && Number(expectRevision) !== Number(data.revision)) {
        throw new Error(`版本冲突：当前修订号为 ${data.revision}，请先刷新后再操作。`);
    }
    if (!Array.isArray(ops) || ops.length === 0) {
        throw new Error('ops 不能为空。');
    }

    const now = new Date().toISOString();
    const changes = [];
    const cascades = [];

    for (const op of ops) {
        if (op.op === 'progress') {
            const col = op.kind === 'feature' ? 'features' : op.kind === 'issue' ? 'issues' : op.kind === 'adjustment' ? 'adjustments' : null;
            if (!col) {
                throw new Error(`不支持的条目类型：${op.kind}`);
            }
            const item = (data[col] || []).find((x) => x.id === op.id);
            if (!item) {
                throw new Error(`未找到条目：${op.id}`);
            }
            if (col === 'features' && item.status === 'ok') {
                throw new Error(`功能 ${op.id} 性质为“无需改(ok)”，无需设置开发进度；如实际需要改造，请先修正 status`);
            }
            const from = col === 'features'
                ? (item.progress || computeDerived(data).featureProgress[op.id]?.state || 'todo')
                : item.progress;
            const to = op.to;
            validateEnumFields(col, { progress: to }, op.id);
            if (!op.reason && !reason && (CLOSED_PROGRESS[op.kind] || []).includes(to)) {
                throw new Error('关闭条目时必须填写说明（reason）');
            }
            item.progress = to;
            if (op.answer !== undefined) {
                item.answer = op.answer;
            }
            if (item.review?.state === 'pending') {
                item.review = { state: 'ok', at: now, actor };
            }
            item.history = item.history || [];
            item.history.push({
                at: now,
                op: 'progress',
                from,
                to,
                actor,
                reason: op.reason || reason || undefined,
                answer: op.answer || undefined,
            });
            changes.push(`${op.id}：${from} → ${to}`);
        } else if (op.op === 'review') {
            const col = op.kind === 'feature' ? 'features' : op.kind === 'issue' ? 'issues' : 'adjustments';
            const item = (data[col] || []).find((x) => x.id === op.id);
            if (!item) {
                throw new Error(`未找到条目：${op.id}`);
            }
            item.review = null;
            if (Array.isArray(item.history) || col !== 'features') {
                item.history = item.history || [];
                item.history.push({
                    at: now,
                    op: 'review',
                    actor,
                    reason: op.note || reason || '确认已复核',
                });
            }
            changes.push(`${op.id} 已确认复核`);
        } else if (op.op === 'set' && op.kind === 'meta') {
            data.meta = data.meta || {};
            const fields = op.fields || {};
            for (const [k, v] of Object.entries(fields)) {
                if (k === 'baseline' || k === 'prd' || k === 'creationTaskId') {
                    continue;
                }
                data.meta[k] = v;
            }
            codeStatusCache.clear();
            discoverCache.clear();
            changes.push(`更新视图配置：${Object.keys(fields).join('、')}`);
        } else if (op.op === 'baseline') {
            const pending = [...(data.features || []), ...(data.issues || []), ...(data.adjustments || [])]
                .filter((x) => x.review?.state === 'pending');
            if (pending.length && !op.force) {
                throw new Error(`还有 ${pending.length} 项待复核（${pending.slice(0, 5).map((x) => x.id).join('、')}…），请先复核或选择强制推进基线`);
            }
            const commit = String(op.commit || getGitHead() || '').trim();
            if (!commit) {
                throw new Error('当前工作区不是有效的 Git 仓库，无法推进基线');
            }
            const prevBase = data.meta?.baseline ? String(data.meta.baseline).slice(0, 7) : '无';
            data.meta = data.meta || {};
            data.meta.baseline = commit;
            data.meta.baselineAt = now;
            codeStatusCache.clear();
            changes.push(`推进代码基线 ${prevBase} → ${commit.slice(0, 7)}`);
        } else {
            throw new Error(`暂不支持的面板操作：${op.op}`);
        }
    }

    data.revision = (Number(data.revision) || 0) + 1;
    data.updatedAt = now;
    data.log = data.log || [];
    data.log.push({
        rev: data.revision,
        at: now,
        actor,
        summary: reason || changes.join('；'),
        ops: ops.length,
    });

    writeViewJson(view.jsonPath, data);
    const exported = exportViewHtml(view, data);
    return {
        revision: data.revision,
        changes,
        cascades,
        htmlFile: toPosix(path.relative(getWorkspaceRoot(), exported.htmlPath)),
        fingerprint: exported.fingerprint,
    };
}

export function applyPatch(viewId, patch, { skipEvidenceCheck = false, autoExport = true } = {}, sessionId) {
    const view = resolveView(viewId, sessionId);
    if (!patch || typeof patch !== 'object') {
        throw new Error('patch 必须是对象。');
    }
    if (!patch.summary || typeof patch.summary !== 'string') {
        throw new Error('patch 必须包含字符串类型的 summary。');
    }

    const data = readJsonSafe(view.jsonPath);
    const now = new Date().toISOString();
    const actor = patch.actor || 'model';
    let ops = 0;

    if (patch.meta && typeof patch.meta === 'object') {
        const { creationTaskId: _ignored, ...safeMeta } = patch.meta;
        Object.assign(data.meta, safeMeta);
        codeStatusCache.clear();
        discoverCache.clear();
        ops += Object.keys(safeMeta).length;
    }

    for (const upd of patch.updates || []) {
        const { collection, id, set, unset, reason, confirmNoChange } = upd || {};
        if (!COLLECTIONS.includes(collection)) {
            throw new Error(`不支持的集合：${collection}`);
        }
        const item = (data[collection] || []).find((x) => x.id === id);
        if (!item) {
            throw new Error(`集合 ${collection} 中不存在 ID=${id}`);
        }
        const prevProgress = collection === 'features'
            ? (item.progress || computeDerived(data).featureProgress[id]?.state || 'todo')
            : item.progress;
        if (set && typeof set === 'object') {
            validateEnumFields(collection, set, id);
            if (collection === 'features') {
                if (WORK_FEATURE_STATUSES.has(item.status) && set.status === 'ok' && confirmNoChange !== true) {
                    throw new Error(
                        `拒绝将功能 ${id} 的 status 从 "${item.status}" 改为 "ok"：features[].status 表示改动类型（ok 意为“无需改”，而非“已完成”）。`
                        + `若功能已开发完成，请保持 status 不变，并更新关联改造项 adjustments[].progress = "done"（无关联改造项时更新 features[].progress = "done"）；`
                        + `如确属需求核对勘误（确认原本无需改动），请在 updates 项中显式传 confirmNoChange: true 并写明 reason。`,
                    );
                }
                const nextStatus = set.status ?? item.status;
                if (set.progress !== undefined && nextStatus === 'ok') {
                    throw new Error(`功能 ${id} 的 status 为 "ok"（无需改），无需设置开发进度 progress；若该功能实际有改造，请先修正 status`);
                }
            }
            Object.assign(item, set);
        }
        if (Array.isArray(unset)) {
            for (const key of unset) {
                delete item[key];
            }
        }
        if (collection === 'features' && set && 'progress' in set && set.progress !== undefined) {
            item.history = item.history || [];
            item.history.push({ at: now, op: 'progress', from: prevProgress, to: set.progress, actor, reason: reason || patch.summary });
        } else if (collection === 'issues' || collection === 'adjustments' || Array.isArray(item.history)) {
            item.history = item.history || [];
            item.history.push({ at: now, op: 'update', actor, reason: reason || patch.summary });
        }
        ops += 1;
    }

    for (const add of patch.adds || []) {
        const { collection, item, reason } = add || {};
        if (!COLLECTIONS.includes(collection)) {
            throw new Error(`不支持的集合：${collection}`);
        }
        if (!item || !item.id) {
            throw new Error(`adds 中的条目必须包含 id（集合：${collection}）。`);
        }
        data[collection] = data[collection] || [];
        if (data[collection].some((x) => x.id === item.id)) {
            throw new Error(`集合 ${collection} 中已存在 ID=${item.id}`);
        }
        validateEnumFields(collection, item, item.id);
        if (collection === 'features' && item.status === 'ok' && item.progress !== undefined) {
            throw new Error(`功能 ${item.id} 的 status 为 "ok"（无需改），不应设置开发进度 progress`);
        }
        if ((collection === 'issues' || collection === 'adjustments') && !Array.isArray(item.history)) {
            item.history = [{ at: now, op: 'add', actor, reason: reason || patch.summary }];
        }
        data[collection].push(item);
        ops += 1;
    }

    if (patch.cards && typeof patch.cards === 'object') {
        data.cards = data.cards || {};
        for (const [fid, cardVal] of Object.entries(patch.cards)) {
            data.cards[fid] = (cardVal && typeof cardVal === 'object' && !Array.isArray(cardVal) && data.cards[fid])
                ? { ...data.cards[fid], ...cardVal }
                : cardVal;
            ops += 1;
        }
    }

    if (ops === 0) {
        throw new Error('patch 未包含任何有效变更。');
    }

    if (!skipEvidenceCheck) {
        const groups = [];
        for (const upd of patch.updates || []) {
            if (Array.isArray(upd.set?.evidence)) {
                groups.push({ owner: `${upd.collection}/${upd.id}`, evidence: upd.set.evidence });
            }
        }
        for (const add of patch.adds || []) {
            if (Array.isArray(add.item?.evidence)) {
                groups.push({ owner: `${add.collection}/${add.item.id}`, evidence: add.item.evidence });
            }
        }
        const evErrors = validateEvidenceList(groups);
        if (evErrors.length > 0) {
            throw new Error(`代码证据校验失败：\n- ${evErrors.join('\n- ')}`);
        }
    }

    data.revision = (Number(data.revision) || 0) + 1;
    data.updatedAt = now;
    data.log = data.log || [];
    data.log.push({ rev: data.revision, at: now, actor, summary: patch.summary, ops });

    writeViewJson(view.jsonPath, data);
    const exported = autoExport ? exportViewHtml(view, data) : null;

    return {
        ok: true,
        view: view.id,
        revision: data.revision,
        updatedAt: data.updatedAt,
        ops,
        htmlExported: Boolean(exported),
        htmlPath: exported ? toPosix(path.relative(getWorkspaceRoot(), exported.htmlPath)) : null,
        fingerprint: exported ? exported.fingerprint : null,
    };
}

export async function getCodeStatus(viewId, sessionId) {
    const view = resolveView(viewId, sessionId);
    const data = readJsonSafe(view.jsonPath);
    const baseline = data.meta?.baseline || '';
    const allowedBranches = parseAllowedBranches(data.meta);
    const expectedBranch = allowedBranches.join(', ') || String(data.meta?.branch || '').trim();
    const cacheKey = `${view.id}|${baseline}|${expectedBranch}`;
    const cached = codeStatusCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 15000) {
        return cached.value;
    }
    const [headRaw, currentBranch] = await Promise.all([
        execGitAsync(['rev-parse', 'HEAD']),
        getCurrentGitBranchAsync(),
    ]);
    const head = headRaw.trim();
    const branchMismatch = isBranchMismatch(currentBranch, data.meta);
    if (!head) {
        const res = { configured: false, baseline, currentBranch, expectedBranch, allowedBranches, branchMismatch, changedFiles: 0 };
        codeStatusCache.set(cacheKey, { at: Date.now(), value: res });
        return res;
    }
    const changed = baseline ? await getChangedFilesSinceAsync(baseline) : [];
    const res = {
        configured: true,
        baseline,
        head,
        currentBranch,
        expectedBranch,
        allowedBranches,
        branchMismatch,
        changedFiles: changed.length,
    };
    codeStatusCache.set(cacheKey, { at: Date.now(), value: res });
    return res;
}

export function syncViewWithCode(viewId, { force = false } = {}, sessionId) {
    codeStatusCache.clear();
    branchCache = { value: '', at: 0 };
    const view = resolveView(viewId, sessionId);
    const data = readJsonSafe(view.jsonPath);
    const head = getGitHead();
    if (!head) {
        throw new Error('当前工作区不是有效的 Git 仓库，无法执行代码同步。');
    }
    const now = new Date().toISOString();
    const baseline = data.meta?.baseline;
    const allowedBranches = parseAllowedBranches(data.meta);
    const expectedBranch = allowedBranches.join(', ') || String(data.meta?.branch || '').trim();
    const currentBranch = getCurrentGitBranch();
    if (baseline && isBranchMismatch(currentBranch, data.meta) && !force) {
        throw new Error(`当前 Git 分支为「${currentBranch}」，未命中视图关联分支「${expectedBranch}」，已阻止同步以免误标待复核；请切换分支、在总览中添加该分支，或传入 force=true 强制同步`);
    }

    if (!baseline) {
        data.meta = data.meta || {};
        data.meta.baseline = head;
        data.meta.baselineAt = now;
        data.revision = (Number(data.revision) || 0) + 1;
        data.updatedAt = now;
        data.log = data.log || [];
        data.log.push({ rev: data.revision, at: now, actor: 'sync', summary: '设定代码基线', ops: 0 });
        writeViewJson(view.jsonPath, data);
        exportViewHtml(view, data);
        return { files: 0, newlyMarked: 0, baseline: head, note: 'baselineSet' };
    }

    const changedSet = new Set(getChangedFilesSince(baseline).map(toPosix));
    let newlyMarked = 0;

    for (const col of ['features', 'issues', 'adjustments']) {
        for (const item of data[col] || []) {
            const evPaths = (item.evidence || []).map((e) => toPosix(e.path));
            if (col === 'features') {
                const implFiles = data.cards?.[item.id]?.impl?.files || [];
                for (const fl of implFiles) {
                    if (fl?.path) evPaths.push(toPosix(fl.path));
                }
            }
            const hits = evPaths.filter((p) => changedSet.has(p));
            if (hits.length === 0) {
                continue;
            }
            const wasPending = item.review?.state === 'pending';
            item.review = {
                state: 'pending',
                files: [...new Set(hits)],
                since: baseline,
                head,
                at: now,
            };
            if (!wasPending) {
                newlyMarked += 1;
            }
        }
    }

    if (newlyMarked > 0) {
        data.revision = (Number(data.revision) || 0) + 1;
        data.updatedAt = now;
        data.log = data.log || [];
        data.log.push({
            rev: data.revision,
            at: now,
            actor: 'sync',
            summary: `代码同步：新增 ${newlyMarked} 项待复核`,
            ops: 0,
        });
        writeViewJson(view.jsonPath, data);
        exportViewHtml(view, data);
    }

    return { files: changedSet.size, newlyMarked, baseline, head, currentBranch, expectedBranch };
}

export function advanceViewBaseline(viewId, { force = false } = {}, sessionId) {
    return applyUiOps(
        viewId,
        {
            ops: [{ op: 'baseline', commit: getGitHead(), force }],
            reason: '推进代码基线到最新提交',
        },
        sessionId,
    );
}

function resolveSnapshotTemplatePath() {
    const baseDir = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
        path.resolve(baseDir, '../assets/template/snapshot-app.html'),
        path.resolve(baseDir, '../../assets/template/snapshot-app.html'),
        path.resolve(baseDir, '../ui/dist/snapshot-app.html'),
    ];
    return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}
const SNAPSHOT_PLACEHOLDER = '__PDV_SNAPSHOT_JSON__';

function escapeHtmlAttr(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function safeJsonForScript(value) {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
}

export function exportViewHtml(view, dataArg) {
    const data = dataArg || readJsonSafe(view.jsonPath);
    const snapshotTemplatePath = resolveSnapshotTemplatePath();
    if (!fs.existsSync(snapshotTemplatePath)) {
        throw new Error(`缺少新版快照模板，请先执行构建（npm run build:agy）：${snapshotTemplatePath}`);
    }
    const template = fs.readFileSync(snapshotTemplatePath, 'utf8');
    if (!template.includes(SNAPSHOT_PLACEHOLDER)) {
        throw new Error(`快照模板缺少数据占位符：${snapshotTemplatePath}`);
    }

    const derived = computeDerived(data);
    let prdDoc = null;
    try {
        const doc = readPrdContent(view.id);
        if (doc?.available) {
            prdDoc = doc;
        }
    } catch {
        // PRD 文档不存在或读取异常时不阻断导出
    }

    const title = data.meta?.title || view.title || 'PRD 研发视图';
    const allowedBranches = parseAllowedBranches(data.meta);
    const snapshot = {
        schema: 'prd-dev-view/snapshot@2',
        exportedAt: new Date().toISOString(),
        project: {
            id: view.id,
            title,
            relPath: view.relPath || '',
            dataFile: path.basename(view.jsonPath),
        },
        payload: {
            project: { id: view.id, title },
            data,
            derived,
            prdFile: prdDoc?.available ? prdDoc.file : (data.meta?.prd?.file || null),
            prdMissing: Boolean(data.meta?.prd?.file && !prdDoc?.available),
            prdSource: null,
        },
        codeStatus: data.meta?.baseline
            ? {
                configured: true,
                baseline: data.meta.baseline,
                changedFiles: 0,
                pendingReview: derived.counts?.review ?? 0,
                expectedBranch: allowedBranches.join(', '),
                allowedBranches,
                branchMismatch: false,
            }
            : { configured: false },
        prdDoc: prdDoc?.available ? prdDoc : null,
    };

    const fingerprint = crypto
        .createHash('sha256')
        .update(JSON.stringify(data))
        .digest('hex')
        .slice(0, 16);

    const headerLine =
        `<!-- prd-dev-view:generated format=v2 revision=${data.revision ?? 0} fingerprint=${fingerprint}` +
        ` — 由 PRD 研发视图插件生成，请勿直接修改；修改数据文件后重新导出 -->`;

    const safeJson = safeJsonForScript(snapshot);
    const rendered = template
        .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtmlAttr(title)} - 研发视图</title>`)
        .replace(SNAPSHOT_PLACEHOLDER, () => safeJson);

    const output = `${headerLine}\n${rendered}`;
    fs.writeFileSync(view.htmlPath, output, 'utf8');
    return { htmlPath: view.htmlPath, file: toPosix(path.relative(getWorkspaceRoot(), view.htmlPath)), revision: data.revision, fingerprint };
}

function validateEnumFields(collection, fields, id) {
    const rules = ENUM_RULES[collection];
    if (!rules) {
        return;
    }
    for (const [field, allowed] of Object.entries(rules)) {
        if (fields[field] !== undefined && !allowed.includes(fields[field])) {
            throw new Error(`${collection}/${id} 字段 ${field} 值「${fields[field]}」不合法，允许值：${allowed.join(', ')}`);
        }
    }
}

export function validateEvidenceList(groups) {
    const root = getWorkspaceRoot();
    const errors = [];
    const lineCache = new Map();

    for (const group of groups) {
        for (const ev of group.evidence || []) {
            if (!ev || !ev.path) {
                errors.push(`${group.owner} 存在缺少 path 的代码证据`);
                continue;
            }
            const fullPath = path.resolve(root, ev.path);
            if (!fs.existsSync(fullPath)) {
                errors.push(`${group.owner} 代码证据文件不存在：${ev.path}`);
                continue;
            }
            if (!ev.lines) {
                continue;
            }
            let maxLine = lineCache.get(fullPath);
            if (maxLine === undefined) {
                maxLine = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/).length;
                lineCache.set(fullPath, maxLine);
            }
            const nums = String(ev.lines).match(/\d+/g) || [];
            for (const n of nums) {
                const lineNum = Number(n);
                if (lineNum < 1 || lineNum > maxLine) {
                    errors.push(`${group.owner} 代码证据行号越界：${ev.path}:${ev.lines}（文件共 ${maxLine} 行）`);
                    break;
                }
            }
        }
    }
    return errors;
}
