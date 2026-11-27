---
name: prd-dev-view
description: >-
  Open the interactive PRD R&D view panel, read, query, bind per conversation,
  sync with git baseline, and update `.dsh/prd-views/*/*.prdview.json` (with
  automatic `-研发视图.html` re-export). Use whenever the user mentions "研发视图",
  "PRD 视图", "prdview", feature/issue/adjustment IDs (such as F01, Q05, A03)
  in the context of requirement progress tracking, or asks to open/bind/sync/update
  R&D view status and code evidence.
---

# PRD 研发视图（prd-dev-view 插件）

本插件同时提供 **Antigravity 交互式研发视图面板（MCP App）** 与 **模型读写工具**，与 DSH 研发视图共享同一份 `.prdview.json` 数据与交互前端（总览、功能矩阵、完整卡片与思维脑图、问题改造清单、业务全貌、共用规则、PRD 原文双向定位与右侧详情抽屉）。

## 1. 优先使用 MCP 工具

插件启用后，直接使用 `prd-dev-view` MCP Server 提供的工具：

- `open_prd_view`：在右侧辅助面板打开或刷新研发视图（支持可选参数 `view`、`focus` 定位如 `F05` / `Q03` / `A04`；传 `openCard: true` 与 `layout: "mind" | "flow" | "simple"` 可直接打开指定功能的「新逻辑与影响脑图」或关系流程图）。
- `prd_view_list`：列出工作区 `.dsh/prd-views/` 下的全部视图及当前会话绑定状态。
- `prd_view_bind`：将当前会话绑定到指定视图（写入 `.dsh/prd-views/.session-bindings.json`，不修改 DSH 原 `meta.creationTaskId`）。
- `prd_view_summary`：读取视图概览、状态统计、待复核清单与最近日志。
- `prd_view_query`：按集合（`features/issues/adjustments/rules/modules/objects`）及状态/进度/严重度/复核状态筛选。
- `prd_view_get`：按 ID 读取单条完整详情（传 `withCard: true` 同时返回深度卡片）。
- `prd_view_patch`：应用结构化更新（自动校验代码证据文件/行号、递增 `revision`、写 `log` 与 `history`、自动重导出带 `fingerprint` 的新版离线 `-研发视图.html`）。
- `prd_view_sync`：比对当前 Git 改动与 `meta.baseline`（支持多分支与 `*` 通配符），将受影响条目标记为待复核；传入 `advanceBaseline: true` 可将基线推进到最新 HEAD。

- **更新完视图后**：完成功能开发并回写 `card.impl` 后，推荐调用 `open_prd_view({ focus: "Fxx", openCard: true, layout: "mind" })` 直接在侧边面板亮出该功能的「新逻辑与影响脑图」供用户验收（面板自身也会每 3 秒轮询修订号与 Git 基线自动刷新）。
- **完成某项功能开发后沉淀「新逻辑与影响脑图」数据**：除通过 `prd_view_patch` 更新关联改造项 `progress`（如 `done`）、功能 `now` 与 `evidence` 外，务必顺手用 `op: "card"` 写入 `patch.impl`，让详细卡片的交互式思维脑图直接呈现修改后的完整新大逻辑与变更影响面（画布节点标题保持 10~24 字精简可读，长细节放 `detail` 由点击抽屉查看）：
  ```json
  {
    "op": "card",
    "feature": "F01",
    "patch": {
      "impl": {
        "summary": "一句总结实现方案（20-40字）",
        "logicTree": [
          {
            "id": "L1",
            "label": "入口 · submitOrder",
            "tag": "新增",
            "tone": "accent",
            "symbol": "OrderServiceImpl#submitOrder",
            "file": "src/service/OrderServiceImpl.java",
            "lines": "120-165",
            "detail": "方法完整处理说明（点击节点在右侧抽屉展示）",
            "children": [
              { "id": "L1-1", "label": "校验单据草稿态与必填字段", "tone": "warn", "detail": "..." }
            ]
          }
        ],
        "impacts": [
          {
            "id": "IM1",
            "scope": "下游流转",
            "label": "F02 审批回调需兼容新增状态枚举",
            "level": "high",
            "target": "F02",
            "detail": "说明改动对下游流程、数据兼容或并发控制的具体影响与回归关注点",
            "file": "src/service/ApprovalCallbackService.java",
            "lines": "88-115"
          }
        ],
        "files": [
          { "path": "src/service/OrderServiceImpl.java", "lines": "120-165" }
        ],
        "verify": "已通过单元测试与边界场景回归"
      }
    }
  }
  ```

## 2. 安全护栏

- **禁止直接手改 `-研发视图.html`**，也不要直接编辑大体积 `.prdview.json`；所有变更走 `prd_view_patch` 或面板操作。
- 保护 DSH 原有 `meta.creationTaskId` 字段不被覆盖。
- 关键枚举：
  - `features[].status`: `new` | `change` | `minor` | `ok` | `pending`
  - `issues[].sev`: `block` | `impact` | `low`
  - `issues[].progress`: `open` | `answered` | `resolved` | `wontfix` | `superseded`
  - `adjustments[].status`: `merge` | `new` | `change` | `pending` | `confirm` | `defer` | `ok`
  - `adjustments[].progress`: `todo` | `doing` | `done` | `verified` | `dropped` | `superseded`
