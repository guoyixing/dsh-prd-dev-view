// 回归测试：AGY 端新建视图（含可选 PRD / 相对路径 / 工作区候选）、整包导入、顶层结构 patch、lint 门禁、生成阶段持久化与 UI 初始化引导卡。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  applyPatch,
  createViewTask,
  discoverViews,
  getGenerationState,
  getWorkspaceRoot,
  importViewData,
  lintView,
  listPrdCandidates,
  loadViewPayload,
  reportGenerationState,
  setDetectedWorkspaceRoot,
  setPluginDataDir,
} from '../antigravity/server/store.mjs'

const require = createRequire(import.meta.url)
const repoRoot = fileURLToPath(new URL('..', import.meta.url))

const tmp = await mkdtemp(path.join(os.tmpdir(), 'prd-agy-init-'))
try {
  // 准备模拟工作区：含普通 README 与 docs/订单审批PRD.md（带本地图片）
  await mkdir(path.join(tmp, 'docs', 'assets'), { recursive: true })
  await writeFile(path.join(tmp, 'README.md'), '# Repo readme\n', 'utf8')
  await writeFile(path.join(tmp, 'docs', 'assets', 'flow.png'), 'PNGDATA')
  await writeFile(path.join(tmp, 'docs', '订单审批PRD.md'), '# 订单审批改造\n\n![流程图](assets/flow.png)\n', 'utf8')
  setDetectedWorkspaceRoot(tmp)

  // 1. 候选 Markdown 扫描：PRD 文档应排在 README 前
  const cand = listPrdCandidates(10)
  assert.ok(cand.candidates.length >= 2)
  assert.equal(cand.candidates[0].relPath, 'docs/订单审批PRD.md')

  // 2. 新建视图（相对路径 + 自动推导标题 + 托管文档与图片）
  const created = await createViewTask({ prdPath: 'docs/订单审批PRD.md', branch: 'feature/order-v2' })
  assert.equal(created.view, '订单审批PRD')
  assert.equal(created.title, '订单审批PRD')
  assert.ok(created.prdFile && created.prdFile.endsWith('订单审批PRD.md'))
  assert.ok(created.prdImages && created.prdImages.includes('.assets'))
  assert.equal(created.prd.images, 1)

  // 初始生成状态应为 pending
  const g0 = getGenerationState('订单审批PRD')
  assert.equal(g0.phase, 'pending')
  assert.equal(g0.quiet, false)

  // 3. 新建纯空视图（不传 prdPath）
  const emptyView = await createViewTask({ title: '纯代码分析视图', branch: 'main' })
  assert.equal(emptyView.view, '纯代码分析视图')
  assert.equal(emptyView.prdFile, null)
  assert.equal(getGenerationState('纯代码分析视图').phase, 'pending')

  // 4. 上报 reading -> code 并通过 prd_view_import 导入骨架（内联对象）
  const g1 = reportGenerationState('订单审批PRD', { phase: 'reading', detail: '通读托管 PRD 与流程图' })
  assert.equal(g1.phase, 'reading')
  const g2 = reportGenerationState('订单审批PRD', { phase: 'code', detail: '对照现有订单代码，确定 1 个核心功能', featureIds: ['F01'] })
  assert.equal(g2.total, 1)

  const imp = importViewData('订单审批PRD', {
    summary: '导入初始化骨架',
    data: {
      schema: 'prd-dev-view/2',
      meta: { title: '订单审批PRD', scopeNote: '静态读代码核验' },
      objs: [{ id: 'ORDER', name: '订单' }],
      caps: [{ id: '流程', name: '流程' }],
      features: [
        { id: 'F01', name: '提交审批', obj: 'ORDER', cap: '流程', status: 'change', prd: '支持多级审批', now: '单级审批', todo: '改造为多级' },
      ],
      issues: [
        { id: 'Q01', type: '缺失', sev: 'impact', title: '未约定驳回后是否保留历史审批人', features: ['F01'], where: 'PRD 第 2 节', progress: 'open' },
      ],
      adjustments: [
        { id: 'A01', title: '审批引擎支持多级流转', status: 'change', features: ['F01'], blocked: ['Q01'], now: '单级', after: '多级', progress: 'todo' },
      ],
      lifecycle: {
        title: '订单状态',
        start: [{ f: 'F01' }],
        states: [{ name: '草稿', items: [{ f: 'F01' }] }, { name: '审批中', items: [] }],
        gaps: [{ fwd: [{ f: 'F01' }] }],
        loops: [],
        always: [],
      },
      cards: {},
    },
  })
  assert.equal(imp.ok, true)
  assert.equal(imp.counts.features, 1)
  // 托管 PRD 必须保留不被导入覆盖
  const afterImp = loadViewPayload('订单审批PRD')
  assert.ok(afterImp.data.meta.prd?.file, '导入后必须保留已托管的 meta.prd')
  assert.ok(afterImp.prdFile)
  assert.ok(afterImp.prdImages)

  // 防删守卫：若再次导入丢掉了 F01，必须被拒绝
  assert.throws(
    () => importViewData('订单审批PRD', { data: { schema: 'prd-dev-view/2', features: [] } }),
    /消失/,
  )

  // 5. prd_view_patch 支持更新顶层 objs/caps/chain/lifecycle/objMap
  const patchedTopo = applyPatch('订单审批PRD', {
    summary: '补充核心数据链与对象图',
    chain: [{ name: '审批主链', steps: [{ f: 'F01', t: '提交触发多级审批' }] }],
    objMap: { width: 800, height: 400, nodes: { ORDER: [100, 100, '订单', '主单据'] }, edges: [] },
  }, { skipEvidenceCheck: true, autoExport: true })
  assert.equal(patchedTopo.ok, true)
  assert.equal(loadViewPayload('订单审批PRD').data.chain.length, 1)

  // 6. 此时卡片未补全：lint 应报错，generation(complete) 必须拒绝并记录 failed
  const lintBefore = lintView('订单审批PRD')
  assert.equal(lintBefore.ok, false)
  assert.ok(lintBefore.cardProblemCount > 0)
  assert.throws(
    () => reportGenerationState('订单审批PRD', {
      phase: 'complete',
      detail: '尝试提前完成',
      featureIds: ['F01'],
      completedFeatureIds: ['F01'],
    }),
    /拒绝标记生成完成/,
  )
  assert.equal(getGenerationState('订单审批PRD').phase, 'failed')

  // 7. 补齐完整卡片（≥3 阶段、第 1 阶段前置、后续每阶段完整步骤、规则挂步骤、adj/qs 落位）
  applyPatch('订单审批PRD', {
    summary: '补齐 F01 完整卡片',
    cards: {
      F01: {
        title: '提交审批',
        lead: '提交订单进入多级审批流',
        stages: [
          { id: 's0', name: '前置校验' },
          { id: 's1', name: '状态流转' },
          { id: 's2', name: '下游通知' },
        ],
        pre: [{ id: 'P1', cond: '单据为草稿态', act: '放行提交' }],
        rules: [{ id: 'R1', name: '草稿态校验', what: '仅草稿可提交', fail: '提示状态非法' }],
        steps: {
          s1: [{ id: 'S1', t: '写入多级审批实例', d: '按配置生成审批节点', rules: ['R1'] }],
          s2: [{ id: 'S2', t: '通知首节点审批人', d: '发送待办消息' }],
        },
        adj: [{ id: 'A01', span: [1, 2] }],
        qs: [{ id: 'Q01', span: [1, 1] }],
        compat: [],
        related: [],
      },
    },
  }, { skipEvidenceCheck: true, autoExport: true })

  reportGenerationState('订单审批PRD', {
    phase: 'cards',
    detail: '已补齐 F01 完整卡片',
    featureIds: ['F01'],
    completedFeatureIds: ['F01'],
  })
  const lintAfter = lintView('订单审批PRD')
  assert.equal(lintAfter.ok, true, JSON.stringify(lintAfter))

  const gDone = reportGenerationState('订单审批PRD', {
    phase: 'complete',
    detail: '全部功能与卡片已通过 lint 检查',
  })
  assert.equal(gDone.phase, 'complete')
  assert.equal(gDone.done, 1)
  assert.equal(gDone.total, 1)

  // 8. 从草稿 JSON 文件路径导入（source）测试
  const draftPath = path.join(tmp, 'draft-empty.json')
  await writeFile(draftPath, JSON.stringify({
    schema: 'prd-dev-view/2',
    objs: [{ id: 'X', name: '模块' }],
    caps: [{ id: '查询', name: '查询' }],
    features: [{ id: 'F01', name: '列表查询', obj: 'X', cap: '查询', status: 'ok', prd: '查询', now: '已有', todo: '' }],
    cards: {},
  }), 'utf8')
  const impFromFile = importViewData('纯代码分析视图', { source: 'draft-empty.json', summary: '草稿文件导入' })
  assert.equal(impFromFile.counts.features, 1)

  // 9. 服务重启恢复测试（模拟另一个进程遗留的 running 阶段 -> 自动转 interrupted）
  const tmp2 = await mkdtemp(path.join(os.tmpdir(), 'prd-agy-recover-'))
  try {
    setDetectedWorkspaceRoot(tmp2)
    await createViewTask({ title: '重启恢复视图' })
    const genFile = path.join(tmp2, '.dsh', 'prd-views', '.generation-state.json')
    await writeFile(genFile, JSON.stringify({
      version: 1,
      views: {
        重启恢复视图: {
          projectId: '重启恢复视图',
          pid: -999,
          phase: 'cards',
          detail: '正在生成卡片',
          featureIds: ['F01', 'F02'],
          completedFeatureIds: ['F01'],
          startedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      },
    }), 'utf8')
    const recovered = getGenerationState('重启恢复视图')
    assert.equal(recovered.phase, 'interrupted')
    assert.ok(recovered.error && recovered.error.includes('服务已重启'))
  } finally {
    await rm(tmp2, { recursive: true, force: true })
  }

  // 9b. Hook 自动同步当前项目工作区（模拟全局插件无 PRD_VIEW_WORKSPACE 时，SessionStart/PreInvocation 写入 active-workspace.json -> MCP 自动切到当前项目）
  const stateDir = await mkdtemp(path.join(os.tmpdir(), 'prd-agy-state-'))
  try {
    setDetectedWorkspaceRoot('')
    setPluginDataDir(stateDir)
    const hookScript = path.join(repoRoot, 'hooks', 'prd-hook.mjs')
    const hookOut = execFileSync(process.execPath, [hookScript], {
      input: JSON.stringify({ hookEventName: 'PreInvocation', conversationId: 'conv-1', workspacePaths: [tmp] }),
      env: { ...process.env, PLUGIN_DATA: stateDir },
      encoding: 'utf8',
    })
    assert.equal(hookOut.trim(), '{}')
    assert.equal(path.resolve(getWorkspaceRoot()).toLowerCase(), path.resolve(tmp).toLowerCase())
    assert.ok(discoverViews().some(v => v.id === '订单审批PRD'), 'Hook 同步工作区后应自动发现当前项目 .dsh/prd-views 下的视图')
  } finally {
    setPluginDataDir('')
    setDetectedWorkspaceRoot(tmp)
    await rm(stateDir, { recursive: true, force: true })
  }

  // 10. 可选 jsdom UI 验证：顶栏「+ 新建」按钮 + 空视图初始化分析引导卡直发 sendChat
  const domFlagIdx = process.argv.indexOf('--dom')
  if (domFlagIdx >= 0 && process.argv[domFlagIdx + 1]) {
    setDetectedWorkspaceRoot(tmp)
    await createViewTask({ title: '待初始化UI视图', prdPath: 'docs/订单审批PRD.md' })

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

    let mod
    window.__ModuleLoader__ = { load(m) { mod = m.factory(n => require(n)) } }
    new Function(await readFile(path.join(repoRoot, 'client.js'), 'utf8'))()
    const regs = []
    const payload = loadViewPayload('待初始化UI视图')
    const sentMessages = []
    const rpc = {
      async call(_ch, method, payloadArg) {
        if (method === 'prd-view.binding') return { ok: true, value: { project: payload.project, root: tmp, viewsRel: '.dsh/prd-views', source: 'session', candidates: [payload.project] } }
        if (method === 'prd-view.load') return { ok: true, value: payload }
        if (method === 'prd-view.codeStatus') return { ok: true, value: { configured: false } }
        if (method === 'prd-view.getGeneration') return { ok: true, value: getGenerationState('待初始化UI视图') }
        if (method === 'prd-view.listPrdCandidates') return { ok: true, value: listPrdCandidates(10) }
        if (method === 'prd-view.createTask') return { ok: true, value: await createViewTask(payloadArg) }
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
      root.render(React.createElement(tab.C, {
        ...tab.opts.inject('s1'),
        viewRequest: null,
        completeViewRequest() {},
        openView() {},
        enableCreate: true,
        allowEmptyPrd: true,
        sendChat: async text => { sentMessages.push(text); return { ok: true } },
      }))
      await sleep(350)
    })

    // 应显示初始化分析引导卡
    const initCard = document.querySelector('.pdv-init-card')
    assert.ok(initCard, '空视图总览应显示初始化分析引导卡')
    const noteInput = initCard.querySelector('input.inote')
    const startBtn = initCard.querySelector('.pdv-btn.pri')
    assert.ok(noteInput && startBtn)
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(noteInput, '本期不含移动端')
      noteInput.dispatchEvent(new window.Event('input', { bubbles: true }))
      await sleep(40)
      startBtn.click()
      await sleep(60)
    })
    assert.equal(sentMessages.length, 1)
    assert.ok(sentMessages[0].includes('待初始化UI视图'))
    assert.ok(sentMessages[0].includes('本期不含移动端'))
    assert.ok(sentMessages[0].includes('references/init-guide.md'))

    // 顶栏应存在「+ 新建」按钮，点击后进入新建视图面板并列出工作区文档候选，勾选自动初始化后提交应直接触发 sendChat
    const newBtn = [...document.querySelectorAll('.pdv-title .pdv-btn')].find(b => b.textContent.includes('新建'))
    assert.ok(newBtn, '顶栏应存在 + 新建按钮')
    await act(async () => { newBtn.click(); await sleep(150) })
    assert.ok(document.querySelector('.pdv-unbound'), '点击 + 新建应打开新建表单')
    assert.ok(document.querySelector('.pdv-md-chip'), '新建表单应列出工作区候选 .md 文档')
    const createSubmit = document.querySelector('.pdv-unbound .pdv-btn.pri')
    assert.ok(createSubmit.textContent.includes('新建并开始初始化分析'), createSubmit.textContent)
    const nameField = [...document.querySelectorAll('.pdv-unbound .field input.pdv-input')][1]
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(nameField, '自动触发测试视图')
      nameField.dispatchEvent(new window.Event('input', { bubbles: true }))
      await sleep(50)
      createSubmit.click()
      await sleep(150)
    })
    assert.equal(sentMessages.length, 2, '新建完成后应自动调用 sendChat 启动初始化分析')
    assert.ok(sentMessages[1].includes('自动触发测试视图'))
    assert.ok(sentMessages[1].includes('references/init-guide.md'))
    assert.ok(!document.querySelector('.pdv-unbound'), '新建完成后应自动退出新建表单回到视图')

    await act(async () => { root.unmount() })
    dom.window.close()
  }

  console.log('PASS agy-init-flow: create (with/without PRD), workspace md scan, import, topo patch, lint gate, generation state & restart recovery, and init guide UI')
} finally {
  setDetectedWorkspaceRoot('')
  await rm(tmp, { recursive: true, force: true })
}
