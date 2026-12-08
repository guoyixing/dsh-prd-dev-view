# PRD 研发视图协作规范

当工作区存在 `.dsh/prd-views/` 研发视图目录时，遵循以下规则：

1. **禁止手改视图产物**：不要直接编辑 `.prdview.json`、`-研发视图.html` 或托管的 PRD 文档与图片，所有更新一律通过 `prd_view_create` / `prd_view_import` / `prd_view_patch` / `prd_view_sync` 工具完成。
2. **新建与初始化走标准闭环**：当用户要求从 PRD 文档新建或初始化研发视图时，先读取 `prd-dev-view` 技能的 `references/init-guide.md`，按 `prd_view_create` → `prd_view_generation` 分阶段上报 → `prd_view_import` 写骨架 → 分批 `prd_view_patch` 补卡片 → `prd_view_lint` 清零 → `prd_view_sync` 设基线 → `prd_view_generation(complete)` 强验收门禁执行。
3. **善用面板实时焦点上下文**：若用户消息附带 `研发视图：...`（`prd-view://focus`）焦点上下文或待讨论条目，直接以其中的视图、功能/问题/节点及代码位置作为上下文起点；必要时可用 `read_resource` 读取完整附加条目。
4. **代码开发完同步闭环**：每当完成与研发视图功能相关的业务代码开发或 Bug 修复后，主动同步更新对应条目的 `progress`、`evidence`（精准行号），并为该功能补齐或更新 `card.impl`（`summary`、`logicTree`、`impacts`、`files`、`verify`）以点亮「新逻辑与影响脑图」；**严禁将已完成功能的 `features[].status` 从 `new`/`change`/`minor` 改为 `ok`**（`status` 表示改动类型，`ok` 意为“无需改”而非“已完成”，请保持 `status` 不变，更新关联 `adjustments[].progress` 或无改造项时的 `features[].progress`）；完成后可调用 `open_prd_view({ focus: "Fxx", openCard: true, layout: "mind" })` 直接在面板展示改动逻辑与影响面供用户验收。
