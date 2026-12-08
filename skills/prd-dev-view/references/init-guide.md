# PRD 研发视图初始化分析指南（Antigravity MCP 版）

本指南用于从一份业务 PRD（或基于现有代码与需求描述）从零构建完整的 `.prdview.json` 研发视图，并在面板中通过强完整性门禁验收。

## 一、核心原则

1. **只通过 MCP 工具写入视图**：禁止直接编辑 `.prdview.json`、`-研发视图.html` 或托管的 PRD 文档与图片。大体积初始化数据可先写入临时草稿 JSON（例如 `.dsh/prd-views/.draft-init.json`，**文件名不要以 `.prdview.json` 结尾**），再调用 `prd_view_import({ source })` 安全导入，导入成功后删除临时草稿。
2. **面向开发人员写结论**：正文讲业务规则与改动点，不写“本轮分析”“待核查”之类过程话；类名、方法名、文件路径放进 `code`、`prdRef`、`evidence` 字段；事实边界集中在 `meta.scopeNote` 写 1~2 句。
3. **关系只存一处**：问题、改造、模块、业务对象与功能的关系只写在各自条目的 `features` 字段里；改造的前置问题写在 `blocked`；功能侧的 `qs/adj/mods` 全部由系统自动推导。
4. **本期排除项不算缺陷**：用户明确确认的本期排除项不计入缺陷，也不拉低相关功能的完成状态。
5. **诚实上报真实进度**：不要拿尚未完成或空壳卡片冒充已完成，也不要通过缩减 `featureIds` 计划来掩盖遗漏功能。

---

## 二、标准 6 步初始化流水线

### 步骤 1：创建或定位视图
- **新建视图**：调用 `prd_view_create({ title?, prdPath?, branch? })`（`prdPath` 支持工作区相对或绝对路径，自动托管 PRD 原文及图片并自动绑定当前会话）。
- **已建空视图**：调用 `prd_view_summary()` 读取托管的 `prdFile`、`prdImages` 及当前 `generation` 状态（如为中断续跑，记录已完成的 `completedFeatureIds`）。

### 步骤 2：通读 PRD（上报 `reading`）
- 调用 `prd_view_generation({ phase: "reading", detail: "通读托管 PRD 原文与原型图，提取功能范围与业务约束" })`。
- 通读 `prdFile` 全文：逐节关注字段表备注、删除线、待确认项、流程/状态/权限表，记录精准行号（如 `需求文档.md:120-165`）。
- 若 `prdImages` 存在图片（流程图、原型图、复杂表格），使用读图工具查看关键图片，避免遗漏图内规则。

### 步骤 3：逐项核对代码现状（上报 `code`）
- 调用 `prd_view_generation({ phase: "code", detail: "按功能清单逐项核对现有代码实现，定位差异与冲突" })`。
- 按 **入口 → 权限 → 状态 → 校验 → 保存 → 回调 → 下游读者** 核对每个功能的现有代码，记录真实文件路径与行号作为 `evidence: [{ path, lines, symbol? }]`。
- 确定完整的功能清单 `featureIds`（遵循“一个能力只归一个功能”，不要同时保留端到端大功能和拆出来的子功能）。
- 再次上报 `prd_view_generation({ phase: "code", detail: "已完成代码核对，确定 N 个功能清单", featureIds: ["F01", ...] })`。

### 步骤 4：写入视图骨架（`prd_view_import`）
- 整理顶层结构：`meta`、`objs`、`caps`、`features`、`issues`、`adjustments`、`rules`、`modules`、`objects`、`chain`、`lifecycle`、`objMap`。
- 推荐做法：
  - 功能较少（≤ 8 个）：可直接传 `prd_view_import({ data: { ... }, summary: "写入初始化骨架数据" })`；
  - 功能较多（> 8 个）：先写临时草稿 JSON（如 `scratch/prd-init-draft.json`），再调用 `prd_view_import({ source: "...", summary: "导入初始化骨架数据" })`。
- 查看回执中的 `lint` 报告，确保引用的 ID、矩阵行列与状态主线无错误。

### 步骤 5：分批补齐完整功能卡片（上报 `cards`）
- 每批写入 3~6 张完整功能卡片：`prd_view_patch({ summary: "补齐 F01-F05 完整功能卡片", cards: { F01: {...}, ... } })`。
- 每批落盘后上报：`prd_view_generation({ phase: "cards", detail: "已完成 F01-F05 完整卡片", featureIds: [...], completedFeatureIds: ["F01", ...] })`（`completedFeatureIds` 系统自动累计去重）。
- **每张卡片必须满足的完整度门禁（`cardProblems` 强校验）**：
  - `title`（非空标题）与 `lead`（非空核心功能说明）
  - `stages`：至少 **3 个**具名阶段（每项含唯一 `id` 与 `name`），**第 1 个阶段只放前置条件 `pre`，不要在 `steps[stages[0].id]` 放步骤**
  - `pre`：至少 1 条前置条件，每项含非空 `id`、`cond`、`act`
  - `steps`：从第 2 个阶段起，每个阶段至少 1 条步骤，每条含非空 `id`、`t`、`d`
  - `rules`：每条规则都必须被某个步骤的 `rules: [...]` 引用
  - `adj` / `qs`：该功能关联的所有全局 `Axx` / `Qxx` 都应在卡片 `adj` / `qs` 中落位并给出合法 `span: [startStageIdx, endStageIdx]`

### 步骤 6：质检清零、设基线与验收（`checking` → `complete`）
1. 上报 `prd_view_generation({ phase: "checking", detail: "执行全量 lint 校验与卡片完整度检查" })`。
2. 调用 `prd_view_lint()`：逐一修复全部 `errors` 与 `cardProblems`，逐条审视 `warnings`。
3. 调用 `prd_view_sync()`：若尚未设定 Git 基线，自动将当前 HEAD 设为初始基线。
4. 调用 `prd_view_generation({ phase: "complete", detail: "全部功能与卡片已通过 lint 校验与基线初始化", featureIds: [...], completedFeatureIds: [...] })`。
   - 若被门禁拒绝，根据返回的错误逐项补齐后再重试，**严禁在被拒绝后向用户宣称已完成**。
5. 调用 `open_prd_view()` 打开面板展示总览与功能矩阵，并向用户简明汇报：
   - 功能总数与改动性质分布（新增 / 改造 / 小改 / 无需改 / 待定）；
   - 按阻塞程度（`block` → `impact` → `low`）列出核心待确认问题；
   - 说明 `lint` 结果与事实边界（静态读代码、未运行验证等）。

---

## 三、断点续跑方法

当上轮初始化中断或失败（`phase` 为 `interrupted` / `failed`）时：
1. 先调用 `prd_view_generation()`（不传 `phase`）和 `prd_view_lint()` 查看已确认卡片（`completedFeatureIds`）与剩余缺口。
2. 保留原有 `featureIds` 计划，直接从缺失阶段继续补齐剩余卡片并上报 `phase: "cards"`。
3. 全部补齐并通过 `prd_view_lint` 后，执行步骤 6 标记 `complete`。

---

## 四、`prd-dev-view/2` 数据结构速查

顶层字段：`meta`、`objs`、`caps`、`features`、`issues`、`adjustments`、`rules`、`modules`、`objects`、`chain`、`lifecycle`、`objMap`、`cards`。

- **`meta`**：`{ title, branch, badge?, codeNote?, scopeNote? }`（`prd` 与 `baseline` 由工具维护）
- **`objs` / `caps`**：功能矩阵行（业务对象）与列（能力类型），元素为 `{ id, name, sub? }` 或字符串
- **`features[]`**：`{ id, name, obj, cap, status, progress?, prd, now, todo, rel?, prdRef?, code?, evidence? }`
  - `status`（改动类型，开发完成不改）：`new`（新增） | `change`（改造） | `minor`（小改） | `ok`（**无需改，非已完成**） | `pending`（待定）
  - `progress`（可选，开发进度）：`todo` | `doing` | `done` | `verified`（初始化时通常省略，由关联 `adjustments` 自动推导）
- **`issues[]`**：`{ id, type, sev, title, features, prd?, where, impact?, suggest?, code?, evidence?, progress? }`
  - `type`：`冲突` | `缺失` | `笔误`；`sev`：`block`（阻塞开发） | `impact`（影响行为） | `low`（文档问题）
  - `progress`：`open` | `answered` | `resolved` | `wontfix` | `superseded`（默认 `open`）
- **`adjustments[]`**：`{ id, title, status, features, blocked?, now, after, evidence?, progress? }`
  - `status`（性质）：`merge` | `new` | `change` | `pending` | `confirm` | `defer` | `ok`
  - `progress`：`todo` | `doing` | `done` | `verified` | `dropped` | `superseded`（默认 `todo`）
- **`rules[]`**：`{ id, name, desc, uses: { [fid]: "ok"|"miss"|"q"|"new" }, note?, q?, adj? }`
- **`modules[]`**：`{ id, name, sub?, io?, need, features, adj?, q?, note?, code? }`
  - `need`：`ok` | `new` | `change` | `confirm` | `pending`
- **`objects[]`**：`{ id, name, sub?, features, note? }`
- **`chain[]`**：`[{ name, steps: [{ f?, t }] }]`
- **`lifecycle`**：`{ title, start: [{ f }], states: [{ name, note?, items: [{ f, label? } | { text }] }], gaps: [{ fwd?, back?, extra? }], loops: [{ from, to, f?, label? }], always: [{ f }] }`
  - 约束：`gaps.length === states.length - 1`；尽量让每个功能都出现在状态主线上
- **`objMap`**：`{ width, height, nodes: { [id]: [x, y, 标题, 副标题] }, edges: [[起, 终, 标签]] }`
- **`cards[fid]`**：
  - `title`、`lead`、`meta?: [[标签, 值]]`、`banner?: { adj, text }`、`codeNote?`、`note?`
  - `stages: [{ id, name, sub?, desc? }]`（≥ 3 个，第 1 个仅放前置条件）
  - `pre: [{ id, cond, act, msg?, note?, links?, prd?, code? }]`
  - `rules: [{ id, name, when?, what, fail?, status?, extra?, prd?, code? }]`
  - `steps: { [stageId]: [{ id, t, d, tag?, rules?, links? }] }`（`tag`：`沿用`/`调整`/`缺口`/`需改`）
  - `adj: [{ id, span: [起, 止], links? }]`、`qs: [{ id, span: [起, 止], links? }]`
  - `compat: [{ id, name, impact, need, status?, regress?, span?, links?, prd?, code? }]`
  - `related: [{ id, links? }]`
  - `impl`（开发完成后回写，驱动「新逻辑与影响脑图」）
