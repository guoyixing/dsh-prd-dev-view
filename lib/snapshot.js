/**
 * 新版只读快照 HTML 的渲染与回导解析。
 * 使用与嵌入插件同源的前端模板（assets/template/snapshot-app.html），确保导出页与插件实时视图完全一致。
 */
import path from 'node:path'
import { derive, normalize } from './model.js'
import { fingerprint, GENERATED_MARKER } from './legacy.js'

export const SNAPSHOT_SCHEMA = 'prd-dev-view/snapshot@2'
export const SNAPSHOT_SCRIPT_ID = 'pdv-snapshot-data'
export const SNAPSHOT_PLACEHOLDER = '__PDV_SNAPSHOT_JSON__'

const escapeHtml = s => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

const safeJsonForScript = value => JSON.stringify(value)
  .replace(/</g, '\\u003c')
  .replace(/>/g, '\\u003e')
  .replace(/\u2028/g, '\\u2028')
  .replace(/\u2029/g, '\\u2029')

function parseBranches(meta) {
  const raw = []
  if (typeof meta?.branch === 'string' && meta.branch.trim()) raw.push(...meta.branch.split(/[,，;\n]+/))
  if (Array.isArray(meta?.branches)) raw.push(...meta.branches)
  const seen = new Set(), out = []
  for (const x of raw) {
    const s = String(x ?? '').trim()
    if (!s || seen.has(s)) continue
    seen.add(s); out.push(s)
  }
  return out
}

/** 用新版只读应用模板渲染与嵌入插件一致的离线单文件 HTML。 */
export function renderSnapshotHtml(template, { project, data: input, derived: givenDerived, prdDoc } = {}) {
  if (!template.includes(SNAPSHOT_PLACEHOLDER)) {
    throw new Error('快照模板缺少数据占位符，无法导出 HTML')
  }
  const data = normalize(input)
  const derived = givenDerived ?? derive(data)
  const title = data.meta?.title || project?.title || 'PRD 研发视图'
  const id = project?.id || 'snapshot'
  const allowedBranches = parseBranches(data.meta)
  const hasPrdDoc = Boolean(prdDoc?.available)
  const snapshot = {
    schema: SNAPSHOT_SCHEMA,
    exportedAt: new Date().toISOString(),
    project: {
      id,
      title,
      relPath: project?.relPath || '',
      dataFile: project?.dataFile ? path.basename(project.dataFile) : `${title}.prdview.json`,
    },
    payload: {
      project: { id, title },
      data,
      derived,
      prdFile: hasPrdDoc ? prdDoc.file : (data.meta?.prd?.file || null),
      prdMissing: Boolean(data.meta?.prd?.file && !hasPrdDoc),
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
    prdDoc: hasPrdDoc ? prdDoc : null,
  }

  const fp = fingerprint(data)
  const head = `<!-- ${GENERATED_MARKER} format=v2 revision=${data.revision ?? 0} fingerprint=${fp} — 由 PRD 研发视图插件生成，请勿直接修改；修改数据文件后重新导出 -->\n`
  const safeJson = safeJsonForScript(snapshot)
  const html = template
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(title)} - 研发视图</title>`)
    .replace(SNAPSHOT_PLACEHOLDER, () => safeJson)
  return head + html
}

/** 判断 HTML 是否为新版只读快照格式。 */
export function isSnapshotHtml(html) {
  return typeof html === 'string' && html.includes(`id="${SNAPSHOT_SCRIPT_ID}"`)
}

/** 从新版只读快照 HTML 中无损还原规范化数据，用于重新导入。 */
export function readSnapshotData(html) {
  const re = new RegExp(`<script[^>]*\\bid=["']${SNAPSHOT_SCRIPT_ID}["'][^>]*>([\\s\\S]*?)<\\/script>`, 'i')
  const m = String(html ?? '').match(re)
  if (!m) throw new Error('未找到新版研发视图快照数据段')
  const snap = JSON.parse(m[1])
  const raw = snap?.payload?.data ?? snap?.data
  if (!raw || typeof raw !== 'object') throw new Error('快照数据格式异常：缺少 data')
  return normalize(raw)
}
