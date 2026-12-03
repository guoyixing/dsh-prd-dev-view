// 回归测试：功能改动类型（status）与开发进度（progress）解耦、推导、误标拦截、lint 巡检与 UI 双标签展示。
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyOps, derive, lint, normalize } from '../lib/model.js'
import { applyPatch, applyUiOps, computeDerived, setDetectedWorkspaceRoot } from '../antigravity/server/store.mjs'

const require = createRequire(import.meta.url)
const repoRoot = fileURLToPath(new URL('..', import.meta.url))

function sampleData() {
  return normalize({
    schema: 'prd-dev-view/2',
    revision: 0,
    meta: { title: '功能进度语义回归样例' },
    objs: [{ id: 'O1', name: '单据' }],
    caps: [{ id: '新增', name: '新增' }, { id: '修改', name: '修改' }],
    features: [
      { id: 'F13', name: '审批流改造', obj: 'O1', cap: '修改', status: 'change', prd: 'PRD', now: '现状', todo: '改造' },
      { id: 'F14', name: '字段微调（无改造项）', obj: 'O1', cap: '修改', status: 'minor', prd: 'PRD', now: '现状', todo: '微调' },
      { id: 'F15', name: '历史兼容（无需改）', obj: 'O1', cap: '新增', status: 'ok', prd: 'PRD', now: '已满足', todo: '' },
    ],
    issues: [
      { id: 'Q1', type: '笔误', sev: 'low', title: '文档字段名小差异', features: ['F13'], progress: 'open' },
    ],
    adjustments: [
      { id: 'A12', title: '改造审批节点状态机', status: 'change', features: ['F13'], blocked: [], progress: 'todo' },
    ],
    cards: {
      F13: { title: '审批流改造', stages: [{ id: 's0', name: '前置' }, { id: 's1', name: '处理' }], pre: [], rules: [], steps: { s1: [] }, adj: [{ id: 'A12', span: [1, 1] }], qs: [{ id: 'Q1', span: [1, 1] }], compat: [], related: [] },
      F14: { title: '字段微调', stages: [{ id: 's0', name: '前置' }, { id: 's1', name: '处理' }], pre: [], rules: [], steps: { s1: [] }, adj: [], qs: [], compat: [], related: [] },
      F15: { title: '历史兼容', stages: [{ id: 's0', name: '前置' }, { id: 's1', name: '处理' }], pre: [], rules: [], steps: { s1: [] }, adj: [], qs: [], compat: [], related: [] },
    },
  })
}

// 1. 模型层推导：初始态、进行中、关联 A 完成但仍有开放 Q、已验证、无改造项功能显式推进、无需改功能拒绝设置进度
{
  const d0 = sampleData()
  const drv0 = derive(d0)
  assert.equal(drv0.featureProgress.F13.state, 'todo')
  assert.equal(drv0.featureProgress.F14.state, 'todo')
  assert.equal(drv0.featureProgress.F15.state, 'na')
  assert.equal(drv0.counts.featuresNeedDev, 2)
  assert.equal(drv0.counts.featuresNoChange, 1)
  assert.equal(drv0.counts.featuresTodo, 2)
  assert.equal(drv0.counts.featuresDone, 0)

  // A12 -> doing => F13 -> doing
  const r1 = applyOps(d0, [{ op: 'progress', kind: 'adjustment', id: 'A12', to: 'doing', reason: '开始改造' }])
  assert.equal(derive(r1.data).featureProgress.F13.state, 'doing')
  assert.ok(r1.cascades.some(c => c.includes('F13 开发进度 待开发→开发中')))

  // A12 -> done，尽管 Q1 仍是 open，F13 必须显示 done（不再被非阻塞 Q 吞掉）且 status 保持 change
  const r2 = applyOps(r1.data, [{ op: 'progress', kind: 'adjustment', id: 'A12', to: 'done', reason: '状态机已落地' }])
  const drv2 = derive(r2.data)
  assert.equal(r2.data.features.find(f => f.id === 'F13').status, 'change')
  assert.equal(drv2.featureProgress.F13.state, 'done')
  assert.equal(drv2.featureProgress.F13.qDone, 0)
  assert.equal(drv2.featureProgress.F13.qTotal, 1)
  assert.equal(drv2.counts.featuresDone, 1)

  // A12 -> verified => F13 -> verified
  const r3 = applyOps(r2.data, [{ op: 'progress', kind: 'adjustment', id: 'A12', to: 'verified', reason: '已验收' }])
  assert.equal(derive(r3.data).featureProgress.F13.state, 'verified')

  // 无关联改造项的 F14 可直接通过 progress 操作推进，关闭需 reason
  assert.throws(() => applyOps(r3.data, [{ op: 'progress', kind: 'feature', id: 'F14', to: 'done' }]), /reason/)
  const r4 = applyOps(r3.data, [{ op: 'progress', kind: 'feature', id: 'F14', to: 'done', reason: '字段微调完成' }])
  const f14 = r4.data.features.find(f => f.id === 'F14')
  assert.equal(f14.status, 'minor')
  assert.equal(f14.progress, 'done')
  assert.equal(f14.history.length, 1)
  assert.equal(derive(r4.data).featureProgress.F14.state, 'done')
  assert.equal(derive(r4.data).featureProgress.F14.source, 'explicit')
  assert.equal(derive(r4.data).counts.featuresDone, 2)

  // 无需改功能 F15 拒绝设置 progress
  assert.throws(() => applyOps(r4.data, [{ op: 'progress', kind: 'feature', id: 'F15', to: 'done', reason: 'test' }]), /无需改/)

  // 守卫：拒绝将 new/change/minor 改为 ok，除非显式 confirmNoChange: true
  assert.throws(
    () => applyOps(r4.data, [{ op: 'set', kind: 'feature', id: 'F13', fields: { status: 'ok' } }]),
    /拒绝将功能 F13 的 status 从 "change" 改为 "ok"/,
  )
  const r5 = applyOps(r4.data, [{ op: 'set', kind: 'feature', id: 'F13', fields: { status: 'ok' }, confirmNoChange: true }])
  assert.equal(r5.data.features.find(f => f.id === 'F13').status, 'ok')
  // lint 检测疑似误标为 ok（存在关联改造项）
  const check = lint(r5.data)
  assert.ok(check.warnings.some(w => w.includes('F13') && w.includes('疑似开发完成后误改 status')), JSON.stringify(check.warnings))

  // lint 检测显式进度为 done 但仍有未关闭改造项
  const inconsistent = sampleData()
  inconsistent.features.find(f => f.id === 'F13').progress = 'done'
  const check2 = lint(inconsistent)
  assert.ok(check2.warnings.some(w => w.includes('F13') && w.includes('仍有 1 项关联改造未关闭')), JSON.stringify(check2.warnings))
}

// 2. Antigravity store 层一致推导、误标拦截与无改造项功能更新
const tmp = await mkdtemp(path.join(os.tmpdir(), 'prd-feat-progress-'))
try {
  const viewDir = path.join(tmp, '.dsh', 'prd-views', 'demo')
  await mkdir(viewDir, { recursive: true })
  const jsonPath = path.join(viewDir, 'demo.prdview.json')
  await writeFile(jsonPath, JSON.stringify(sampleData(), null, 1), 'utf8')
  setDetectedWorkspaceRoot(tmp)

  // applyPatch 拒绝将 F13 status 从 change 改为 ok
  assert.throws(
    () => applyPatch('demo', {
      summary: '误改测试',
      updates: [{ collection: 'features', id: 'F13', set: { status: 'ok' } }],
    }, { skipEvidenceCheck: true, autoExport: false }),
    /拒绝将功能 F13 的 status 从 "change" 改为 "ok"/,
  )

  // applyPatch 拒绝给 ok 功能设置 progress
  assert.throws(
    () => applyPatch('demo', {
      summary: '给无需改功能设进度',
      updates: [{ collection: 'features', id: 'F15', set: { progress: 'done' } }],
    }, { skipEvidenceCheck: true, autoExport: false }),
    /无需改/,
  )

  // 正确闭环：A12 -> done 且 F14 -> done
  applyPatch('demo', {
    summary: '完成 F13(A12) 与 F14',
    updates: [
      { collection: 'adjustments', id: 'A12', set: { progress: 'done' }, reason: '已实现' },
      { collection: 'features', id: 'F14', set: { progress: 'done' }, reason: '微调完成' },
    ],
  }, { skipEvidenceCheck: true, autoExport: false })

  const saved = JSON.parse(await readFile(jsonPath, 'utf8'))
  const storeDerived = computeDerived(saved)
  assert.equal(storeDerived.featureProgress.F13.state, 'done')
  assert.equal(storeDerived.featureProgress.F14.state, 'done')
  assert.equal(storeDerived.featureProgress.F15.state, 'na')
  assert.equal(storeDerived.counts.featuresDone, 2)
  assert.equal(storeDerived.counts.featuresNeedDev, 2)
  assert.equal(storeDerived.counts.featuresNoChange, 1)
  assert.equal(saved.features.find(f => f.id === 'F14').history.at(-1).op, 'progress')

  // applyUiOps 支持直接推进功能进度（F14 -> verified）
  applyUiOps('demo', {
    ops: [{ op: 'progress', kind: 'feature', id: 'F14', to: 'verified', reason: '回归通过' }],
    reason: '回归通过',
  })
  const saved2 = JSON.parse(await readFile(jsonPath, 'utf8'))
  assert.equal(computeDerived(saved2).featureProgress.F14.state, 'verified')

  // 3. 可选 DOM 渲染验证（当传入 --dom <jsdomEntry> 时）
  const domFlagIdx = process.argv.indexOf('--dom')
  if (domFlagIdx >= 0 && process.argv[domFlagIdx + 1]) {
    const { JSDOM } = await import(`file://${path.resolve(process.argv[domFlagIdx + 1]).replace(/\\/g, '/')}`)
    const dom = new JSDOM('<!doctype html><div id="root"></div>', { pretendToBeVisual: true, url: 'http://localhost/' })
    globalThis.window = dom.window
    globalThis.document = dom.window.document
    globalThis.HTMLElement = dom.window.HTMLElement
    globalThis.CSS = { escape: s => String(s).replace(/"/g, '\\"') }
    dom.window.CSS = globalThis.CSS
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const React = require('react')
    const { createRoot } = require('react-dom/client')
    const { act } = React

    // 准备一组包含「待开发」「已完成」「已验证」「无需改」的数据
    const uiData = sampleData()
    uiData.features.push({ id: 'F16', name: '待开发新能力', obj: 'O1', cap: '新增', status: 'new', prd: 'PRD', now: '无', todo: '开发' })
    uiData.cards.F16 = { title: '待开发新能力', stages: [{ id: 's0', name: '前置' }, { id: 's1', name: '处理' }], pre: [], rules: [], steps: { s1: [] }, adj: [], qs: [], compat: [], related: [] }
    uiData.adjustments[0].progress = 'done'
    uiData.features.find(f => f.id === 'F14').progress = 'verified'
    const uiDerived = derive(uiData)

    let mod
    window.__ModuleLoader__ = { load(m) { mod = m.factory(n => require(n)) } }
    new Function(await readFile(path.join(repoRoot, 'client.js'), 'utf8'))()
    const regs = []
    const rpc = {
      async call(_ch, method) {
        if (method === 'prd-view.binding') return { ok: true, value: { project: { id: 'demo', title: '测试视图' }, source: 'explicit', candidates: [{ id: 'demo', title: '测试视图' }] } }
        if (method === 'prd-view.load') return { ok: true, value: { project: { id: 'demo', title: '测试视图' }, data: uiData, derived: uiDerived, prdFile: null, prdMissing: false, prdSource: null } }
        if (method === 'prd-view.codeStatus') return { ok: true, value: { configured: false } }
        if (method === 'prd-view.getGeneration') return { ok: true, value: { phase: 'complete', quiet: true } }
        return { ok: true, value: {} }
      },
    }
    mod.apply({
      sidebarRight: { mounted: { getSnapshot: () => 's1', subscribe: () => () => {} }, openTab() {} },
      sidebarRightTabs: { register() { return () => {} } },
      uiWorkspace: {},
      effect(f) { f() },
      locale: { register() { return () => {} }, bind: () => undefined },
      get: k => (k === 'connection' ? { rpc } : undefined),
      slots: { inject(_n, cb) { cb() }, register(opts, C) { regs.push({ opts, C }) } },
    })
    const tab = regs.find(r => r.opts.name === 'conversation.view')
    const root = createRoot(document.getElementById('root'))
    const sleep = ms => new Promise(r => setTimeout(r, ms))
    await act(async () => {
      root.render(React.createElement(tab.C, { ...tab.opts.inject('s1'), viewRequest: null, completeViewRequest() {}, openView() {} }))
      await sleep(350)
    })
    // 切到「功能」页签
    const featTab = [...document.querySelectorAll('.pdv-tab')].find(b => b.textContent.includes('功能'))
    assert.ok(featTab, '应存在功能页签')
    await act(async () => { featTab.click(); await sleep(120) })

    const chips = [...document.querySelectorAll('.pdv-chip')]
    assert.equal(chips.length, 4)
    const chipOf = id => chips.find(el => el.textContent.includes(id))
    // F13 同时保留「改造」与「✓ 已完成」以及「Q 1」
    assert.ok(chipOf('F13').textContent.includes('改造') && chipOf('F13').textContent.includes('已完成') && chipOf('F13').textContent.includes('Q 1'), chipOf('F13').textContent)
    // F14 同时保留「小改」与「✓✓ 已验证」
    assert.ok(chipOf('F14').textContent.includes('小改') && chipOf('F14').textContent.includes('已验证'), chipOf('F14').textContent)
    // F16 同时保留「新增」与「○ 待开发」
    assert.ok(chipOf('F16').textContent.includes('新增') && chipOf('F16').textContent.includes('待开发'), chipOf('F16').textContent)
    // F15 仅显示「无需改」，不显示「已完成/待开发」
    assert.ok(chipOf('F15').textContent.includes('无需改') && !chipOf('F15').textContent.includes('已完成') && !chipOf('F15').textContent.includes('待开发'), chipOf('F15').textContent)

    // 验证筛选按钮：点击「待开发 1」只剩 F16
    const todoBtn = [...document.querySelectorAll('.pdv-bar .pdv-seg button')].find(b => b.textContent.includes('待开发'))
    assert.ok(todoBtn, '应存在待开发筛选按钮')
    await act(async () => { todoBtn.click(); await sleep(80) })
    assert.equal(document.querySelectorAll('.pdv-chip').length, 1)
    assert.ok(document.querySelector('.pdv-chip').textContent.includes('F16'))

    // 点击「已完成 2」只剩 F13 和 F14
    const doneBtn = [...document.querySelectorAll('.pdv-bar .pdv-seg button')].find(b => b.textContent.includes('已完成'))
    await act(async () => { doneBtn.click(); await sleep(80) })
    const doneChips = [...document.querySelectorAll('.pdv-chip')].map(el => el.textContent)
    assert.equal(doneChips.length, 2)
    assert.ok(doneChips.some(t => t.includes('F13')) && doneChips.some(t => t.includes('F14')))

    await act(async () => { root.unmount() })
    dom.window.close()
  }

  console.log('PASS feature-progress: status/progress separation, derivation, ok-guard, lint warnings, and dual-badge UI')
} finally {
  setDetectedWorkspaceRoot('')
  await rm(tmp, { recursive: true, force: true })
}
