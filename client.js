/* PRD 研发视图插件 · Client 端：会话视图页签「研发视图」与设置页「PRD 研发视图」。
 * 数据与操作全部来自 Host（/api/prd-view.*），界面只渲染与发起操作。 */
window.__ModuleLoader__.load({
  id: 'dsh-prd-dev-view',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useCallback, useLayoutEffect, Fragment } = React
    const NS = 'prdDevView'
    const VIEW_ID = 'prd-dev-view'

    // ------------------------------------------------------------ 文案
    const zh = {
      'tab': '研发视图', 'settings.nav': 'PRD 研发视图',
      'bind.label': '研发视图', 'bind.aria': '本对话绑定的研发视图', 'bind.none': '无', 'bind.missing': '（已绑定的视图找不到）',
      'bind.groupProject': '本项目 .dsh/prd-views', 'bind.groupRegistered': '其他已登记',
      'bind.scopeProject': '本项目', 'bind.scopeRegistered': '已登记',
      'bind.tipBound': '本对话绑定：{title}', 'bind.tipDefault': '（按项目目录自动绑定，选「无」可取消）', 'bind.tipNone': '本对话未绑定研发视图：不会修改任何视图，也不会收到同步提醒',
      'bind.unboundTitle': '本对话未绑定研发视图', 'bind.unboundLead': '绑定后，本对话才会修改这份视图、在代码改动后提醒同步；其他对话不受影响。也可以在右上角随时切换或选「无」。',
      'bind.unboundMissing': '之前绑定的视图文件找不到了（可能被移动或删除）。请重新绑定或新建。',
      'bind.pickTitle': '绑定已有视图', 'bind.pick': '绑定',
      'bind.createTitle': '新建研发视图', 'bind.noCwd': '本对话没有工作目录，无法确定项目位置；保存位置请填绝对路径。',
      'bind.nameLabel': '视图名称', 'bind.namePh': '例如：申请单管理（示例）', 'bind.create': '新建并绑定',
      'bind.locLabel': '保存位置', 'bind.locReset': '恢复默认', 'bind.locAbs': '使用绝对路径（不在项目视图目录内的视图会登记到本机）。', 'bind.creating': '正在创建…', 'bind.locNote': '相对项目根目录 {root}，也可填绝对路径；默认位置在「设置 › PRD 研发视图」中修改。',
      'bind.locPreview': '将创建：',
      'bind.createNote': 'PRD 文档和它引用的本地图片会复制到视图目录统一管理，并在本机记住原文件位置，PRD 改了可一键更新。新建后输入框会预填一句请求，确认后发送，由模型按技能生成内容。',
      'bind.draft': '请根据 PRD 文档（{prd}）结合当前代码，生成研发视图「{title}」。',
      'prd.label': 'PRD 文档', 'prd.pathPh': '粘贴 .md 文件的完整路径，例如 D:\\文档\\产品PRD.md',
      'prd.pathHint': '只支持 Markdown（.md）。在资源管理器中按住 Shift 右键文件，选「复制文件地址」后粘贴。文档引用的本地图片会一起复制。',
      'prd.checking': '正在检查文档和图片…', 'prd.gbk': '已按 GBK 编码读取并转为 UTF-8', 'prd.noImages': '没有引用本地图片',
      'prd.imagesCopy': '{n} 张图片将一起复制（{size}）', 'prd.remote': '{n} 张网络图片保持原链接', 'prd.missingN': '{n} 张图片找不到，仍可继续（点开查看）',
      'prd.line': '第 {n} 行', 'prd.times': '（引用 {n} 次）', 'prd.notImageN': '{n} 处引用的不是图片文件，保持原链接（点开查看）', 'prd.sourceAt': '原文件：{path}', 'prd.sourceUnknown': '本机没有记录原文件位置，可用「更换 PRD」重新指定', 'prd.more': '还有 {n} 张未列出', 'prd.imagesN': '{n} 张图片', 'prd.missingShort': '{n} 张图片缺失',
      'prd.fileGone': '（文件不存在，请重新关联）', 'prd.current': 'PRD：', 'prd.missing': '未关联 PRD 文档', 'prd.attach': '关联 PRD 文档…', 'prd.replace': '更换 PRD…',
      'prd.refresh': '从原文件更新', 'prd.refreshTip': '重新读取原文件并复制图片：{path}', 'prd.sourceGone': '原文件已不存在：{path}。请用「更换 PRD」重新指定', 'prd.updating': '处理中…',
      'prd.doReplace': '更换', 'prd.doAttach': '关联', 'prd.replaceNote': '旧文档和图片会从视图目录移除（如已提交到版本库，可从历史找回）',
      'prd.confirmReplace': '用「{name}」替换当前的 PRD 文档？旧文档和图片会从视图目录移除（如已提交到版本库，可从历史找回）。',
      'prd.unchanged': '原文件没有变化', 'prd.imagesCopied': '复制了 {n} 张图片', 'prd.missingWarn': '{n} 张图片找不到：{list}',
      'prd.done.关联': '已关联 PRD 文档：{file}', 'prd.done.更换': '已更换 PRD 文档：{file}。可让模型据此更新研发视图。', 'prd.done.更新': '已从原文件更新 PRD 文档：{file}。可让模型据此更新研发视图。',
      'set.viewsDir': '新建视图默认位置', 'set.viewsDirDesc': '相对项目根目录的路径（默认 .dsh/prd-views），也可填绝对路径。对话按这个位置查找项目里的研发视图，新建时默认保存到这里。',
      'nav.summary': '总览', 'nav.features': '功能', 'nav.list': '清单', 'nav.overview': '全貌', 'nav.rules': '规则',
      'sum.block': '阻塞问题（需先和业务确认）', 'sum.review': '待复核', 'sum.dist': '功能性质分布', 'sum.top': '剩余工作最多的功能', 'sum.recent': '最近变更',
      'sum.none': '暂无', 'sum.all': '在清单中查看全部', 'sum.distNote': '共 {n} 个功能',
      'top.project': '研发视图', 'top.search': '搜索编号、标题、功能…', 'top.refresh': '刷新', 'top.sync': '同步代码', 'top.export': '导出 HTML',
      'top.rev': '修订', 'top.noBaseline': '未设代码基线', 'top.noRepo': '未配置代码仓库', 'top.codeChanged': '代码自基线起改动 {n} 个文件',
      'top.review': '{n} 项待复核', 'top.baseline': '基线',
      'stat.issuesOpen': '未关闭问题', 'stat.block': '阻塞', 'stat.adjOpen': '未完成改造', 'stat.closed': '已完成', 'stat.review': '待复核',
      'empty.title': '还没有可显示的研发视图', 'empty.body': '在「设置 › PRD 研发视图」里导入旧版 HTML 或登记数据文件，或让模型调用 prd_view 导入。',
      'empty.openSettings': '打开设置后在左侧选择「PRD 研发视图」',
      'loading': '加载中…', 'error': '出错了', 'retry': '重试',
      'filter.status': '性质', 'filter.blockOnly': '只看有阻塞问题', 'filter.reviewOnly': '只看待复核', 'filter.all': '全部',
      'matrix.hint': '单击选中并点亮关联，双击打开完整卡片',
      'matrix.corner': '业务对象 ＼ 能力', 'matrix.count': '{n} 个功能', 'legend.q': '未关闭问题', 'legend.a': '未完成改造',
      'list.type': '类型', 'list.typeAll': '全部', 'list.typeIssue': '冲突与缺失', 'list.typeAdj': '改造',
      'list.progress': '进度', 'list.open': '未完成', 'list.closed': '已完成', 'list.allProgress': '全部',
      'list.group': '分组', 'group.none': '不分组', 'group.feature': '按功能', 'group.sev': '按影响', 'group.nature': '按性质', 'group.progress': '按进度',
      'list.closedFold': '已完成 {n} 项（保留不删除）', 'list.col.id': '编号', 'list.col.kind': '类型', 'list.col.title': '标题', 'list.col.level': '影响 / 性质',
      'list.col.progress': '进度', 'list.col.features': '功能', 'list.col.flags': '标记', 'list.col.changed': '最近变更', 'list.empty': '没有符合条件的条目',
      'flag.review': '待复核', 'flag.blocked': '等 {ids}',
      'card.back': '返回', 'card.full': '完整卡片', 'card.simple': '简版卡片', 'card.missing': '这个功能还没有完整卡片',
      'layer.steps': '处理步骤与规则', 'layer.adj': '需要调整', 'layer.qs': '冲突与缺失', 'layer.compat': '兼容影响', 'layer.related': '相关功能',
      'card.pre': '前置条件', 'card.prd': 'PRD 要求', 'card.now': '当前系统情况', 'card.todo': '需要做的事', 'card.issues': '冲突与缺失', 'card.adjs': '需要调整',
      'card.stage': '阶段 →', 'card.rules': '共用规则', 'card.mods': '影响模块', 'card.related': '相关功能', 'card.lineHint': '点击步骤、规则或条目查看连线；再次点击取消',
      'overview.lifecycle': '状态主线', 'overview.always': '任何状态都可以', 'overview.loops': '回退', 'overview.chain': '核心数据链', 'overview.map': '业务对象关系',
      'overview.start': '起点',
      'impact.center': '本 PRD', 'impact.legend': '颜色表示对已有模块的改动程度', 'impact.table': '已有模块',
      'rules.col': '共用规则', 'rules.legend': '✔ 已使用　✖ 该用没用　? 待确认　○ 功能未实现',
      'rules.mk.ok': '已遵守', 'rules.mk.miss': '该用没用', 'rules.mk.q': '待确认', 'rules.mk.new': '功能未实现',
      'rules.howto': '点规则行（或其中任一格）看规则涉及哪些功能，点功能列头看该功能受哪些规则约束',
      'rules.focusFeature': '{id} {name}：受 {n} 条规则约束', 'rules.focusRule': '{id} {name}：涉及 {n} 个功能', 'rules.clear': '取消选中',
      'rules.applies': '涉及 {n} 个功能', 'rules.missN': '{n} 处缺失', 'rules.qN': '{n} 处待确认',
      'drawer.close': '关闭', 'drawer.openCard': '打开完整卡片', 'drawer.quote': '引用到输入框', 'drawer.quoted': '已插入输入框',
      'drawer.quoteFallback': '已复制到剪贴板，可粘贴到输入框', 'drawer.history': '变更历史', 'drawer.evidence': '依据', 'drawer.features': '关联功能',
      'drawer.blocks': '等它确认的改造', 'drawer.blockedBy': '先等这些问题', 'drawer.where': '冲突或缺失在哪', 'drawer.impact': '影响', 'drawer.suggest': '建议',
      'drawer.answer': '答复', 'drawer.now': '当前', 'drawer.after': '改后', 'drawer.reason': '说明（关闭时必填）', 'drawer.answerPh': '业务答复内容',
      'drawer.reviewTitle': '代码有改动，需复核', 'drawer.reviewFiles': '命中文件', 'drawer.reviewNote': '复核说明（结论为何仍成立或已如何更新）',
      'drawer.reviewOk': '确认已复核', 'drawer.closeHint': '“已解决 / 已完成 / 已验证 / 不处理 / 放弃”需先填写说明；条目关闭后保留，不会删除。', 'drawer.saving': '保存中…', 'drawer.saved': '已保存', 'drawer.code': '代码位置', 'drawer.prdRef': 'PRD 位置',
      'drawer.when': '何时判断', 'drawer.what': '判断什么', 'drawer.fail': '不通过时', 'drawer.extra': '说明', 'drawer.msg': '提示', 'drawer.act': '处理',
      'drawer.cond': '条件', 'drawer.need': '需要做的', 'drawer.regress': '回归', 'drawer.desc': '说明', 'drawer.modules': '模块', 'drawer.uses': '使用情况',
      'act.answered': '已答复', 'act.resolved': '已解决', 'act.wontfix': '不处理', 'act.reopen': '重新打开', 'act.doing': '开始处理', 'act.done': '已完成',
      'act.verified': '已验证', 'act.dropped': '放弃', 'act.needReason': '关闭条目需要填写说明',
      'p.open': '待确认', 'p.answered': '已答复', 'p.resolved': '已解决', 'p.wontfix': '不处理', 'p.superseded': '被取代',
      'p.todo': '待处理', 'p.doing': '进行中', 'p.done': '已完成', 'p.verified': '已验证', 'p.dropped': '放弃',
      'fs.new': '新增', 'fs.change': '改造', 'fs.minor': '小改', 'fs.ok': '无需改', 'fs.pending': '待定',
      'sev.block': '阻塞开发', 'sev.impact': '影响行为', 'sev.low': '文档问题',
      'an.merge': '合并', 'an.new': '新增', 'an.change': '改造', 'an.pending': '待定', 'an.confirm': '需确认', 'an.defer': '延期', 'an.ok': '无需改',
      'need.ok': '无需改', 'need.new': '新增', 'need.change': '需改动', 'need.confirm': '需确认', 'need.pending': '待定',
      'kind.issue': '问题', 'kind.adjustment': '改造',
      'toast.synced': '同步完成：{files} 个文件改动，新标记 {n} 项待复核', 'toast.baselineSet': '已设定代码基线', 'toast.exported': '已导出：{file}',
      'set.title': 'PRD 研发视图', 'set.desc': '登记研发视图数据文件、导入旧版 HTML，并设置修改保护与代码同步。',
      'set.projects': '已登记的研发视图', 'set.none': '还没有登记任何研发视图', 'set.dataFile': '数据文件', 'set.htmlFile': '导出 HTML', 'set.repo': '代码仓库',
      'set.baseline': '代码基线', 'set.counts': '问题 {q}/{qt} 未关闭 · 改造 {a}/{at} 未完成', 'set.missingFile': '数据文件不存在',
      'set.edit': '编辑', 'set.save': '保存', 'set.cancel': '取消', 'set.export': '导出 HTML', 'set.unregister': '取消登记', 'set.confirmUnregister': '只取消登记，不删除文件。确定取消登记「{t}」吗？',
      'set.import': '导入或登记', 'set.importPath': '来源路径（旧版 HTML、JSON 草稿或 .prdview.json）', 'set.importRepo': '代码仓库路径（可选）',
      'set.importBranch': '代码分支说明（可选）', 'set.importBtn': '导入', 'set.importDone': '已导入：{file}',
      'set.options': '选项', 'set.autoExport': '修改后自动重新导出 HTML', 'set.autoExportDesc': '每次编辑保存后，用只读模板重新生成 HTML 快照。',
      'set.guard': '拦截直接修改', 'set.guardDesc': '拒绝模型用 write / edit 直接改数据文件和生成的 HTML，只能走编辑工具。',
      'set.reminder': '改代码时提醒同步', 'set.reminderDesc': '会话里改了登记仓库中的文件后，提醒模型同步研发视图。',
      'set.gitPath': 'git 可执行文件', 'set.registryDir': '登记表目录（留空使用默认）', 'set.saveOptions': '保存选项', 'set.saved': '已保存，插件将重新加载',
      'set.registryFile': '登记表文件：{f}', 'set.copyPath': '复制路径',
    }
    const en = {
      'tab': 'Dev view', 'settings.nav': 'PRD dev view',
      'bind.label': 'Dev view', 'bind.aria': 'Dev view bound to this conversation', 'bind.none': 'None', 'bind.missing': '(bound view not found)',
      'bind.groupProject': 'This project .dsh/prd-views', 'bind.groupRegistered': 'Other registered',
      'bind.scopeProject': 'Project', 'bind.scopeRegistered': 'Registered',
      'bind.tipBound': 'Bound to: {title}', 'bind.tipDefault': '(bound automatically from the project folder; choose None to unbind)', 'bind.tipNone': 'No dev view bound: this conversation will not modify views or get sync reminders',
      'bind.unboundTitle': 'No dev view bound to this conversation', 'bind.unboundLead': 'Once bound, only this conversation modifies the view and gets sync reminders after code changes. Switch or choose None at the top right at any time.',
      'bind.unboundMissing': 'The previously bound view file can no longer be found. Bind or create one again.',
      'bind.pickTitle': 'Bind an existing view', 'bind.pick': 'Bind',
      'bind.createTitle': 'Create a dev view', 'bind.noCwd': 'This conversation has no working directory; enter an absolute save location.',
      'bind.nameLabel': 'View name', 'bind.namePh': 'e.g. Typical product architecture', 'bind.create': 'Create and bind',
      'bind.locLabel': 'Save location', 'bind.locReset': 'Reset', 'bind.locAbs': 'Absolute path (views outside the project view folder are registered on this machine).', 'bind.creating': 'Creating…', 'bind.locNote': 'Relative to the project root {root}, or an absolute path; change the default in Settings › PRD dev view.',
      'bind.locPreview': 'Will create:',
      'bind.createNote': 'The PRD document and the local images it references are copied into the view folder; the source location is remembered on this machine for one-click updates. A request is prefilled in the composer afterwards; send it to let the model build the view.',
      'bind.draft': 'Build the dev view "{title}" from the PRD document ({prd}) and the current code.',
      'prd.label': 'PRD document', 'prd.pathPh': 'Paste the full path of the .md file, e.g. D:\\Docs\\Product PRD.md',
      'prd.pathHint': 'Markdown (.md) only. In Explorer, Shift+right-click the file and choose "Copy as path". Local images it references are copied too.',
      'prd.checking': 'Checking the document and images…', 'prd.gbk': 'Read as GBK and converted to UTF-8', 'prd.noImages': 'No local images referenced',
      'prd.imagesCopy': '{n} images will be copied ({size})', 'prd.remote': '{n} web images keep their links', 'prd.missingN': '{n} images not found; you can still continue (expand)',
      'prd.line': 'line {n}', 'prd.times': '(referenced {n} times)', 'prd.notImageN': '{n} references are not image files and keep their links (expand)', 'prd.sourceAt': 'Source: {path}', 'prd.sourceUnknown': 'Source location not recorded on this machine; use Replace PRD', 'prd.more': '{n} more not listed', 'prd.imagesN': '{n} images', 'prd.missingShort': '{n} images missing',
      'prd.fileGone': ' (file missing, attach again)', 'prd.current': 'PRD: ', 'prd.missing': 'No PRD document attached', 'prd.attach': 'Attach PRD document…', 'prd.replace': 'Replace PRD…',
      'prd.refresh': 'Update from source', 'prd.refreshTip': 'Re-read the source file and copy images: {path}', 'prd.sourceGone': 'Source file no longer exists: {path}; use Replace PRD', 'prd.updating': 'Working…',
      'prd.doReplace': 'Replace', 'prd.doAttach': 'Attach', 'prd.replaceNote': 'The old document and images are removed from the view folder (recover from version history if committed)',
      'prd.confirmReplace': 'Replace the current PRD document with "{name}"? The old document and images are removed from the view folder (recover from version history if committed).',
      'prd.unchanged': 'The source file has not changed', 'prd.imagesCopied': '{n} images copied', 'prd.missingWarn': '{n} images not found: {list}',
      'prd.done.关联': 'PRD document attached: {file}', 'prd.done.更换': 'PRD document replaced: {file}. Ask the model to update the dev view.', 'prd.done.更新': 'PRD document updated from source: {file}. Ask the model to update the dev view.',
      'set.viewsDir': 'Default location for new views', 'set.viewsDirDesc': 'Path relative to the project root (default .dsh/prd-views), or an absolute path. Conversations look for project views here and new views are saved here by default.',
      'nav.summary': 'Summary', 'nav.features': 'Features', 'nav.list': 'Checklist', 'nav.overview': 'Overview', 'nav.rules': 'Rules',
      'sum.block': 'Blocking issues (need business input)', 'sum.review': 'To review', 'sum.dist': 'Feature nature', 'sum.top': 'Most remaining work', 'sum.recent': 'Recent changes',
      'sum.none': 'None', 'sum.all': 'Open all in checklist', 'sum.distNote': '{n} features in total',
      'top.project': 'Dev view', 'top.search': 'Search id, title, feature…', 'top.refresh': 'Refresh', 'top.sync': 'Sync code', 'top.export': 'Export HTML',
      'top.rev': 'rev', 'top.noBaseline': 'No code baseline', 'top.noRepo': 'No repository', 'top.codeChanged': '{n} files changed since baseline',
      'top.review': '{n} to review', 'top.baseline': 'Baseline',
      'stat.issuesOpen': 'Open issues', 'stat.block': 'Blocking', 'stat.adjOpen': 'Open changes', 'stat.closed': 'Closed', 'stat.review': 'To review',
      'empty.title': 'No dev view to show', 'empty.body': 'Import a legacy HTML or register a data file in Settings › PRD dev view, or ask the model to call prd_view.',
      'empty.openSettings': 'Open Settings and choose “PRD dev view”',
      'loading': 'Loading…', 'error': 'Error', 'retry': 'Retry',
      'filter.status': 'Nature', 'filter.blockOnly': 'Blocked only', 'filter.reviewOnly': 'To review only', 'filter.all': 'All',
      'matrix.hint': 'Click to highlight relations, double-click to open the full card',
      'matrix.corner': 'Object \\ capability', 'matrix.count': '{n} features', 'legend.q': 'Open issues', 'legend.a': 'Open changes',
      'list.type': 'Type', 'list.typeAll': 'All', 'list.typeIssue': 'Issues', 'list.typeAdj': 'Changes',
      'list.progress': 'Progress', 'list.open': 'Open', 'list.closed': 'Closed', 'list.allProgress': 'All',
      'list.group': 'Group', 'group.none': 'None', 'group.feature': 'Feature', 'group.sev': 'Impact', 'group.nature': 'Nature', 'group.progress': 'Progress',
      'list.closedFold': '{n} closed (kept, never deleted)', 'list.col.id': 'ID', 'list.col.kind': 'Type', 'list.col.title': 'Title', 'list.col.level': 'Impact / nature',
      'list.col.progress': 'Progress', 'list.col.features': 'Features', 'list.col.flags': 'Flags', 'list.col.changed': 'Last change', 'list.empty': 'No matching items',
      'flag.review': 'Review', 'flag.blocked': 'Waits for {ids}',
      'card.back': 'Back', 'card.full': 'Full card', 'card.simple': 'Simple card', 'card.missing': 'This feature has no full card yet',
      'layer.steps': 'Steps and rules', 'layer.adj': 'Changes', 'layer.qs': 'Issues', 'layer.compat': 'Compatibility', 'layer.related': 'Related features',
      'card.pre': 'Preconditions', 'card.prd': 'PRD requirement', 'card.now': 'Current system', 'card.todo': 'To do', 'card.issues': 'Issues', 'card.adjs': 'Changes',
      'card.stage': 'Stage →', 'card.rules': 'Shared rules', 'card.mods': 'Modules', 'card.related': 'Related features', 'card.lineHint': 'Click a step, rule or item to draw its links',
      'overview.lifecycle': 'Lifecycle', 'overview.always': 'Any state', 'overview.loops': 'Rollbacks', 'overview.chain': 'Core data chain', 'overview.map': 'Business objects',
      'overview.start': 'Start',
      'impact.center': 'This PRD', 'impact.legend': 'Color shows how much each existing module must change', 'impact.table': 'Existing modules',
      'rules.col': 'Shared rule', 'rules.legend': '✔ used　✖ missing　? to confirm　○ not implemented',
      'rules.mk.ok': 'Applied', 'rules.mk.miss': 'Missing', 'rules.mk.q': 'To confirm', 'rules.mk.new': 'Not implemented',
      'rules.howto': 'Click a rule row to see its features; click a feature header to see its rules',
      'rules.focusFeature': '{id} {name}: constrained by {n} rules', 'rules.focusRule': '{id} {name}: covers {n} features', 'rules.clear': 'Clear selection',
      'rules.applies': 'Covers {n} features', 'rules.missN': '{n} missing', 'rules.qN': '{n} to confirm',
      'drawer.close': 'Close', 'drawer.openCard': 'Open full card', 'drawer.quote': 'Quote in composer', 'drawer.quoted': 'Inserted into the composer',
      'drawer.quoteFallback': 'Copied to clipboard', 'drawer.history': 'History', 'drawer.evidence': 'Evidence', 'drawer.features': 'Features',
      'drawer.blocks': 'Changes waiting for it', 'drawer.blockedBy': 'Waits for', 'drawer.where': 'Where', 'drawer.impact': 'Impact', 'drawer.suggest': 'Suggestion',
      'drawer.answer': 'Answer', 'drawer.now': 'Now', 'drawer.after': 'After', 'drawer.reason': 'Reason (required when closing)', 'drawer.answerPh': 'Business answer',
      'drawer.reviewTitle': 'Code changed, review needed', 'drawer.reviewFiles': 'Matched files', 'drawer.reviewNote': 'Review note',
      'drawer.reviewOk': 'Mark reviewed', 'drawer.closeHint': 'Closing actions need a reason; closed items are kept, never deleted.', 'drawer.saving': 'Saving…', 'drawer.saved': 'Saved', 'drawer.code': 'Code', 'drawer.prdRef': 'PRD',
      'drawer.when': 'When', 'drawer.what': 'Checks', 'drawer.fail': 'On failure', 'drawer.extra': 'Note', 'drawer.msg': 'Message', 'drawer.act': 'Action',
      'drawer.cond': 'Condition', 'drawer.need': 'Needed', 'drawer.regress': 'Regression', 'drawer.desc': 'Description', 'drawer.modules': 'Modules', 'drawer.uses': 'Usage',
      'act.answered': 'Answered', 'act.resolved': 'Resolved', 'act.wontfix': "Won't fix", 'act.reopen': 'Reopen', 'act.doing': 'Start', 'act.done': 'Done',
      'act.verified': 'Verified', 'act.dropped': 'Drop', 'act.needReason': 'A reason is required to close an item',
      'p.open': 'Open', 'p.answered': 'Answered', 'p.resolved': 'Resolved', 'p.wontfix': "Won't fix", 'p.superseded': 'Superseded',
      'p.todo': 'To do', 'p.doing': 'In progress', 'p.done': 'Done', 'p.verified': 'Verified', 'p.dropped': 'Dropped',
      'fs.new': 'New', 'fs.change': 'Change', 'fs.minor': 'Minor', 'fs.ok': 'No change', 'fs.pending': 'Pending',
      'sev.block': 'Blocking', 'sev.impact': 'Behavior', 'sev.low': 'Document',
      'an.merge': 'Merge', 'an.new': 'New', 'an.change': 'Change', 'an.pending': 'Pending', 'an.confirm': 'Confirm', 'an.defer': 'Deferred', 'an.ok': 'No change',
      'need.ok': 'No change', 'need.new': 'New', 'need.change': 'Change', 'need.confirm': 'Confirm', 'need.pending': 'Pending',
      'kind.issue': 'Issue', 'kind.adjustment': 'Change',
      'toast.synced': 'Synced: {files} files changed, {n} newly marked for review', 'toast.baselineSet': 'Code baseline set', 'toast.exported': 'Exported: {file}',
      'set.title': 'PRD dev view', 'set.desc': 'Register dev-view data files, import legacy HTML, and configure edit protection and code sync.',
      'set.projects': 'Registered dev views', 'set.none': 'No dev view registered yet', 'set.dataFile': 'Data file', 'set.htmlFile': 'Exported HTML', 'set.repo': 'Repository',
      'set.baseline': 'Baseline', 'set.counts': 'Issues {q}/{qt} open · changes {a}/{at} open', 'set.missingFile': 'Data file is missing',
      'set.edit': 'Edit', 'set.save': 'Save', 'set.cancel': 'Cancel', 'set.export': 'Export HTML', 'set.unregister': 'Unregister', 'set.confirmUnregister': 'Files are kept. Unregister “{t}”?',
      'set.import': 'Import or register', 'set.importPath': 'Source path (legacy HTML, JSON draft or .prdview.json)', 'set.importRepo': 'Repository path (optional)',
      'set.importBranch': 'Branch note (optional)', 'set.importBtn': 'Import', 'set.importDone': 'Imported: {file}',
      'set.options': 'Options', 'set.autoExport': 'Re-export HTML after edits', 'set.autoExportDesc': 'Regenerates the read-only HTML snapshot after every saved edit.',
      'set.guard': 'Block direct edits', 'set.guardDesc': 'Denies write / edit on data files and generated HTML so changes go through the edit tool.',
      'set.reminder': 'Remind to sync after code edits', 'set.reminderDesc': 'After a session edits a file in a registered repository, reminds the model to sync.',
      'set.gitPath': 'git executable', 'set.registryDir': 'Registry directory (blank for default)', 'set.saveOptions': 'Save options', 'set.saved': 'Saved; the plugin will reload',
      'set.registryFile': 'Registry file: {f}', 'set.copyPath': 'Copy path',
    }

    // ------------------------------------------------------------ 样式
    Object.assign(zh, {
  "home.open": "研发视图",
  "home.tip": "打开研发视图右侧栏，不发送消息",
  "home.narrow": "请先扩宽窗口（至少 768px）；窄屏的原生侧栏会变成全屏，本入口不会打开遮罩。",
  "home.busy": "等待侧栏就绪…",
  "create.new": "新建",
  "create.existing": "已有视图",
  "create.branch": "分支说明（仅元数据，不切换分支或创建工作树）",
  "create.working": "任务由后台继续执行；收起侧栏不会取消。",
  "create.status": "任务状态",
  "create.stage": "阶段",
  "create.files": "文件 {done} / {total}",
  "create.bytes": "字节 {done} / {total}",
  "create.retryBind": "绑定这份已创建视图并完成（不重新复制）",
  "create.failed": "创建未完成；请核实错误后重新提交。",
  "create.draftReady": "生成请求已填入空草稿，请检查后自行发送。",
  "create.draftKept": "现有草稿未被覆盖。可显式插入生成请求。",
  "create.insert": "插入生成请求（追加，不发送）",
  "create.empty": "没有可绑定的已有视图。",
  "generation.label": "生成进度（最后上报，非实时推测）",
  "generation.updated": "更新于",
  "generation.reading": "读取文档与代码",
  "generation.code": "对照代码",
  "generation.cards": "生成功能卡片",
  "generation.checking": "检查一致性",
  "generation.complete": "生成完成",
  "generation.failed": "生成失败",
  "generation.interrupted": "生成中断",
  "generation.pending": "内容待生成",
  "create.queued": "排队中",
  "create.running": "执行中",
  "create.waiting-session": "等待会话",
  "create.failedStatus": "失败",
  "create.interrupted": "已中断",
  "create.completed": "已完成",
  "create.inspect": "检查文档",
  "create.copy": "复制文档与图片",
  "create.save": "保存视图",
  "create.bind": "绑定会话",
  "create.complete": "完成"
})
    Object.assign(en, {
  "home.open": "Dev view",
  "home.tip": "Open the development view sidebar without sending a message",
  "home.narrow": "Widen the window to at least 768px first. Native sidebars become fullscreen on narrow screens; this entry will not open an overlay.",
  "home.busy": "Waiting for sidebar…",
  "create.new": "New",
  "create.existing": "Existing",
  "create.branch": "Branch note (metadata only; no checkout or worktree creation)",
  "create.working": "The task continues in the background when the sidebar is collapsed.",
  "create.status": "Task status",
  "create.stage": "Stage",
  "create.files": "Files {done} / {total}",
  "create.bytes": "Bytes {done} / {total}",
  "create.retryBind": "Bind this created view and complete (no copying again)",
  "create.failed": "Creation is incomplete. Review the error before submitting again.",
  "create.draftReady": "The generation request was added to the empty draft. Review and send it yourself.",
  "create.draftKept": "Your existing draft was preserved. Insert the generation request explicitly if wanted.",
  "create.insert": "Insert generation request (append, do not send)",
  "create.empty": "No existing views are available.",
  "generation.label": "Generation progress (last reported, not inferred live)",
  "generation.updated": "Updated",
  "generation.reading": "Reading documents and code",
  "generation.code": "Comparing code",
  "generation.cards": "Generating feature cards",
  "generation.checking": "Checking consistency",
  "generation.complete": "Generation complete",
  "generation.failed": "Generation failed",
  "generation.interrupted": "Generation interrupted",
  "generation.pending": "Content awaits generation",
  "create.queued": "Queued",
  "create.running": "Running",
  "create.waiting-session": "Waiting for session",
  "create.failedStatus": "Failed",
  "create.interrupted": "Interrupted",
  "create.completed": "Completed",
  "create.inspect": "Inspecting document",
  "create.copy": "Copying document and images",
  "create.save": "Saving view",
  "create.bind": "Binding session",
  "create.complete": "Complete"
})

    Object.assign(zh, { 'create.another': '再新建一份', 'generation.unavailable': '暂时无法读取最后上报状态', 'create.resetNote': '将开启新的创建任务，已有视图保留。' })
    Object.assign(en, { 'create.another': 'Create another view', 'generation.unavailable': 'Last reported state is unavailable', 'create.resetNote': 'Start a new creation task; existing views are kept.' })
    Object.assign(zh, {
      'notice.expand': '查看详情', 'notice.collapse': '收起详情', 'notice.close': '关闭提示', 'notice.reported': '最后上报', 'notice.pending': '尚无生成上报；请检查对话，按需发送生成请求。',
      'top.branchMismatch': '分支不符：当前 {cur} ≠ 视图 {exp}',
      'sync.confirmBranch': '当前仓库分支为「{cur}」，与视图记录的分支「{exp}」不一致，继续同步可能把无关分支改动标为待复核。确定强制同步吗？',
      'drawer.sendChat': '发给对话处理', 'drawer.copyQuote': '复制引用', 'drawer.openFile': '点击打开文件',
      'drawer.expand': '展开全部', 'drawer.collapse': '收起',
      'nav.prd': 'PRD 原文',
      'prdDoc.toc': '文档目录', 'prdDoc.search': '搜索 PRD 原文…', 'prdDoc.linkedOnly': '只看有关联研发项的段落',
      'prdDoc.locate': '在 PRD 原文中定位', 'prdDoc.excerpt': 'PRD 原文摘录', 'prdDoc.empty': '当前视图未关联可用的 PRD 文档',
      'prdDoc.noMatch': '没有匹配的 PRD 段落', 'prdDoc.lines': '共 {n} 行', 'prdDoc.linkedCount': '已关联 {n} 处原文',
      'fp.done': '已完成', 'fp.verified': '已验证', 'fp.doing': '开发中', 'fp.todo': '待开发', 'fp.na': '无需改', 'fp.label': '进度',
      'fp.open': '未完成', 'fp.detail': '改造 {ad}/{at} · 问题 {qd}/{qt}', 'fp.adjQuick': '关联改造进度（可直接推进）',
      'fp.adjAutoHint': '全部改造项关闭后，功能自动标记为「已完成」',
      'fp.featQuick': '功能开发进度（无关联改造项，可直接推进）',
      'fp.quickNote': '输入完成说明后点击「已完成」',
      'ov.all': '全部分区', 'ov.legendObj': '业务对象', 'ov.legendNew': '需新增模块', 'ov.legendChg': '需改造模块', 'ov.legendOk': '无需改',
      'card.layoutBoard': '关系流程图', 'card.layoutMind': '新逻辑与影响脑图', 'card.flowHint': '点击任意节点查看关系连线与详情；再次点击取消', 'card.mindHint': '点击节点看方法逻辑/影响详情；双击功能节点直达卡片', 'card.dblOpen': '双击跳转卡片',
      'card.mmAll': '完整脑图', 'card.mmLogic': '仅看新大逻辑', 'card.mmImpact': '仅看变更影响', 'card.mmExpand': '全部展开', 'card.mmCollapse': '收起二级',
      'card.mmWingLogic': '新完整大逻辑', 'card.mmWingImpact': '变更影响雷达', 'card.mmImpCore': '核心影响与风险', 'card.mmImpMod': '受影响模块 & 对象', 'card.mmImpRule': '触及共用规则', 'card.mmImpCompat': '兼容红线', 'card.mmImpFeat': '牵连上下游功能',
      'card.refCode': '参考代码位置', 'card.changedCode': '改动代码文件', 'card.stageAttach': '本阶段关联', 'card.crossStage': '贯穿多阶段 / 全局约束', 'card.stepRules': '遵循规则',
      'card.implTitle': 'AI 开发实现与代码改动细节', 'card.implSummary': '实现方案与核心逻辑', 'card.implEntries': '接口 / 入口',
      'card.implMethods': '改动类与方法逻辑', 'card.implFiles': '改动代码文件（按层归类）', 'card.implTrace': 'AI 执行与修复轨迹',
      'card.implVerify': '验收与注意事项', 'card.implEmptyMethod': '后续通过 AI 完成任务并回写 card.impl.methods 后，此处将展示逐方法大体逻辑',
      'card.actionNew': '新增', 'card.actionChange': '修改', 'card.stepImpl': '实现逻辑',
      'sum.progress': '整体开发推进', 'sum.progressDetail': '需开发已完成 {done}/{needDev} 项（{pct}%）· 改造 {ad}/{at}',
      'sum.progressDetailWithOk': '需开发已完成 {done}/{needDev} 项（{pct}%）· 无需改 {ok} · 改造 {ad}/{at}',
      'sum.progressNoDev': '全部 {total} 项功能无需改动',
      'sum.progressEmpty': '尚未初始化（0 项功能）',
      'sum.next': '待推进功能', 'sum.openCard': '卡片', 'sum.logToggle': '最近变更记录（{n} 条）', 'sum.noBlock': '当前无阻塞问题',
      'zc.fit': '适应', 'zc.reset': '重置 100%', 'zc.full': '全屏', 'zc.exitFull': '退出全屏',
      'zc.hint': '拖拽平移 · Ctrl+滚轮缩放', 'zc.fullHint': '拖拽平移 · 滚轮缩放 · Esc 退出', 'zc.horizHint': '左右拖拽或横向滚动查看各阶段 · 全屏可放大缩小', 'zc.horizFullHint': '拖拽平移 · 滚轮/按钮放大缩小 · Esc 退出', 'prdDoc.loading': '正在按需加载 PRD 原文与原型图…',
      'code.advance': '推进基线', 'code.advanceTip': '基线 = 上次核对代码时的 Git 提交点。点此将基线更新为最新提交，清零历史改动文件计数。',
      'code.advanceConfirm': '当前还有 {n} 项待复核，确定要强制推进基线到最新提交吗？', 'code.advanced': '代码基线已推进到最新提交',
      'code.branches': '管理分支', 'code.branchTitle': '关联 Git 分支（支持多分支与 * 通配符）',
      'code.branchPh': '输入分支名或通配符，如 feature/order-*', 'code.branchAdd': '添加', 'code.branchAddCur': '+ 加入当前分支',
      'code.branchSave': '保存分支', 'code.branchSaved': '已更新关联分支', 'code.branchEmpty': '未限制分支（任意分支均可同步）',
      'code.branchHint': '大任务下有多个开发或修 Bug 分支时，可全部加入或用 * 前缀匹配；同步代码时命中任意一条即正常放行。',
      'prdDoc.showToc': '☰ 目录', 'prdDoc.hideToc': '收起目录',
      'drawer.modeAuto': '自动', 'drawer.modeFloat': '浮层', 'drawer.modeBottom': '底部', 'drawer.modeDock': '并排',
      'drawer.modeTip': '切换抽屉位置（当前：{cur}），点击循环切换：自动 / 浮层 / 底部 / 并排',
      'drawer.peekDetail': '侧栏 ↗', 'drawer.peekFold': '气泡', 'drawer.peekFoldTip': '切换为节点旁紧凑气泡卡，不遮挡画布连线',
      'feat.viewMatrix': '矩阵', 'feat.viewList': '列表', 'feat.filters': '筛选', 'feat.legend': '图例',
      'top.codeChangedShort': '{n} 改动',
      'drawer.sent': '已发送到对话', 'drawer.sendFail': '发送失败：{msg}',
      'drawer.attached': '已附到下条消息（累计 {n} 条）',
      'drawer.popQuote': '附到消息', 'drawer.popSend': '问 AI', 'drawer.reviewAi': '请 AI 复核代码改动',
      'prdDoc.askAi': '问 AI', 'prdDoc.quote': '引用',
      'create.openBtn': '+ 新建', 'create.backBtn': '← 返回当前视图',
      'create.optionalPrd': '可选：留空可先建空视图，后续在总览关联 PRD 文档。',
      'create.workspaceMds': '工作区文档（点选填入）',
      'create.autoInit': '创建完成后自动发给 AI 启动初始化分析',
      'create.createAndInit': '新建并开始初始化分析',
      'create.noteAutoInit': 'PRD 文档和它引用的本地图片会复制到视图目录统一管理；勾选上方选项后，创建完成将自动向当前对话发送初始化分析指令。',
      'init.titlePending': '视图已创建，等待初始化分析',
      'init.titleRunning': '正在执行初始化分析',
      'init.titleResume': '初始化分析未完成，可从断点继续',
      'init.leadPending': '点击下方按钮，AI 将自动通读托管 PRD 与原型图、逐项核对代码现状、生成完整功能矩阵/卡片/状态主线并执行 lint 质检。',
      'init.leadNoPrd': '当前尚未关联 PRD 文档。你可以在上方「关联 PRD 文档」后再分析，或直接在下方输入需求范围说明让 AI 基于代码初始化。',
      'init.noteLabel': '分析范围与排除项（可选）',
      'init.notePh': '例如：本期不含导出与移动端；重点核对审批状态机与权限校验…',
      'init.startBtn': '开始初始化分析',
      'init.resendBtn': '重新发送初始化指令',
      'init.resumeBtn': '继续初始化分析',
      'init.copyBtn': '复制分析指令',
      'init.sending': '已发送初始化指令，AI 分析过程中本页面将自动刷新…',
      'init.attachedAndCopied': '已附到输入框「研发视图」胶囊并复制到剪贴板，在目标项目对话发“开始”或直接粘贴发送即可',
      'init.copied': '已复制初始化分析指令到剪贴板，请粘贴到目标项目对话中发送',
      'prd.recheckAi': '请 AI 按新版 PRD 核对差异',
    })
    Object.assign(en, {
      'notice.expand': 'Show details', 'notice.collapse': 'Hide details', 'notice.close': 'Dismiss notice', 'notice.reported': 'Last reported', 'notice.pending': 'No generation report yet. Check the conversation and send a generation request if needed.',
      'top.branchMismatch': 'Branch mismatch: current {cur} ≠ view {exp}',
      'sync.confirmBranch': 'Current git branch "{cur}" differs from view branch "{exp}". Syncing may flag unrelated files for review. Force sync anyway?',
      'drawer.sendChat': 'Send to chat', 'drawer.copyQuote': 'Copy reference', 'drawer.openFile': 'Click to open file',
      'drawer.expand': 'Show more', 'drawer.collapse': 'Collapse',
      'nav.prd': 'PRD',
      'prdDoc.toc': 'Outline', 'prdDoc.search': 'Search PRD…', 'prdDoc.linkedOnly': 'Linked sections only',
      'prdDoc.locate': 'Locate in PRD', 'prdDoc.excerpt': 'PRD excerpt', 'prdDoc.empty': 'No PRD document available',
      'prdDoc.noMatch': 'No matching PRD lines', 'prdDoc.lines': '{n} lines', 'prdDoc.linkedCount': '{n} linked sections',
      'fp.done': 'Done', 'fp.verified': 'Verified', 'fp.doing': 'In progress', 'fp.todo': 'To do', 'fp.na': 'No change', 'fp.label': 'Progress',
      'fp.open': 'Open', 'fp.detail': 'Adj {ad}/{at} · Issues {qd}/{qt}', 'fp.adjQuick': 'Linked adjustments (quick update)',
      'fp.adjAutoHint': 'Feature becomes Done automatically once all linked adjustments are closed',
      'fp.featQuick': 'Feature progress (no linked adjustments)',
      'fp.quickNote': 'Enter note to mark done',
      'ov.all': 'All sections', 'ov.legendObj': 'Domain object', 'ov.legendNew': 'New module', 'ov.legendChg': 'Changed module', 'ov.legendOk': 'Unchanged',
      'card.layoutBoard': 'Relation Flow', 'card.layoutMind': 'Logic & Impact Map', 'card.flowHint': 'Click any node to view relation lines & details; click again to clear', 'card.mindHint': 'Click node for method logic / impact details; double-click feature to open', 'card.dblOpen': 'Double-click to open',
      'card.mmAll': 'Full map', 'card.mmLogic': 'New logic only', 'card.mmImpact': 'Impact only', 'card.mmExpand': 'Expand all', 'card.mmCollapse': 'Collapse level 2',
      'card.mmWingLogic': 'New Logic Flow', 'card.mmWingImpact': 'Change Impact Radar', 'card.mmImpCore': 'Core Impacts & Risks', 'card.mmImpMod': 'Modules & Objects', 'card.mmImpRule': 'Shared Rules', 'card.mmImpCompat': 'Compatibility', 'card.mmImpFeat': 'Related Features',
      'card.refCode': 'Reference Code', 'card.changedCode': 'Changed Code Files', 'card.stageAttach': 'Attached to stage', 'card.crossStage': 'Cross-stage & global constraints', 'card.stepRules': 'Rules',
      'card.implTitle': 'AI Implementation & Code Change Details', 'card.implSummary': 'Implementation & Core Logic', 'card.implEntries': 'Endpoints / Entries',
      'card.implMethods': 'Changed Classes & Method Logic', 'card.implFiles': 'Changed Code Files', 'card.implTrace': 'AI Execution & Fix History',
      'card.implVerify': 'Verification & Notes', 'card.implEmptyMethod': 'Method-level logic appears here once AI records card.impl.methods on task completion',
      'card.actionNew': 'New', 'card.actionChange': 'Modified', 'card.stepImpl': 'Implementation',
      'sum.progress': 'Delivery progress', 'sum.progressDetail': '{done}/{needDev} dev features done ({pct}%) · Adj {ad}/{at}',
      'sum.progressDetailWithOk': '{done}/{needDev} dev features done ({pct}%) · {ok} no-change · Adj {ad}/{at}',
      'sum.progressNoDev': 'All {total} features require no change',
      'sum.progressEmpty': 'Not initialized (0 features)',
      'sum.next': 'Features to progress', 'sum.openCard': 'Card', 'sum.logToggle': 'Recent changes ({n})', 'sum.noBlock': 'No blocking issues',
      'zc.fit': 'Fit', 'zc.reset': 'Reset 100%', 'zc.full': 'Fullscreen', 'zc.exitFull': 'Exit',
      'zc.hint': 'Drag to pan · Ctrl+Wheel to zoom', 'zc.fullHint': 'Drag to pan · Wheel to zoom · Esc to exit', 'zc.horizHint': 'Drag or scroll horizontally · Fullscreen supports zoom', 'zc.horizFullHint': 'Drag to pan · Wheel or buttons to zoom · Esc to exit', 'prdDoc.loading': 'Loading PRD document on demand…',
      'code.advance': 'Advance baseline', 'code.advanceTip': 'Baseline is the git commit last verified against the PRD view. Advancing resets the changed-file counter.',
      'code.advanceConfirm': '{n} items are still pending review. Force advance baseline to HEAD anyway?', 'code.advanced': 'Code baseline advanced to HEAD',
      'code.branches': 'Branches', 'code.branchTitle': 'Linked Git branches (multiple branches & * wildcards supported)',
      'code.branchPh': 'Branch name or wildcard, e.g. feature/order-*', 'code.branchAdd': 'Add', 'code.branchAddCur': '+ Add current branch',
      'code.branchSave': 'Save', 'code.branchSaved': 'Linked branches updated', 'code.branchEmpty': 'No branch restriction (any branch allowed)',
      'code.branchHint': 'Add multiple dev/bugfix branches or use * wildcard patterns; syncing succeeds when current branch matches any entry.',
      'prdDoc.showToc': '☰ Outline', 'prdDoc.hideToc': 'Hide outline',
      'drawer.modeAuto': 'Auto', 'drawer.modeFloat': 'Float', 'drawer.modeBottom': 'Bottom', 'drawer.modeDock': 'Dock',
      'drawer.modeTip': 'Switch drawer layout (current: {cur}): Auto / Float / Bottom / Dock',
      'drawer.peekDetail': 'Sidebar ↗', 'drawer.peekFold': 'Popover', 'drawer.peekFoldTip': 'Switch to compact popover beside the node',
      'drawer.sent': 'Sent to chat', 'drawer.sendFail': 'Send failed: {msg}',
      'drawer.attached': 'Attached to next message ({n} queued)',
      'drawer.popQuote': 'Attach', 'drawer.popSend': 'Ask AI', 'drawer.reviewAi': 'Ask AI to review changes',
      'prdDoc.askAi': 'Ask AI', 'prdDoc.quote': 'Quote',
      'feat.viewMatrix': 'Matrix', 'feat.viewList': 'List', 'feat.filters': 'Filters', 'feat.legend': 'Legend',
      'top.codeChangedShort': '{n} changed',
      'create.openBtn': '+ New', 'create.backBtn': '← Back to view',
      'create.optionalPrd': 'Optional: leave blank to create an empty view and attach a PRD later.',
      'create.workspaceMds': 'Workspace docs (click to fill)',
      'create.autoInit': 'Automatically send initial analysis request to AI after creation',
      'create.createAndInit': 'Create & start analysis',
      'create.noteAutoInit': 'The PRD document and local images will be copied into the view folder. When checked above, an initial analysis request will be sent to the current conversation right after creation.',
      'init.titlePending': 'View created — ready for initial analysis',
      'init.titleRunning': 'Running initial analysis',
      'init.titleResume': 'Initial analysis incomplete — resume from checkpoint',
      'init.leadPending': 'Click below to have AI read the hosted PRD & images, inspect the codebase, populate features/cards/lifecycle, and run lint checks.',
      'init.leadNoPrd': 'No PRD attached yet. You can attach one above first, or enter scope notes below to initialize directly from the codebase.',
      'init.noteLabel': 'Scope notes & exclusions (optional)',
      'init.notePh': 'e.g. Exclude export & mobile in this phase; focus on approval state transitions…',
      'init.startBtn': 'Start initial analysis',
      'init.resendBtn': 'Resend init prompt',
      'init.resumeBtn': 'Resume analysis',
      'init.copyBtn': 'Copy init prompt',
      'init.sending': 'Sent to AI. This panel will refresh automatically as analysis progresses…',
      'init.attachedAndCopied': 'Attached to the view context pill & copied to clipboard — send "start" or paste in the target project chat.',
      'init.copied': 'Copied init prompt to clipboard — paste it in the target project chat.',
      'prd.recheckAi': 'Ask AI to diff against updated PRD',
    })
    const CSS = `
.pdv-chip.is-done{border-color:color-mix(in srgb,var(--pdv-ok) 48%,var(--pdv-line));background:color-mix(in srgb,var(--pdv-ok) 8%,var(--pdv-bg))}
.pdv-chip.is-done:hover{background:color-mix(in srgb,var(--pdv-ok) 14%,var(--pdv-bg))}
.pdv-cnt.done{--c:var(--pdv-ok);color:var(--pdv-ok);background:color-mix(in srgb,var(--pdv-ok) 15%,var(--pdv-bg));border:1px solid color-mix(in srgb,var(--pdv-ok) 45%,transparent);font-weight:700}
.pdv-cnt.verified{--c:var(--pdv-violet);color:var(--pdv-violet);background:color-mix(in srgb,var(--pdv-violet) 14%,var(--pdv-bg));border:1px solid color-mix(in srgb,var(--pdv-violet) 42%,transparent);font-weight:700}
.pdv-cnt.doing{--c:var(--pdv-accent);color:var(--pdv-accent);background:color-mix(in srgb,var(--pdv-accent) 13%,var(--pdv-bg));border:1px solid color-mix(in srgb,var(--pdv-accent) 40%,transparent);font-weight:700}
.pdv-cnt.todo{--c:var(--pdv-fg3);color:var(--pdv-fg2);background:var(--pdv-surface);border:1px dashed var(--pdv-line);font-weight:600}
.pdv-md-picks{margin-top:6px;display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.pdv-md-picks .lbl{font-size:11px;color:var(--pdv-fg3);margin-right:2px}
.pdv-md-chip{font:inherit;font-size:11.5px;padding:2px 8px;border-radius:999px;border:1px solid var(--pdv-line);background:var(--pdv-surface);color:var(--pdv-fg2);cursor:pointer;max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pdv-md-chip:hover{border-color:var(--pdv-accent);color:var(--pdv-accent);background:color-mix(in srgb,var(--pdv-accent) 8%,var(--pdv-bg))}
.pdv-md-chip.on{border-color:var(--pdv-accent);color:var(--pdv-accent);background:color-mix(in srgb,var(--pdv-accent) 12%,var(--pdv-bg));font-weight:600}
.pdv-init-card{border:1px solid color-mix(in srgb,var(--pdv-accent) 40%,var(--pdv-line));border-left:4px solid var(--pdv-accent);border-radius:10px;padding:12px 14px;margin-bottom:14px;background:color-mix(in srgb,var(--pdv-accent) 5%,var(--pdv-bg))}
.pdv-init-card.warn{border-color:color-mix(in srgb,var(--pdv-warn) 48%,var(--pdv-line));border-left-color:var(--pdv-warn);background:color-mix(in srgb,var(--pdv-warn) 6%,var(--pdv-bg))}
.pdv-init-card .ihd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}
.pdv-init-card .ihd h3{margin:0;font-size:14px;font-weight:700;color:var(--pdv-fg)}
.pdv-init-card .idesc{font-size:12.5px;color:var(--pdv-fg2);line-height:1.55;margin:0 0 8px}
.pdv-init-card .imeta{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;font-size:11.5px;color:var(--pdv-fg3)}
.pdv-init-card .inote{width:100%;box-sizing:border-box;margin-bottom:8px;font-size:12.5px}
.pdv-init-card .iacts{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pdv-unbound-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.pdv-unbound-hd h3{margin:0}
.pdv-fadj-list{border:1px solid var(--pdv-line2);border-radius:8px;padding:8px 10px;margin:8px 0;background:var(--pdv-surface)}
.pdv-fadj-list .hd{font-size:11.5px;font-weight:700;color:var(--pdv-fg2);margin-bottom:6px}
.pdv-fadj-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:5px 0;border-top:1px solid var(--pdv-line2);font-size:12px}
.pdv-fadj-row:first-of-type{border-top:0;padding-top:0}
.pdv-fadj-row .ttl{flex:1;min-width:120px;font-weight:600;color:var(--pdv-fg);cursor:pointer}
.pdv-fadj-row .ttl:hover{color:var(--pdv-accent);text-decoration:underline}
.pdv-fadj-row.closed .ttl{text-decoration:line-through;color:var(--pdv-fg3);font-weight:500}
.pdv-fadj-note{display:flex;gap:6px;margin-top:6px}
.pdv-fadj-note .pdv-input{flex:1;min-width:0;font-size:12px}
.pdv-file-link{display:block;width:100%;text-align:left;background:transparent;border:0;padding:1px 0;font:inherit;color:var(--pdv-accent);text-decoration:underline dotted;cursor:pointer;word-break:break-all}
.pdv-file-link:hover{text-decoration:underline}
.pdv-backdrop{display:none}
.pdv-card-sec{border:1px solid var(--pdv-line2);border-radius:8px;padding:8px 10px;margin:8px 0;background:color-mix(in srgb,var(--pdv-surface) 58%,var(--pdv-bg))}
.pdv-card-sec.tone-prd{border-left:3px solid var(--pdv-accent)}
.pdv-card-sec.tone-now{border-left:3px solid var(--pdv-ok)}
.pdv-card-sec.tone-todo{border-left:3px solid var(--pdv-warn)}
.pdv-card-sec.tone-warn{border-left:3px solid var(--pdv-err)}
.pdv-card-sec .hd{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11.5px;font-weight:700;color:var(--pdv-fg2);margin-bottom:5px}
.pdv-prose{font-size:12.5px;line-height:1.68;color:var(--pdv-fg);white-space:pre-wrap;word-break:break-word}
.pdv-prose-list{margin:0;padding-left:16px;font-size:12.5px;line-height:1.68;color:var(--pdv-fg)}
.pdv-prose-list li{margin-bottom:3px;word-break:break-word}
.pdv-clamp{max-height:112px;overflow:hidden;position:relative}
.pdv-clamp:after{content:"";position:absolute;left:0;right:0;bottom:0;height:36px;pointer-events:none;background:linear-gradient(transparent,color-mix(in srgb,var(--pdv-surface) 58%,var(--pdv-bg)))}
.pdv-more-btn{margin-top:4px;border:0;background:none;padding:0;font-size:11.5px;font-weight:600;color:var(--pdv-accent)}
.pdv-more-btn:hover{text-decoration:underline}
.pdv-fold{border:1px solid var(--pdv-line2);border-radius:8px;padding:6px 10px;margin:8px 0;background:var(--pdv-bg)}
.pdv-fold>summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--pdv-fg2);user-select:none;list-style:none;display:flex;align-items:center;gap:6px}
.pdv-fold>summary:before{content:"▸";color:var(--pdv-fg3);font-size:11px}
.pdv-fold[open]>summary:before{content:"▾"}
.pdv-fold[open]>summary{margin-bottom:6px}
.pdv-file-pill{display:flex;align-items:center;gap:6px;width:100%;text-align:left;border:1px solid var(--pdv-line2);border-radius:6px;padding:4px 8px;margin-bottom:4px;background:var(--pdv-bg);font-size:12px;min-width:0}
.pdv-file-pill.clickable{cursor:pointer}
.pdv-file-pill.clickable:hover{border-color:var(--pdv-accent);background:color-mix(in srgb,var(--pdv-accent) 6%,var(--pdv-bg))}
.pdv-file-pill .fn{font-weight:600;color:var(--pdv-accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:0 1 auto}
.pdv-file-pill .ln{flex:none;font-size:11px;padding:0 5px;border-radius:4px;background:var(--pdv-surface);color:var(--pdv-fg2);font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace)}
.pdv-file-pill .dir{font-size:11px;color:var(--pdv-fg3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-left:auto;max-width:45%}
.pdv-excerpt{border:1px solid color-mix(in srgb,var(--pdv-accent) 32%,var(--pdv-line));border-radius:8px;padding:7px 10px;margin:8px 0;background:color-mix(in srgb,var(--pdv-accent) 4%,var(--pdv-bg))}
.pdv-excerpt .hd{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;font-weight:700;color:var(--pdv-accent)}
.pdv-excerpt .hd .ranges{font-size:11px;font-weight:500;color:var(--pdv-fg3);font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace)}
.pdv-excerpt .hd .acts{margin-left:auto;display:inline-flex;align-items:center;gap:4px}
.pdv-excerpt-body{margin-top:6px;max-height:260px;overflow:auto;padding-right:2px}
.pdv-excerpt-chunk{border-top:1px dashed var(--pdv-line2);padding-top:6px;margin-top:6px}
.pdv-excerpt-chunk:first-of-type{border-top:0;padding-top:0;margin-top:4px}
.pdv-excerpt-meta{font-size:11px;color:var(--pdv-fg3);margin-bottom:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pdv-excerpt-lines{font-size:12px;line-height:1.65;color:var(--pdv-fg)}
.pdv-prd-img{max-width:100%;max-height:240px;border-radius:6px;border:1px solid var(--pdv-line);margin:6px 0;display:block;object-fit:contain;background:var(--pdv-bg)}
.pdv-doc-layout{display:grid;grid-template-columns:196px minmax(0,1fr);gap:12px;align-items:start}
.pdv-doc-layout.no-toc{grid-template-columns:minmax(0,1fr)}
.pdv-doc-toc{border:1px solid var(--pdv-line2);border-radius:10px;padding:8px;background:var(--pdv-surface);max-height:calc(100vh - 150px);overflow:auto;position:sticky;top:46px}
.pdv-doc-toc .thd{display:flex;align-items:center;justify-content:space-between;gap:4px;margin:0 0 6px;padding:0 4px}
.pdv-doc-toc h4{margin:0;font-size:12px;color:var(--pdv-fg2)}
.pdv-doc-toc .tclose{border:0;background:transparent;color:var(--pdv-fg3);padding:0 5px;border-radius:4px;font-size:13px;line-height:18px;width:auto}
.pdv-doc-toc .tclose:hover{background:var(--pdv-hover);color:var(--pdv-fg)}
.pdv-doc-toc button{display:block;width:100%;text-align:left;border:0;background:none;padding:4px 6px;border-radius:5px;font-size:12px;color:var(--pdv-fg2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pdv-doc-toc button:hover{background:var(--pdv-hover);color:var(--pdv-fg)}
.pdv-doc-body{border:1px solid var(--pdv-line2);border-radius:10px;padding:16px 20px;background:var(--pdv-bg);min-width:0}
.pdv-md-block{position:relative;padding:6px 10px;margin:4px 0;border-radius:8px;border-left:3px solid transparent;scroll-margin-top:72px}
.pdv-md-block.linked{background:color-mix(in srgb,var(--pdv-accent) 4%,var(--pdv-bg));border-left-color:color-mix(in srgb,var(--pdv-accent) 50%,transparent)}
.pdv-md-block.target{background:color-mix(in srgb,var(--pdv-warn) 16%,var(--pdv-bg));border-left-color:var(--pdv-warn)}
.pdv-md-tools{float:right;display:inline-flex;align-items:center;gap:4px;margin-left:8px}
.pdv-md-lbadge{font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:10.5px;color:var(--pdv-fg3);padding:0 5px;border-radius:4px;background:var(--pdv-surface);opacity:.75}
.pdv-md-ask{border:1px solid var(--pdv-line);background:var(--pdv-bg);color:var(--pdv-fg2);font-size:10.5px;line-height:17px;padding:0 6px;border-radius:4px;opacity:0;transition:opacity .12s,border-color .12s,color .12s}
.pdv-md-ask:hover{border-color:var(--pdv-accent);color:var(--pdv-accent)}
.pdv-md-block:hover .pdv-md-lbadge,.pdv-md-block.target .pdv-md-lbadge,.pdv-md-block:hover .pdv-md-ask,.pdv-md-block:focus-within .pdv-md-ask{opacity:1}
.pdv-md-h1{margin:10px 0 6px;font-size:18px;font-weight:700;color:var(--pdv-fg);padding-bottom:6px;border-bottom:1px solid var(--pdv-line)}
.pdv-md-h2{margin:8px 0 4px;font-size:15.5px;font-weight:700;color:var(--pdv-fg)}
.pdv-md-h3{margin:6px 0 2px;font-size:14px;font-weight:700;color:var(--pdv-fg)}
.pdv-md-h4{margin:4px 0 2px;font-size:13px;font-weight:700;color:var(--pdv-fg2)}
.pdv-md-p{margin:0;font-size:13px;line-height:1.72;color:var(--pdv-fg);word-break:break-word}
.pdv-md-p code,.pdv-md-tbl code,.pdv-md-list code,.pdv-md-quote code{font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:11.5px;padding:1px 4px;border-radius:4px;background:var(--pdv-surface);color:var(--pdv-fg)}
.pdv-md-list{margin:2px 0;padding-left:20px;font-size:13px;line-height:1.7;color:var(--pdv-fg)}
.pdv-md-list li{margin:2px 0;word-break:break-word}
.pdv-md-quote{margin:4px 0;padding:6px 12px;border-left:3px solid var(--pdv-strong);background:var(--pdv-surface);border-radius:0 6px 6px 0;font-size:12.5px;line-height:1.68;color:var(--pdv-fg2)}
.pdv-md-pre{margin:4px 0;padding:10px 12px;border-radius:8px;background:var(--pdv-surface);border:1px solid var(--pdv-line2);overflow:auto;font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:12px;line-height:1.55;color:var(--pdv-fg)}
.pdv-md-tblwrap{overflow-x:auto;max-width:100%;margin:4px 0;border:1px solid var(--pdv-line);border-radius:8px;background:var(--pdv-bg)}
.pdv-md-tbl{width:max-content;min-width:100%;border-collapse:collapse;font-size:12px;line-height:1.55}
.pdv-md-tbl th{background:var(--pdv-th);color:var(--pdv-fg);font-weight:700;text-align:left;padding:6px 10px;border-bottom:1px solid var(--pdv-strong);border-right:1px solid var(--pdv-line2);white-space:nowrap;min-width:64px}
.pdv-md-tbl td{padding:6px 10px;border-bottom:1px solid var(--pdv-line2);border-right:1px solid var(--pdv-line2);vertical-align:top;color:var(--pdv-fg);min-width:76px;max-width:300px;word-break:break-word}
.pdv-md-tbl th:first-child,.pdv-md-tbl td:first-child{min-width:44px}
.pdv-md-tbl th:last-child,.pdv-md-tbl td:last-child{border-right:0}
.pdv-md-tbl tbody tr:last-child td{border-bottom:0}
.pdv-md-tbl tbody tr:nth-child(even) td{background:color-mix(in srgb,var(--pdv-surface) 45%,var(--pdv-bg))}
.pdv-md-tbl tr.row-target td{background:color-mix(in srgb,var(--pdv-warn) 22%,var(--pdv-bg))!important}
.pdv-doc-anchors{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;clear:both}
.pdv{
--pdv-fg:var(--dsw-alias-label-primary,#111);--pdv-fg2:var(--dsw-alias-label-secondary,#555);--pdv-fg3:var(--dsw-alias-label-tertiary,#888);
--pdv-bg:var(--dsw-alias-bg-base,#fff);--pdv-surface:var(--dsw-alias-card-fill,#f6f7f9);--pdv-hover:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));
--pdv-line:var(--dsw-alias-border-l3,rgba(0,0,0,.12));--pdv-line2:var(--dsw-alias-border-l2,rgba(0,0,0,.08));--pdv-strong:var(--dsw-alias-border-l4,rgba(0,0,0,.18));
--pdv-ink:var(--dsw-alias-brand-primary,#111);--pdv-accent:var(--dsw-alias-state-business-primary,#3b6cf6);
--pdv-err:var(--dsw-alias-state-error-primary,#dc2626);--pdv-warn:var(--dsw-alias-state-warn-primary,#d97706);--pdv-ok:var(--dsw-alias-state-success-primary,#16a34a);
--pdv-violet:var(--dsw-alias-state-done-primary,#7c3aed);--pdv-idle:var(--dsw-alias-state-idle-primary,#9ca3af);
--pdv-shadow:0 1px 2px rgba(0,0,0,.06);--pdv-th:color-mix(in srgb,var(--pdv-fg) 6%,var(--pdv-bg));
color:var(--pdv-fg);background:var(--pdv-bg);font-size:13px;line-height:1.5;height:100%;display:flex;flex-direction:column;min-height:0;position:relative}
.pdv *{box-sizing:border-box}
.pdv button{font:inherit;color:inherit;cursor:pointer}
.tint{background:color-mix(in srgb,var(--c) 10%,var(--pdv-bg))}
/* ---------- 顶部：标题区 ---------- */
.pdv-head{padding:2px 10px;min-height:36px;border-bottom:1px solid var(--pdv-strong);background:var(--pdv-surface)}
.pdv-head{display:flex;align-items:center;gap:4px 12px;flex-wrap:wrap}
.pdv-title{display:flex;align-items:center;gap:6px;min-width:0;max-width:100%;flex:0 1 auto}
.pdv-title-select{font:inherit;font-size:14.5px;font-weight:700;color:var(--pdv-fg);background:transparent;border:0;border-radius:6px;padding:2px 4px;margin-left:-4px;min-width:0;max-width:min(240px,100%);cursor:pointer}
.pdv-title-select:focus-visible{outline:2px solid var(--pdv-accent);outline-offset:1px}
.pdv-title-text{margin:0;font-size:14.5px;font-weight:700;color:var(--pdv-fg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:min(220px,100%);padding:0}
/* ---------- 未绑定 ---------- */
.pdv-unbound{max-width:720px;margin:0 auto;padding:20px 16px;overflow:auto;width:100%;box-sizing:border-box}.pdv-dock{height:100%;overflow:hidden}.pdv-dock .pdv-unbound{height:100%;overflow:hidden;display:flex;flex-direction:column}.pdv-dock .pdv-create-scroll{flex:1;min-height:0;overflow:auto;scrollbar-gutter:stable}.pdv-dock .pdv-unbound{max-width:100%;min-width:0}.pdv-dock section,.pdv-create-footer{min-width:0;overflow-wrap:anywhere}.pdv-create-scroll input{min-width:0;width:100%}.pdv-create-footer{flex:none;border-top:1px solid var(--pdv-line);padding-top:10px}.pdv-create-footer section{margin:0 0 8px;padding:8px}.pdv-create-footer p{margin:4px 0}.pdv-create-footer .pdv-btn.pri{width:100%}.pdv-mode{display:flex;gap:8px;margin:12px 0}.pdv-notices{min-width:0;flex:none;border-bottom:1px solid var(--pdv-line);font-size:12px}.pdv-notice-row{display:flex;align-items:center;gap:6px;min-width:0;padding:3px 12px;white-space:nowrap}.pdv-notice-summary{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pdv-notice-row button{flex:none}.pdv-notice-details{max-height:180px;overflow:auto;overflow-wrap:anywhere;padding:4px 12px 8px}.pdv-notice-details p{margin:4px 0}.pdv-notice-row[data-warning=true]{color:var(--pdv-warn)}.pdv-create-footer .pdv-notices{padding:0;margin:0;border:0;border-radius:0}
.pdv-unbound h3{margin:0 0 4px;font-size:16px}
.pdv-unbound .lead{color:var(--pdv-fg2);margin:0 0 20px}
.pdv-unbound section{border:1px solid var(--pdv-line);border-radius:10px;padding:14px 16px;margin-bottom:14px;background:var(--pdv-bg)}
.pdv-unbound section h4{margin:0 0 10px;font-size:13px}
.pdv-unbound .opt{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--pdv-line2)}
.pdv-unbound .opt:first-of-type{border-top:0}
.pdv-unbound .opt .tx{flex:1;min-width:0}
.pdv-unbound .opt .tx b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pdv-unbound .opt .tx small{display:block;color:var(--pdv-fg3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace)}
.pdv-unbound .scope{font-size:11px;padding:0 6px;border-radius:4px;background:var(--pdv-surface);color:var(--pdv-fg2);flex:none}
.pdv-unbound .field{display:flex;flex-direction:column;gap:4px;margin-bottom:10px;font-size:12px;color:var(--pdv-fg2)}
.pdv-unbound .field .pdv-input{width:100%}
.pdv-unbound .where{font-size:12px;color:var(--pdv-fg3);margin:0 0 10px;word-break:break-all}
.pdv-unbound .where code{font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);color:var(--pdv-fg2)}
.pdv-unbound .msg{font-size:12px;margin-top:8px;color:var(--pdv-err)}
.pdv-unbound .req{color:var(--pdv-err)}
.pdv-unbound .loc{display:flex;align-items:center;gap:8px;min-width:0}
.pdv-unbound .loc .pdv-input{flex:1;min-width:0}
.prd-path{display:flex;flex-direction:column;gap:6px;min-width:0}
.prd-path .pdv-input{width:100%;font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:12px}
.prd-res{font-size:12px;border-radius:6px;padding:6px 10px;line-height:1.6;min-width:0;word-break:break-all}
.prd-res.ok{background:color-mix(in srgb,var(--pdv-ok) 8%,var(--pdv-bg));border:1px solid color-mix(in srgb,var(--pdv-ok) 30%,var(--pdv-line));color:var(--pdv-fg2)}
.prd-res.ok b{color:var(--pdv-fg)}
.prd-res.ok small{color:var(--pdv-fg3)}
.prd-res.err{background:color-mix(in srgb,var(--pdv-err) 8%,var(--pdv-bg));border:1px solid color-mix(in srgb,var(--pdv-err) 35%,var(--pdv-line));color:var(--pdv-err)}
.prd-res .miss{margin-top:4px;color:var(--pdv-warn)}
.prd-res .miss summary{cursor:pointer;font-weight:600}
.prd-res .miss ul{margin:4px 0 0;padding-left:18px;color:var(--pdv-fg2)}
.prd-res code{font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:11.5px}
.pdv-prdbar{margin-bottom:12px;padding:8px 10px;border-radius:8px;border:1px solid var(--pdv-line2);font-size:12px}
.pdv-prdbar .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.pdv-prdbar .prd{display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1;color:var(--pdv-fg2)}
.pdv-prdbar .prd b{color:var(--pdv-fg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:360px}
.pdv-prdbar .prd.none{color:var(--pdv-warn)}
.pdv-prdbar .src{margin-top:4px;font-size:11.5px;color:var(--pdv-fg3);word-break:break-all;font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace)}
.pdv-prdbar .src.gone{color:var(--pdv-warn)}
.prd-res .miss.other{color:var(--pdv-fg2)}
.pdv-prdform{margin-top:8px;padding-top:8px;border-top:1px dashed var(--pdv-line);display:flex;flex-direction:column;gap:8px}
.pdv-title-select:hover{background:var(--pdv-hover)}
.pdv-sub{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;margin:0 0 0 auto;min-width:0;font-size:12px;color:var(--pdv-fg3)}
.pdv-sub .branch{max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pdv-head{flex:none}
.pdv-head-actions{display:flex;align-items:center;gap:5px;flex:none}
.pdv-head-actions .pdv-btn{padding:2px 7px;font-size:12px}
.pdv-head .pdv-sub{font-size:11px}
.pdv-head .pdv-sub-meta{display:inline-flex;align-items:center;gap:6px;min-width:0}
.pdv-head .pdv-nav{max-width:100%;overflow-x:auto;flex:none}
.pdv-sub .dot{width:3px;height:3px;border-radius:50%;background:var(--pdv-fg3)}
.pdv-kpis{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.pdv-kpi{display:flex;flex-direction:column;justify-content:center;min-width:104px;padding:6px 12px;border-radius:10px;background:var(--pdv-bg);border:1px solid var(--pdv-line2);border-left:3px solid var(--c,var(--pdv-line));text-align:left;cursor:pointer}
.pdv-kpi:hover{border-color:var(--pdv-strong);border-left-color:var(--c,var(--pdv-strong))}
.pdv-kpi.on{border-color:var(--pdv-fg);border-left-color:var(--c);box-shadow:0 0 0 1px var(--pdv-fg)}
.pdv-kpi .v{font-size:18px;font-weight:700;line-height:1.15;color:var(--c,var(--pdv-fg));font-variant-numeric:tabular-nums}
.pdv-kpi .v small{font-size:12px;font-weight:500;color:var(--pdv-fg3);margin-left:2px}
.pdv-kpi .l{font-size:12px;color:var(--pdv-fg2)}
.pdv-kpi.zero .v{color:var(--pdv-fg3)}
.pdv-nav{display:flex;align-items:flex-end;gap:2px}
.pdv-tab{border:0;background:none;padding:5px 8px;color:var(--pdv-fg2);border-bottom:2px solid transparent;font-size:12.5px;white-space:nowrap;flex:none}
.pdv-tab:hover{color:var(--pdv-fg)}
.pdv-tab.on{color:var(--pdv-fg);border-bottom-color:var(--pdv-accent);font-weight:700}
.pdv-tab .n{margin-left:4px;font-size:10.5px;padding:0 5px;border-radius:999px;background:var(--pdv-bg);border:1px solid var(--pdv-line2);color:var(--pdv-fg2);font-weight:500}
/* ---------- 控件 ---------- */
.pdv-select,.pdv-input,.pdv-textarea{font:inherit;color:var(--pdv-fg);background:var(--pdv-bg);border:1px solid var(--pdv-line);border-radius:6px;padding:4px 8px;outline:none}
.pdv-select:focus,.pdv-input:focus,.pdv-textarea:focus{border-color:var(--pdv-accent)}
.pdv-input.search{width:210px}
.pdv-textarea{width:100%;min-height:54px;resize:vertical}
.pdv-btn{border:1px solid var(--pdv-line);background:var(--pdv-bg);border-radius:6px;padding:3px 10px;white-space:nowrap}
.pdv-btn:hover{background:var(--pdv-hover)}
.pdv-btn:disabled{opacity:.5;cursor:default}
.pdv-btn.pri{background:var(--pdv-ink);border-color:var(--pdv-ink);color:var(--pdv-bg)}
.pdv-btn.ghost{border-color:transparent;background:transparent}
.pdv-btn.danger{color:var(--pdv-err)}
.pdv-spacer{flex:1}
.pdv-badge{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:0 8px;font-size:11.5px;line-height:20px;border:1px solid var(--pdv-line);color:var(--pdv-fg2);white-space:nowrap;background:var(--pdv-bg)}
.pdv-badge.warn{--c:var(--pdv-warn);border-color:var(--c);color:var(--c);background:color-mix(in srgb,var(--c) 10%,var(--pdv-bg))}
.pdv-badge.err{--c:var(--pdv-err);border-color:var(--c);color:var(--c);background:color-mix(in srgb,var(--c) 10%,var(--pdv-bg))}
.pdv-badge.ok{--c:var(--pdv-ok);border-color:var(--c);color:var(--c)}
.pdv-badge.click{cursor:pointer}
.pdv-body{flex:1;display:flex;min-height:0;position:relative}
.pdv-main{flex:1;overflow:auto;padding:12px 14px 16px;min-width:0}
.pdv-drawer{flex:none;width:clamp(320px,28vw,390px);min-height:0;overflow:auto;overscroll-behavior:contain;border-left:1px solid var(--pdv-strong);padding:12px 14px 16px;background:var(--pdv-bg)}
.pdv-dh-acts{display:inline-flex;align-items:center;gap:2px;flex:none}
.pdv-dh-mode{border:1px solid var(--pdv-line2);background:var(--pdv-surface);border-radius:5px;padding:1px 6px;font-size:11px;color:var(--pdv-fg2);line-height:18px;white-space:nowrap}
.pdv-dh-mode:hover{border-color:var(--pdv-accent);color:var(--pdv-accent)}
.pdv-fbar-extra{display:flex;align-items:center;gap:8px;flex-wrap:wrap;width:100%;padding-top:6px;margin-top:2px;border-top:1px dashed var(--pdv-line2)}
.pdv-flist{display:flex;flex-direction:column;gap:10px;padding-bottom:6px}
.pdv-fgroup{border:1px solid var(--pdv-line2);border-radius:10px;padding:10px 12px;background:var(--pdv-bg)}
.pdv-fgroup-hd{display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap}
.pdv-fgroup-hd .obj{font-size:13.5px;font-weight:700;color:var(--pdv-fg)}
.pdv-fgroup-hd small{font-size:11.5px;color:var(--pdv-fg3)}
.pdv-fgroup-hd .cnt{margin-left:auto;font-size:11px;color:var(--pdv-fg3);padding:0 6px;border-radius:999px;background:var(--pdv-surface);border:1px solid var(--pdv-line2)}
.pdv-fgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}
.pdv-fgrid .pdv-chip{margin-bottom:0;max-width:none}
.pdv-chip .cap-tag{font-size:10.5px;padding:0 5px;border-radius:4px;background:var(--pdv-surface);border:1px solid var(--pdv-line2);color:var(--pdv-fg2);font-weight:500}
.pdv-kpis.big{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:14px}
.pdv-kpis.big .pdv-kpi{min-width:0;padding:10px 14px}
.pdv-kpis.big .pdv-kpi .v{font-size:26px}
.pdv-tab .n.alert{background:var(--pdv-err);color:var(--pdv-bg);font-weight:700}
.pdv-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}
@media (max-width:900px){.pdv-grid2{grid-template-columns:minmax(0,1fr)}}
.pdv-grid2 .pdv-sec{margin-bottom:0}
.pdv-sec.alert-sec{border-color:color-mix(in srgb,var(--pdv-err) 40%,var(--pdv-line));border-left:4px solid var(--pdv-err);background:color-mix(in srgb,var(--pdv-err) 3%,var(--pdv-bg))}
.pdv-lrow{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:6px;cursor:pointer;border-bottom:1px solid var(--pdv-line2);min-width:0}
.pdv-lrow:last-of-type{border-bottom:0}
.pdv-lrow:hover{background:var(--pdv-hover)}
.pdv-lrow .pdv-id{flex:none;color:var(--pdv-accent);font-weight:700}
.pdv-lrow .ttl{flex:1 1 140px;min-width:0;font-weight:600;color:var(--pdv-fg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pdv-lrow .tail{flex:0 1 auto;max-width:44%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px;color:var(--pdv-fg3);font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);background:var(--pdv-surface);border:1px solid var(--pdv-line2);padding:1px 6px;border-radius:5px}
.pdv-lrow .tail.plain{font-family:inherit;background:transparent;border:0;padding:0}
.pdv-lrow .go{flex:none;font-size:11px;padding:1px 7px}
.pdv-sec>h3 .more{margin-left:auto;font-size:11.5px;padding:1px 8px}
.pdv-dist{display:flex;height:12px;border-radius:999px;overflow:hidden;gap:2px;background:var(--pdv-line2)}
.pdv-dist span{background:var(--c);min-width:4px}
.pdv-prog-track{display:flex;height:12px;border-radius:999px;overflow:hidden;gap:2px;background:var(--pdv-line2);margin-bottom:8px}
.pdv-prog-track .seg-done{background:var(--pdv-ok)}.pdv-prog-track .seg-doing{background:var(--pdv-accent)}.pdv-prog-track .seg-ok{background:color-mix(in srgb,var(--pdv-ok) 45%,var(--pdv-surface))}.pdv-prog-track .seg-todo{background:color-mix(in srgb,var(--pdv-fg3) 28%,var(--pdv-surface))}
.pdv-sum-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;padding-top:8px;border-top:1px dashed var(--pdv-line2);font-size:11.5px;color:var(--pdv-fg3)}
.pdv-log-fold{margin-top:14px;border:1px solid var(--pdv-line2);border-radius:10px;padding:8px 12px;background:var(--pdv-bg)}
.pdv-log-fold summary{cursor:pointer;display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;color:var(--pdv-fg2);list-style:none}
.pdv-log-fold summary::-webkit-details-marker{display:none}
.pdv-log-fold summary .latest{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:400;font-size:12px;color:var(--pdv-fg3)}
.pdv-log-fold .list{margin-top:8px;padding-top:6px;border-top:1px solid var(--pdv-line2)}
.pdv-logrow{display:flex;align-items:center;gap:10px;padding:5px 0;border-bottom:1px solid var(--pdv-line2);font-size:12px}
.pdv-logrow:last-child{border-bottom:0}
.pdv-logrow .ttl{flex:1;min-width:0;color:var(--pdv-fg2)}
.pdv-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;padding:7px 10px;border-radius:8px;border:1px solid var(--pdv-line2);background:transparent;font-size:12px;color:var(--pdv-fg2)}
.pdv-sticky-bar{position:sticky;top:-12px;z-index:9;margin:-12px -14px 10px;padding:7px 14px;border-radius:0;border-left:0;border-right:0;border-top:0;border-bottom:1px solid var(--pdv-line);background:color-mix(in srgb,var(--pdv-bg) 95%,transparent);backdrop-filter:blur(8px);box-shadow:0 2px 6px rgba(15,23,42,.04)}
@media (max-width:860px){.pdv-sticky-bar{top:-10px;margin:-10px -10px 10px;padding:8px 10px}}
.pdv-badge.click{cursor:pointer}.pdv-badge.click:hover{filter:brightness(.95)}
.pdv-branch-panel{margin:-4px 0 12px;padding:10px 12px;border-radius:9px;border:1px solid var(--pdv-line);background:var(--pdv-surface);display:flex;flex-direction:column;gap:8px;font-size:12px}
.pdv-branch-panel .bhd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-weight:700;color:var(--pdv-fg)}
.pdv-branch-chips{display:flex;flex-wrap:wrap;gap:6px}
.pdv-branch-chip{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;border:1px solid var(--pdv-line);background:var(--pdv-bg);font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:11.5px;color:var(--pdv-fg)}
.pdv-branch-chip button{border:0;background:none;padding:0 2px;color:var(--pdv-fg3);font-size:13px;line-height:1}
.pdv-branch-chip button:hover{color:var(--pdv-err)}
.pdv-branch-add{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pdv-branch-add .pdv-input{flex:1;min-width:200px}
.pdv-bar .lbl{color:var(--pdv-fg3)}
.pdv-bar .sep{width:1px;height:16px;background:var(--pdv-line)}
.pdv-seg{display:inline-flex;border:1px solid var(--pdv-line);border-radius:6px;overflow:hidden;background:var(--pdv-bg)}
.pdv-seg button{border:0;background:none;padding:2px 10px;font-size:12px;color:var(--pdv-fg2)}
.pdv-seg button+button{border-left:1px solid var(--pdv-line2)}
.pdv-seg button.on{background:var(--pdv-ink);color:var(--pdv-bg);font-weight:600}
.pdv-check{display:inline-flex;align-items:center;gap:4px;cursor:pointer}
.pdv-hint{color:var(--pdv-fg3);font-size:12px}
.pdv-empty{padding:60px 20px;text-align:center;color:var(--pdv-fg2)}
.pdv-empty h3{margin:0 0 6px;color:var(--pdv-fg);font-size:15px}
.pdv-legend{display:flex;gap:12px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--pdv-fg2)}
.pdv-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--c);margin-right:4px;vertical-align:-1px}
/* ---------- 语义色 ---------- */
.st-new{--c:var(--pdv-accent)}.st-change{--c:var(--pdv-warn)}.st-minor{--c:color-mix(in srgb,var(--pdv-warn) 50%,var(--pdv-fg3))}.st-ok{--c:var(--pdv-ok)}.st-pending{--c:var(--pdv-idle)}
.sev-block{--c:var(--pdv-err)}.sev-impact{--c:var(--pdv-warn)}.sev-low{--c:var(--pdv-idle)}
.k-feature{--k:var(--pdv-accent)}.k-issue{--k:var(--pdv-err)}.k-adjustment{--k:var(--pdv-warn)}.k-rule{--k:var(--pdv-violet)}.k-module{--k:var(--pdv-fg2)}.k-object{--k:var(--pdv-ok)}
.pg-open,.pg-todo{--p:var(--pdv-fg3)}.pg-answered,.pg-doing{--p:var(--pdv-accent)}.pg-resolved,.pg-done,.pg-verified{--p:var(--pdv-ok)}
.pg-wontfix,.pg-dropped,.pg-superseded{--p:var(--pdv-idle)}
.pdv-pill{display:inline-block;border-radius:4px;padding:0 6px;font-size:11px;line-height:18px;font-weight:600;color:var(--c,var(--pdv-fg2));background:color-mix(in srgb,var(--c,var(--pdv-fg3)) 14%,var(--pdv-bg));white-space:nowrap}
.pdv-pill.solid{background:var(--c);color:var(--pdv-bg)}
.pdv-kind{display:inline-block;border-radius:4px;padding:0 6px;font-size:11px;line-height:18px;font-weight:600;color:var(--k);border:1px solid color-mix(in srgb,var(--k) 45%,transparent);white-space:nowrap}
.pdv-prog{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--p);white-space:nowrap;font-weight:500}
.pdv-prog:before{content:"";width:8px;height:8px;border-radius:50%;background:var(--p)}
.pg-open.pdv-prog:before,.pg-todo.pdv-prog:before{background:transparent;border:1.5px solid var(--p);width:6px;height:6px}
.pdv-id{font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:11.5px;color:var(--pdv-fg3);font-weight:500}
/* ---------- 高亮 ---------- */
.pdv-dimmable{transition:opacity .15s}
.pdv.has-sel .pdv-mwrap .pdv-dimmable:not(.is-rel):not(.is-sel),.pdv.has-sel .pdv-cgrid .pdv-dimmable:not(.is-rel):not(.is-sel),
.pdv.has-sel .pdv-sec .pdv-dimmable:not(.is-rel):not(.is-sel),.pdv.has-sel .pdv-rwrap .pdv-dimmable:not(.is-rel):not(.is-sel){opacity:.35}
.pdv .is-sel{outline:2px solid var(--pdv-fg);outline-offset:1px}
.pdv .is-rel{box-shadow:0 0 0 2px var(--pdv-accent),var(--pdv-shadow)}
.pdv .pdv-drawer .is-rel{box-shadow:none}
.pdv .pdv-table tr.is-sel td{background:color-mix(in srgb,var(--pdv-accent) 10%,var(--pdv-bg))}
.pdv .pdv-table tr.is-sel{outline:0}
.pdv :focus-visible{outline:2px solid var(--pdv-accent);outline-offset:1px}
.is-hit{background:color-mix(in srgb,var(--pdv-warn) 22%,var(--pdv-bg))!important}
.is-recent{animation:pdv-flash 1.6s ease-out 1}
@keyframes pdv-flash{0%{box-shadow:0 0 0 3px var(--pdv-warn)}100%{box-shadow:0 0 0 0 transparent}}
/* ---------- 功能矩阵 ---------- */
.pdv-mwrap,.pdv-cgrid-wrap,.pdv-rwrap{max-height:calc(100vh - 290px);min-height:240px;overflow:auto}
.pdv-mwrap{border:1px solid var(--pdv-line);border-radius:10px;background:var(--pdv-bg)}
.pdv-main.matrix-page{display:flex;flex-direction:column}
.matrix-page>.pdv-bar,.matrix-page>.pdv-hint{flex:none}
.matrix-page>.pdv-mwrap{flex:1;min-height:180px;max-height:none}
.matrix-page .pdv-matrix{height:100%}
.pdv-rwrap{border:1px solid var(--pdv-line);border-radius:10px}
.pdv-rwrap .pdv-table{table-layout:auto;border-collapse:separate;border-spacing:0}
.pdv-rwrap .pdv-table th{top:0}
.pdv-rwrap .pdv-table th:not(:first-child),.pdv-rwrap .pdv-table td:not(:first-child){min-width:104px}
.pdv-rwrap .pdv-table td:first-child,.pdv-rwrap .pdv-table th:first-child{width:260px;min-width:260px;max-width:260px;white-space:normal;overflow-wrap:anywhere;position:sticky;left:0;background:var(--pdv-bg);z-index:2;border-right:1px solid var(--pdv-strong)}
.pdv-rwrap .pdv-table th:first-child{z-index:3;background:var(--pdv-th)}
/* 规则表：行 = 规则，列 = 功能；选中用底色十字标识，不用描边 */
.pdv-rtable th.fh{width:104px;max-width:120px;white-space:normal;vertical-align:bottom;cursor:pointer;font-weight:500}
.pdv-rtable th.fh .fn{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:11.5px;color:var(--pdv-fg2);line-height:1.35;margin-top:2px}
.pdv-rtable th.fh:not(.col-on):hover{background:color-mix(in srgb,var(--pdv-fg) 10%,var(--pdv-bg))}
.pdv-rtable td{border-bottom:1px solid var(--pdv-line2)}
.pdv-rtable td.mc{text-align:center;vertical-align:middle;border-left:1px solid var(--pdv-line2)}
.pdv-rtable td.rn b{color:var(--pdv-fg)}
.pdv-rtable td.rn .desc{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:2px}
.pdv-rtable td.rn .sum{margin-top:4px;font-size:11.5px;color:var(--pdv-fg3)}
.pdv-rtable td.rn .sum .bad{color:var(--pdv-err);font-weight:600}
.pdv-rtable td.rn .sum .warn{color:var(--pdv-warn);font-weight:600}
.pdv-rk{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:6px;font-size:12px;font-weight:700;line-height:1}
.pdv-rk.rk-ok{color:var(--pdv-ok);background:color-mix(in srgb,var(--pdv-ok) 12%,var(--pdv-bg))}
.pdv-rk.rk-miss{color:var(--pdv-err);background:color-mix(in srgb,var(--pdv-err) 14%,var(--pdv-bg))}
.pdv-rk.rk-q{color:var(--pdv-warn);background:color-mix(in srgb,var(--pdv-warn) 14%,var(--pdv-bg))}
.pdv-rk.rk-new{color:var(--pdv-fg3);border:1px dashed var(--pdv-line)}
.pdv-rtable .col-on{background:color-mix(in srgb,var(--pdv-accent) 7%,var(--pdv-bg))}
.pdv-rtable th.col-on{background:color-mix(in srgb,var(--pdv-accent) 14%,var(--pdv-bg));color:var(--pdv-fg)}
.pdv-rtable th.col-sel{box-shadow:inset 0 -3px 0 var(--pdv-accent)}
.pdv-rtable th.col-sel .pdv-id,.pdv-rtable th.col-sel .fn{color:var(--pdv-fg);font-weight:700}
.pdv-rtable tr.row.row-sel td{background:color-mix(in srgb,var(--pdv-accent) 10%,var(--pdv-bg))}
.pdv .pdv-rtable tr.row:hover td{background:var(--pdv-hover)}
.pdv .pdv-rtable tr.row:hover td.col-on{background:color-mix(in srgb,var(--pdv-accent) 11%,var(--pdv-bg))}
.pdv .pdv-rtable tr.row.row-sel td{background:color-mix(in srgb,var(--pdv-accent) 10%,var(--pdv-bg))}
.pdv .pdv-rtable tr.row.row-sel td.col-on{background:color-mix(in srgb,var(--pdv-accent) 18%,var(--pdv-bg))}
.pdv .pdv-rtable tr:focus-visible,.pdv .pdv-rtable th:focus-visible{outline:2px dashed var(--pdv-fg2);outline-offset:-2px}
.pdv-rwrap .pdv-rtable tr.row:not(.row-sel):hover td.rn{background:color-mix(in srgb,var(--pdv-fg) 4%,var(--pdv-bg))}
.pdv-rwrap .pdv-rtable tr.row-sel td.rn{box-shadow:inset 3px 0 0 var(--pdv-accent);background:color-mix(in srgb,var(--pdv-accent) 10%,var(--pdv-bg))}
.pdv-rtable tr.row.row-sel td.col-on{background:color-mix(in srgb,var(--pdv-accent) 18%,var(--pdv-bg))}
.pdv-rtable tr.fade td,.pdv-rtable th.fade{color:var(--pdv-fg3)}
.pdv-rtable tr.fade td>*,.pdv-rtable th.fade>*{opacity:.45}
.pdv-focus{display:inline-flex;align-items:center;gap:6px;padding:2px 4px 2px 10px;border-radius:999px;background:color-mix(in srgb,var(--pdv-accent) 12%,var(--pdv-bg));color:var(--pdv-fg);font-weight:600}
.pdv-x{border:0;background:none;width:20px;height:20px;border-radius:50%;padding:0;line-height:18px;color:var(--pdv-fg2)}
.pdv-x:hover{background:var(--pdv-hover)}
.pdv-matrix{border-collapse:separate;border-spacing:0;min-width:100%}
.pdv-matrix th{position:sticky;top:0;z-index:2;background:var(--pdv-th);text-align:left;padding:9px 10px;border-bottom:1px solid var(--pdv-strong);border-right:1px solid var(--pdv-line2);white-space:nowrap;vertical-align:bottom}
.pdv-matrix th .cap{display:block;font-size:13px;font-weight:700;color:var(--pdv-fg)}
.pdv-matrix th .cnt{font-size:11px;font-weight:400;color:var(--pdv-fg3)}
.pdv-matrix th.corner{left:0;z-index:4;font-size:11px;font-weight:500;color:var(--pdv-fg3);border-right:1px solid var(--pdv-strong)}
.pdv-matrix td{vertical-align:top;padding:8px;border-bottom:1px solid var(--pdv-line2);border-right:1px solid var(--pdv-line2);min-width:170px}
.pdv-matrix tbody tr:last-child td{border-bottom:0}
.pdv-matrix td.empty{background:repeating-linear-gradient(135deg,transparent 0 6px,var(--pdv-line2) 6px 7px)}
.pdv-matrix td.rowh{position:sticky;left:0;z-index:3;background:var(--pdv-surface);min-width:128px;border-right:1px solid var(--pdv-strong);padding:10px 12px}
.pdv-matrix td.rowh .obj{display:block;font-size:14px;font-weight:700;color:var(--pdv-fg)}
.pdv-matrix td.rowh small{display:block;color:var(--pdv-fg3);font-size:11px;margin-top:2px}
.pdv-matrix td.rowh .cnt{display:inline-block;margin-top:6px;font-size:11px;color:var(--pdv-fg2)}
.pdv-chip{display:block;border:1px solid color-mix(in srgb,var(--c) 35%,var(--pdv-line));border-left:4px solid var(--c);border-radius:8px;background:color-mix(in srgb,var(--c) 7%,var(--pdv-bg));padding:6px 8px;margin-bottom:6px;cursor:pointer;user-select:none;max-width:250px;box-shadow:var(--pdv-shadow)}
.pdv-chip:last-child{margin-bottom:0}
.pdv-chip{position:relative;padding-right:26px}
.pdv-chip .open{position:absolute;right:4px;top:4px;width:20px;height:20px;border-radius:5px;border:1px solid var(--pdv-line);background:var(--pdv-bg);color:var(--pdv-fg2);font-size:14px;line-height:16px;padding:0;opacity:0;transition:opacity .12s}
.pdv-chip:hover .open,.pdv-chip:focus-within .open{opacity:1}
.pdv-chip .open:hover{border-color:var(--pdv-fg);color:var(--pdv-fg)}
.pdv-chip .meta .st{font-size:11px;font-weight:600;color:var(--c)}
.pdv-chip:hover{background:color-mix(in srgb,var(--c) 14%,var(--pdv-bg))}
.pdv-chip.st-ok{background:var(--pdv-bg);border-color:var(--pdv-line);border-left-color:var(--pdv-idle)}
.pdv-chip.st-ok .meta .st{color:var(--pdv-fg3)}
.pdv-chip.st-ok .nm{color:var(--pdv-fg2);font-weight:500}
.pdv-chip .nm{display:block;font-weight:600;color:var(--pdv-fg);line-height:1.35;word-break:break-word}
.pdv-chip .nm .pdv-id{margin-right:5px}
.pdv-chip .meta{display:flex;gap:5px;align-items:center;margin-top:5px;flex-wrap:wrap}
.pdv-cnt{display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:600;line-height:18px;padding:0 6px;border-radius:999px;color:var(--c);background:color-mix(in srgb,var(--c) 13%,var(--pdv-bg))}
.pdv-cnt.q{--c:var(--pdv-err);background:var(--pdv-bg);border:1px solid color-mix(in srgb,var(--c) 50%,transparent)}.pdv-cnt.a{--c:var(--pdv-fg2);background:var(--pdv-bg);border:1px solid var(--pdv-line)}.pdv-cnt.rv{--c:var(--pdv-warn);border:1px dashed var(--c)}.pdv-cnt.miss{--c:var(--pdv-err);border:1px dashed var(--c)}
.pdv-cnt.blk{--c:var(--pdv-err);background:var(--pdv-err);color:var(--pdv-bg)}
.pdv-mini{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--pdv-line);border-left:3px solid var(--k,var(--pdv-line));border-radius:5px;padding:0 6px;font-size:12px;line-height:20px;cursor:pointer;background:var(--pdv-bg);margin:0 4px 4px 0;max-width:100%}
.pdv-mini .pdv-id{color:var(--k,var(--pdv-fg3));font-weight:700}
.pdv-mini:hover{background:var(--pdv-hover)}
.pdv-mini.closed{opacity:.55}
.pdv-mini.closed .lbl{text-decoration:line-through}
/* ---------- 清单 ---------- */
.pdv-twrap{border:1px solid var(--pdv-line);border-radius:10px;overflow-x:auto;overflow-y:clip}
.pdv-table{width:100%;border-collapse:collapse}
.pdv-table th{text-align:left;font-weight:700;font-size:12px;color:var(--pdv-fg2);padding:8px 10px;border-bottom:1px solid var(--pdv-strong);position:sticky;top:-14px;background:var(--pdv-th);z-index:1;white-space:nowrap}
.pdv-table td{padding:8px 10px;border-bottom:1px solid var(--pdv-line2);vertical-align:top}
.pdv-table tr.row td:nth-child(3){min-width:180px}
.pdv-table tr.row{cursor:pointer}
.pdv-table tr.row:hover td{background:var(--pdv-hover)}
.pdv-table tr.row td.idc{border-left:3px solid var(--k,transparent);white-space:nowrap}
.pdv-table tr.row td.idc .pdv-id{color:var(--k);font-weight:700;font-size:12px}
.pdv-table tr.row .ttl{font-weight:600;color:var(--pdv-fg)}
.pdv-table tr.row.closed td{color:var(--pdv-fg3);background:color-mix(in srgb,var(--pdv-surface) 60%,var(--pdv-bg))}
.pdv-table tr.row.closed .ttl{text-decoration:line-through;color:var(--pdv-fg3);font-weight:500}
.pdv-table tr.grp td{background:var(--pdv-surface);font-weight:700;font-size:12.5px;cursor:pointer;color:var(--pdv-fg);padding:7px 10px;border-bottom:1px solid var(--pdv-line);border-top:1px solid var(--pdv-line)}
.pdv-table tr.grp td .n{margin-left:6px;font-weight:500;color:var(--pdv-fg3)}
.pdv-table tr.grp.done td{color:var(--pdv-ok)}
.pdv-flag{font-size:11px;color:var(--pdv-warn);white-space:nowrap;display:block;font-weight:600}
.pdv-flag.blk{color:var(--pdv-err)}
/* ---------- 卡片 ---------- */
.pdv-crumb{position:sticky;top:-12px;z-index:10;display:flex;align-items:center;gap:8px;margin:-12px -14px 10px;padding:7px 14px;background:color-mix(in srgb,var(--pdv-bg) 95%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--pdv-line);box-shadow:0 2px 6px rgba(15,23,42,.04);flex-wrap:wrap}
.pdv-chead{border:1px solid var(--pdv-line);border-left:4px solid var(--c,var(--pdv-line));border-radius:10px;padding:10px 14px;margin-bottom:10px;background:var(--pdv-bg);box-shadow:var(--pdv-shadow)}
.pdv-chead .top{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pdv-chead .t{font-size:16px;font-weight:700;margin:0 4px 0 2px;color:var(--pdv-fg)}
.pdv-chead .meta{display:flex;gap:6px;flex-wrap:wrap;font-size:11.5px;color:var(--pdv-fg2);margin-top:6px}
.pdv-chead .meta>span{padding:1px 8px;border-radius:999px;background:var(--pdv-surface);border:1px solid var(--pdv-line2)}
.pdv-chead .meta b{color:var(--pdv-fg);font-weight:600;margin-left:3px}
.pdv-chead .lead{margin-top:6px;color:var(--pdv-fg2);font-size:12.5px;line-height:1.6}
.pdv-chead .lead.clamped{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer}
.pdv-banner{margin-top:8px;border:1px solid color-mix(in srgb,var(--pdv-warn) 40%,transparent);border-left:3px solid var(--pdv-warn);padding:5px 10px;background:color-mix(in srgb,var(--pdv-warn) 7%,var(--pdv-bg));border-radius:6px;cursor:pointer;font-size:12px}
.pdv-cgrid-wrap{position:relative;padding-bottom:6px;border:1px solid var(--pdv-line);border-radius:10px;background:var(--pdv-bg)}
.pdv-cgrid{position:relative;display:grid;gap:0}
.pdv-cgrid .lh{position:sticky;left:0;z-index:3;font-size:12px;font-weight:700;color:var(--L);padding:10px;border-top:1px solid var(--pdv-line2);border-right:1px solid var(--pdv-line);border-left:3px solid var(--L);background:var(--pdv-surface)}
.pdv-cgrid .lh.top{border-top:0;background:var(--pdv-surface);border-left-color:transparent}
.L-steps{--L:var(--pdv-accent)}.L-adj{--L:var(--pdv-warn)}.L-qs{--L:var(--pdv-err)}.L-compat{--L:var(--pdv-fg2)}.L-related{--L:var(--pdv-fg3)}
.pdv-cgrid .sh{padding:9px 12px;border-bottom:1px solid var(--pdv-line);border-right:1px solid var(--pdv-line2);font-weight:700;font-size:12.5px;position:sticky;top:0;background:var(--pdv-surface);z-index:3;display:flex;gap:8px;align-items:center}
.pdv-cgrid .sh small{display:block;font-weight:400;color:var(--pdv-fg3);font-size:11px;margin-top:1px}
.pdv-cgrid .sh .no{flex:none;width:20px;height:20px;border-radius:50%;background:var(--pdv-accent);color:#fff;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.pdv-cgrid .sh.pre .no{background:transparent;border:1.5px dashed var(--pdv-fg3);color:var(--pdv-fg3)}
.pdv-cgrid .cell{padding:10px;border-top:1px solid var(--pdv-line2);border-right:1px solid var(--pdv-line2);min-width:0;background:var(--pdv-bg)}
.pdv-cgrid .cell.pre{background:color-mix(in srgb,var(--pdv-surface) 55%,var(--pdv-bg))}
.pdv-layer{display:grid;grid-auto-flow:row dense;gap:6px;padding:8px 4px;border-top:1px solid var(--pdv-line2);background:var(--pdv-bg)}
.pdv-node{border:1px solid var(--pdv-line2);border-radius:8px;background:var(--pdv-bg);padding:8px 10px;margin-bottom:8px;cursor:pointer;position:relative;box-shadow:0 1px 2px rgba(15,23,42,.04);border-left:3px solid var(--g,var(--pdv-ok));transition:border-color .12s,box-shadow .12s}
.pdv-node:last-child{margin-bottom:0}
.pdv-node:hover{border-color:var(--pdv-strong);border-left-color:var(--g,var(--pdv-ok));box-shadow:0 2px 6px rgba(15,23,42,.08)}
.pdv-node .hd{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}
.pdv-node .hd b{font-weight:600;color:var(--pdv-fg);font-size:12.5px}
.pdv-node .d{color:var(--pdv-fg2);font-size:12px;line-height:1.55;margin-top:4px}
.pdv-node .rules{margin-top:7px;padding-top:6px;border-top:1px dashed var(--pdv-line2);display:flex;flex-wrap:wrap;gap:4px}
.pdv-node.pre{border-style:dashed;border-left:2px dashed var(--pdv-fg3);box-shadow:none;background:var(--pdv-bg)}
.pdv-node.pre .hd b{font-weight:500}
.tag-keep{--g:var(--pdv-ok)}.tag-adjust{--g:var(--pdv-warn)}.tag-gap,.tag-need{--g:var(--pdv-err)}
.pdv-tagp{font-size:10.5px;font-weight:600;border-radius:4px;padding:0 5px;line-height:17px;color:var(--g);background:color-mix(in srgb,var(--g) 12%,var(--pdv-bg))}
.pdv-rule{display:inline-flex;align-items:center;gap:4px;border-radius:4px;padding:0 6px;font-size:11px;line-height:19px;cursor:pointer;color:var(--pdv-violet);background:color-mix(in srgb,var(--pdv-violet) 7%,var(--pdv-bg));border:1px solid color-mix(in srgb,var(--pdv-violet) 24%,transparent)}
.pdv-rule:hover{background:color-mix(in srgb,var(--pdv-violet) 14%,var(--pdv-bg))}
.pdv-rule .pdv-id{color:var(--pdv-violet);font-weight:700}
.pdv-span{border:1px solid var(--pdv-line2);border-left:3px solid var(--c,var(--pdv-line));border-radius:7px;background:color-mix(in srgb,var(--c,var(--pdv-surface)) 5%,var(--pdv-bg));padding:6px 10px;cursor:pointer;margin:0 6px;min-width:0;transition:background .12s}
.pdv-span:hover{background:color-mix(in srgb,var(--c,var(--pdv-fg3)) 11%,var(--pdv-bg))}
.pdv-span .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pdv-span .ends{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--pdv-fg3);margin-top:3px}
.pdv-span.closed{opacity:.55}
.pdv-span.closed .tt{text-decoration:line-through}
.pdv-span .tt{font-weight:600;font-size:12.5px;flex:1;min-width:120px}
.pdv-lines{position:absolute;left:0;top:0;pointer-events:none;z-index:2;overflow:visible}
.pdv-cgrid .sh.corner{left:0;z-index:4}
.pdv-lines path.halo{fill:none;stroke:var(--pdv-bg);stroke-width:4.5;opacity:.85}
.pdv-lines path.main{fill:none;stroke:var(--pdv-accent);stroke-width:1.8;opacity:.9}
.pdv-lines circle{fill:var(--pdv-accent)}
/* 精简关系流程图（带真实 SVG 连线，去文字墙） */
.pdv-cgrid-wrap.is-canvas{max-height:none;min-height:0;overflow:visible;border:0;background:transparent;padding:0}
.pdv-rflow{position:relative;border:1px solid var(--pdv-line);border-radius:12px;background:var(--pdv-bg);padding:14px;display:flex;flex-direction:column;gap:14px;box-shadow:0 1px 3px rgba(15,23,42,.04);overflow-x:auto}
.pdv-rflow-stages{display:flex;align-items:stretch;gap:0;min-width:0;position:relative;z-index:1}
.pdv-rflow-col{flex:1 1 220px;min-width:190px;border:1px solid var(--pdv-line2);border-radius:10px;background:color-mix(in srgb,var(--pdv-surface) 60%,var(--pdv-bg));display:flex;flex-direction:column;overflow:hidden}
.pdv-rflow-col.pre{flex:0.8 1 180px;border-style:dashed;background:color-mix(in srgb,var(--pdv-surface) 45%,var(--pdv-bg))}
.pdv-rflow-col .sh{position:static;border:0;border-bottom:1px solid var(--pdv-line2);padding:8px 11px;background:var(--pdv-surface);display:flex;align-items:center;gap:7px;font-weight:700;font-size:12.5px}
.pdv-rflow-col .sh .st-ttl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pdv-rflow-body{padding:9px;display:flex;flex-direction:column;gap:7px;flex:1}
.pdv-rflow-body .pdv-node{margin-bottom:0;padding:7px 9px}
.pdv-rflow-body .pdv-node .d{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;font-size:11.5px;color:var(--pdv-fg3);margin-top:3px}
.pdv-rflow-body .pdv-node.pre .hd b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12px}
.pdv-rflow-sep{flex:none;width:26px;display:flex;align-items:center;justify-content:center;color:var(--pdv-accent);font-size:15px;font-weight:700;opacity:.65}
.pdv-rflow-lanes{display:flex;flex-direction:column;gap:8px;position:relative;z-index:1;padding-top:10px;border-top:1px dashed var(--pdv-line)}
.pdv-rflow-row{display:flex;align-items:flex-start;gap:10px;flex-wrap:wrap}
.pdv-rflow-rlbl{flex:none;width:82px;font-size:11.5px;font-weight:700;color:var(--L,var(--pdv-fg2));padding-top:5px;display:flex;align-items:center;gap:4px}
.pdv-rflow-rlbl .n{font-weight:500;color:var(--pdv-fg3)}
.pdv-rflow-items{flex:1;min-width:220px;display:flex;flex-wrap:wrap;gap:6px}
.pdv-rflow-items .pdv-span{margin:0;padding:5px 9px;max-width:360px}
.pdv-rflow-items .pdv-span .tt{font-size:12px;min-width:0;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
/* 交互式思维脑图（新大逻辑 + 变更影响雷达） */
.pdv-mm-wrap{display:flex;flex-direction:column;gap:10px}
.pdv-mm-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border-radius:8px;border:1px solid var(--pdv-line2);background:var(--pdv-surface);font-size:12px}
.pdv-mm-summary{padding:8px 12px;border-radius:9px;border:1px solid color-mix(in srgb,var(--pdv-ok) 32%,var(--pdv-line));border-left:4px solid var(--pdv-ok);background:color-mix(in srgb,var(--pdv-ok) 5%,var(--pdv-bg));font-size:12.5px;color:var(--pdv-fg);display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pdv-mm-summary .tag{font-size:11px;font-weight:700;color:var(--pdv-ok);white-space:nowrap}
.pdv-mm-scroll{overflow-x:auto;border:1px solid var(--pdv-line);border-radius:12px;background:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--pdv-line2) 70%,transparent) 1px,transparent 0) 0 0 / 18px 18px,var(--pdv-bg);padding:18px 20px}
.pdv-mm-canvas{position:relative;display:inline-flex;align-items:center;width:max-content}
.pdv-mm-svg{position:absolute;left:0;top:0;pointer-events:none;z-index:0;overflow:visible}
.pdv-mm-svg path{fill:none;stroke-width:1.8;opacity:.65;transition:opacity .15s,stroke-width .15s}
.pdv-mm-svg path.is-on{stroke-width:2.7;opacity:1}
.pdv-mm-svg path.is-dim{opacity:.14}
.pdv-mm-branch{display:flex;align-items:center;position:relative;z-index:1;flex:none}
.pdv-mm-children{display:flex;flex-direction:column;gap:8px;margin-left:34px;flex:none}
.pdv-mm-node{flex:none;display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:9px;border:1.5px solid color-mix(in srgb,var(--mc,var(--pdv-line)) 45%,var(--pdv-line));border-left:4px solid var(--mc,var(--pdv-accent));background:var(--pdv-bg);box-shadow:0 1px 3px rgba(15,23,42,.06);cursor:pointer;min-width:124px;max-width:280px;transition:transform .1s,box-shadow .12s,opacity .15s,border-color .12s;user-select:none}
.pdv-mm-node:hover{border-color:var(--mc,var(--pdv-accent));box-shadow:0 3px 10px rgba(15,23,42,.1);transform:translateY(-1px)}
.pdv-mm-node.root{padding:10px 14px;border-width:2px;border-left-width:5px;border-radius:11px;background:color-mix(in srgb,var(--mc,var(--pdv-accent)) 8%,var(--pdv-bg));min-width:170px;max-width:230px;flex-direction:column;align-items:flex-start;gap:4px}
.pdv-mm-node.root .lbl{font-size:13.5px;font-weight:700;line-height:1.35}
.pdv-mm-node.wing{padding:7px 12px;font-weight:700;min-width:128px;background:color-mix(in srgb,var(--mc,var(--pdv-accent)) 9%,var(--pdv-bg))}
.pdv-mm-node.leaf{padding:5px 9px;border-left-width:3px;font-size:12px}
.pdv-mm-node.is-dim{opacity:.25}
.pdv-mm-node.is-on{border-color:var(--mc,var(--pdv-accent));box-shadow:0 0 0 2px color-mix(in srgb,var(--mc,var(--pdv-accent)) 35%,transparent)}
.pdv-mm-node .tag{flex:none;font-size:11px;font-weight:700;padding:0 5px;line-height:17px;border-radius:4px;color:var(--mc,var(--pdv-accent));background:color-mix(in srgb,var(--mc,var(--pdv-accent)) 14%,var(--pdv-bg))}
.pdv-mm-node .lbl{font-size:12.5px;font-weight:600;color:var(--pdv-fg);line-height:1.4;word-break:break-word}
.pdv-mm-node .sub{font-size:11px;color:var(--pdv-fg3);font-weight:400}
.pdv-mm-node .fold{flex:none;margin-left:2px;min-width:18px;height:18px;padding:0 4px;border-radius:999px;border:1px solid var(--pdv-line);background:var(--pdv-surface);color:var(--pdv-fg2);font-size:10.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.pdv-mm-node .fold:hover{border-color:var(--mc,var(--pdv-accent));color:var(--mc,var(--pdv-accent))}
.pdv-mm-t-accent{--mc:var(--pdv-accent)}.pdv-mm-t-ok{--mc:var(--pdv-ok)}.pdv-mm-t-warn{--mc:var(--pdv-warn)}.pdv-mm-t-err{--mc:var(--pdv-err)}.pdv-mm-t-violet{--mc:var(--pdv-violet)}.pdv-mm-t-idle{--mc:var(--pdv-fg2)}
.pdv-mm-foot{display:flex;flex-direction:column;gap:6px}
.pdv-mm-foot .pdv-fold{margin:0}
.pdv-mm-verify{padding:6px 10px;border-radius:8px;background:var(--pdv-surface);border:1px dashed var(--pdv-line);font-size:12px;color:var(--pdv-fg2)}
.pdv-mm-vlist{margin:4px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:2px;line-height:1.55}
.pdv-rel-list{display:flex;flex-wrap:wrap;gap:6px}
.pdv-rel-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border-radius:8px;border:1px solid var(--pdv-line2);border-left:3px solid var(--c,var(--pdv-accent));background:var(--pdv-surface);cursor:pointer;font-size:12px;color:var(--pdv-fg);max-width:100%;transition:border-color .12s,background .12s}
.pdv-rel-chip:hover{border-color:var(--pdv-accent);background:var(--pdv-bg)}
.pdv-rel-chip.is-done{border-left-color:var(--pdv-ok);background:color-mix(in srgb,var(--pdv-ok) 7%,var(--pdv-bg))}
.pdv-rel-chip .pdv-id{color:var(--pdv-accent);font-weight:700;flex:none}
.pdv-rel-chip.is-done .pdv-id{color:var(--pdv-ok)}
.pdv-rel-chip .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pdv-rel-chip .okm{color:var(--pdv-ok);font-weight:700;flex:none}
.pdv-simple{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:12px;align-items:start}
@media (max-width:860px){.pdv-simple{grid-template-columns:minmax(0,1fr)}}
.pdv-simple.sub{grid-template-columns:repeat(auto-fit,minmax(290px,1fr))}
.pdv-box{border:1px solid var(--pdv-line2);border-top:3px solid var(--c,var(--pdv-line));border-radius:10px;padding:11px 13px;background:var(--pdv-bg);box-shadow:0 1px 2px rgba(15,23,42,.03)}
.pdv-box.empty-box{opacity:.62;background:var(--pdv-surface)}
.pdv-box h4{margin:0 0 8px;font-size:12px;color:var(--c,var(--pdv-fg2));font-weight:700;display:flex;align-items:center;gap:6px}
.pdv-box h4 .cnt{font-size:11px;font-weight:600;padding:0 6px;border-radius:999px;background:color-mix(in srgb,var(--c,var(--pdv-fg3)) 12%,var(--pdv-bg));color:var(--c,var(--pdv-fg2))}
.pdv-box h4 .extra{margin-left:auto}
.pdv-box p{margin:0;white-space:pre-wrap;font-size:12.5px;line-height:1.68;color:var(--pdv-fg)}
.pdv-sitem{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 8px;border-radius:7px;border:1px solid var(--pdv-line2);border-left:3px solid var(--c,var(--pdv-line));background:color-mix(in srgb,var(--c,var(--pdv-surface)) 5%,var(--pdv-bg));cursor:pointer;margin-bottom:6px;font-size:12px}
.pdv-sitem:last-child{margin-bottom:0}
.pdv-sitem:hover{background:color-mix(in srgb,var(--c,var(--pdv-fg3)) 11%,var(--pdv-bg))}
.pdv-sitem.closed{opacity:.55}
.pdv-sitem.closed .sttl{text-decoration:line-through}
.pdv-sitem .pdv-id{font-weight:700;color:var(--c,var(--pdv-fg2));flex:none}
.pdv-sitem .sttl{flex:1;min-width:120px;font-weight:600;color:var(--pdv-fg);line-height:1.4}
.pdv-layer-files{display:flex;flex-direction:column;gap:6px}
.pdv-layer-file-grp{display:flex;align-items:flex-start;gap:8px;flex-wrap:wrap}
.pdv-layer-tag{flex:none;min-width:68px;text-align:center;font-size:10.5px;font-weight:700;padding:2px 6px;border-radius:5px;background:var(--pdv-surface);border:1px solid var(--pdv-line2);color:var(--pdv-fg2);margin-top:2px}
.pdv-layer-pills{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:4px}
.pdv-code-tok{font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:11.5px;padding:0 4px;border-radius:4px;background:color-mix(in srgb,var(--pdv-accent) 9%,var(--pdv-surface));color:var(--pdv-fg)}
.pdv-impl-trace{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
.pdv-impl-trace li{display:flex;align-items:baseline;gap:8px;font-size:12px;line-height:1.5;color:var(--pdv-fg2);padding-left:10px;border-left:2px solid var(--pdv-ok)}
.pdv-impl-trace .dt{flex:none;font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:11px;color:var(--pdv-fg3)}
.pdv-impl-trace .op{flex:none;font-size:11px;font-weight:600;color:var(--pdv-ok)}
/* ---------- 轻量缩放平移画布 ---------- */
.pdv-zc-backdrop{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:59;backdrop-filter:blur(2px)}
.pdv-zc{position:relative;border:1px solid var(--pdv-line);border-radius:12px;background:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--pdv-line2) 75%,transparent) 1px,transparent 0) 0 0 / 18px 18px,var(--pdv-bg);overflow:hidden;display:flex;flex-direction:column}
.pdv-zc.is-full{position:fixed;inset:14px;z-index:60;border-radius:14px;box-shadow:0 18px 48px rgba(15,23,42,.32);height:auto!important;min-height:0!important;max-height:none!important}
.pdv-zc-bar{position:absolute;top:8px;right:10px;z-index:6;display:inline-flex;align-items:center;gap:3px;padding:3px 5px;border-radius:8px;border:1px solid var(--pdv-line);background:color-mix(in srgb,var(--pdv-bg) 90%,transparent);backdrop-filter:blur(6px);box-shadow:0 2px 8px rgba(15,23,42,.08);font-size:11.5px}
.pdv-zc-bar button{border:0;background:transparent;padding:2px 6px;border-radius:5px;color:var(--pdv-fg2);font-weight:600;line-height:18px;white-space:nowrap}
.pdv-zc-bar button:hover{background:var(--pdv-hover);color:var(--pdv-fg)}
.pdv-zc-bar .pct{min-width:44px;text-align:center;font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:11px;color:var(--pdv-fg)}
.pdv-zc-bar .sep{width:1px;height:14px;background:var(--pdv-line2);margin:0 2px}
.pdv-zc-hint{position:absolute;left:10px;bottom:8px;z-index:5;font-size:11px;color:var(--pdv-fg3);padding:2px 7px;border-radius:6px;background:color-mix(in srgb,var(--pdv-bg) 82%,transparent);pointer-events:none}
.pdv-zc-vp{flex:1;position:relative;overflow:hidden;cursor:grab;min-height:inherit;touch-action:none}
.pdv-zc-vp.panning{cursor:grabbing}
.pdv-zc-stage{display:inline-block;width:max-content}
.pdv-zc-zoom{display:inline-block;width:max-content;padding:36px 24px 28px}
.pdv-zc .pdv-rflow{width:max-content;min-width:720px;border:0;box-shadow:none;background:transparent;overflow:visible;padding:6px}
.pdv-zc .pdv-map{min-width:780px}
/* ---------- 全貌 ---------- */
.pdv-sec{margin-bottom:16px;border:1px solid var(--pdv-line2);border-radius:12px;padding:14px 16px;background:var(--pdv-bg);box-shadow:0 1px 2px rgba(15,23,42,.03)}
.pdv-sec>h3{font-size:14px;margin:0 0 12px;color:var(--pdv-fg);font-weight:700;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pdv-sec>h3:before{content:"";width:4px;height:14px;border-radius:2px;background:var(--pdv-accent)}
.pdv-sec>h3 .sub{font-size:12px;font-weight:400;color:var(--pdv-fg3)}
.pdv-life{display:flex;align-items:stretch;overflow-x:auto;padding:4px 2px 10px;gap:0}
.pdv-state{flex:none;width:230px;border:1px solid var(--pdv-line);border-top:3px solid var(--c,var(--pdv-accent));border-radius:10px;padding:10px 12px;background:var(--pdv-bg);box-shadow:0 1px 3px rgba(15,23,42,.04);display:flex;flex-direction:column}
.pdv-state .shd{display:flex;align-items:center;gap:7px;margin-bottom:4px}
.pdv-state .sno{flex:none;width:20px;height:20px;border-radius:6px;background:color-mix(in srgb,var(--pdv-accent) 12%,var(--pdv-bg));color:var(--pdv-accent);font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace)}
.pdv-state h5{margin:0;font-size:13.5px;font-weight:700;color:var(--pdv-fg);line-height:1.3}
.pdv-state small{display:block;color:var(--pdv-fg3);font-size:11.5px;line-height:1.45;margin-bottom:8px;padding-bottom:8px;border-bottom:1px dashed var(--pdv-line2)}
.pdv-state-list{display:flex;flex-direction:column;gap:4px}
.pdv-state-item{display:flex;align-items:flex-start;gap:6px;padding:4px 6px;border-radius:6px;background:var(--pdv-surface);border:1px solid transparent;cursor:pointer;font-size:12px;line-height:1.35;transition:border-color .12s,background .12s}
.pdv-state-item:hover{border-color:var(--pdv-line);background:var(--pdv-bg)}
.pdv-state-item.is-done{background:color-mix(in srgb,var(--pdv-ok) 8%,var(--pdv-bg));border-color:color-mix(in srgb,var(--pdv-ok) 25%,transparent)}
.pdv-state-item .pdv-id{color:var(--pdv-accent);font-weight:700;flex:none}
.pdv-state-item.is-done .pdv-id{color:var(--pdv-ok)}
.pdv-state-item .nm{flex:1;min-width:0;color:var(--pdv-fg)}
.pdv-state-item .okm{color:var(--pdv-ok);font-weight:700;flex:none}
.pdv-gap{flex:none;width:88px;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:0 6px;gap:6px}
.pdv-gap .gtag{font-size:11px;color:var(--pdv-fg2);text-align:center;line-height:1.35;background:var(--pdv-surface);border:1px solid var(--pdv-line2);border-radius:6px;padding:3px 6px;max-width:100%;word-break:break-word}
.pdv-gap .gtag.back{color:var(--pdv-warn);border-color:color-mix(in srgb,var(--pdv-warn) 35%,transparent);background:color-mix(in srgb,var(--pdv-warn) 7%,var(--pdv-bg))}
.pdv-gap .arr{width:100%;border-top:2px solid var(--pdv-accent);position:relative;opacity:.75}
.pdv-gap .arr:after{content:"";position:absolute;right:-1px;top:-5px;border:4px solid transparent;border-left:7px solid var(--pdv-accent)}
.pdv-gap .arr.back{border-top-style:dashed;border-top-color:var(--pdv-warn)}
.pdv-gap .arr.back:after{right:auto;left:-1px;border-left:4px solid transparent;border-right:7px solid var(--pdv-warn)}
.pdv-life-meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin-top:10px}
.pdv-life-pill{border:1px solid var(--pdv-line2);border-radius:8px;padding:8px 10px;background:var(--pdv-surface);font-size:12px}
.pdv-life-pill .lh{font-size:11.5px;font-weight:700;color:var(--pdv-fg2);margin-bottom:5px}
.pdv-txt{font-size:12px;color:var(--pdv-fg2);margin-bottom:4px}
.pdv-chain-card{border:1px solid var(--pdv-line2);border-radius:10px;padding:10px 12px;margin-bottom:10px;background:color-mix(in srgb,var(--pdv-surface) 50%,var(--pdv-bg))}
.pdv-chain-card:last-child{margin-bottom:0}
.pdv-chain-card .chd{display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;font-weight:700;color:var(--pdv-fg)}
.pdv-chain-card .chd .cnt{font-size:11px;font-weight:500;color:var(--pdv-fg3);padding:0 6px;border-radius:999px;background:var(--pdv-bg);border:1px solid var(--pdv-line2)}
.pdv-chain-steps{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
.pdv-chain-step{position:relative;border:1px solid var(--pdv-line2);border-radius:8px;padding:7px 9px;background:var(--pdv-bg);display:flex;flex-direction:column;gap:4px;cursor:pointer;transition:border-color .12s}
.pdv-chain-step:hover{border-color:var(--pdv-accent)}
.pdv-chain-step .top{display:flex;align-items:center;gap:6px}
.pdv-chain-step .idx{width:18px;height:18px;border-radius:50%;background:var(--pdv-surface);color:var(--pdv-fg2);font-size:10.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex:none}
.pdv-chain-step .desc{font-size:12px;line-height:1.45;color:var(--pdv-fg2)}
.pdv-map-legend{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:8px;font-size:11.5px;color:var(--pdv-fg2)}
.pdv-map-legend span{display:inline-flex;align-items:center;gap:5px}
.pdv-map-legend i{width:12px;height:8px;border-radius:3px;display:inline-block;border:1.5px solid var(--pdv-line);background:var(--pdv-bg)}
.pdv-map-wrap{overflow:hidden;border:1px solid var(--pdv-line2);border-radius:10px;background:color-mix(in srgb,var(--pdv-surface) 60%,var(--pdv-bg));padding:0}
.pdv-map{width:100%;min-width:720px;height:auto;display:block}
.pdv-map .n rect.box{fill:var(--pdv-bg);stroke:var(--pdv-line);stroke-width:1.4;filter:drop-shadow(0 1px 2px rgba(15,23,42,.06))}
.pdv-map .n.own rect.box{fill:color-mix(in srgb,var(--pdv-accent) 9%,var(--pdv-bg));stroke:var(--pdv-accent);stroke-width:1.8}
.pdv-map .n text.title{fill:var(--pdv-fg);font-size:12.5px;font-weight:700}
.pdv-map .n text.sub{fill:var(--pdv-fg3);font-size:10.5px;font-weight:400}
.pdv-map .n{cursor:pointer}
.pdv-map .e line{stroke:var(--pdv-fg3);stroke-width:1.35;opacity:.75}
.pdv-map .e.rel line{stroke:var(--pdv-accent);stroke-width:2.1;opacity:1}
.pdv-map .e rect.elbl{fill:var(--pdv-bg);stroke:var(--pdv-line2);stroke-width:1}
.pdv-map .e text{fill:var(--pdv-fg2);font-size:10.5px;font-weight:500}
.pdv-map .need-change rect.box{stroke:var(--pdv-warn);stroke-width:1.8;fill:color-mix(in srgb,var(--pdv-warn) 7%,var(--pdv-bg))}
.pdv-map .need-new rect.box{stroke:var(--pdv-accent);stroke-width:1.8;stroke-dasharray:4 2;fill:color-mix(in srgb,var(--pdv-accent) 6%,var(--pdv-bg))}
.pdv-map .need-confirm rect.box,.pdv-map .need-pending rect.box{stroke:var(--pdv-violet);stroke-dasharray:4 3;stroke-width:1.6}
.pdv-map g.dim{opacity:.18}
.pdv-map g.rel rect.box{stroke-width:2.6}
/* ---------- 抽屉 ---------- */
.pdv-dh{position:sticky;top:-12px;z-index:2;display:flex;align-items:flex-start;gap:6px;margin:-12px -14px 10px;padding:12px 14px 10px;border-bottom:1px solid var(--pdv-line);background:var(--pdv-bg);border-top:4px solid var(--k,var(--pdv-line))}
.pdv-dh .t{font-weight:700;font-size:15px;flex:1;line-height:1.4}
.pdv-dh .t .pdv-id{color:var(--k);font-size:13px;margin-right:4px}
.pdv-kv{margin:0 0 10px}
.pdv-kv dt{font-size:11.5px;color:var(--pdv-fg3);margin-top:12px;font-weight:600;letter-spacing:.02em}
.pdv-kv dd{margin:3px 0 0;white-space:pre-wrap;word-break:break-word}
.pdv-code{font-family:var(--dsw-font-mono,ui-monospace,Consolas,monospace);font-size:12px;color:var(--pdv-fg2);word-break:break-all;white-space:pre-wrap}
.pdv-actions{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.pdv-opbox{border:1px solid var(--pdv-line);border-radius:8px;padding:8px 10px;margin-bottom:6px;background:var(--pdv-surface)}
.pdv-opbox .pdv-actions{margin:8px 0 4px}
.pdv-review{border:1px solid var(--pdv-warn);border-radius:8px;padding:8px 10px;margin:8px 0;background:color-mix(in srgb,var(--pdv-warn) 9%,var(--pdv-bg))}
.pdv-hist{list-style:none;margin:0;padding:0;font-size:12px}
.pdv-hist li{border-left:2px solid var(--pdv-line);padding:0 0 8px 10px;color:var(--pdv-fg2)}
.pdv-hist li b{color:var(--pdv-fg);font-weight:600}
.pdv-toast{position:absolute;right:16px;bottom:16px;max-height:30vh;overflow:auto;z-index:70;background:var(--dsw-alias-toast-bg,#333);color:var(--dsw-alias-toast-label,#fff);border-radius:8px;padding:8px 12px;max-width:440px;box-shadow:0 4px 16px rgba(0,0,0,.15);font-size:12px;white-space:pre-wrap}
.pdv-toast.err{background:var(--pdv-err);color:#fff}
/* ---------- 设置页 ---------- */
.pdvs{color:var(--pdv-fg);font-size:13px;padding:4px 2px 24px;background:transparent;display:block;height:auto}
.pdvs h2{font-size:16px;margin:0 0 4px}
.pdvs h3{font-size:13px;margin:18px 0 8px}
.pdvs .desc{color:var(--pdv-fg2);margin:0 0 8px}
.pdvs .card{border:1px solid var(--dsw-alias-settings-card-stroke,var(--pdv-line));background:var(--dsw-alias-settings-card-fill,var(--pdv-surface));border-radius:10px;padding:10px 12px;margin-bottom:8px}
.pdvs .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pdvs .kv{display:grid;grid-template-columns:90px minmax(0,1fr);gap:2px 8px;font-size:12px;margin-top:6px}
.pdvs .kv span:nth-child(odd){color:var(--pdv-fg3)}
.pdvs .field{display:flex;flex-direction:column;gap:3px;margin-bottom:8px;font-size:12px;color:var(--pdv-fg2)}
.pdvs .field .pdv-input{width:100%}
.pdvs .opt{display:flex;align-items:flex-start;gap:12px;padding:8px 0;border-bottom:1px solid var(--pdv-line2)}
.pdvs .opt:last-child{border-bottom:0}
.pdvs .opt .tx{flex:1}
.pdvs .opt .tx small{display:block;color:var(--pdv-fg3)}
.pdv-switch{width:34px;height:20px;border-radius:10px;border:0;background:var(--pdv-strong);position:relative;flex:none;padding:0}
.pdv-switch[aria-checked="true"]{background:var(--pdv-ink)}
.pdv-switch:after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-switch-thumb,#fff);transition:left .15s}
.pdv-switch[aria-checked="true"]:after{left:16px}
.pdvs .msg{font-size:12px;margin-top:6px;color:var(--pdv-fg2)}
.pdvs .msg.err{color:var(--pdv-err)}
/* ---------- 智能抽屉模式与响应式覆盖（置底保证层叠优先级不被基础规则覆盖） ---------- */
/* 浮层/底部抽屉采用非模态无遮罩设计：不灰暗主画布、不拦截双击与连续切换节点 */
.pdv-backdrop{display:none!important}
.pdv.drawer-float .pdv-drawer{position:absolute;top:0;right:0;bottom:0;width:min(410px,88%);z-index:64;box-shadow:-10px 0 28px rgba(15,23,42,.2)}
.pdv.drawer-bottom .pdv-drawer{position:absolute;left:0;right:0;bottom:0;top:auto;width:100%;height:min(62vh,460px);z-index:64;border-left:0;border-top:1px solid var(--pdv-strong);border-radius:14px 14px 0 0;box-shadow:0 -10px 28px rgba(15,23,42,.2)}
.pdv.drawer-bottom .pdv-dh{border-radius:14px 14px 0 0}
/* 关系卡片横向锁定画布（非全屏固定 100% 清晰比例，仅横向拖拽/滚动） */
.pdv-zc.is-horiz:not(.is-full){min-height:0!important}
.pdv-zc.is-horiz:not(.is-full) .pdv-zc-vp{overflow-x:auto;overflow-y:visible;touch-action:pan-x}
.pdv-zc.is-horiz:not(.is-full) .pdv-zc-zoom{padding:14px 14px 32px}
.pdv-zc.is-horiz:not(.is-full) .pdv-rflow{min-width:0}
@media (max-width:1380px){
  .pdv-head .pdv-sub-meta{display:none}
}
@media (max-width:1220px){
  .pdv:not(.drawer-dock):not(.drawer-bottom) .pdv-drawer{position:absolute;top:0;right:0;bottom:0;width:min(410px,88%);z-index:64;box-shadow:-10px 0 28px rgba(15,23,42,.2)}
}
@media (max-width:1120px){
  .pdv-matrix td.rowh{min-width:102px;max-width:122px;padding:7px 8px}
  .pdv-matrix td.rowh small{display:none}
  .pdv-matrix td{min-width:146px;padding:6px}
  .pdv-bar .pdv-input.search{width:168px}
}
@media (max-width:940px){
  .pdv-head{padding:2px 8px;gap:2px 6px}
  .pdv-title-text{max-width:135px;font-size:13.5px}
  .pdv-pick.compact{max-width:145px}
  .pdv-pick.compact select{max-width:132px;font-size:13.5px}
  .pdv-tab{padding:5px 6px;font-size:12px}
  .pdv-tab .n{margin-left:3px;padding:0 4px}
  .pdv-head-actions .pdv-btn{padding:2px 6px;font-size:11.5px}
}
@media (max-width:860px){
  .pdv-head .pdv-sub{display:none}
  .pdv-main{padding:10px 10px 14px}
  .pdv-crumb,.pdv-sticky-bar{top:-10px;margin:-10px -10px 10px;padding:7px 10px}
  .pdv-kpis.big{gap:8px;margin-bottom:12px}
  .pdv-kpis.big .pdv-kpi{min-width:96px;padding:8px 10px;flex:1 1 calc(33% - 8px)}
  .pdv-kpis.big .pdv-kpi .v{font-size:22px}
  .pdv-table th:nth-child(2),.pdv-table td:nth-child(2),.pdv-table th:nth-child(8),.pdv-table td:nth-child(8){display:none}
  .pdv-table th,.pdv-table td{padding:6px 7px}
  .pdv-simple{grid-template-columns:minmax(0,1fr)}
  .pdv-doc-layout{grid-template-columns:minmax(0,1fr)}
  .pdv-doc-toc{position:static;max-height:170px}
}
@media (max-width:680px){
  .pdv:not(.drawer-dock):not(.drawer-float) .pdv-drawer{position:absolute;left:0;right:0;bottom:0;top:auto;width:100%;height:min(62vh,460px);z-index:64;border-left:0;border-top:1px solid var(--pdv-strong);border-radius:14px 14px 0 0;box-shadow:0 -10px 28px rgba(15,23,42,.2)}
  .pdv:not(.drawer-dock):not(.drawer-float) .pdv-dh{border-radius:14px 14px 0 0}
}
/* 节点旁紧凑气泡卡（探索类视图单击就地弹出：鼠标零移动、不遮挡整图连线、可一键开完整侧栏） */
.pdv .pdv-drawer.is-popover{position:fixed!important;width:min(360px,calc(100vw - 20px))!important;height:auto!important;max-height:268px!important;z-index:66;padding:10px 12px;border:1px solid var(--pdv-strong);border-left:4px solid var(--k,var(--pdv-accent));border-radius:10px;background:color-mix(in srgb,var(--pdv-bg) 97%,transparent);backdrop-filter:blur(10px);box-shadow:0 10px 30px rgba(15,23,42,.2);overflow:hidden;display:flex;flex-direction:column;gap:6px}
.pdv-pop-hd{display:flex;align-items:flex-start;gap:6px;min-width:0}
.pdv-pop-title{flex:1;min-width:0}
.pdv-pop-title .t{font-weight:700;font-size:13px;line-height:1.35;color:var(--pdv-fg);word-break:break-word}
.pdv-pop-title .t .pdv-id{color:var(--k,var(--pdv-accent));margin-right:4px}
.pdv-pop-badges{display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-top:3px}
.pdv-pop-acts{display:inline-flex;align-items:center;gap:3px;flex:none}
.pdv-pop-acts .pdv-btn{padding:1px 7px;font-size:11.5px;line-height:20px}
.pdv-pop-desc{font-size:12px;line-height:1.55;color:var(--pdv-fg2);overflow:auto;max-height:105px;white-space:pre-wrap;word-break:break-word}
.pdv-pop-foot{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding-top:4px;border-top:1px dashed var(--pdv-line2)}
.pdv-pop-foot .pdv-file-pill{width:auto;margin:0;max-width:100%;padding:2px 7px}
.pdv-pop-foot .pdv-btn{padding:2px 8px;font-size:11.5px}
`
    function Style() { return h('style', null, CSS) }

    // ------------------------------------------------------------ 工具
    const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] !== undefined ? vars[k] : ''))
    const cx = (...xs) => xs.filter(Boolean).join(' ')
    const arr = v => (Array.isArray(v) ? v : [])
    const oid = o => (o && typeof o === 'object' ? o.id : o)
    const oname = o => (o && typeof o === 'object' ? (o.name ?? o.id) : o)
    const osub = o => (o && typeof o === 'object' ? o.sub : undefined)
    const shortDate = iso => (iso ? String(iso).slice(5, 10) : '')
    const parseViewBranches = meta => {
      const out = []
      const push = v => {
        for (const part of String(v ?? '').split(/[,，;\r\n]+/)) {
          const s = part.trim()
          if (s && !out.includes(s)) out.push(s)
        }
      }
      push(meta?.branch)
      if (Array.isArray(meta?.branches)) meta.branches.forEach(push)
      return out
    }
    const anchorOf = ev => {
      const r = ev?.currentTarget?.getBoundingClientRect?.()
      if (r && (r.width || r.height)) {
        const cx = r.width > 360 && ev?.clientX ? ev.clientX : r.left + r.width / 2
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, cx, cy: ev?.clientY || (r.top + r.height / 2) }
      }
      if (ev?.clientX || ev?.clientY) {
        return { left: ev.clientX, right: ev.clientX, top: ev.clientY, bottom: ev.clientY, cx: ev.clientX, cy: ev.clientY }
      }
      return null
    }
    const CLOSED = { issue: ['resolved', 'wontfix', 'superseded'], adjustment: ['done', 'verified', 'dropped', 'superseded'] }

    function makeApi(rpc) {
      return async function call(endpoint, payload) {
        const result = await rpc.call('/api', 'prd-view.' + endpoint, payload ?? {})
        if (!result || !result.ok) throw new Error(result?.error?.message ?? 'request failed')
        return result.value
      }
    }

    /** 统一索引：编号 → { kind, item }，以及关联图。 */
    function buildIndex(payload) {
      if (!payload) return null
      const { data, derived } = payload
      const byId = new Map()
      const add = (kind, list) => { for (const it of arr(list)) byId.set(it.id, { kind, item: it }) }
      add('feature', data.features); add('issue', data.issues); add('adjustment', data.adjustments)
      add('rule', data.rules); add('module', data.modules); add('object', data.objects)
      const rel = new Map()
      const link = (a, b) => {
        if (!a || !b || a === b) return
        if (!rel.has(a)) rel.set(a, new Set()); if (!rel.has(b)) rel.set(b, new Set())
        rel.get(a).add(b); rel.get(b).add(a)
      }
      for (const q of arr(data.issues)) for (const f of arr(q.features)) link(q.id, f)
      for (const a of arr(data.adjustments)) { for (const f of arr(a.features)) link(a.id, f); for (const q of arr(a.blocked)) link(a.id, q) }
      for (const m of arr(data.modules)) { for (const f of arr(m.features)) link(m.id, f); for (const x of arr(m.adj)) link(m.id, x); for (const x of arr(m.q)) link(m.id, x) }
      for (const g of arr(data.rules)) { for (const f of Object.keys(g.uses ?? {})) link(g.id, f); for (const x of arr(g.adj)) link(g.id, x); for (const x of arr(g.q)) link(g.id, x) }
      for (const o of arr(data.objects)) for (const f of arr(o.features)) link(o.id, f)
      for (const f of arr(data.features)) for (const r of arr(f.rel)) link(f.id, r)
      for (const [s, t] of arr(data.objMap?.edges).map(e => [e[0], e[1]])) link(s, t)
      const closed = id => { const e = byId.get(id); return Boolean(e && CLOSED[e.kind] && CLOSED[e.kind].includes(e.item.progress)) }
      return { data, derived, byId, rel, closed }
    }

    function relatedOf(index, id) {
      const out = new Set()
      if (!index || !id) return out
      for (const x of index.rel.get(id) ?? []) out.add(x)
      return out
    }

    function useT(t) { return useCallback((k, vars) => fmt(t ? t(k) : (zh[k] ?? k), vars), [t]) }

    function Toast({ toast }) {
      if (!toast) return null
      return h('div', { className: cx('pdv-toast', toast.err && 'err'), role: toast.err ? 'alert' : 'status' }, toast.text)
    }

    // ------------------------------------------------------------ 对话绑定（头部选择器与页签共享）
    function createBindingStore(api) {
      const cells = new Map()
      const cell = sid => {
        let c = cells.get(sid)
        if (!c) { c = { value: undefined, error: null, listeners: new Set(), seq: 0, timer: undefined, form: {}, task: null, taskBusy: false, taskSeq: 0, draftResult: null, cwd: undefined }; cells.set(sid, c) }
        return c
      }
      const publish = c => { for (const l of [...c.listeners]) l() }
      const settle = (sid, value) => { const c = cell(sid); c.seq++; c.value = value; c.error = null; publish(c); return value }
      async function refresh(sid) {
        const c = cell(sid)
        const seq = ++c.seq
        try {
          const v = await api('binding', { sessionId: sid, cwd: c.cwd })
          if (seq === c.seq) { c.value = v; c.error = null; publish(c) }
        } catch (e) {
          if (seq === c.seq) { c.error = e.message; publish(c) }
        }
      }
      let disposed = false
      async function refreshTask(sid) {
        const c = cell(sid)
        if (c.taskBusy || disposed || c.hideTasks) return
        c.taskBusy = true
        const seq = c.taskSeq
        try {
          const tasks = await api('creationTasks', { sessionId: sid })
          if (disposed || seq !== c.taskSeq) return
          const task = [...tasks].filter(task => !task.supersededBy).sort((a,b) => {
            const running = task => ['queued','running','waiting-session'].includes(task.status) ? 1 : 0
            return running(b) - running(a) || String(b.updatedAt).localeCompare(String(a.updatedAt))
          })[0]
          c.taskError = null
          if (task) {
            const newlyCompleted = task.status === 'completed' && (c.task?.id !== task.id || c.task?.status !== 'completed')
            c.task = task
            if (!Object.keys(c.form).length && task.form) c.form = { ...task.form }
            if (newlyCompleted) void refresh(sid)
          }
          publish(c)
        } catch (e) { if (!disposed) { c.taskError = e.message; publish(c) } }
        finally { c.taskBusy = false }
      }
      return {
        get: sid => cell(sid),
        setCwd(sid, cwd) { cell(sid).cwd = cwd },
        resetCreation(sid) { const c = cell(sid); c.taskSeq++; c.task = null; c.form = { mode: 'new' }; c.draftResult = null; c.intentSignature = undefined; c.requestId = undefined; c.hideTasks = true; publish(c) },
        patchForm(sid, patch) { Object.assign(cell(sid).form, patch); publish(cell(sid)) },
        setDraftResult(sid, result) { const c = cell(sid); c.draftResult = result; c.draftTaskId = c.task?.id; publish(c) },
        notice(sid, project) {
          const c = cell(sid); c.notices ??= new Map()
          if (!c.notices.has(project)) {
            let stored = null
            try { stored = globalThis.localStorage?.getItem(`pdv:notice:hidden:${sid}:${project}`) ?? null } catch { stored = null }
            c.notices.set(project, stored ? { hidden: stored, persisted: true } : {})
          }
          return c.notices.get(project)
        },
        patchNotice(sid, project, patch) {
          const entry = this.notice(sid, project)
          Object.assign(entry, patch)
          if ('hidden' in patch) {
            entry.persisted = false
            try {
              const key = `pdv:notice:hidden:${sid}:${project}`
              if (patch.hidden) globalThis.localStorage?.setItem(key, patch.hidden)
              else globalThis.localStorage?.removeItem(key)
            } catch { /* 无持久化存储环境时忽略 */ }
          }
          publish(cell(sid))
        },
        dispose() { disposed = true; for (const c of cells.values()) { clearInterval(c.timer); c.seq++; c.listeners.clear() } },
        async retry(sid) { const c = cell(sid); c.taskSeq++; c.task = await api('retryCreation', { id: c.task.id }); publish(c) },
        refresh,
        subscribe(sid, listener) {
          const c = cell(sid)
          c.listeners.add(listener)
          if (c.listeners.size === 1) { void refresh(sid); void refreshTask(sid); c.timer = setInterval(() => { void refresh(sid); void refreshTask(sid) }, 3000) }
          return () => {
            c.listeners.delete(listener)
            if (!c.listeners.size && c.timer) { clearInterval(c.timer); c.timer = undefined }
          }
        },
        async bind(sid, project) { return settle(sid, await api('bind', { sessionId: sid, cwd: cell(sid).cwd, project: project || null })) },
        async create(sid, form) {
          const c = cell(sid)
          // Keep one intent id through transport failures; changed forms get a new intent.
          const signature = JSON.stringify(form)
          if (c.intentSignature !== signature || (!c.task?.created && ['failed','interrupted'].includes(c.task?.status))) {
            c.intentSignature = signature; c.requestId = globalThis.crypto.randomUUID()
          }
          c.taskSeq++; c.hideTasks = false
          c.task = await api('createTask', { sessionId: sid, cwd: c.cwd, requestId: c.requestId, ...form })
          c.draftResult = null; publish(c)
          if (c.task?.status === 'completed') void refresh(sid)
          return c.task
        },
      }
    }

    function useBinding(store, sid) {
      const [, force] = useState(0)
      useEffect(() => (store && sid ? store.subscribe(sid, () => force(n => n + 1)) : undefined), [store, sid])
      const c = store && sid ? store.get(sid) : null
      return { value: c?.value, error: c?.error ?? null }
    }

    const scopeLabel = (t, p) => (p.scope === 'project' ? t('bind.scopeProject') : t('bind.scopeRegistered'))

    /** 头部右侧：本对话绑定的研发视图。 */
    function BindingPicker(props) {
      const t = useT(props.t)
      const { value, error } = useBinding(props.store, props.sessionId)
      const [busy, setBusy] = useState(false)
      const [fail, setFail] = useState(null)
      if (!value) return error ? h('span', { className: 'pdv-pick err', title: error }, h(PickStyle), t('bind.label'), ' ⚠') : null
      const cur = value.project?.id ?? ''
      const local = value.candidates.filter(p => p.scope === 'project')
      const others = value.candidates.filter(p => p.scope !== 'project')
      const opt = p => h('option', { key: p.id, value: p.id }, p.title)
      const tip = value.project
        ? `${t('bind.tipBound', { title: value.project.title })}\n${value.project.relPath ?? value.project.dataFile}${value.source === 'default' ? '\n' + t('bind.tipDefault') : ''}`
        : t('bind.tipNone')
      const activeTask = props.store.get(props.sessionId).task
      const showTaskStatus = Boolean(activeTask && activeTask.status !== 'completed')
      return h('label', { className: cx('pdv-pick', props.compact && 'compact', !cur && 'none', fail && 'err'), title: fail ?? tip },
        h(PickStyle),
        props.compact ? null : h('span', { className: 'lbl' }, t('bind.label')),
        showTaskStatus ? h('span', { role: 'status', title: t('create.working') },
          t('create.' + (activeTask.status === 'failed' ? 'failedStatus' : activeTask.status)),
          Number.isFinite(activeTask.progress?.total) && activeTask.progress.total > 0 ? ' ' + (activeTask.progress.completed ?? 0) + '/' + activeTask.progress.total : '') : null,
        h('select', {
          value: value.source === 'missing' ? '__missing' : cur, disabled: busy, 'aria-label': t('bind.aria'),
          onChange: async (e) => {
            setBusy(true); setFail(null)
            try { await props.store.bind(props.sessionId, e.target.value) } catch (err) { setFail(err.message) } finally { setBusy(false) }
          },
        },
        h('option', { value: '' }, t('bind.none')),
        value.source === 'missing' ? h('option', { value: '__missing', disabled: true }, t('bind.missing')) : null,
        local.length ? h('optgroup', { label: t('bind.groupProject') }, local.map(opt)) : null,
        others.length ? h('optgroup', { label: t('bind.groupRegistered') }, others.map(opt)) : null))
    }

    const PICK_CSS = `
.pdv-pick{display:inline-flex;align-items:center;gap:4px;height:26px;min-width:0;flex:0 1 auto;padding:0 2px 0 8px;margin-right:4px;border:1px solid var(--dsw-alias-border-l3,rgba(0,0,0,.12));border-radius:6px;font-size:12px;color:var(--dsw-alias-label-secondary,#555);background:var(--dsw-alias-bg-base,#fff);max-width:260px;cursor:pointer}
.pdv-pick.compact{height:28px;padding:0 4px;margin-right:0;border-color:transparent;background:transparent;max-width:210px}
.pdv-pick.compact:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));border-color:var(--dsw-alias-border-l3,rgba(0,0,0,.12))}
.pdv-pick.compact select{font-size:14.5px;font-weight:700;max-width:196px;padding:1px 2px}
.pdv-pick:hover{border-color:var(--dsw-alias-border-l4,rgba(0,0,0,.2))}
.pdv-pick .lbl{flex:none;color:var(--dsw-alias-label-tertiary,#888)}
@media (max-width:900px){.pdv-pick .lbl{display:none}}
.pdv-pick select{font:inherit;font-weight:600;color:var(--dsw-alias-label-primary,#111);background:transparent;border:0;outline:none;min-width:0;max-width:190px;text-overflow:ellipsis;cursor:pointer;padding:2px 2px}
.pdv-pick.none select{color:var(--dsw-alias-label-tertiary,#888);font-weight:500}
.pdv-pick.err{border-color:var(--dsw-alias-state-error-primary,#dc2626)}
.pdv-pick:focus-within{border-color:var(--dsw-alias-state-business-primary,#3b6cf6)}
`
    function PickStyle() { return h('style', null, PICK_CSS) }

    const fmtSize = n => (n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB')

    /**
     * PRD 文档路径输入：填写或粘贴 .md 的完整路径，停顿后自动检查，显示图片、缺失与编码情况。
     * onResult(info|null) 在检查结果变化时回调；只有检查通过的路径才算有效。
     */
    function PrdPathField({ t, api, value, onChange, onResult, disabled, autoFocus, showCandidates, optionalHint }) {
      const [state, setState] = useState({ status: 'idle' })
      const [candidates, setCandidates] = useState([])
      const seq = useRef(0)
      useEffect(() => {
        if (!showCandidates) return undefined
        let alive = true
        void api('listPrdCandidates', { limit: 12 }).then(res => {
          if (alive && Array.isArray(res?.candidates)) setCandidates(res.candidates)
        }).catch(() => { /* 宿主不支持工作区扫描时静默降级 */ })
        return () => { alive = false }
      }, [api, showCandidates])
      useEffect(() => {
        const p = value.trim()
        const my = ++seq.current
        if (!p) { setState({ status: 'idle' }); onResult?.(null); return undefined }
        setState({ status: 'checking' }); onResult?.(null)
        const timer = setTimeout(async () => {
          try {
            const info = await api('inspectPrd', { path: p })
            if (my !== seq.current) return
            setState({ status: 'ok', info }); onResult?.(info)
          } catch (e) {
            if (my !== seq.current) return
            setState({ status: 'error', error: e.message }); onResult?.(null)
          }
        }, 400)
        return () => clearTimeout(timer)
      }, [value])
      const info = state.info
      const normVal = value.trim().replace(/^["'“”]+|["'“”]+$/g, '').replace(/\\/g, '/')
      return h('div', { className: 'prd-path' },
        h('input', { className: 'pdv-input', value, disabled, autoFocus, spellCheck: false, placeholder: t('prd.pathPh'), 'aria-label': t('prd.label'), onChange: e => onChange(e.target.value) }),
        candidates.length ? h('div', { className: 'pdv-md-picks' },
          h('span', { className: 'lbl' }, t('create.workspaceMds') + '：'),
          candidates.slice(0, 8).map(c => h('button', {
            key: c.relPath,
            type: 'button',
            disabled,
            className: cx('pdv-md-chip', (normVal === c.relPath || normVal === c.absPath) && 'on'),
            title: `${c.relPath}（${fmtSize(c.size)}）`,
            onClick: () => onChange(c.absPath || c.relPath),
          }, '📄 ' + c.relPath))) : null,
        state.status === 'idle' ? h('div', { className: 'pdv-hint' }, optionalHint ? `${optionalHint} ${t('prd.pathHint')}` : t('prd.pathHint')) : null,
        state.status === 'checking' ? h('div', { className: 'pdv-hint' }, t('prd.checking')) : null,
        state.status === 'error' ? h('div', { className: 'prd-res err', role: 'alert' }, state.error) : null,
        state.status === 'ok' ? h('div', { className: 'prd-res ok' },
          h('div', null, '📄 ', h('b', null, info.name), h('small', null, ` · ${fmtSize(info.bytes)}`, info.encoding === 'gbk' ? ' · ' + t('prd.gbk') : '')),
          h('div', null, info.images ? t('prd.imagesCopy', { n: info.images, size: fmtSize(info.imageBytes) }) : t('prd.noImages'),
            info.remote ? ' · ' + t('prd.remote', { n: info.remote }) : ''),
          info.missing.length ? h('details', { className: 'miss' },
            h('summary', null, t('prd.missingN', { n: info.missing.length })),
            h('ul', null, info.missing.slice(0, 20).map((m, i) => h('li', { key: i }, t('prd.line', { n: m.line }), ' ', h('code', null, m.url),
              m.count > 1 ? ' ' + t('prd.times', { n: m.count }) : '', m.reason ? ` (${m.reason})` : ''))),
            info.missing.length > 20 ? h('div', { className: 'pdv-hint' }, t('prd.more', { n: info.missing.length - 20 })) : null) : null,
          info.notImage?.length ? h('details', { className: 'miss other' },
            h('summary', null, t('prd.notImageN', { n: info.notImage.length })),
            h('ul', null, info.notImage.slice(0, 20).map((m, i) => h('li', { key: i }, t('prd.line', { n: m.line }), ' ', h('code', null, m.url))))) : null) : null)
    }

    /** 页签：本对话未绑定时，绑定已有视图或新建一份。 */
    function CreationProgress({ t, task }) {
      if (!task) return null
      const p = task.progress ?? {}
      return h('section', { role: 'status', 'aria-live': 'polite' },
        h('b', null, t('create.status') + ': ' + t('create.' + (task.status === 'failed' ? 'failedStatus' : task.status))),
        h('p', null, t('create.stage') + ': ' + t('create.' + task.stage)),
        Number.isFinite(p.total) ? h('p', null, t('create.files', { done: p.completed ?? 0, total: p.total })) : null,
        Number.isFinite(p.bytesTotal) ? h('p', null, t('create.bytes', { done: p.bytesCompleted ?? 0, total: p.bytesTotal })) : null,
        p.currentFile ? h('small', null, p.currentFile) : null,
        task.error ? h('p', { role: 'alert' }, typeof task.error === 'string' ? task.error : task.error.message ?? JSON.stringify(task.error)) : null,
        h('small', null, t('create.working')))
    }

    // UI preferences live only in the session store, never in PRD data or history.
    // A changed phase/run/error reopens a dismissed notice; routine progress does not.
    function GenerationNotices({ t, api, project, store, sessionId, insertDraft }) {
      useBinding(store, sessionId)
      const c = store.get(sessionId)
      const task = c.task?.status === 'completed' && (!project || c.task.created?.id === project) ? c.task : null
      const target = project || task?.created?.id
      const scope = target || '__unbound'
      const notice = store.notice(sessionId, scope)
      const [receipt, setReceipt] = useState(null)
      const current = receipt?.scope === scope && receipt?.sessionId === sessionId && receipt?.taskId === task?.id ? receipt : null
      const state = notice.state
      const error = notice.error ?? null
      const reported = state && state.phase !== 'pending'
      const text = task?.created ? t('bind.draft', { title: task.created.title, prd: task.created.prdFile ?? task.form?.prdPath ?? '' }) : ''
      const draftResult = c.draftTaskId === task?.id ? c.draftResult : null
      const pendingDraft = task && text && !reported && (!target || current?.state?.phase === 'pending') && !error
      // 成熟视图静态完成回报（含 quiet 标记或无详细进度的静态 complete）不常驻挂顶
      const quiet = Boolean(!task && !error && (state?.quiet || (state?.phase === 'complete' && !state?.detail && state?.total == null)))
      const signature = JSON.stringify([task?.id, state?.startedAt, state?.phase, state?.error, error])
      const hidden = quiet || notice.hidden === signature || Boolean(!state && !error && notice.persisted && notice.hidden)
      const expanded = !hidden && notice.expanded === signature
      useEffect(() => {
        let active = true, timer
        const poll = async () => {
          const shared = store.notice(sessionId, scope)
          const seq = shared.pollSeq = (shared.pollSeq ?? 0) + 1
          const accept = () => active && seq >= (shared.acceptedSeq ?? 0)
          try {
            const next = await api('getGeneration', { project: target })
            if (accept()) {
              setReceipt({ scope, sessionId, taskId: task?.id, state: next })
              store.patchNotice(sessionId, scope, { state: next, error: null, acceptedSeq: seq })
            }
          } catch(e) {
            if (accept()) {
              setReceipt({ scope, sessionId, taskId: task?.id })
              store.patchNotice(sessionId, scope, { error: e.message, acceptedSeq: seq })
            }
          }
          if (active) timer = setTimeout(poll, 4000)
        }
        if (target) void poll()
        return () => { active = false; clearTimeout(timer) }
      }, [api, target, scope, sessionId, task?.id, store])
      useEffect(() => {
        // Clear earlier dismissal on transitions, including a return to the same phase.
        // 首次挂载恢复本地已关闭记录时，等待真实状态到达且仅在签名变化后才重新弹出。
        if (notice.signature !== signature) {
          const keepPersisted = Boolean(notice.persisted && notice.hidden && (!state || notice.hidden === signature))
          if (keepPersisted) {
            store.patchNotice(sessionId, scope, state ? { signature, expanded: null, persisted: false } : { signature, expanded: null })
          } else {
            store.patchNotice(sessionId, scope, { signature, hidden: null, expanded: null })
          }
        }
      }, [store, sessionId, scope, signature])
      useEffect(() => {
        // Wait for this view's receipt before touching a draft. A completed creation
        // task may be old; a reported generation must never prefill it again.
        if (!pendingDraft || draftResult) return
        store.setDraftResult(sessionId, insertDraft?.(text, false) ?? 'blocked')
      }, [pendingDraft, draftResult, text, insertDraft, sessionId, store])
      // Keep polling/subscriptions alive, but dismissed notices render no layout box.
      if ((!project && !task) || hidden) return null
      const summary = error ? t('generation.unavailable') : state ? t('generation.' + state.phase) : t(project ? 'loading' : 'generation.pending')
      const warning = Boolean(error || state?.error || ['failed', 'interrupted'].includes(state?.phase))
      return h('section', { className: 'pdv-notices', 'aria-label': t('generation.label') },
        h('div', { className: 'pdv-notice-row', 'data-warning': warning },
          h(Fragment, null,
            h('span', { className: 'pdv-notice-summary', role: 'status', title: summary }, summary,
              state && state.phase !== 'pending' ? ' · ' + t('notice.reported') : '',
              Number.isFinite(state?.total) ? ' · ' + (state.done ?? 0) + ' / ' + state.total : ''),
            h('button', { type: 'button', className: 'pdv-btn ghost', 'aria-expanded': expanded, onClick: () => store.patchNotice(sessionId, scope, { expanded: expanded ? null : signature }) }, t(expanded ? 'notice.collapse' : 'notice.expand')),
            h('button', { type: 'button', className: 'pdv-btn ghost', 'aria-label': t('notice.close'), title: t('notice.close'), onClick: () => store.patchNotice(sessionId, scope, { hidden: signature, expanded: null }) }, '×'))),
        expanded ? h('div', { className: 'pdv-notice-details' },
          h('b', null, t('generation.label')),
          error ? h('p', { role: 'alert' }, error) : null,
          state?.error ? h('p', { role: 'alert' }, typeof state.error === 'string' ? state.error : state.error.message ?? JSON.stringify(state.error)) : null,
          state?.phase === 'pending' || (!target && task) ? h('p', null, t('notice.pending')) : state?.detail ? h('p', null, state.detail) : null,
          state?.updatedAt ? h('small', null, t('generation.updated') + ' ' + new Date(state.updatedAt).toLocaleString()) : null,
          pendingDraft && draftResult !== 'sent' ? h('div', { className: 'pdv-draft-notice' },
            h('p', null, t(draftResult === 'applied' ? 'create.draftReady' : 'create.draftKept')),
            draftResult !== 'applied' ? h('button', { type: 'button', className: 'pdv-btn', onClick: () => store.setDraftResult(sessionId, insertDraft?.(text, true) ?? 'blocked') }, t('create.insert')) : null) : null) : null)
    }

    function buildInitAnalysisPrompt({ projectId, title, prdFile, prdImages, branches = [], note = '', isResume = false, planIds = [], doneIds = [], error = '' }) {
      const remainIds = planIds.filter(id => !doneIds.includes(id))
      const lines = [
        isResume
          ? `请继续完成研发视图「${title}」（view="${projectId}"）尚未完成的初始化分析。`
          : `请对研发视图「${title}」（view="${projectId}"）执行完整初始化分析。`,
      ]
      if (prdFile) lines.push(`托管 PRD 文档：${prdFile}`)
      else lines.push('当前未关联 PRD 文档，请结合当前工作区代码与下方范围说明进行初始化分析。')
      if (prdImages) lines.push(`PRD 图片目录：${prdImages}`)
      if (branches.length) lines.push(`关联代码分支：${branches.join(', ')}`)
      if (isResume && planIds.length) {
        lines.push(`当前断点进度：已完成卡片 ${doneIds.length}/${planIds.length}；待补齐或校验的功能：${remainIds.length ? remainIds.join('、') : '全部卡片已写，请直接 lint 校验并上报 complete'}`)
      }
      if (error) lines.push(`上次中断/失败原因：${error}`)
      if (note && note.trim()) lines.push(`补充说明 / 本期排除项：${note.trim()}`)
      lines.push('请先阅读 prd-dev-view 技能及 references/init-guide.md，严格按阶段使用 prd_view_generation、prd_view_import、prd_view_patch、prd_view_lint 与 prd_view_sync 完成初始化分析。')
      return lines.join('\n')
    }

    function UnboundPanel({ t, api, binding, store, sessionId, insertDraft, sendChat, onCancel, defaultMode, allowEmptyPrd }) {
      useBinding(store, sessionId)
      const c = store.get(sessionId), form = c.form
      const title = form.title ?? '', prdPath = form.prdPath ?? '', location = form.location ?? binding.viewsRel ?? ''
      const branch = form.branch ?? '', prd = form.prd ?? null
      const initNote = form.initNote ?? ''
      const autoInit = form.autoInit !== false
      const patch = value => store.patchForm(sessionId, value)
      const [submitting, setSubmitting] = useState(false), [fail, setFail] = useState(null)
      const [wsInput, setWsInput] = useState('')
      const task = c.task
      const busy = submitting || ['queued','running','waiting-session'].includes(task?.status)
      const run = async fn => { setSubmitting(true); setFail(null); try { await fn() } catch(e) { setFail(e.message) } finally { setSubmitting(false) } }
      const switchWorkspace = targetDir => run(async () => {
        await api('setWorkspace', { workspace: targetDir })
        setWsInput('')
        await store.refresh(sessionId)
      })
      const onResult = useCallback(info => {
        const current = store.get(sessionId).form
        store.patchForm(sessionId, { prd: info, ...(!current.titleTouched && info ? { title: info.name.replace(/\.(md|markdown)$/i, '') } : {}) })
      }, [store, sessionId])
      const create = () => run(async () => {
        const created = await store.create(sessionId, {
          title: title.trim(),
          branch: branch.trim(),
          location: location.trim() || undefined,
          prdPath: prdPath.trim() || undefined,
        })
        if (created?.status === 'completed') {
          if (autoInit && sendChat) {
            const viewId = created.view || created.created?.id || title.trim()
            const viewTitle = created.title || created.created?.title || title.trim()
            const branches = (created.form?.branch || branch).split(/[,，;\r\n]+/).map(s => s.trim()).filter(Boolean)
            const prompt = buildInitAnalysisPrompt({
              projectId: viewId,
              title: viewTitle,
              prdFile: created.prdFile || created.created?.prdFile || null,
              prdImages: created.prdImages || created.created?.prdImages || null,
              branches,
              note: initNote,
            })
            store.setDraftResult(sessionId, 'sent')
            void sendChat(prompt)
          }
          if (onCancel) onCancel()
        }
      })
      const where = binding.root, absLoc = /^([a-zA-Z]:[\\/]|[\\/])/.test(location.trim())
      const prdReady = allowEmptyPrd ? (!prdPath.trim() || Boolean(prd)) : Boolean(prd)
      const canCreate = Boolean(title.trim() && prdReady && (where || absLoc))
      const fallbackMode = defaultMode ?? (binding.candidates?.length ? 'existing' : 'new')
      const mode = form.mode ?? fallbackMode
      const existing = mode === 'existing'
      const submitLabel = busy ? t('bind.creating') : (sendChat && autoInit ? t('create.createAndInit') : t('bind.create'))
      return h('div', { className: 'pdv-unbound' },
        h('div', { className: 'pdv-unbound-hd' },
          h('h3', null, onCancel ? t('bind.createTitle') : t('tab')),
          onCancel ? h('button', { type: 'button', className: 'pdv-btn', onClick: onCancel }, t('create.backBtn')) : null),
        !onCancel ? h('div', { className: 'pdv-mode', role: 'group' }, ['new','existing'].map(m => h('button', { key: m, className: 'pdv-btn', 'aria-pressed': mode === m, onClick: () => patch({ mode: m }) }, t('create.' + m)))) : null,
        task?.status === 'completed' ? h('button', { className: 'pdv-btn', title: t('create.resetNote'), onClick: () => store.resetCreation(sessionId) }, t('create.another')) : null,
        h('div', { className: 'pdv-create-scroll' },
        existing ? h('section', null, h('h4', null, t('bind.pickTitle')),
          allowEmptyPrd ? h('div', { style: { marginBottom: 10, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--pdv-line2)', background: 'var(--pdv-surface)', fontSize: 12 } },
            h('div', { style: { color: binding.workspaceIsPluginDir ? 'var(--pdv-warn)' : 'var(--pdv-fg2)', marginBottom: 6, wordBreak: 'break-all' } },
              binding.workspaceIsPluginDir
                ? `⚠ 当前目录落在了插件目录（${binding.root}），尚未定位到业务项目。在业务项目对话发一条消息即可自动识别，或直接在下方指定项目根目录：`
                : `当前扫描项目目录：${binding.root || '未识别'}`),
            arr(binding.recentWorkspaces).length ? h('div', { className: 'pdv-md-picks', style: { marginTop: 0, marginBottom: 6 } },
              h('span', { className: 'lbl' }, '最近项目：'),
              arr(binding.recentWorkspaces).slice(0, 6).map(ws => h('button', {
                key: ws,
                type: 'button',
                disabled: busy,
                className: cx('pdv-md-chip', String(binding.root || '').toLowerCase() === String(ws).toLowerCase() && 'on'),
                title: ws,
                onClick: () => switchWorkspace(ws),
              }, '📁 ' + (ws.split('/').pop() || ws)))) : null,
            h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
              h('input', {
                type: 'text',
                className: 'pdv-input',
                style: { flex: 1, minWidth: 0, fontSize: 12 },
                placeholder: '输入或粘贴业务项目根目录路径以切换…',
                value: wsInput,
                disabled: busy,
                onChange: e => setWsInput(e.target.value),
                onKeyDown: e => { if (e.key === 'Enter' && wsInput.trim()) { e.preventDefault(); void switchWorkspace(wsInput.trim()) } },
              }),
              h('button', { type: 'button', className: 'pdv-btn', disabled: busy || !wsInput.trim(), onClick: () => switchWorkspace(wsInput.trim()) }, '切换目录'))) : null,
          !(binding.candidates ?? []).length ? h('p', null, t('create.empty')) : null,
          (binding.candidates ?? []).map(p => h('div', { key: p.id, className: 'opt' }, h('div', { className: 'tx' }, h('b', null, p.title), h('small', null, p.relPath ?? p.dataFile)),
            h('button', { className: 'pdv-btn', disabled: busy, onClick: () => run(() => store.bind(sessionId, p.id)) }, t('bind.pick'))))) : h('section', null,
          !onCancel ? h('h4', null, t('bind.createTitle')) : null,
          h('div', { className: 'field' }, h('span', null, t('prd.label')), h(PrdPathField, { t, api, value: prdPath, onChange: value => patch({ prdPath: value, prd: null }), onResult, disabled: busy, showCandidates: Boolean(allowEmptyPrd || onCancel), optionalHint: allowEmptyPrd ? t('create.optionalPrd') : undefined })),
          h('label', { className: 'field' }, t('bind.nameLabel'), h('input', { className: 'pdv-input', value: title, disabled: busy, onChange: e => patch({ title: e.target.value, titleTouched: Boolean(e.target.value.trim()) }) })),
          h('label', { className: 'field' }, t('bind.locLabel'), h('div', { className: 'loc' }, h('input', { className: 'pdv-input', value: location, disabled: busy, onChange: e => patch({ location: e.target.value }) }),
            location !== (binding.viewsRel ?? '') ? h('button', { className: 'pdv-btn', disabled: busy, onClick: () => patch({ location: binding.viewsRel ?? '' }) }, t('bind.locReset')) : null)),
          h('p', { className: 'where' }, where ? t('bind.locNote', { root: where }) : t('bind.noCwd'),
            h('br'), t('bind.locPreview'), ' ', h('code', null, (location.trim() || binding.viewsRel || '') + '/' + (title.trim().replace(/[\\/:*?"<>|]/g, '') || t('bind.nameLabel')) + '/')),
          h('label', { className: 'field' }, t('create.branch'), h('input', { className: 'pdv-input', value: branch, disabled: busy, onChange: e => patch({ branch: e.target.value }) })),
          sendChat ? h('label', { className: 'field' }, t('init.noteLabel'), h('input', { className: 'pdv-input', value: initNote, disabled: busy, placeholder: t('init.notePh'), onChange: e => patch({ initNote: e.target.value }) })) : null,
          sendChat ? h('label', { className: 'pdv-check', style: { margin: '8px 0 4px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 } },
            h('input', { type: 'checkbox', checked: autoInit, disabled: busy, onChange: e => patch({ autoInit: e.target.checked }) }),
            t('create.autoInit')) : null,
          h('p', { className: 'pdv-hint' }, sendChat ? t('create.noteAutoInit') : t('bind.createNote'))),
        fail ? h('div', { role: 'alert' }, fail) : null),
        h('footer', { className: 'pdv-create-footer' },
        h(CreationProgress, { t, task }),
        c.taskError ? h('p', { role: 'alert' }, c.taskError) : null,
        h(GenerationNotices, { t, api, project: binding.project?.id, store, sessionId, insertDraft }),
        task?.created && ['failed','interrupted','waiting-session'].includes(task.status) && task.stage === 'bind'
          ? h('button', { className: 'pdv-btn', disabled: submitting, onClick: () => run(async () => { await store.bind(sessionId, task.created.id); await store.retry(sessionId) }) }, t('create.retryBind')) : null,
          !existing ? h('button', { className: 'pdv-btn pri', disabled: busy || !canCreate || Boolean(task?.created), onClick: create }, submitLabel) : null))
    }

    /** 总览：PRD 文档栏（当前文档、从原文件更新、更换）。 */
    function PrdBar({ ctx, data }) {
      const { t } = ctx
      const meta = data.meta.prd
      const src = ctx.prdSource
      const [open, setOpen] = useState(false)
      const [p, setP] = useState('')
      const [ok, setOk] = useState(null)
      const [recheckReady, setRecheckReady] = useState(false)
      const busy = ctx.prdBusy
      if (ctx.readOnly && !meta) return null
      const submit = async () => { if (await ctx.changePrd(p.trim())) { setOpen(false); setP(''); setOk(null); setRecheckReady(true) } }
      const refreshPrd = async () => { if (await ctx.changePrd(null)) setRecheckReady(true) }
      const triggerRecheck = () => {
        const title = data.meta?.title || ctx.projectId
        const lines = [
          `研发视图「${title}」（view="${ctx.projectId}"）的 PRD 文档已更新。`,
          ctx.prdFile ? `最新托管 PRD：${ctx.prdFile}` : '',
          ctx.prdImages ? `PRD 图片目录：${ctx.prdImages}` : '',
          '请对比新版 PRD 与当前研发视图中的功能/问题/改造项及卡片，识别新增、变更或删除的需求，并通过 prd_view_patch 增量更新视图，最后运行 prd_view_lint 校验。',
        ].filter(Boolean).join('\n')
        if (ctx.sendChat) ctx.sendChat(lines)
        else ctx.quote(lines, { key: `prd-recheck:${ctx.projectId}` })
        setRecheckReady(false)
      }
      return h('div', { className: 'pdv-prdbar' },
        h('div', { className: 'row' },
          meta
            ? h('span', { className: cx('prd', ctx.prdMissing && 'none'), title: ctx.prdFile ?? '' }, t('prd.current'), h('b', null, '📄 ' + meta.file),
              h('small', { className: 'pdv-hint' },
                meta.images ? ' · ' + t('prd.imagesN', { n: meta.images }) : '',
                meta.missing ? ' · ' + t('prd.missingShort', { n: meta.missing }) : '',
                ' · ' + shortDate(meta.updatedAt)),
              ctx.prdMissing ? h('small', null, t('prd.fileGone')) : null)
            : h('span', { className: 'prd none' }, t('prd.missing')),
          meta && ctx.hasPrd ? h('button', { className: 'pdv-btn', onClick: () => { ctx.goView('prd'); void ctx.ensurePrdDoc() } }, t('nav.prd')) : null,
          !ctx.readOnly && meta && src ? h('button', {
            className: 'pdv-btn', disabled: busy || !src.exists, onClick: () => { void refreshPrd() },
            title: src.exists ? t('prd.refreshTip', { path: src.path }) : t('prd.sourceGone', { path: src.path }),
          }, busy ? t('prd.updating') : t('prd.refresh')) : null,
          !ctx.readOnly ? h('button', { className: 'pdv-btn', disabled: busy, 'aria-expanded': open ? 'true' : 'false', onClick: () => setOpen(!open) }, meta ? t('prd.replace') : t('prd.attach')) : null),
        !ctx.readOnly && meta && src ? h('div', { className: cx('src', !src.exists && 'gone') }, src.exists ? t('prd.sourceAt', { path: src.path }) : t('prd.sourceGone', { path: src.path })) : null,
        !ctx.readOnly && meta && !src ? h('div', { className: 'src' }, t('prd.sourceUnknown')) : null,
        !ctx.readOnly && recheckReady && meta ? h('div', { className: 'row', style: { marginTop: 6 } },
          h('button', { type: 'button', className: 'pdv-btn pri', onClick: triggerRecheck }, t('prd.recheckAi'))) : null,
        !ctx.readOnly && open ? h('div', { className: 'pdv-prdform' },
          h(PrdPathField, { t, api: ctx.api, value: p, onChange: setP, onResult: setOk, disabled: busy, autoFocus: true, showCandidates: Boolean(ctx.enableCreate) }),
          h('div', { className: 'row' },
            h('button', { className: 'pdv-btn pri', disabled: busy || !ok, onClick: () => { void submit() } }, busy ? t('prd.updating') : (meta ? t('prd.doReplace') : t('prd.doAttach'))),
            h('button', { className: 'pdv-btn', disabled: busy, onClick: () => { setOpen(false); setP('') } }, t('set.cancel')),
            meta ? h('span', { className: 'pdv-hint' }, t('prd.replaceNote')) : null)) : null)
    }

    // ------------------------------------------------------------ 页签根组件
    function PrdTab(props) {
      const t = useT(props.t)
      const api = props.api
      // 本对话绑定的研发视图（页签右上角选择；与头部选择器共享同一份状态）
      const { value: binding, error: bindError } = useBinding(props.store, props.sessionId)
      const projectId = binding?.project?.id ?? ''
      const [payload, setPayload] = useState(null)
      const [createOpen, setCreateOpen] = useState(false)
      const [error, setError] = useState(null)
      const [view, setView] = useState('summary')
      const rootRef = useRef(null)
      // 页签高度贴合可视区：主区和详情栏各自滚动，页面本身不出现滚动条
      useLayoutEffect(() => {
        const el = rootRef.current
        if (!el) return undefined
        const fit = () => { el.style.height = Math.max(360, window.innerHeight - el.getBoundingClientRect().top) + 'px' }
        fit()
        const timers = [setTimeout(fit, 200), setTimeout(fit, 1000)]
        window.addEventListener('resize', fit)
        return () => { window.removeEventListener('resize', fit); timers.forEach(clearTimeout) }
      }, [Boolean(projectId), Boolean(error && !payload)])
      const [sel, setSel] = useState(null) // { id } 或 { local: node, fid }
      const [card, setCard] = useState(null) // 功能编号
      const [cardInit, setCardInit] = useState(null) // { fid, layout, n }
      const [drawerState, setDrawerState] = useState('closed')
      const [selAnchor, setSelAnchor] = useState(null)
      const selectTimerRef = useRef(null)
      useEffect(() => () => { clearTimeout(selectTimerRef.current) }, [])
      const clearSelection = useCallback(() => {
        clearTimeout(selectTimerRef.current)
        setSel(null)
        setDrawerState('closed')
        setSelAnchor(null)
      }, [])
      const openCard = useCallback((fid, layout) => {
        clearTimeout(selectTimerRef.current)
        setCard(fid)
        setCardInit(layout ? { fid, layout, n: Date.now() } : null)
        setSel(null); setDrawerState('closed'); setSelAnchor(null)
      }, [])
      const [searches, setSearches] = useState({})
      const search = !card && ['features', 'list', 'rules'].includes(view) ? (searches[view] ?? '') : ''
      const setSearch = value => { setSearches(prev => ({ ...prev, [view]: value })); clearSelection() }
      const [code, setCode] = useState(null)
      const [prdDoc, setPrdDoc] = useState(null)
      const [prdLoading, setPrdLoading] = useState(false)
      const [prdTarget, setPrdTarget] = useState(null)
      const prdReqRef = useRef('')
      const [toast, setToast] = useState(null)
      const [recent, setRecent] = useState(() => new Set())
      const [preset, setPreset] = useState({ kpi: 'none', n: 0 })
      const openList = useCallback((kpi) => { if (kpi !== 'none') setSearches(prev => ({ ...prev, list: '' })); setCard(null); clearSelection(); setView('list'); setPreset(p => ({ kpi, n: p.n + 1 })) }, [clearSelection])
      const revRef = useRef(-1)
      const toastTimer = useRef(null)

      const notify = useCallback((text, err) => {
        setToast({ text, err }); clearTimeout(toastTimer.current)
        toastTimer.current = setTimeout(() => setToast(null), err ? 6000 : 3200)
      }, [])

      const loadProjects = useCallback(() => props.store.refresh(props.sessionId), [props.store, props.sessionId])

      const loadData = useCallback(async (pid, quiet) => {
        if (!pid) return
        try {
          const r = await api('load', { project: pid })
          const prev = revRef.current
          revRef.current = r.data.revision
          setPayload(old => {
            if (old && prev >= 0 && r.data.revision !== prev) {
              // 计算本次变化的条目，短暂高亮
              const changed = new Set()
              const before = new Map([...arr(old.data.issues), ...arr(old.data.adjustments), ...arr(old.data.features)].map(x => [x.id, JSON.stringify(x)]))
              for (const x of [...arr(r.data.issues), ...arr(r.data.adjustments), ...arr(r.data.features)]) if (before.get(x.id) !== JSON.stringify(x)) changed.add(x.id)
              setRecent(changed)
              setTimeout(() => setRecent(new Set()), 2500)
            }
            return r
          })
          setError(null)
        } catch (e) { if (!quiet) setError(e.message) }
      }, [api])

      const loadCode = useCallback(async (pid) => {
        if (!pid) return
        try { setCode(await api('codeStatus', { project: pid })) } catch (e) { setCode({ error: e.message }) }
      }, [api])

      const ensurePrdDoc = useCallback(async (force) => {
        if (!projectId) return
        if (!force && (prdDoc || prdReqRef.current === projectId)) return
        prdReqRef.current = projectId
        setPrdLoading(true)
        try {
          const doc = await api('prdContent', { project: projectId })
          if (prdReqRef.current === projectId) setPrdDoc(doc)
        } catch (e) {
          if (prdReqRef.current === projectId) {
            setPrdDoc({ available: false, reason: `读取 PRD 原文失败：${e.message}（若刚更新插件，请重启 DSH 或重新加载插件）` })
          }
        } finally {
          if (prdReqRef.current === projectId) setPrdLoading(false)
        }
      }, [api, projectId, prdDoc])

      useEffect(() => {
        revRef.current = -1; prdReqRef.current = ''
        setPayload(null); clearSelection(); setCard(null); setCardInit(null); setError(null); setPrdDoc(null); setPrdLoading(false); setPrdTarget(null)
        if (!projectId) return undefined
        void loadData(projectId)
        // 首屏优先渲染主数据，Git 状态延迟 350ms 后台拉取，PRD 原文改为按需懒加载
        const codeTimer = setTimeout(() => { void loadCode(projectId) }, 350)
        return () => clearTimeout(codeTimer)
      }, [projectId, loadData, loadCode, clearSelection])

      useEffect(() => {
        if (view === 'prd' && projectId && !prdDoc && !prdLoading) void ensurePrdDoc()
      }, [view, projectId, prdDoc, prdLoading, ensurePrdDoc])

      useEffect(() => {
        const onKey = (ev) => {
          if (ev.key === 'Escape' && sel) { clearSelection() }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [sel, clearSelection])

      // 轮询修订号：模型或其他页面修改后自动刷新数据与 Git 代码状态（只读离线快照跳过轮询）
      useEffect(() => {
        if (!projectId || props.readOnly) return undefined
        let alive = true
        const tick = async () => {
          try {
            const s = await api('status', { project: projectId })
            if (alive && s.revision !== revRef.current) {
              await loadData(projectId, true)
              void loadCode(projectId)
            }
          } catch { /* 下次再试 */ }
        }
        const a = setInterval(tick, 3000)
        const b = setInterval(() => { void loadCode(projectId) }, 30000)
        return () => { alive = false; clearInterval(a); clearInterval(b) }
      }, [projectId, props.readOnly, api, loadData, loadCode])

      const index = useMemo(() => buildIndex(payload), [payload])

      // 会话里其他位置（如 AI 调用 open_prd_view）请求定位到指定条目、直达功能卡片或打开新建视图表单
      useEffect(() => {
        const req = props.viewRequest
        if (!req || req.view !== VIEW_ID) return
        if (req.mode === 'create') {
          if (!props.readOnly) {
            props.store.resetCreation(props.sessionId)
            setCreateOpen(true)
          }
          props.completeViewRequest?.()
          return
        }
        // 若请求指定了目标视图，等待目标视图的 payload 加载完成后再消费，避免提前丢弃焦点
        if (req.targetProject && payload?.project?.id !== req.targetProject) return
        if (!index) return
        const id = String(req.focus || '').trim()
        const e = id ? index.byId.get(id) : null
        if (e) {
          if (e.kind === 'feature') {
            if (req.openCard) {
              setView('features')
              openCard(id, req.layout || null)
            } else {
              setCard(null)
              setView('features')
              setSel({ id })
              setSelAnchor(null)
              setDrawerState('open')
            }
          } else if (e.kind === 'issue' || e.kind === 'adjustment') {
            setCard(null); setView('list'); setSel({ id }); setSelAnchor(null); setDrawerState('open')
          } else if (e.kind === 'rule') {
            setCard(null); setView('rules'); setSel({ id }); setSelAnchor(null); setDrawerState('open')
          } else if (e.kind === 'module' || e.kind === 'object') {
            setCard(null); setView('overview'); setSel({ id }); setSelAnchor(null); setDrawerState('open')
          } else {
            setSel({ id }); setSelAnchor(null); setDrawerState('open')
          }
        } else if (req.layout && card) {
          setCardInit({ fid: card, layout: req.layout, n: Date.now() })
        }
        props.completeViewRequest?.()
      }, [props.viewRequest, index, payload, card, openCard])

      // 被动焦点同步：面板切换页签/卡片/选中节点时自动将轻量上下文同步给对话模型
      useEffect(() => {
        if (!props.onFocusChange || !index) return
        const meta = index.data.meta ?? {}
        const viewTitle = meta.title || projectId
        const viewNames = { summary: '总览', features: '功能', list: '清单', overview: '全貌', rules: '规则', prd: 'PRD 原文' }
        const lines = [`视图：${viewTitle}（修订 ${index.data.revision ?? 0}）`]
        let label = viewNames[view] || view
        if (card) {
          const cf = index.byId.get(card)?.item
          label = `${card} 卡片`
          lines.push(`位置：功能卡片 ${card}${cf?.name ? ' ' + cf.name : ''}`)
        } else {
          lines.push(`位置：${viewNames[view] || view}页签`)
        }
        if (sel?.local) {
          const n = sel.local, it = n.item ?? {}
          const loc = it.file ? `（${it.file}${it.lines ? ':' + it.lines : ''}）` : ''
          label = `${sel.fid || ''} ${n.id}`.trim()
          lines.push(`选中节点：${sel.fid || ''} ${n.id} ${it.label ?? it.name ?? it.t ?? it.cond ?? ''}${loc}`)
        } else if (sel?.id) {
          const e = index.byId.get(sel.id)
          if (e) {
            const it = e.item
            const st = e.kind === 'feature' ? t('fs.' + it.status) : (it.progress ? t('p.' + it.progress) : '')
            const rv = it.review?.state === 'pending' ? ' · 待复核' : ''
            const ev = arr(it.evidence).slice(0, 3).map(x => `${x.path}${x.lines ? ':' + x.lines : ''}`).join(', ')
            label = it.id
            lines.push(`选中条目：${it.id} ${it.title ?? it.name ?? ''}${st ? '（' + st + rv + '）' : ''}`)
            if (ev) lines.push(`关联代码：${ev}`)
          }
        }
        props.onFocusChange({ viewTitle, label, detail: lines.join('\n') })
      }, [props.onFocusChange, index, projectId, view, card, sel, t])

      const apply = useCallback(async (ops, reason) => {
        const r = await api('apply', { project: projectId, ops, reason, expectRevision: payload?.data?.revision })
        notify(`${t('drawer.saved')}：${r.changes.join('；')}${r.cascades.length ? '\n' + r.cascades.slice(0, 4).join('；') : ''}`)
        await loadData(projectId, true)
        return r
      }, [api, projectId, payload, loadData, notify, t])

      const confirmOp = useCallback(async (message) => {
        if (typeof props.confirmAction === 'function') return Boolean(await props.confirmAction(message))
        return typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm(message) : true
      }, [props.confirmAction])

      const doSync = async () => {
        try {
          let force = false
          if (code?.branchMismatch) {
            if (!(await confirmOp(t('sync.confirmBranch', { cur: code.currentBranch, exp: code.expectedBranch })))) return
            force = true
          }
          const r = await api('sync', { project: projectId, force })
          notify(r.note ? t('toast.baselineSet') : t('toast.synced', { files: r.files, n: r.newlyMarked }))
          await loadData(projectId, true); await loadCode(projectId)
        } catch (e) { notify(e.message, true) }
      }
      const doAdvanceBaseline = async () => {
        try {
          const st = code?.head ? code : await api('codeStatus', { project: projectId })
          if (!st?.head) { notify(st?.error || t('top.noRepo'), true); return }
          const pendingRev = payload?.derived?.counts?.review ?? 0
          if (pendingRev > 0 && !(await confirmOp(t('code.advanceConfirm', { n: pendingRev })))) return
          await apply([{ op: 'baseline', commit: st.head, force: pendingRev > 0 }], t('code.advanced'))
          await loadCode(projectId)
        } catch (e) { notify(e.message, true) }
      }
      const doSaveBranches = async (list) => {
        const clean = [...new Set(arr(list).map(s => String(s ?? '').trim()).filter(Boolean))]
        await apply([{ op: 'set', kind: 'meta', fields: { branch: clean[0] ?? '', branches: clean } }], t('code.branchSaved'))
        await loadCode(projectId)
      }
      const [prdBusy, setPrdBusy] = useState(false)
      const [drawerMode, setDrawerMode] = useState(() => {
        try {
          const saved = globalThis.localStorage?.getItem('pdv:drawerMode')
          return ['auto', 'float', 'bottom', 'dock'].includes(saved) ? saved : 'auto'
        } catch { return 'auto' }
      })
      const cycleDrawerMode = useCallback(() => {
        const order = ['auto', 'float', 'bottom', 'dock']
        setDrawerMode(cur => {
          const next = order[(order.indexOf(cur) + 1) % order.length]
          try { globalThis.localStorage?.setItem('pdv:drawerMode', next) } catch { /* 忽略 */ }
          return next
        })
      }, [])
      /** 关联/更换（给路径）或从原文件更新（path 为 null）。成功返回 true。 */
      const changePrd = async (newPath) => {
        const cur = payload?.data?.meta?.prd
        if (newPath && cur && !(await confirmOp(t('prd.confirmReplace', { name: newPath.split(/[\\/]/).pop() })))) return false
        setPrdBusy(true)
        try {
          const r = await api('setPrd', { project: projectId, path: newPath || undefined })
          const p = r.prd
          if (r.unchanged) notify(t('prd.unchanged'))
          else {
            const parts = [t('prd.done.' + r.verb, { file: r.prdFile })]
            if (p.images) parts.push(t('prd.imagesCopied', { n: p.images }))
            if (p.missing.length) parts.push(t('prd.missingWarn', { n: p.missing.length, list: p.missing.slice(0, 5).map(m => `${t('prd.line', { n: m.line })} ${m.url}`).join('；') }))
            notify(parts.join('\n'), p.missing.length > 0)
          }
          await loadData(projectId, true)
          prdReqRef.current = ''; setPrdDoc(null)
          return true
        } catch (e) { notify(e.message, true); return false } finally { setPrdBusy(false) }
      }
      const doExport = async () => {
        try { const r = await api('export', { project: projectId }); notify(t('toast.exported', { file: r.file })) } catch (e) { notify(e.message, true) }
      }

      const quote = useCallback(async (text, meta) => {
        const ok = props.insertDraft ? props.insertDraft(text, true, meta) : 'blocked'
        if (ok === 'applied') {
          const cnt = props.getAttachedCount?.()
          if (cnt && cnt > 0) notify(t('drawer.attached', { n: cnt }))
          else notify(props.quoteLabel === '复制引用' ? t('drawer.quoteFallback') : t('drawer.quoted'))
        } else notify(t('create.draftKept'), true)
      }, [props.insertDraft, props.getAttachedCount, props.quoteLabel, notify, t])

      const askAi = useCallback(async (text) => {
        if (!props.sendChat) { await quote(text); return { ok: true, mode: 'quoted' } }
        try {
          const r = await props.sendChat(text)
          if (r && r.cooldown) return r
          if (r && r.ok === false) notify(t('drawer.sendFail', { msg: r.error || '未知错误' }), true)
          else if (r?.mode === 'attached') notify(t('init.attachedAndCopied'))
          else if (r?.mode === 'copied') notify(t('init.copied'))
          else notify(t('drawer.sent'))
          return r || { ok: true, mode: 'sent' }
        } catch (e) {
          notify(t('drawer.sendFail', { msg: e?.message || String(e) }), true)
          return { ok: false, error: e?.message || String(e) }
        }
      }, [props.sendChat, quote, notify, t])

      const isGraphView = Boolean(card || view === 'overview' || view === 'rules')
      const isFeatureView = Boolean(!card && view === 'features')
      const selRef = useRef(null)
      selRef.current = sel
      const select = useCallback((next, opts) => {
        clearTimeout(selectTimerRef.current)
        if (!next) { clearSelection(); return }
        const cur = selRef.current
        const same = Boolean((cur && next.id && cur.id === next.id) || (cur && next.local && cur.local && cur.local.id === next.local.id && cur.fid === next.fid))
        if (same) { clearSelection(); return }
        setSel(next)
        setSelAnchor(opts?.anchor ?? null)
        if (opts?.expand === true) { setDrawerState('open'); return }
        if (isFeatureView) {
          // 功能页单击直接展开侧栏；真实鼠标点击做 210ms 防抖让双击进卡片完全不受遮挡
          if (opts?.delayDrawer) {
            setDrawerState('closed')
            selectTimerRef.current = setTimeout(() => { setDrawerState('open') }, 210)
          } else {
            setDrawerState('open')
          }
          return
        }
        if (isGraphView && drawerMode !== 'dock') {
          setDrawerState('popover')
          return
        }
        setDrawerState('open')
      }, [isGraphView, isFeatureView, drawerMode, clearSelection])
      const readOnly = Boolean(props.readOnly)
      const openFileSafe = useMemo(() => {
        if (!props.openFile) return undefined
        return async (rawPath, lineRange) => {
          const r = await props.openFile(rawPath, lineRange)
          if (r === 'copied') notify(`已复制路径：${rawPath}${lineRange ? ':' + lineRange : ''}`)
        }
      }, [props.openFile, notify])
      const openPrdAt = useCallback((refStr) => {
        const ranges = parsePrdRanges(refStr)
        setCard(null)
        setView('prd')
        if (window.innerWidth <= 1220 || drawerMode === 'float' || drawerMode === 'bottom') clearSelection()
        setPrdTarget({ ranges, key: Date.now() })
        void ensurePrdDoc()
      }, [ensurePrdDoc, drawerMode, clearSelection])

      if (error && !payload) {
        return h('div', { className: 'pdv' }, h(Style), h('div', { className: 'pdv-empty' }, h('h3', null, t('error')), h('p', null, error), h('button', { className: 'pdv-btn', onClick: () => { setError(null); void loadProjects(); void loadData(projectId) } }, t('retry'))))
      }
      if (!binding) {
        return h('div', { className: 'pdv' }, h(Style), bindError
          ? h('div', { className: 'pdv-empty' }, h('h3', null, t('error')), h('p', null, bindError), h('button', { className: 'pdv-btn', onClick: () => { void loadProjects() } }, t('retry')))
          : h('div', { className: 'pdv-empty' }, t('loading')))
      }
      const sendChatHandler = !readOnly && props.sendChat ? askAi : undefined
      if (!binding.project) {
        return h('div', { className: 'pdv' }, h(Style), h(UnboundPanel, { t, api, binding, store: props.store, sessionId: props.sessionId, insertDraft: props.insertDraft, sendChat: sendChatHandler, allowEmptyPrd: Boolean(props.allowEmptyPrd) }))
      }
      if (createOpen && !readOnly) {
        return h('div', { className: 'pdv' }, h(Style), h(UnboundPanel, { t, api, binding, store: props.store, sessionId: props.sessionId, insertDraft: props.insertDraft, sendChat: sendChatHandler, defaultMode: 'new', allowEmptyPrd: Boolean(props.allowEmptyPrd), onCancel: () => setCreateOpen(false) }))
      }

      const counts = payload?.derived?.counts
      const selId = sel?.id
      const related = sel?.id ? relatedOf(index, sel.id) : new Set()
      const hasPrd = Boolean(prdDoc?.available || (payload?.data?.meta?.prd?.file && !payload?.prdMissing))
      const genState = !readOnly && typeof props.store?.notice === 'function' ? (props.store.notice(props.sessionId, projectId)?.state ?? null) : null
      const autoSent = Boolean(props.store?.get?.(props.sessionId)?.draftResult === 'sent' && props.store?.get?.(props.sessionId)?.task?.created?.id === projectId)
      const openCreatePanel = () => { props.store?.resetCreation?.(props.sessionId); setCreateOpen(true) }
      const ctx = { t, index, sel, selId, related, select, openCard, openList, goView: v => { setCard(null); clearSelection(); setView(v) }, recent, search: search.trim().toLowerCase(), searchInput: h('input', { type: 'search', className: 'pdv-input search', 'aria-label': t('top.search'), placeholder: t('top.search'), value: search, onChange: e => setSearch(e.target.value) }), doSync, doAdvanceBaseline, doSaveBranches, drawerMode, cycleDrawerMode, isPopover: drawerState === 'popover', selAnchor, expandDrawer: () => setDrawerState('open'), collapseDrawer: () => setDrawerState('popover'), changePrd, prdBusy, api, prdFile: payload?.prdFile ?? null, prdImages: payload?.prdImages ?? null, prdMissing: Boolean(payload?.prdMissing), prdSource: payload?.prdSource ?? null, hasPrd, prdDoc, prdLoading, ensurePrdDoc, prdTarget, openPrdAt, projectId, code, apply, quote, notify, readOnly, genState, autoSent, enableCreate: Boolean(props.enableCreate), openCreatePanel, openFile: openFileSafe, sendChat: sendChatHandler, quoteLabel: props.quoteLabel }

      let main
      if (!payload || !index) main = h('div', { className: 'pdv-empty' }, t('loading'))
      else if (card) main = h(CardView, { ...ctx, fid: card, cardInit, onBack: () => { setCard(null); clearSelection() } })
      else if (view === 'features') main = h(FeatureMatrix, ctx)
      else if (view === 'list') main = h(ChecklistView, { ...ctx, key: 'list-' + preset.n, preset })
      else if (view === 'summary') main = h(SummaryView, ctx)
      else if (view === 'overview') main = h(OverviewView, ctx)
      else if (view === 'prd') main = h(PrdDocView, ctx)
      else main = h(RulesView, ctx)

      const jumpSummary = () => { setCard(null); clearSelection(); setView('summary') }
      const viewBranches = parseViewBranches(payload?.data?.meta)
      const codeBadge = (() => {
        if (!code) return null
        if (code.configured === false) return readOnly ? null : h('span', { className: 'pdv-badge', title: t('top.noRepo') }, t('top.noRepo'))
        if (code.error) return h('span', { className: 'pdv-badge err click', title: code.error, onClick: jumpSummary }, 'git ⚠')
        if (code.branchMismatch) {
          const msg = t('top.branchMismatch', { cur: code.currentBranch, exp: code.expectedBranch })
          return h('span', { className: 'pdv-badge err click', title: `${msg}\n${t('code.branchHint')}`, onClick: jumpSummary }, '⚠ ' + msg)
        }
        if (!code.baseline) return readOnly ? null : h('span', { className: 'pdv-badge warn click', title: t('code.advanceTip'), onClick: jumpSummary }, t('top.noBaseline'))
        const changed = code.changedFiles > 0
        const fullTip = `${t('top.baseline')} ${code.baseline}${changed ? ' · ' + t('top.codeChanged', { n: code.changedFiles }) : ''}${readOnly ? '' : '\n' + t('code.advanceTip')}`
        return h('span', { className: cx('pdv-badge click', changed && 'warn'), title: fullTip, onClick: jumpSummary },
          `${String(code.baseline).slice(0, 7)}`, changed ? ' · ' + t('top.codeChangedShort', { n: code.changedFiles }) : '')
      })()

      const hasPrdTab = Boolean(prdDoc?.available || payload?.data?.meta?.prd?.file)
      const navTabs = hasPrdTab ? ['summary', 'features', 'list', 'overview', 'rules', 'prd'] : ['summary', 'features', 'list', 'overview', 'rules']

      return h('div', { ref: rootRef, className: cx('pdv', (selId || sel?.local) && 'has-sel', drawerMode !== 'auto' && 'drawer-' + drawerMode) },
        h(Style),
        !readOnly ? h(GenerationNotices, { t, api, project: projectId, store: props.store, sessionId: props.sessionId, insertDraft: props.insertDraft }) : null,
        h('header', { className: 'pdv-head' },
          h('div', { className: 'pdv-title' },
            props.headerLeading ?? h('h2', { className: 'pdv-title-text', title: `${binding.project.title}\n${binding.project.relPath ?? binding.project.dataFile}` }, payload?.data?.meta?.title ?? binding.project.title),
            !readOnly && props.enableCreate ? h('button', { type: 'button', className: 'pdv-btn', title: t('bind.createTitle'), onClick: openCreatePanel }, t('create.openBtn')) : null),
          h('nav', { className: 'pdv-nav' },
            navTabs.map(v => h('button', { key: v, className: cx('pdv-tab', !card && view === v && 'on'), onClick: () => { if (v === 'list') { openList('none'); return } setCard(null); setView(v); clearSelection() } },
              t('nav.' + v),
              counts && v === 'features' ? h('span', { className: 'n' }, counts.features) : null,
              counts && v === 'list' ? h('span', { className: 'n' }, counts.issuesOpen + counts.adjustmentsOpen) : null,
              counts && v === 'summary' && counts.issuesBlockOpen ? h('span', { className: 'n alert' }, counts.issuesBlockOpen) : null))),
          h('div', { className: 'pdv-sub' },
            h('span', { className: 'pdv-sub-meta' },
              payload ? h('span', null, `${t('top.rev')} ${payload.data.revision}`) : null,
              viewBranches.length ? h(Fragment, null, h('span', { className: 'dot' }), h('span', { className: 'branch', style: { cursor: 'pointer' }, title: `${t('code.branchTitle')}\n${viewBranches.join('\n')}`, onClick: jumpSummary }, viewBranches.length > 1 ? `${viewBranches[0]} +${viewBranches.length - 1}` : viewBranches[0])) : null,
              codeBadge ? h('span', { className: 'dot' }) : null),
            codeBadge),
          h('div', { className: 'pdv-head-actions' },
            props.headerTrailing ?? (readOnly ? null : h(Fragment, null,
              h('button', { className: 'pdv-btn', onClick: () => { void loadProjects(); void loadData(projectId); void loadCode(projectId); if (prdDoc) void ensurePrdDoc(true) } }, t('top.refresh')),
              h('button', { className: 'pdv-btn', onClick: doExport, disabled: !projectId }, t('top.export')))))),
        h('div', { className: 'pdv-body' },
          h('div', { className: cx('pdv-main', !card && view === 'features' && 'matrix-page'), onClick: e => { if (e.target === e.currentTarget) clearSelection() } }, main),
          sel && index && drawerState !== 'closed' ? h('div', { className: 'pdv-backdrop', onClick: clearSelection }) : null,
          sel && index && drawerState !== 'closed' ? h(Drawer, { ...ctx, fid: card, onClose: clearSelection }) : null),
        h(Toast, { toast }))
    }

    // ------------------------------------------------------------ 公共小部件
    function dimClass(ctx, id, extraMatch) {
      const isSel = ctx.selId === id
      const isRel = ctx.related.has(id)
      const hit = ctx.search && extraMatch !== undefined && extraMatch
      return cx('pdv-dimmable', isSel && 'is-sel', isRel && 'is-rel', hit && 'is-hit', ctx.recent.has(id) && 'is-recent')
    }

    const PRESETS = {
      block: { type: 'issue', prog: 'open', blockOnly: true, reviewOnly: false },
      issues: { type: 'issue', prog: 'open', blockOnly: false, reviewOnly: false },
      adj: { type: 'adjustment', prog: 'open', blockOnly: false, reviewOnly: false },
      closed: { type: 'all', prog: 'closed', blockOnly: false, reviewOnly: false },
      review: { type: 'all', prog: 'all', blockOnly: false, reviewOnly: true },
      none: { type: 'all', prog: 'open', blockOnly: false, reviewOnly: false },
    }

    function Kpi({ c, v, of, l, on, onClick }) {
      return h('button', { className: cx('pdv-kpi', !v && 'zero', on && 'on'), style: { '--c': c }, onClick, 'aria-pressed': on ? 'true' : 'false' },
        h('span', { className: 'v' }, v ?? 0, of !== undefined ? h('small', null, '/ ' + of) : null),
        h('span', { className: 'l' }, l))
    }

    function Mini({ ctx, id, onDouble }) {
      const e = ctx.index.byId.get(id)
      const label = e ? (e.item.title ?? e.item.name ?? '') : ''
      return h('span', {
        className: cx('pdv-mini', e && 'k-' + e.kind, dimClass(ctx, id), ctx.index.closed(id) && 'closed'),
        title: label, onClick: ev => { ev.stopPropagation(); ctx.select({ id }) },
        onDoubleClick: onDouble ? ev => { ev.stopPropagation(); onDouble(id) } : undefined,
      }, h('span', { className: 'pdv-id' }, id), label ? h('span', { className: 'lbl' }, truncate(label, 16)) : null)
    }

    const truncate = (s, n) => (String(s).length > n ? String(s).slice(0, n) + '…' : String(s))
    const matchText = (ctx, ...parts) => Boolean(ctx.search) && parts.some(p => p && String(p).toLowerCase().includes(ctx.search))

    function Prog({ ctx, kind, progress }) {
      return h('span', { className: cx('pdv-prog', 'pg-' + progress) }, ctx.t('p.' + progress))
    }

    // ------------------------------------------------------------ 功能矩阵
    const isFpDone = fp => Boolean(fp && (fp.state === 'done' || fp.state === 'verified'))

    /** 统一获取功能开发进度：优先使用服务端 derived.featureProgress，旧版离线快照自动同口径推导。 */
    function featureProgress(index, f) {
      const adjs = arr(index.derived.featureAdj[f.id]).map(id => index.byId.get(id)?.item).filter(Boolean)
      const pre = index.derived.featureProgress?.[f.id]
      if (pre) return { ...pre, adjs }
      const qs = arr(index.derived.featureQs[f.id]).map(id => index.byId.get(id)?.item).filter(Boolean)
      const adjTotal = adjs.length
      const adjDone = adjs.filter(a => index.closed(a.id)).length
      const adjActive = adjs.filter(a => a.progress !== 'dropped' && a.progress !== 'superseded')
      const qTotal = qs.length
      const qDone = qs.filter(q => index.closed(q.id)).length
      const qBlockOpen = qs.filter(q => q.sev === 'block' && !index.closed(q.id)).length
      let state = 'todo', source = 'derived'
      if (f.status === 'ok') { state = 'na'; source = 'status' }
      else if (adjTotal > 0) {
        if (adjDone === adjTotal) {
          if (f.progress === 'verified') { state = 'verified'; source = 'explicit' }
          else if (adjActive.length > 0 && adjActive.every(a => a.progress === 'verified')) { state = 'verified'; source = 'derived' }
          else { state = 'done'; source = 'derived' }
        } else if (adjs.some(a => a.progress === 'doing') || adjDone > 0) { state = 'doing'; source = 'derived' }
        else if (f.progress === 'doing') { state = 'doing'; source = 'explicit' }
        else { state = 'todo'; source = 'derived' }
      } else if (['todo', 'doing', 'done', 'verified'].includes(f.progress)) {
        state = f.progress; source = 'explicit'
      }
      return { state, source, adjDone, adjTotal, qDone, qTotal, qBlockOpen, adjs }
    }

    function renderFeatProgBadge(t, fp, { detailTip, withRatio = true } = {}) {
      if (!fp || fp.state === 'na') return null
      if (fp.state === 'verified') return h('span', { className: 'pdv-cnt verified', title: detailTip }, '✓✓ ' + t('fp.verified'))
      if (fp.state === 'done') return h('span', { className: 'pdv-cnt done', title: detailTip }, '✓ ' + t('fp.done'))
      if (fp.state === 'doing') return h('span', { className: 'pdv-cnt doing', title: detailTip }, '● ' + t('fp.doing') + (withRatio && fp.adjTotal ? ` ${fp.adjDone}/${fp.adjTotal}` : ''))
      return h('span', { className: 'pdv-cnt todo', title: detailTip }, '○ ' + t('fp.todo'))
    }

    function FeatureMatrix(ctx) {
      const { t, index } = ctx
      const { data, derived } = index
      const [statusFilter, setStatusFilter] = useState(null)
      const [progFilter, setProgFilter] = useState('all')
      const [blockOnly, setBlockOnly] = useState(false)
      const [reviewOnly, setReviewOnly] = useState(false)
      const [viewMode, setViewMode] = useState(() => {
        try {
          const saved = globalThis.localStorage?.getItem('pdv:featView')
          return saved === 'list' || saved === 'matrix' ? saved : 'matrix'
        } catch { return 'matrix' }
      })
      const [showExtra, setShowExtra] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth >= 1260))
      const switchView = mode => {
        setViewMode(mode)
        try { globalThis.localStorage?.setItem('pdv:featView', mode) } catch { /* 忽略 */ }
      }
      const blockFeatures = useMemo(() => new Set(arr(data.issues).filter(q => q.sev === 'block' && !index.closed(q.id)).flatMap(q => arr(q.features))), [data])
      const progCounts = useMemo(() => {
        const c = { all: 0, todo: 0, doing: 0, done: 0, na: 0 }
        for (const f of arr(data.features)) {
          c.all++
          const st = featureProgress(index, f).state
          if (st === 'done' || st === 'verified') c.done++
          else if (st === 'doing') c.doing++
          else if (st === 'na') c.na++
          else c.todo++
        }
        return c
      }, [index, data])
      const matchProg = f => {
        if (progFilter === 'all') return true
        const fp = featureProgress(index, f)
        if (progFilter === 'done') return isFpDone(fp)
        if (progFilter === 'doing') return fp.state === 'doing'
        if (progFilter === 'todo') return fp.state === 'todo'
        if (progFilter === 'na') return fp.state === 'na'
        return !isFpDone(fp) && fp.state !== 'na'
      }
      const visible = f => (!ctx.search || matchText(ctx, f.id, f.name, f.goal, ...arr(derived.featureQs[f.id]), ...arr(derived.featureAdj[f.id]))) && (!statusFilter || f.status === statusFilter) && matchProg(f) && (!blockOnly || blockFeatures.has(f.id)) && (!reviewOnly || f.review?.state === 'pending' || arr(derived.featureQs[f.id]).concat(arr(derived.featureAdj[f.id])).some(id => index.byId.get(id)?.item.review?.state === 'pending'))
      const objs = arr(data.objs), caps = arr(data.caps)
      const capLabelById = new Map(caps.map(c => [oid(c), oname(c)]))
      const cellFeatures = (o, c) => arr(data.features).filter(f => f.obj === oid(o) && f.cap === oid(c) && visible(f))
      const objFeatures = o => arr(data.features).filter(f => f.obj === oid(o) && visible(f))
      const orphan = arr(data.features).filter(f => (!objs.some(o => oid(o) === f.obj) || (viewMode === 'matrix' && !caps.some(c => oid(c) === f.cap))) && visible(f))
      const capCount = c => arr(data.features).filter(f => f.cap === oid(c) && visible(f)).length
      const objCount = o => arr(data.features).filter(f => f.obj === oid(o) && visible(f)).length
      const hasFilter = Boolean(ctx.search || statusFilter || progFilter !== 'all' || blockOnly || reviewOnly)
      const extraActiveCount = (statusFilter ? 1 : 0) + (blockOnly ? 1 : 0) + (reviewOnly ? 1 : 0)
      // 没有任何功能的能力列不显示；筛选态下进一步折叠空列空行，减少窄屏横向滚动
      const shownCaps = caps.filter(c => arr(data.features).some(f => f.cap === oid(c) && (!hasFilter || visible(f))))
      const shownObjs = hasFilter ? objs.filter(o => objCount(o) > 0) : objs

      return h(Fragment, null,
        h('div', { className: 'pdv-bar' },
          ctx.searchInput,
          h(Seg, { value: viewMode, onChange: switchView, options: [['matrix', t('feat.viewMatrix')], ['list', t('feat.viewList')]] }),
          h('div', { className: 'pdv-seg' },
            [
              ['all', `${t('filter.all')} ${progCounts.all}`],
              ['todo', `${t('fp.todo')} ${progCounts.todo}`],
              ['doing', `${t('fp.doing')} ${progCounts.doing}`],
              ['done', `${t('fp.done')} ${progCounts.done}`],
              ...(progCounts.na ? [['na', `${t('fs.ok')} ${progCounts.na}`]] : []),
            ].map(([v, lb]) =>
              h('button', { key: v, className: progFilter === v ? 'on' : '', onClick: () => setProgFilter(v) }, lb))),
          h('button', {
            type: 'button',
            className: cx('pdv-btn', (showExtra || extraActiveCount > 0) && 'pri'),
            onClick: () => setShowExtra(v => !v),
          }, `${t('feat.filters')}${extraActiveCount ? ` (${extraActiveCount})` : ''} ${showExtra ? '▴' : '▾'}`),
          showExtra ? h('div', { className: 'pdv-fbar-extra' },
            h('span', { className: 'lbl' }, t('filter.status')),
            h('div', { className: 'pdv-seg' },
              h('button', { className: !statusFilter ? 'on' : '', onClick: () => setStatusFilter(null) }, t('filter.all')),
              ['new', 'change', 'minor', 'ok', 'pending'].map(s => h('button', { key: s, className: statusFilter === s ? 'on' : '', onClick: () => setStatusFilter(statusFilter === s ? null : s) }, t('fs.' + s)))),
            h('span', { className: 'sep' }),
            h('label', { className: 'pdv-check' }, h('input', { type: 'checkbox', checked: blockOnly, onChange: e => setBlockOnly(e.target.checked) }), t('filter.blockOnly')),
            h('label', { className: 'pdv-check' }, h('input', { type: 'checkbox', checked: reviewOnly, onChange: e => setReviewOnly(e.target.checked) }), t('filter.reviewOnly')),
            h('span', { className: 'pdv-spacer' }),
            h('div', { className: 'pdv-legend' },
              ['new', 'change', 'minor', 'ok', 'pending'].map(s => h('span', { key: s, className: 'st-' + s }, h('i'), t('fs.' + s))),
              h('span', { className: 'pdv-cnt todo' }, '○ ' + t('fp.todo')),
              h('span', { className: 'pdv-cnt doing' }, '● ' + t('fp.doing')),
              h('span', { className: 'pdv-cnt done' }, '✓ ' + t('fp.done')),
              h('span', { className: 'pdv-cnt q' }, 'Q'), h('span', null, t('legend.q')),
              h('span', { className: 'pdv-cnt a' }, 'A'), h('span', null, t('legend.a')))) : null),
        viewMode === 'list'
          ? h('div', { className: 'pdv-mwrap', style: { border: 0, background: 'transparent' } },
            h('div', { className: 'pdv-flist' },
              shownObjs.map(o => {
                const list = objFeatures(o)
                return h('section', { key: oid(o), className: 'pdv-fgroup' },
                  h('div', { className: 'pdv-fgroup-hd' },
                    h('span', { className: 'obj' }, oname(o)),
                    osub(o) ? h('small', null, osub(o)) : null,
                    h('span', { className: 'cnt' }, t('matrix.count', { n: list.length }))),
                  h('div', { className: 'pdv-fgrid' },
                    list.map(f => h(FeatureChip, { key: f.id, ctx, f, blk: blockFeatures.has(f.id), capLabel: capLabelById.get(f.cap) || f.cap }))))
              }),
              orphan.length ? h('section', { className: 'pdv-fgroup' },
                h('div', { className: 'pdv-fgrid' },
                  orphan.map(f => h(FeatureChip, { key: f.id, ctx, f, blk: blockFeatures.has(f.id), capLabel: capLabelById.get(f.cap) || f.cap })))) : null,
              !shownObjs.length && !orphan.length ? h('div', { className: 'pdv-hint', style: { padding: 20, textAlign: 'center' } }, t('list.empty')) : null))
          : h(Fragment, null,
            h('div', { className: 'pdv-mwrap' },
              h('table', { className: 'pdv-matrix' },
                h('thead', null, h('tr', null,
                  h('th', { className: 'corner' }, t('matrix.corner')),
                  shownCaps.map(c => h('th', { key: oid(c) }, h('span', { className: 'cap' }, oname(c)), h('span', { className: 'cnt' }, t('matrix.count', { n: capCount(c) })))))),
                h('tbody', null, shownObjs.map(o => h('tr', { key: oid(o) },
                  h('td', { className: 'rowh', title: osub(o) || oname(o) }, h('span', { className: 'obj' }, oname(o)), osub(o) ? h('small', null, osub(o)) : null, h('span', { className: 'cnt' }, t('matrix.count', { n: objCount(o) }))),
                  shownCaps.map(c => { const fs = cellFeatures(o, c); return h('td', { key: oid(c), className: fs.length ? '' : 'empty' }, fs.map(f => h(FeatureChip, { key: f.id, ctx, f, blk: blockFeatures.has(f.id) }))) })))))),
            orphan.length ? h('div', { style: { marginTop: 10 } }, orphan.map(f => h(FeatureChip, { key: f.id, ctx, f }))) : null),
        h('div', { className: 'pdv-hint', style: { marginTop: 6 } }, t('matrix.hint')))
    }

    function FeatureChip({ ctx, f, blk, capLabel }) {
      const rem = ctx.index.derived.featureRemaining[f.id] ?? { qs: 0, adj: 0 }
      const fp = featureProgress(ctx.index, f)
      const missing = !ctx.index.data.cards[f.id]
      const review = f.review?.state === 'pending'
      const detailTip = ctx.t('fp.detail', { ad: fp.adjDone, at: fp.adjTotal, qd: fp.qDone, qt: fp.qTotal })
      return h('div', {
        className: cx('pdv-chip', 'st-' + f.status, isFpDone(fp) && 'is-done', dimClass(ctx, f.id, matchText(ctx, f.id, f.name))),
        title: `${f.id} ${f.name}（${ctx.t('fs.' + f.status)} · ${ctx.t('fp.' + fp.state)} · ${detailTip}）`, tabIndex: 0, role: 'button',
        onKeyDown: e => { if (e.key === 'Enter') { e.preventDefault(); ctx.openCard(f.id) } else if (e.key === ' ') { e.preventDefault(); ctx.select({ id: f.id }) } },
        onClick: e => { e.stopPropagation(); if (e.detail >= 2) return; ctx.select({ id: f.id }, { delayDrawer: e.detail === 1 }) },
        onDoubleClick: e => { e.stopPropagation(); ctx.openCard(f.id) },
      },
      h('button', { className: 'open', title: ctx.t('drawer.openCard'), onClick: e => { e.stopPropagation(); ctx.openCard(f.id) } }, '›'),
      h('span', { className: 'nm' }, h('span', { className: 'pdv-id' }, f.id), f.name),
      h('span', { className: 'meta' },
        capLabel ? h('span', { className: 'cap-tag' }, capLabel) : null,
        h('span', { className: 'st' }, ctx.t('fs.' + f.status)),
        renderFeatProgBadge(ctx.t, fp, { detailTip }),
        blk ? h('span', { className: 'pdv-cnt blk' }, ctx.t('stat.block')) : null,
        rem.qs ? h('span', { className: 'pdv-cnt q', title: ctx.t('legend.q') }, `Q ${rem.qs}`) : null,
        rem.adj ? h('span', { className: 'pdv-cnt a', title: ctx.t('legend.a') }, `A ${rem.adj}`) : null,
        review ? h('span', { className: 'pdv-cnt rv' }, '⟳ ' + ctx.t('flag.review')) : null,
        missing ? h('span', { className: 'pdv-cnt miss' }, ctx.t('card.missing')) : null))
    }

    // ------------------------------------------------------------ 总清单
    function ChecklistView(ctx) {
      const { t, index } = ctx
      const rows = index.derived.rows
      const init = PRESETS[ctx.preset?.kpi] ?? PRESETS.none
      const [type, setType] = useState(init.type)
      const [prog, setProg] = useState(init.prog)
      const [group, setGroup] = useState('none')
      const [reviewOnly, setReviewOnly] = useState(init.reviewOnly)
      const [blockOnly, setBlockOnly] = useState(init.blockOnly)
      const [foldClosed, setFoldClosed] = useState(init.prog !== 'closed')
      const [folded, setFolded] = useState(() => new Set())
      const featureName = id => index.byId.get(id)?.item.name ?? id
      const filtered = rows.filter(r =>
        (type === 'all' || r.kind === type)
        && (prog === 'all' || (prog === 'open' ? !r.closed : r.closed) || (prog === 'open' && r.closed))
        && (!reviewOnly || r.review)
        && (!blockOnly || (r.sev === 'block' && !r.closed))
        && (!ctx.search || matchText(ctx, r.id, r.title, r.features.join(' '), r.features.map(featureName).join(' '))))
      const openRows = filtered.filter(r => !r.closed || prog !== 'open')
      const closedRows = prog === 'open' ? filtered.filter(r => r.closed) : []
      const sevOrder = { block: 0, impact: 1, low: 2 }
      const sorted = list => [...list].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'issue' ? -1 : 1) || ((sevOrder[a.sev] ?? 3) - (sevOrder[b.sev] ?? 3)) || natural(a.id, b.id))
      const groups = (() => {
        if (group === 'none') return [{ key: '', label: '', rows: sorted(openRows) }]
        const map = new Map()
        const put = (key, label, r) => { if (!map.has(key)) map.set(key, { key, label, rows: [] }); map.get(key).rows.push(r) }
        for (const r of openRows) {
          if (group === 'feature') { if (!r.features.length) put('-', '—', r); for (const f of r.features) put(f, `${f} ${featureName(f)}`, r) }
          else if (group === 'sev') put(r.kind === 'issue' ? r.sev : 'adj-' + r.nature, r.kind === 'issue' ? t('sev.' + r.sev) : t('kind.adjustment') + ' · ' + t('an.' + r.nature), r)
          else if (group === 'nature') put(r.kind === 'issue' ? r.type : r.nature, r.kind === 'issue' ? r.type : t('an.' + r.nature), r)
          else put(r.progress, t('p.' + r.progress), r)
        }
        return [...map.values()].sort((a, b) => natural(a.key, b.key)).map(g => ({ ...g, rows: sorted(g.rows) }))
      })()
      const toggleFold = key => setFolded(s => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n })
      const natureCls = n => (n === 'new' ? 'st-new' : n === 'ok' ? 'st-ok' : n === 'defer' || n === 'pending' || n === 'confirm' ? 'st-pending' : 'st-change')
      const rowEl = r => h('tr', { key: r.id + (r._g ?? ''), className: cx('row', 'k-' + r.kind, r.closed && 'closed', dimClass(ctx, r.id)), tabIndex: 0, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ctx.select({ id: r.id }) } }, onClick: () => ctx.select({ id: r.id }) },
        h('td', { className: 'idc' }, h('span', { className: 'pdv-id' }, r.id)),
        h('td', null, h('span', { className: cx('pdv-kind', 'k-' + r.kind) }, r.kind === 'issue' ? r.type : t('kind.adjustment'))),
        h('td', null, h('span', { className: 'ttl' }, r.title)),
        h('td', null, r.kind === 'issue' ? h('span', { className: cx('pdv-pill', 'sev-' + r.sev, r.sev === 'block' && !r.closed && 'solid') }, t('sev.' + r.sev)) : h('span', { className: cx('pdv-pill', natureCls(r.nature)) }, t('an.' + r.nature))),
        h('td', null, h(Prog, { ctx, kind: r.kind, progress: r.progress })),
        h('td', null, r.features.map(f => h(Mini, { key: f, ctx, id: f, onDouble: ctx.openCard }))),
        h('td', null,
          r.review ? h('span', { className: 'pdv-flag' }, '⟳ ' + t('flag.review')) : null,
          r.blockedBy && r.blockedBy.length ? h('span', { className: 'pdv-flag blk' }, t('flag.blocked', { ids: r.blockedBy.join('、') })) : null),
        h('td', { className: 'pdv-hint' }, shortDate(r.lastChange)))
      return h(Fragment, null,
        h('div', { className: 'pdv-bar pdv-sticky-bar' },
          ctx.searchInput,
          h('span', { className: 'lbl' }, t('list.type')), h(Seg, { value: type, onChange: setType, options: [['all', t('list.typeAll')], ['issue', t('list.typeIssue')], ['adjustment', t('list.typeAdj')]] }),
          h('span', { className: 'sep' }),
          h('span', { className: 'lbl' }, t('list.progress')), h(Seg, { value: prog, onChange: setProg, options: [['open', t('list.open')], ['closed', t('list.closed')], ['all', t('list.allProgress')]] }),
          h('span', { className: 'sep' }),
          h('span', { className: 'lbl' }, t('list.group')), h(Seg, { value: group, onChange: setGroup, options: [['none', t('group.none')], ['feature', t('group.feature')], ['sev', t('group.sev')], ['nature', t('group.nature')], ['progress', t('group.progress')]] }),
          h('span', { className: 'sep' }),
          h('label', { className: 'pdv-check' }, h('input', { type: 'checkbox', checked: blockOnly, onChange: e => setBlockOnly(e.target.checked) }), t('stat.block')),
          h('label', { className: 'pdv-check' }, h('input', { type: 'checkbox', checked: reviewOnly, onChange: e => setReviewOnly(e.target.checked) }), t('filter.reviewOnly'))),
        h('div', { className: 'pdv-twrap' }, h('table', { className: 'pdv-table' },
          h('thead', null, h('tr', null, ['id', 'kind', 'title', 'level', 'progress', 'features', 'flags', 'changed'].map(k => h('th', { key: k }, t('list.col.' + k))))),
          h('tbody', null,
            groups.map(g => h(Fragment, { key: g.key },
              g.label ? h('tr', { className: 'grp', onClick: () => toggleFold(g.key) }, h('td', { colSpan: 8 }, (folded.has(g.key) ? '▸ ' : '▾ ') + g.label, h('span', { className: 'n' }, g.rows.length))) : null,
              folded.has(g.key) ? null : g.rows.map(r => rowEl({ ...r, _g: g.key })))),
            closedRows.length ? h(Fragment, null,
              h('tr', { className: 'grp done', onClick: () => setFoldClosed(!foldClosed) }, h('td', { colSpan: 8 }, (foldClosed ? '▸ ✓ ' : '▾ ✓ ') + t('list.closedFold', { n: closedRows.length }))),
              foldClosed ? null : sorted(closedRows).map(rowEl)) : null,
            !openRows.length && !closedRows.length ? h('tr', null, h('td', { colSpan: 8, className: 'pdv-hint' }, t('list.empty'))) : null))))
    }

    function Seg({ value, onChange, options }) {
      return h('div', { className: 'pdv-seg' }, options.map(([v, label]) => h('button', { key: v, className: value === v ? 'on' : '', onClick: () => onChange(v) }, label)))
    }

    /** 零依赖轻量交互画布：free 模式支持拖拽平移/缩放/适应/全屏；horizontal 模式锁定默认清晰尺寸、仅横向拖动、全屏自动放大。 */
    function ZoomCanvas({ t, mode = 'free', minHeight = 320, className, onBgClick, children }) {
      const vpRef = useRef(null)
      const stageRef = useRef(null)
      const [tf, setTf] = useState({ scale: 1, x: 0, y: 0 })
      const scaleRef = useRef(1)
      scaleRef.current = tf.scale
      const [full, setFull] = useState(false)
      const [panning, setPanning] = useState(false)
      const dragRef = useRef(null)
      const didDragRef = useRef(false)
      const isHoriz = mode === 'horizontal'
      const clamp = s => Math.round(Math.min(2.2, Math.max(0.3, s)) * 100) / 100

      const zoomBy = useCallback((factor) => {
        const vp = vpRef.current
        setTf(prev => {
          const nextScale = clamp(prev.scale * factor)
          if (!vp) return { ...prev, scale: nextScale }
          const cx = vp.clientWidth / 2, cy = vp.clientHeight / 2
          const ratio = nextScale / prev.scale
          return { scale: nextScale, x: Math.round(cx - (cx - prev.x) * ratio), y: Math.round(cy - (cy - prev.y) * ratio) }
        })
      }, [])

      const measureRaw = useCallback(() => {
        const st = stageRef.current
        if (!st) return { rawW: 0, rawH: 0 }
        const content = st.firstElementChild || st
        const curScale = scaleRef.current || 1
        let rawW = 0, rawH = 0
        const isSvg = String(content.tagName || '').toLowerCase() === 'svg'
        if (isSvg) {
          rawW = parseFloat(content.style?.width) || content.viewBox?.baseVal?.width || 0
          rawH = parseFloat(content.style?.height) || content.viewBox?.baseVal?.height || 0
        } else {
          rawW = content.scrollWidth || content.offsetWidth || 0
          rawH = content.scrollHeight || content.offsetHeight || 0
        }
        if (!rawW || !rawH) {
          const rect = content.getBoundingClientRect()
          rawW = rect.width ? rect.width / curScale : 0
          rawH = rect.height ? rect.height / curScale : 0
        }
        return { rawW, rawH }
      }, [])

      const fitView = useCallback((maxScale = 1, minScale = 0.3) => {
        const vp = vpRef.current
        if (!vp) { setTf({ scale: 1, x: 0, y: 0 }); return }
        const vw = vp.clientWidth, vh = vp.clientHeight
        const { rawW, rawH } = measureRaw()
        if (!vw || !vh || !rawW || !rawH) return
        const padX = 48, padY = 64
        const cap = typeof maxScale === 'number' ? maxScale : 1
        const floor = typeof minScale === 'number' ? minScale : 0.3
        const s = clamp(Math.max(floor, Math.min(cap, Math.min((vw - padX) / rawW, (vh - padY) / rawH))))
        const visW = (rawW + padX) * s
        const visH = (rawH + padY) * s
        const x = visW > vw ? 12 : Math.round((vw - visW) / 2)
        const y = Math.round(Math.max(12, (vh - visH) / 2))
        setTf({ scale: s, x, y })
      }, [measureRaw])

      const resetView = useCallback(() => { setTf({ scale: 1, x: 0, y: 0 }) }, [])

      useEffect(() => {
        if (!full) {
          if (isHoriz) setTf({ scale: 1, x: 0, y: 0 })
          return undefined
        }
        // 横向锁定模式进入全屏后默认清晰显示（至少 100%，小图自动放大至最高 135%），且全屏支持自由缩放平移
        let rafId
        if (isHoriz) {
          rafId = requestAnimationFrame(() => fitView(1.35, 1))
        }
        const onKey = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); setFull(false) } }
        window.addEventListener('keydown', onKey, true)
        return () => {
          if (rafId) cancelAnimationFrame(rafId)
          window.removeEventListener('keydown', onKey, true)
        }
      }, [full, isHoriz, fitView])

      useEffect(() => {
        const vp = vpRef.current
        if (!vp || (isHoriz && !full)) return undefined
        const onWheel = ev => {
          if (!ev.ctrlKey && !ev.metaKey && !full) return
          ev.preventDefault()
          const rect = vp.getBoundingClientRect()
          const mx = ev.clientX - rect.left, my = ev.clientY - rect.top
          const factor = ev.deltaY < 0 ? 1.12 : 1 / 1.12
          setTf(prev => {
            const nextScale = clamp(prev.scale * factor)
            const ratio = nextScale / prev.scale
            return { scale: nextScale, x: Math.round(mx - (mx - prev.x) * ratio), y: Math.round(my - (my - prev.y) * ratio) }
          })
        }
        vp.addEventListener('wheel', onWheel, { passive: false })
        return () => vp.removeEventListener('wheel', onWheel)
      }, [full, isHoriz])

      const onMouseDown = ev => {
        if (ev.button !== 0 && ev.button !== 1) return
        if (ev.target.closest?.('button,input,textarea,select,a,.pdv-zc-bar')) return
        const vp = vpRef.current
        const horizOnly = isHoriz && !full
        dragRef.current = { sx: ev.clientX, sy: ev.clientY, ox: horizOnly ? (vp?.scrollLeft ?? 0) : tf.x, oy: tf.y }
        didDragRef.current = false
        const onMove = me => {
          const d = dragRef.current
          if (!d) return
          const dx = me.clientX - d.sx, dy = me.clientY - d.sy
          if (!didDragRef.current && (horizOnly ? Math.abs(dx) > 4 : Math.hypot(dx, dy) > 4)) {
            didDragRef.current = true
            setPanning(true)
          }
          if (!didDragRef.current) return
          if (horizOnly) {
            if (vp) vp.scrollLeft = Math.max(0, d.ox - dx)
          } else {
            setTf(prev => ({ ...prev, x: Math.round(d.ox + dx), y: Math.round(d.oy + dy) }))
          }
        }
        const onUp = () => {
          dragRef.current = null
          setPanning(false)
          window.removeEventListener('mousemove', onMove)
          window.removeEventListener('mouseup', onUp)
        }
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
      }

      const onClickCapture = ev => {
        if (didDragRef.current) { didDragRef.current = false; ev.stopPropagation(); ev.preventDefault() }
      }

      const lockNormal = isHoriz && !full
      const panStyle = !lockNormal && (tf.x || tf.y) ? { transform: `translate(${tf.x}px, ${tf.y}px)` } : undefined
      const zoomStyle = !lockNormal && tf.scale !== 1 ? { zoom: tf.scale } : undefined

      return h(Fragment, null,
        full ? h('div', { className: 'pdv-zc-backdrop', onClick: () => setFull(false) }) : null,
        h('div', { className: cx('pdv-zc', isHoriz && 'is-horiz', full && 'is-full', className), style: full || isHoriz ? undefined : { minHeight } },
          h('div', { className: 'pdv-zc-bar', onClick: e => e.stopPropagation() },
            (!isHoriz || full) ? h(Fragment, null,
              h('button', { type: 'button', title: '缩小', onClick: () => zoomBy(1 / 1.18) }, '−'),
              h('button', { type: 'button', className: 'pct', title: t('zc.reset'), onClick: resetView }, `${Math.round(tf.scale * 100)}%`),
              h('button', { type: 'button', title: '放大', onClick: () => zoomBy(1.18) }, '+'),
              h('span', { className: 'sep' }),
              h('button', { type: 'button', onClick: () => fitView(1) }, t('zc.fit'))) : null,
            h('button', { type: 'button', onClick: () => setFull(v => !v) }, full ? '✕ ' + t('zc.exitFull') : '⤢ ' + t('zc.full'))),
          h('div', {
            ref: vpRef,
            className: cx('pdv-zc-vp', panning && 'panning'),
            onMouseDown,
            onClickCapture,
            onClick: ev => { if (ev.target === vpRef.current || ev.target === stageRef.current) onBgClick?.() },
          },
          h('div', { className: 'pdv-zc-stage', style: panStyle },
            h('div', { ref: stageRef, className: 'pdv-zc-zoom', style: zoomStyle }, children))),
          h('div', { className: 'pdv-zc-hint' }, isHoriz ? (full ? t('zc.horizFullHint') : t('zc.horizHint')) : (full ? t('zc.fullHint') : t('zc.hint')))))
    }

    const natural = (a, b) => String(a).localeCompare(String(b), 'zh', { numeric: true })

    // ------------------------------------------------------------ 完整卡片
    const normRel = x => (typeof x === 'string' ? { id: x } : (x && typeof x === 'object' && x.id ? x : null))

    function cardModel(card) {
      const stages = arr(card.stages)
      const nodes = new Map()
      const put = (id, kind, item, col) => { if (id) nodes.set(id, { id, kind, item, col }) }
      for (const p of arr(card.pre)) put(p.id, 'pre', p, 0)
      stages.forEach((st, i) => { for (const s of arr(card.steps?.[st.id])) put(s.id, 'step', s, i) })
      for (const r of arr(card.rules)) put(r.id, 'rule', r)
      for (const x of arr(card.adj)) put(x.id, 'adj', x)
      for (const x of arr(card.qs)) put(x.id, 'qs', x)
      for (const x of arr(card.compat)) put(x.id, 'compat', x)
      for (const raw of arr(card.related)) {
        const x = normRel(raw)
        if (x) put(x.id, 'related', x)
      }
      // 关联：links + 步骤上的 rules，双向
      const rel = new Map()
      const link = (a, b) => { if (!a || !b || a === b) return; if (!rel.has(a)) rel.set(a, new Set()); if (!rel.has(b)) rel.set(b, new Set()); rel.get(a).add(b); rel.get(b).add(a) }
      for (const n of nodes.values()) {
        for (const l of arr(n.item.links)) link(n.id, l)
        for (const r of arr(n.item.rules)) link(n.id, r)
      }
      if (card.banner?.adj) link(card.banner.adj, card.banner.adj)
      return { stages, nodes, rel }
    }

    function CardView(ctx) {
      const { t, index, fid } = ctx
      const f = index.byId.get(fid)?.item
      const card = index.data.cards[fid]
      const fp = f ? featureProgress(index, f) : null
      const hasImpl = Boolean(card?.impl || isFpDone(fp) || fp?.state === 'doing' || fp?.adjs?.some(a => a.progress !== 'todo'))
      const defaultLayout = (isFpDone(fp) || Boolean(card?.impl)) ? 'mind' : 'flow'
      const [mode, setMode] = useState('full')
      const [layout, setLayout] = useState(defaultLayout)
      const [leadOpen, setLeadOpen] = useState(false)
      const [layers, setLayers] = useState({ steps: true, adj: true, qs: true, compat: true, related: true })
      useEffect(() => {
        setLeadOpen(false)
        const initLay = ctx.cardInit?.fid === fid ? ctx.cardInit.layout : null
        if (initLay === 'simple') { setMode('simple') }
        else if (initLay === 'mind' || initLay === 'flow') { setMode('full'); setLayout(initLay) }
        else { setMode('full'); setLayout(defaultLayout) }
      }, [fid, defaultLayout, ctx.cardInit?.n])
      if (!f) return h('div', { className: 'pdv-empty' }, fid)
      const activeLayout = hasImpl ? layout : 'flow'
      const rem = index.derived.featureRemaining[fid] ?? { qs: 0, adj: 0 }
      const relatedItems = arr(card?.related).map(normRel).filter(Boolean)
      const layerCounts = {
        steps: arr(card?.pre).length + Object.values(card?.steps ?? {}).reduce((s, a) => s + arr(a).length, 0),
        adj: arr(card?.adj).length,
        qs: arr(card?.qs).length,
        compat: arr(card?.compat).length,
        related: relatedItems.length,
      }
      const header = h(Fragment, null,
        h('div', { className: 'pdv-crumb' },
          h('button', { className: 'pdv-btn', onClick: ctx.onBack }, '← ' + t('card.back')),
          h('span', { className: 'pdv-hint' }, t('nav.features') + ' › '), h('b', null, `${fid} ${f.name}`),
          h('span', { className: 'pdv-spacer' }),
          ctx.hasPrd && (f.prdRef || f.prd) ? h('button', { className: 'pdv-btn', onClick: () => ctx.openPrdAt(f.prdRef || f.prd) }, t('prdDoc.locate')) : null,
          h(Seg, { value: mode, onChange: setMode, options: [['full', t('card.full')], ['simple', t('card.simple')]] })),
        h('div', { className: cx('pdv-chead', 'st-' + f.status) },
          h('div', { className: 'top' },
            h('span', { className: 'pdv-id' }, fid),
            h('span', { className: 't' }, card?.title ?? f.name),
            h('span', { className: cx('pdv-pill', 'st-' + f.status) }, t('fs.' + f.status)),
            renderFeatProgBadge(t, fp),
            rem.qs ? h('span', { className: 'pdv-cnt q' }, `Q ${rem.qs}`) : null,
            rem.adj ? h('span', { className: 'pdv-cnt a' }, `A ${rem.adj}`) : null,
            f.review?.state === 'pending' ? h('span', { className: 'pdv-cnt rv' }, '⟳ ' + t('flag.review')) : null),
          card?.meta ? h('div', { className: 'meta' }, arr(card.meta).map((m, i) => h('span', { key: i }, Array.isArray(m) ? h(Fragment, null, m[0], h('b', null, m[1])) : String(m)))) : null,
          card?.lead ? h('div', { className: cx('lead', !leadOpen && card.lead.length > 72 && 'clamped'), title: !leadOpen ? t('drawer.expand') : undefined, onClick: () => setLeadOpen(v => !v) }, card.lead) : null,
          card?.banner ? h('div', { className: cx('pdv-banner', dimClass(ctx, card.banner.adj)), onClick: e => { e.stopPropagation(); ctx.select({ id: card.banner.adj }) } }, h('span', { className: 'pdv-id' }, card.banner.adj), ' ', card.banner.text) : null))
      if (mode === 'simple' || !card) {
        return h(Fragment, null, header, !card ? h('div', { className: 'pdv-hint', style: { marginBottom: 8 } }, t('card.missing')) : null, h(SimpleCard, { ctx, f }))
      }
      return h(Fragment, null, header,
        h('div', { className: 'pdv-bar' },
          hasImpl ? h(Seg, { value: activeLayout, onChange: v => { ctx.select(null); setLayout(v) }, options: [['mind', t('card.layoutMind')], ['flow', t('card.layoutBoard')]] }) : null,
          hasImpl && activeLayout === 'flow' ? h('span', { className: 'sep' }) : null,
          activeLayout === 'flow' ? ['steps', 'adj', 'qs', 'compat', 'related'].map(k => h('label', { key: k, className: cx('pdv-check', 'L-' + k), style: { color: 'var(--L)', fontWeight: 600, opacity: layerCounts[k] ? 1 : 0.45 } },
            h('input', { type: 'checkbox', checked: layers[k], onChange: e => setLayers({ ...layers, [k]: e.target.checked }) }),
            t('layer.' + k),
            layerCounts[k] ? h('span', { className: 'pdv-hint', style: { fontWeight: 400 } }, `(${layerCounts[k]})`) : null)) : null,
          h('span', { className: 'pdv-spacer' }),
          h('span', { className: 'pdv-hint' }, activeLayout === 'mind' ? t('card.mindHint') : t('card.flowHint'))),
        activeLayout === 'mind'
          ? h(MindMapView, { ctx, fid, f, card })
          : h(FullCard, { ctx, fid, card, layers }))
    }

    /** 精简去文字的关系流程图：阶段横向推进 + 下方紧凑治理区 + 点击绘制真实 SVG 关系连线。 */
    function FullCard({ ctx, fid, card, layers }) {
      const { t, index } = ctx
      const model = useMemo(() => cardModel(card), [card])
      const { stages } = model
      const wrapRef = useRef(null)
      const gridRef = useRef(null)
      const [lines, setLines] = useState([])
      const [size, setSize] = useState({ w: 0, h: 0 })
      const selLocal = ctx.sel?.local && ctx.sel.fid === fid ? ctx.sel.local.id : (ctx.sel?.id && model.nodes.has(ctx.sel.id) ? ctx.sel.id : null)
      const relLocal = selLocal ? (model.rel.get(selLocal) ?? new Set()) : new Set()
      const pick = node => ev => {
        ev.stopPropagation()
        if (!node) return
        const anchor = anchorOf(ev)
        const globalKinds = { adj: true, qs: true, related: true }
        if (globalKinds[node.kind] && index.byId.has(node.id)) ctx.select({ id: node.id, cardLocal: node.id }, { anchor })
        else ctx.select({ local: node, fid }, { anchor })
      }
      const nodeCls = id => cx('pdv-dimmable', selLocal === id && 'is-sel', relLocal.has(id) && 'is-rel', ctx.recent.has(id) && 'is-recent')

      const recompute = useCallback(() => {
        const grid = gridRef.current
        if (!grid) return
        setSize({ w: grid.scrollWidth, h: grid.scrollHeight })
        if (!selLocal) { setLines([]); return }
        const base = grid.getBoundingClientRect()
        const sx = base.width && grid.offsetWidth ? base.width / grid.offsetWidth : 1
        const sy = base.height && grid.offsetHeight ? base.height / grid.offsetHeight : 1
        const esc = s => String(s).replace(/["\\]/g, '\\$&')
        const find = id => grid.querySelector(`[data-nid="${esc(id)}"]`) ?? grid.querySelector(`[data-nid^="${esc(id)}@"]`)
        const from = find(selLocal)
        if (!from) { setLines([]); return }
        const box = el => { const r = el.getBoundingClientRect(); return { x: (r.left - base.left) / sx, y: (r.top - base.top) / sy, w: r.width / sx, h: r.height / sy } }
        const a = box(from)
        const out = []
        for (const id of relLocal) {
          const el = find(id)
          if (!el) continue
          const b = box(el)
          const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2
          const vertGap = Math.abs(by - ay) > Math.max(a.h, b.h) * 0.9
          let p, end
          if (vertGap) {
            const sy = by > ay ? a.y + a.h : a.y
            const ey = by > ay ? b.y : b.y + b.h
            const my = (sy + ey) / 2
            p = `M${ax} ${sy} C${ax} ${my} ${bx} ${my} ${bx} ${ey}`
            end = [bx, ey]
          } else {
            const sx = bx >= ax ? a.x + a.w : a.x, ex = bx >= ax ? b.x : b.x + b.w
            const mx = (sx + ex) / 2
            p = `M${sx} ${ay} C${mx} ${ay} ${mx} ${by} ${ex} ${by}`
            end = [ex, by]
          }
          out.push({ id, d: p, end })
        }
        setLines(out)
      }, [selLocal, relLocal.size, layers])
      useLayoutEffect(() => { recompute() }, [recompute, card])
      useEffect(() => {
        const grid = gridRef.current
        if (!grid || typeof ResizeObserver === 'undefined') return undefined
        const ro = new ResizeObserver(() => recompute())
        ro.observe(grid)
        return () => ro.disconnect()
      }, [recompute])

      const globalItem = id => index.byId.get(id)?.item
      const rulesById = new Map(arr(card.rules).map(r => [r.id, r]))
      const relatedList = arr(card.related).map(normRel).filter(Boolean)

      const stepNode = s => h('div', { key: s.id, 'data-nid': s.id, className: cx('pdv-node', s.tag && 'tag-' + tagKey(s.tag), nodeCls(s.id)), title: s.d || s.t, onClick: pick(model.nodes.get(s.id)) },
        h('div', { className: 'hd' }, h('span', { className: 'pdv-id' }, s.id), h('b', null, s.t), s.tag ? h('span', { className: 'pdv-tagp' }, s.tag) : null),
        s.d ? h('div', { className: 'd' }, s.d) : null,
        arr(s.rules).length ? h('div', { className: 'rules' }, arr(s.rules).map(rid => {
          const r = rulesById.get(rid)
          return h('span', { key: rid, 'data-nid': rid + '@' + s.id, className: cx('pdv-rule', nodeCls(rid)), title: r?.what ?? r?.name ?? '', onClick: pick(model.nodes.get(rid) ?? { id: rid, kind: 'rule', item: r ?? { id: rid } }) },
            h('span', { className: 'pdv-id' }, rid), r ? truncate(r.name ?? '', 12) : '')
        })) : null)

      const preNode = p => h('div', { key: p.id, 'data-nid': p.id, className: cx('pdv-node pre', nodeCls(p.id)), title: p.act ? `${p.cond}\n→ ${p.act}` : p.cond, onClick: pick(model.nodes.get(p.id)) },
        h('div', { className: 'hd' }, h('span', { className: 'pdv-id' }, p.id), h('b', null, p.cond)))

      const spanEl = (x, kind) => {
        const g = globalItem(x.id)
        const closed = index.closed(x.id)
        const sevCls = kind === 'qs' && g ? 'sev-' + g.sev : kind === 'adj' && g ? 'st-' + (g.status === 'new' ? 'new' : g.status === 'ok' ? 'ok' : 'change') : kind === 'compat' ? 'st-pending' : ''
        const title = kind === 'compat' ? (x.name ?? x.id) : (g?.title ?? x.id)
        return h('div', { key: x.id, 'data-nid': x.id, className: cx('pdv-span', sevCls, closed && 'closed', nodeCls(x.id), ctx.selId === x.id && 'is-sel', ctx.related.has(x.id) && 'is-rel'), title, onClick: pick(model.nodes.get(x.id)) },
          h('div', { className: 'row' },
            h('span', { className: 'pdv-id' }, x.id),
            h('span', { className: 'tt' }, title),
            g && (kind === 'adj' || kind === 'qs') ? h(Prog, { ctx, kind, progress: g.progress }) : null,
            g?.review?.state === 'pending' ? h('span', { className: 'pdv-flag', style: { display: 'inline' } }, '⟳') : null))
      }

      const relChip = r => {
        const fRef = index.byId.get(r.id)?.item
        const fp = fRef ? featureProgress(index, fRef) : null
        const node = model.nodes.get(r.id) ?? { id: r.id, kind: 'related', item: r }
        return h('span', {
          key: r.id, 'data-nid': r.id,
          className: cx('pdv-rel-chip', fRef && 'st-' + fRef.status, isFpDone(fp) && 'is-done', nodeCls(r.id), ctx.selId === r.id && 'is-sel', ctx.related.has(r.id) && 'is-rel'),
          title: `${r.id} ${fRef?.name ?? ''}（${t('card.dblOpen')}）`,
          onClick: pick(node),
          onDoubleClick: e => { e.stopPropagation(); ctx.openCard(r.id) },
        },
        h('span', { className: 'pdv-id' }, r.id),
        h('span', { className: 'nm' }, fRef?.name ?? r.id),
        isFpDone(fp) ? h('span', { className: 'okm', title: t('fp.' + fp.state) }, '✓') : null)
      }

      const govRows = [
        layers.adj && arr(card.adj).length ? { key: 'adj', cls: 'L-adj', items: arr(card.adj).map(x => spanEl(x, 'adj')) } : null,
        layers.qs && arr(card.qs).length ? { key: 'qs', cls: 'L-qs', items: arr(card.qs).map(x => spanEl(x, 'qs')) } : null,
        layers.compat && arr(card.compat).length ? { key: 'compat', cls: 'L-compat', items: arr(card.compat).map(x => spanEl(x, 'compat')) } : null,
        layers.related && relatedList.length ? { key: 'related', cls: 'L-steps', items: relatedList.map(relChip) } : null,
      ].filter(Boolean)

      return h('div', { className: 'pdv-cgrid-wrap is-canvas', ref: wrapRef },
        h(ZoomCanvas, { t, mode: 'horizontal', onBgClick: () => ctx.select(null) },
          h('div', { className: 'pdv-cgrid pdv-rflow', ref: gridRef, onClick: () => ctx.select(null) },
            layers.steps ? h('div', { className: 'pdv-rflow-stages' }, stages.map((st, i) => h(Fragment, { key: st.id },
              i > 0 ? h('div', { className: 'pdv-rflow-sep' }, '→') : null,
              h('div', { className: cx('pdv-rflow-col', i === 0 && 'pre') },
                h('div', { className: cx('sh', i === 0 && 'pre'), title: st.desc ?? st.name },
                  h('span', { className: 'no' }, i === 0 ? '·' : i),
                  h('span', { className: 'st-ttl' }, st.name)),
                h('div', { className: 'pdv-rflow-body' },
                  i === 0
                    ? (arr(card.pre).length ? arr(card.pre).map(preNode) : h('div', { className: 'pdv-hint' }, '—'))
                    : (arr(card.steps?.[st.id]).length ? arr(card.steps?.[st.id]).map(stepNode) : h('div', { className: 'pdv-hint' }, '—'))))))) : null,
            govRows.length ? h('div', { className: 'pdv-rflow-lanes' }, govRows.map(gr => h('div', { key: gr.key, className: cx('pdv-rflow-row', gr.cls) },
              h('div', { className: 'pdv-rflow-rlbl' }, t('layer.' + gr.key), h('span', { className: 'n' }, `(${gr.items.length})`)),
              h('div', { className: 'pdv-rflow-items' }, gr.items)))) : null,
            h('svg', { className: 'pdv-lines', width: size.w, height: size.h },
              lines.map(l => h('g', { key: l.id }, h('path', { className: 'halo', d: l.d }), h('path', { className: 'main', d: l.d }), h('circle', { cx: l.end[0], cy: l.end[1], r: 3.5 })))))))
    }

    /** 按文件路径粗分架构层级，方便代码改动一览。 */
    function classifyCodeLayer(filePath) {
      const p = String(filePath || '').replace(/\\/g, '/').toLowerCase()
      if (p.includes('/controller/') || p.endsWith('controller.java')) return 'Controller'
      if (p.includes('/service/') || p.endsWith('service.java') || p.endsWith('serviceimpl.java')) return 'Service'
      if (p.includes('/model/value/') || p.endsWith('value.java') || p.endsWith('dto.java') || p.endsWith('vo.java')) return 'DTO/Value'
      if (p.includes('/model/') || p.endsWith('entity.java') || p.endsWith('model.java')) return 'Model'
      if (p.includes('/constant/') || p.includes('/enum') || p.endsWith('constant.java')) return 'Constant'
      if (p.endsWith('.xml') || p.endsWith('.sql')) return 'SQL/XML'
      if (p.endsWith('.vue') || p.endsWith('.ts') || p.endsWith('.tsx') || p.endsWith('.js') || p.endsWith('.jsx')) return '前端/脚本'
      return '其他'
    }

    /** 轻量高亮文本中的接口路径与大写表/枚举常量。 */
    function renderCodeAwareText(text) {
      const s = String(text || '')
      const re = /((?:GET|POST|PUT|DELETE)\s+\/[A-Za-z0-9_/{}.-]+|[A-Z][A-Z0-9_]{4,}|[A-Za-z0-9_]+\.[A-Z][A-Z0-9_]+)/g
      const out = []
      let last = 0, m, k = 0
      while ((m = re.exec(s))) {
        if (m.index > last) out.push(s.slice(last, m.index))
        out.push(h('code', { key: k++, className: 'pdv-code-tok' }, m[0]))
        last = m.index + m[0].length
      }
      if (last < s.length) out.push(s.slice(last))
      return out.length ? out : s
    }

    /** 构造「新完整大逻辑 + 变更影响雷达」交互式思维脑图数据树。 */
    function buildMindTree({ t, index, f, card, scope }) {
      const fp = featureProgress(index, f)
      const d = index.derived
      const impl = card?.impl && typeof card.impl === 'object' ? card.impl : null
      const adjs = fp.adjs

      // 1. 构造「新完整大逻辑」分支：优先用 card.impl.logicTree，否则从 methods / f.now 精简自动合成
      const normLogicNode = (n, fallbackId) => {
        if (typeof n === 'string') {
          const s = n.trim()
          return { id: fallbackId, label: truncate(s, 28) || fallbackId, tone: 'accent', kind: 'mind', detail: s, children: [] }
        }
        const obj = n && typeof n === 'object' ? n : {}
        const detail = obj.detail || obj.logic || obj.desc || obj.text || ''
        return {
          id: obj.id || fallbackId,
          label: obj.label || obj.title || obj.name || (detail ? truncate(detail, 28) : fallbackId),
          tag: obj.tag,
          tone: obj.tone || 'accent',
          kind: 'mind',
          detail,
          symbol: obj.symbol,
          file: obj.file,
          lines: obj.lines,
          target: obj.target,
          children: arr(obj.children).map((c, idx) => normLogicNode(c, `${obj.id || fallbackId}-${idx + 1}`)),
        }
      }

      let logicChildren = []
      if (arr(impl?.logicTree).length) {
        logicChildren = arr(impl.logicTree).map((n, i) => normLogicNode(n, `L${i + 1}`))
      } else if (arr(impl?.methods).length) {
        logicChildren = arr(impl.methods).map((m, i) => {
          const steps = Array.isArray(m.logic) ? m.logic : String(m.logic || '').split(/[；\n]+/).map(x => x.trim()).filter(Boolean)
          return {
            id: `M${i + 1}`,
            label: m.symbol || m.file?.split(/[\\/]/).pop() || `方法 ${i + 1}`,
            tag: m.action === 'new' ? t('card.actionNew') : m.action === 'change' ? t('card.actionChange') : undefined,
            tone: 'accent',
            kind: 'mind',
            symbol: m.symbol,
            file: m.file,
            lines: m.lines,
            detail: steps.join('\n'),
            children: steps.slice(0, 5).map((st, j) => ({ id: `M${i + 1}-${j + 1}`, label: truncate(st, 26), tone: 'ok', kind: 'mind', detail: st, symbol: m.symbol, file: m.file, lines: m.lines, children: [] })),
          }
        })
      } else {
        const rawText = impl?.summary || f.now || adjs.find(a => a.now)?.now || ''
        const segs = rawText.split(/[；。\n]+/).map(s => s.trim()).filter(Boolean)
        logicChildren = segs.slice(0, 6).map((s, i) => ({
          id: `LN${i + 1}`,
          label: truncate(s.replace(/^已完成[^：:]+[：:]/, ''), 26),
          tone: i === 0 ? 'accent' : 'ok',
          kind: 'mind',
          detail: s,
          children: [],
        }))
      }

      // 2. 构造「变更影响雷达」分支：显式影响（兼容对象与字符串数组）+ 模块/对象 + 共用规则 + 兼容红线 + 牵连上下游功能
      const normImpactNode = (im, i) => {
        const fallbackId = `IM${i + 1}`
        if (typeof im === 'string') {
          const raw = im.trim()
          const m = raw.match(/^([^：:]{1,14})[：:]\s*(.+)$/)
          const prefix = m ? m[1].trim() : ''
          const body = m ? m[2].trim() : raw
          const hitTarget = prefix && index.byId.has(prefix) ? prefix : undefined
          const highRisk = /高风险|破坏|拦截|必改|失败|严禁|阻塞|封堵/.test(raw)
          return {
            id: fallbackId,
            label: truncate(body, 28) || `影响 ${i + 1}`,
            tag: prefix || undefined,
            tone: highRisk ? 'err' : 'warn',
            kind: 'mind',
            detail: raw,
            target: hitTarget,
            children: [],
          }
        }
        const obj = im && typeof im === 'object' ? im : {}
        const detail = obj.detail || obj.desc || obj.text || obj.summary || ''
        return {
          id: obj.id || fallbackId,
          label: obj.label || obj.title || obj.name || (detail ? truncate(detail, 28) : `影响 ${i + 1}`),
          tag: obj.scope || (obj.level === 'high' ? '高影响' : undefined),
          tone: obj.level === 'high' ? 'err' : obj.level === 'mid' ? 'warn' : 'accent',
          kind: 'mind',
          detail,
          file: obj.file,
          lines: obj.lines,
          target: obj.target,
          children: [],
        }
      }
      const impactChildren = []
      if (arr(impl?.impacts).length) {
        impactChildren.push({
          id: 'imp-core',
          label: t('card.mmImpCore'),
          tag: String(impl.impacts.length),
          tone: 'err',
          kind: 'group',
          children: arr(impl.impacts).map(normImpactNode),
        })
      }

      const modIds = arr(d.featureMods?.[f.id])
      const objIds = d.featureObjects?.[f.id]
        ? arr(d.featureObjects[f.id])
        : arr(index.data.objects).filter(o => arr(o.features).includes(f.id)).map(o => o.id)
      const modObjNodes = [
        ...modIds.map(id => {
          const it = index.byId.get(id)?.item
          return { id: `mo-${id}`, entityId: id, label: `${id} ${truncate(it?.name ?? id, 18)}`, tag: it?.need ? t('need.' + it.need) : '模块', tone: it?.need === 'new' || it?.need === 'change' ? 'warn' : 'idle', children: [] }
        }),
        ...objIds.map(id => {
          const it = index.byId.get(id)?.item
          return { id: `ob-${id}`, entityId: id, label: `${id} ${truncate(it?.name ?? id, 18)}`, tag: '对象', tone: 'ok', children: [] }
        }),
      ]
      if (modObjNodes.length) {
        impactChildren.push({ id: 'imp-mo', label: t('card.mmImpMod'), tag: String(modObjNodes.length), tone: 'warn', kind: 'group', children: modObjNodes })
      }

      const ruleIds = Object.keys(d.featureRules?.[f.id] ?? {})
      if (ruleIds.length) {
        impactChildren.push({
          id: 'imp-rule',
          label: t('card.mmImpRule'),
          tag: String(ruleIds.length),
          tone: 'violet',
          kind: 'group',
          children: ruleIds.map(id => {
            const g = index.byId.get(id)?.item
            const otherCnt = Math.max(0, Object.keys(g?.uses ?? {}).length - 1)
            return { id: `rl-${id}`, entityId: id, label: `${id} ${truncate(g?.name ?? id, 20)}`, tag: otherCnt ? `波及${otherCnt}项` : undefined, tone: 'violet', children: [] }
          }),
        })
      }

      const compatItems = arr(card?.compat)
      if (compatItems.length) {
        impactChildren.push({
          id: 'imp-compat',
          label: t('card.mmImpCompat'),
          tag: String(compatItems.length),
          tone: 'err',
          kind: 'group',
          children: compatItems.map(c => ({ id: `cp-${c.id}`, compatItem: c, label: `${c.id} ${truncate(c.name ?? c.id, 22)}`, tone: 'err', children: [] })),
        })
      }

      const relIds = [...new Set([...arr(f.rel), ...arr(card?.related).map(r => normRel(r)?.id).filter(Boolean)])]
      if (relIds.length) {
        impactChildren.push({
          id: 'imp-feat',
          label: t('card.mmImpFeat'),
          tag: String(relIds.length),
          tone: 'accent',
          kind: 'group',
          children: relIds.map(id => {
            const rf = index.byId.get(id)?.item
            const rfp = rf ? featureProgress(index, rf) : null
            return { id: `rf-${id}`, entityId: id, isFeature: true, label: `${id} ${truncate(rf?.name ?? id, 20)}`, tag: isFpDone(rfp) ? `✓ ${t('fp.' + rfp.state)}` : undefined, tone: isFpDone(rfp) ? 'ok' : 'accent', children: [] }
          }),
        })
      }

      const wings = []
      if ((scope === 'all' || scope === 'logic') && logicChildren.length) {
        wings.push({ id: 'wing-logic', label: t('card.mmWingLogic'), tag: String(logicChildren.length), tone: 'accent', isWing: true, children: logicChildren })
      }
      if ((scope === 'all' || scope === 'impact') && impactChildren.length) {
        wings.push({ id: 'wing-impact', label: t('card.mmWingImpact'), tag: String(impactChildren.length), tone: 'warn', isWing: true, children: impactChildren })
      }
      return {
        id: 'root-' + f.id,
        label: `${f.id} ${card?.title ?? f.name}`,
        sub: isFpDone(fp) ? `✓ ${t('fp.' + fp.state)}` : fp.state === 'doing' ? '● ' + t('fp.doing') : fp.state === 'todo' ? '○ ' + t('fp.todo') : '',
        tone: isFpDone(fp) ? 'ok' : 'accent',
        isRoot: true,
        entityId: f.id,
        children: wings,
      }
    }

    /** 交互式思维脑图：SVG 贝塞尔曲线连接 + 分支折叠 + 路径高亮 + 点击右抽屉看方法逻辑/代码/影响。 */
    function MindMapView({ ctx, fid, f, card }) {
      const { t, index } = ctx
      const fp = featureProgress(index, f)
      const impl = card?.impl && typeof card.impl === 'object' ? card.impl : null
      const adjs = fp.adjs
      const [scope, setScope] = useState('all')
      const [collapsed, setCollapsed] = useState(() => new Set())
      const [activeMmId, setActiveMmId] = useState(null)
      const canvasRef = useRef(null)
      const [edges, setEdges] = useState([])
      const [svgSize, setSvgSize] = useState({ w: 0, h: 0 })

      useEffect(() => { setCollapsed(new Set()); setActiveMmId(null); setScope('all') }, [fid])
      const tree = useMemo(() => buildMindTree({ t, index, f, card, scope }), [t, index, f, card, scope])

      // 收集祖先与后代集合，点击节点时高亮整条因果/影响链路
      const { parentOf, descOf } = useMemo(() => {
        const pMap = new Map(), dMap = new Map()
        const walk = (node, parentId) => {
          if (parentId) pMap.set(node.id, parentId)
          const set = new Set([node.id])
          for (const ch of arr(node.children)) {
            walk(ch, node.id)
            for (const x of dMap.get(ch.id) ?? []) set.add(x)
          }
          dMap.set(node.id, set)
        }
        walk(tree, null)
        return { parentOf: pMap, descOf: dMap }
      }, [tree])

      const activePath = useMemo(() => {
        if (!activeMmId) return null
        const set = new Set(descOf.get(activeMmId) ?? [])
        let cur = activeMmId
        while (cur) { set.add(cur); cur = parentOf.get(cur) }
        return set
      }, [activeMmId, parentOf, descOf])

      const toneColor = tone => ({
        accent: 'var(--pdv-accent)',
        ok: 'var(--pdv-ok)',
        warn: 'var(--pdv-warn)',
        err: 'var(--pdv-err)',
        violet: 'var(--pdv-violet)',
        idle: 'var(--pdv-fg3)',
      }[tone] ?? 'var(--pdv-accent)')

      const recompute = useCallback(() => {
        const boxEl = canvasRef.current
        if (!boxEl) return
        setSvgSize({ w: boxEl.scrollWidth, h: boxEl.scrollHeight })
        const base = boxEl.getBoundingClientRect()
        const scaleX = base.width && boxEl.offsetWidth ? base.width / boxEl.offsetWidth : 1
        const scaleY = base.height && boxEl.offsetHeight ? base.height / boxEl.offsetHeight : 1
        const pairs = []
        const walk = node => {
          if (collapsed.has(node.id)) return
          for (const ch of arr(node.children)) {
            pairs.push([node.id, ch.id, ch.tone || node.tone || 'accent'])
            walk(ch)
          }
        }
        walk(tree)
        const esc = s => String(s).replace(/["\\]/g, '\\$&')
        const out = []
        for (const [pid, cid, tone] of pairs) {
          const pe = boxEl.querySelector(`[data-mm-id="${esc(pid)}"]`)
          const ce = boxEl.querySelector(`[data-mm-id="${esc(cid)}"]`)
          if (!pe || !ce) continue
          const pr = pe.getBoundingClientRect(), cr = ce.getBoundingClientRect()
          const sx = (pr.right - base.left) / scaleX, sy = (pr.top + pr.height / 2 - base.top) / scaleY
          const ex = (cr.left - base.left) / scaleX, ey = (cr.top + cr.height / 2 - base.top) / scaleY
          const mx = sx + (ex - sx) * 0.52
          out.push({ key: `${pid}->${cid}`, pid, cid, tone, d: `M${sx} ${sy} C${mx} ${sy} ${mx} ${ey} ${ex} ${ey}` })
        }
        setEdges(out)
      }, [tree, collapsed])

      useLayoutEffect(() => { recompute() }, [recompute])
      useEffect(() => {
        const el = canvasRef.current
        if (!el || typeof ResizeObserver === 'undefined') return undefined
        const ro = new ResizeObserver(() => recompute())
        ro.observe(el)
        return () => ro.disconnect()
      }, [recompute])

      const toggleFold = (id, ev) => {
        ev.stopPropagation()
        setCollapsed(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
      }
      const collapseLevel2 = () => {
        const next = new Set()
        for (const w of arr(tree.children)) for (const c of arr(w.children)) if (arr(c.children).length) next.add(c.id)
        setCollapsed(next)
      }

      const onNodeClick = (node, ev) => {
        ev.stopPropagation()
        if (node.kind === 'group' && arr(node.children).length) { toggleFold(node.id, ev); return }
        const anchor = anchorOf(ev)
        setActiveMmId(cur => (cur === node.id ? null : node.id))
        if (node.compatItem) { ctx.select({ local: { id: node.compatItem.id, kind: 'compat', item: node.compatItem }, fid }, { anchor }); return }
        if (node.entityId && index.byId.has(node.entityId)) { ctx.select({ id: node.entityId }, { anchor }); return }
        if (node.kind === 'mind') { ctx.select({ local: { id: node.id, kind: 'mind', item: node }, fid }, { anchor }); return }
      }

      const renderBranch = node => {
        const kids = arr(node.children)
        const isFolded = collapsed.has(node.id)
        const on = activePath ? activePath.has(node.id) : false
        const dim = activePath ? !on : false
        return h('div', { key: node.id, className: 'pdv-mm-branch' },
          h('div', {
            'data-mm-id': node.id,
            className: cx('pdv-mm-node', 'pdv-mm-t-' + (node.tone || 'accent'), node.isRoot && 'root', node.isWing && 'wing', !kids.length && !node.isRoot && 'leaf', on && 'is-on', dim && 'is-dim'),
            title: node.detail || node.label,
            onClick: ev => onNodeClick(node, ev),
            onDoubleClick: node.isFeature ? ev => { ev.stopPropagation(); ctx.openCard(node.entityId) } : undefined,
          },
          node.isRoot ? h(Fragment, null,
            h('span', { className: 'lbl' }, node.label),
            node.sub ? h('span', { className: 'sub' }, node.sub) : null) : h(Fragment, null,
            node.tag ? h('span', { className: 'tag' }, node.tag) : null,
            h('span', { className: 'lbl' }, node.label),
            kids.length ? h('button', { type: 'button', className: 'fold', onClick: ev => toggleFold(node.id, ev) }, isFolded ? `+${kids.length}` : '−') : null)),
          kids.length && !isFolded ? h('div', { className: 'pdv-mm-children' }, kids.map(renderBranch)) : null)
      }

      // 合并已开发功能的改动文件与执行轨迹（收束在底部折叠栏，不挤占画布）
      const mergedFiles = useMemo(() => {
        const seen = new Set(), byPath = new Map(), list = []
        const add = x => {
          const rawPath = x?.path || x?.file
          if (!rawPath) return
          const norm = String(rawPath).replace(/\\/g, '/')
          const lines = String(x.lines ?? '').trim()
          const key = `${norm}|${lines}`
          if (seen.has(key)) return
          // 同文件已有带行号的条目时，跳过无行号的重复项；反之若先收集到无行号项则就地补齐行号
          const prev = byPath.get(norm)
          if (prev && !lines) return
          if (prev && !prev.lines && lines) {
            prev.lines = lines
            if (!prev.symbol && x.symbol) prev.symbol = x.symbol
            seen.add(key)
            return
          }
          seen.add(key)
          const item = { path: norm, lines, symbol: x.symbol }
          if (!prev) byPath.set(norm, item)
          list.push(item)
        }
        const walkTree = nodes => {
          for (const n of arr(nodes)) {
            if (!n || typeof n !== 'object') continue
            add(n)
            if (arr(n.children).length) walkTree(n.children)
          }
        }
        arr(impl?.files).forEach(add)
        walkTree(impl?.logicTree)
        arr(impl?.impacts).forEach(im => { if (im && typeof im === 'object') add(im) })
        arr(f.evidence).forEach(add)
        adjs.forEach(a => arr(a.evidence).forEach(add))
        return list
      }, [impl, f.evidence, adjs])

      const traces = useMemo(() => {
        const out = []
        for (const a of adjs) {
          for (const hItem of arr(a.history)) {
            if (hItem.op === 'progress' || hItem.op === 'update' || hItem.op === 'review') out.push({ id: a.id, ...hItem })
          }
        }
        return out.sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? ''))).slice(0, 6)
      }, [adjs])

      const layerOrder = ['Controller', 'Service', 'Model', 'DTO/Value', 'Constant', 'SQL/XML', '前端/脚本', '其他']
      const byLayer = new Map()
      for (const fl of mergedFiles) {
        const ly = classifyCodeLayer(fl.path)
        if (!byLayer.has(ly)) byLayer.set(ly, [])
        byLayer.get(ly).push(fl)
      }
      const orderedLayers = layerOrder.filter(l => byLayer.has(l))

      return h('div', { className: 'pdv-mm-wrap' },
        impl?.summary ? h('div', { className: 'pdv-mm-summary' }, h('span', { className: 'tag' }, '✓ 方案结论'), h('span', null, renderCodeAwareText(impl.summary))) : null,
        h('div', { className: 'pdv-mm-bar' },
          h(Seg, { value: scope, onChange: setScope, options: [['all', t('card.mmAll')], ['logic', t('card.mmLogic')], ['impact', t('card.mmImpact')]] }),
          h('button', { type: 'button', className: 'pdv-btn', onClick: () => setCollapsed(new Set()) }, t('card.mmExpand')),
          h('button', { type: 'button', className: 'pdv-btn', onClick: collapseLevel2 }, t('card.mmCollapse')),
          h('span', { className: 'pdv-spacer' }),
          h('span', { className: 'pdv-hint' }, `${mergedFiles.length} 个代码文件 · ${traces.length} 条执行记录`)),
        h(ZoomCanvas, { t, minHeight: 380, onBgClick: () => { setActiveMmId(null); ctx.select(null) } },
          h('div', { className: 'pdv-mm-canvas', ref: canvasRef, onClick: () => { setActiveMmId(null); ctx.select(null) } },
            h('svg', { className: 'pdv-mm-svg', width: svgSize.w, height: svgSize.h },
              edges.map(ed => {
                const isOn = activePath ? (activePath.has(ed.pid) && activePath.has(ed.cid)) : false
                const isDim = activePath ? !isOn : false
                return h('path', { key: ed.key, d: ed.d, stroke: toneColor(ed.tone), className: cx(isOn && 'is-on', isDim && 'is-dim') })
              })),
            renderBranch(tree))),
        h('div', { className: 'pdv-mm-foot' },
          impl?.verify ? h('div', { className: 'pdv-mm-verify' },
            Array.isArray(impl.verify)
              ? h(Fragment, null,
                h('div', null, '✓ ' + t('card.implVerify') + '：'),
                h('ul', { className: 'pdv-mm-vlist' }, impl.verify.filter(Boolean).map((v, idx) => h('li', { key: idx }, renderCodeAwareText(v)))))
              : h(Fragment, null, '✓ ' + t('card.implVerify') + '：', renderCodeAwareText(impl.verify))) : null,
          orderedLayers.length ? h('details', { className: 'pdv-fold' },
            h('summary', null, `${t('card.implFiles')}（${mergedFiles.length}）`),
            h('div', { className: 'pdv-layer-files' }, orderedLayers.map(ly => h('div', { key: ly, className: 'pdv-layer-file-grp' },
              h('span', { className: 'pdv-layer-tag' }, ly),
              h('div', { className: 'pdv-layer-pills' }, byLayer.get(ly).map((fl, i) => {
                const fname = fl.path.split('/').pop() || fl.path
                const clickable = Boolean(ctx.openFile)
                return h(clickable ? 'button' : 'span', {
                  key: fl.path + i, type: clickable ? 'button' : undefined,
                  className: cx('pdv-file-pill', clickable && 'clickable'),
                  style: { width: 'auto', margin: 0 },
                  title: `${fl.path}${fl.lines ? ':' + fl.lines : ''}`,
                  onClick: clickable ? e => { e.stopPropagation(); ctx.openFile(fl.path, fl.lines) } : undefined,
                }, h('span', { className: 'fn' }, fname), fl.lines ? h('span', { className: 'ln' }, 'L' + fl.lines) : null)
              })))))) : null,
          traces.length ? h('details', { className: 'pdv-fold' },
            h('summary', null, `${t('card.implTrace')}（${traces.length}）`),
            h('ul', { className: 'pdv-impl-trace' }, traces.map((tr, i) => h('li', { key: i },
              h('span', { className: 'dt' }, String(tr.at ?? '').slice(5, 16).replace('T', ' ')),
              h('span', { className: 'op' }, tr.op === 'progress' ? `${tr.id} ${t('p.' + tr.from)}→${t('p.' + tr.to)}` : `${tr.id} ${tr.op}`),
              h('span', null, tr.reason ?? tr.note ?? ''))))) : null))
    }

    const i0 = x => x
    const tagKey = tag => ({ 沿用: 'keep', 调整: 'adjust', 缺口: 'gap', 需改: 'need' }[tag] ?? 'keep')

    function SimpleCard({ ctx, f }) {
      const { t, index } = ctx
      const d = index.derived
      const card = index.data.cards?.[f.id]
      const fp = featureProgress(index, f)
      const hasImpl = Boolean(card?.impl || isFpDone(fp) || fp.state === 'doing' || fp.adjs.some(a => a.progress !== 'todo'))
      const box = (title, body, c, empty, count, extra) => h('div', { className: cx('pdv-box', empty && 'empty-box'), style: c ? { '--c': c } : undefined },
        h('h4', null, h('span', null, title), count ? h('span', { className: 'cnt' }, count) : null, extra ? h('span', { className: 'extra' }, extra) : null), body)
      const proseBox = (title, text, c, extra) => {
        const s = String(text || '').trim()
        const segs = s.length > 85 && !s.includes('\n') ? s.split(/；+/).map(x => x.trim()).filter(Boolean) : null
        const body = !s
          ? h('span', { className: 'pdv-hint' }, '—')
          : segs && segs.length > 1
            ? h('ul', { className: 'pdv-prose-list' }, segs.map((x, i) => h('li', { key: i }, renderCodeAwareText(x))))
            : h('p', null, renderCodeAwareText(s))
        return box(title, body, c, !s, 0, extra)
      }
      const richList = (ids, kind) => {
        const items = arr(ids)
        if (!items.length) return h('span', { className: 'pdv-hint' }, '—')
        return h('div', null, items.map(id => {
          const entry = index.byId.get(id)
          const item = entry?.item
          const closed = index.closed(id)
          const c = kind === 'qs' ? 'var(--pdv-err)' : kind === 'adj' ? 'var(--pdv-warn)' : kind === 'rule' ? 'var(--pdv-violet)' : 'var(--pdv-fg2)'
          return h('div', {
            key: id,
            className: cx('pdv-sitem', closed && 'closed', dimClass(ctx, id)),
            style: { '--c': c },
            onClick: e => { e.stopPropagation(); ctx.select({ id }) },
          },
          h('span', { className: 'pdv-id' }, id),
          h('span', { className: 'sttl' }, item?.title ?? item?.name ?? id),
          item && (kind === 'qs' || kind === 'adj') ? h(Prog, { ctx, kind: kind === 'qs' ? 'issue' : 'adjustment', progress: item.progress }) : null)
        }))
      }
      const modList = ids => (arr(ids).length ? h('div', null, arr(ids).map(id => h(Mini, { key: id, ctx, id }))) : h('span', { className: 'pdv-hint' }, '—'))
      const relIds = [...new Set([...arr(f.rel), ...arr(card?.related).map(r => normRel(r)?.id).filter(Boolean)])]
      const relBody = relIds.length
        ? h('div', { className: 'pdv-rel-list' }, relIds.map(id => {
          const rf = index.byId.get(id)?.item
          const rfp = rf ? featureProgress(index, rf) : null
          return h('span', {
            key: id,
            className: cx('pdv-rel-chip', rf && 'st-' + rf.status, isFpDone(rfp) && 'is-done', dimClass(ctx, id)),
            title: `${id} ${rf?.name ?? ''}（${t('card.dblOpen')}）`,
            onClick: e => { e.stopPropagation(); ctx.select({ id }) },
            onDoubleClick: e => { e.stopPropagation(); ctx.openCard(id) },
          }, h('span', { className: 'pdv-id' }, id), h('span', { className: 'nm' }, rf?.name ?? id), isFpDone(rfp) ? h('span', { className: 'okm' }, '✓') : null)
        }))
        : h('span', { className: 'pdv-hint' }, '—')
      const seenEv = new Set()
      const evItems = []
      const pushEv = x => {
        const rawPath = x?.path || x?.file
        if (!rawPath) return
        const norm = String(rawPath).replace(/\\/g, '/')
        const k = `${norm}|${x.lines ?? ''}`
        if (seenEv.has(k)) return
        seenEv.add(k)
        evItems.push({ ...x, path: norm })
      }
      arr(card?.impl?.files).forEach(pushEv)
      arr(f.evidence).forEach(pushEv)
      if (hasImpl) arr(d.featureAdj[f.id]).forEach(aid => arr(index.byId.get(aid)?.item?.evidence).forEach(pushEv))
      const codeBody = evItems.length
        ? h('div', null, evItems.map((x, i) => {
          const segs = x.path.split('/')
          const fname = segs.pop() || x.path
          const dir = segs.length > 2 ? '…/' + segs.slice(-2).join('/') : segs.join('/')
          const clickable = Boolean(ctx.openFile)
          return h(clickable ? 'button' : 'div', {
            key: x.path + i, type: clickable ? 'button' : undefined,
            className: cx('pdv-file-pill', clickable && 'clickable'),
            title: `${x.path}${x.lines ? ':' + x.lines : ''}`,
            onClick: clickable ? () => ctx.openFile(x.path, x.lines) : undefined,
          }, h('span', { className: 'fn' }, fname), x.lines ? h('span', { className: 'ln' }, 'L' + x.lines) : null, dir ? h('span', { className: 'dir' }, dir) : null)
        }))
        : (codeText(f.code) ? h('div', { className: 'pdv-code' }, codeText(f.code)) : h('span', { className: 'pdv-hint' }, '—'))
      const qIds = arr(d.featureQs[f.id]), aIds = arr(d.featureAdj[f.id]), rIds = Object.keys(d.featureRules[f.id] ?? {}), mIds = arr(d.featureMods[f.id])
      return h(Fragment, null,
        h('div', { className: 'pdv-simple' },
          proseBox(t('card.prd'), f.prd, 'var(--pdv-accent)', ctx.hasPrd && (f.prdRef || f.prd) ? h('button', { type: 'button', className: 'pdv-btn', onClick: () => ctx.openPrdAt(f.prdRef || f.prd) }, t('prdDoc.locate')) : null),
          proseBox(t('card.now'), f.now, 'var(--pdv-ok)'),
          proseBox(t('card.todo'), f.todo, 'var(--pdv-warn)')),
        h('div', { className: 'pdv-simple sub' },
          box(t('card.issues'), richList(qIds, 'qs'), 'var(--pdv-err)', !qIds.length, qIds.length),
          box(t('card.adjs'), richList(aIds, 'adj'), 'var(--pdv-warn)', !aIds.length, aIds.length),
          box(t('card.rules'), richList(rIds, 'rule'), 'var(--pdv-violet)', !rIds.length, rIds.length),
          box(t('card.mods'), modList(mIds), undefined, !mIds.length, mIds.length),
          box(t('card.related'), relBody, 'var(--pdv-accent)', !relIds.length, relIds.length, relIds.length ? h('span', { className: 'pdv-hint', style: { fontWeight: 400 } }, t('card.dblOpen')) : null),
          box(hasImpl ? t('card.changedCode') : t('card.refCode'), codeBody, undefined, !evItems.length && !codeText(f.code), evItems.length)))
    }

    const codeText = c => (Array.isArray(c) ? c.join('\n') : c ?? '')

    // ------------------------------------------------------------ 全貌
    function OverviewView(ctx) {
      const { t, index } = ctx
      const { data } = index
      const [section, setSection] = useState('all')
      const lc = data.lifecycle ?? {}
      const states = arr(lc.states)
      const show = k => section === 'all' || section === k
      const stateItemEl = (it, i) => {
        if (!it.f) return h('div', { key: i, className: 'pdv-txt' }, it.text)
        const f = index.byId.get(it.f)?.item
        const fp = f ? featureProgress(index, f) : null
        return h('div', {
          key: i,
          className: cx('pdv-state-item', isFpDone(fp) && 'is-done', dimClass(ctx, it.f)),
          title: `${it.f} ${f?.name ?? ''}${it.label ? ' · ' + it.label : ''}`,
          onClick: e => { e.stopPropagation(); ctx.select({ id: it.f }, { anchor: anchorOf(e) }) },
          onDoubleClick: e => { e.stopPropagation(); ctx.openCard(it.f) },
        },
        h('span', { className: 'pdv-id' }, it.f),
        h('span', { className: 'nm' }, it.label ? `${f?.name ?? ''}（${it.label}）` : (f?.name ?? it.f)),
        isFpDone(fp) ? h('span', { className: 'okm', title: t('fp.' + fp.state) }, '✓') : null)
      }
      const gapTag = (it, i, back) => h('div', {
        key: i,
        className: cx('gtag', back && 'back'),
        style: it.f ? { cursor: 'pointer' } : undefined,
        onClick: it.f ? e => { e.stopPropagation(); ctx.select({ id: it.f }, { anchor: anchorOf(e) }) } : undefined,
      }, it.f ? h('b', null, it.f + ' ') : null, it.label ?? it.text ?? '')

      return h(Fragment, null,
        h('div', { className: 'pdv-bar pdv-sticky-bar' },
          h(Seg, { value: section, onChange: setSection, options: [
            ['all', t('ov.all')],
            ['lifecycle', t('overview.lifecycle')],
            ['chain', t('overview.chain')],
            ['map', t('overview.map')],
          ] }),
          h('span', { className: 'pdv-spacer' }),
          h('span', { className: 'pdv-hint' }, t('matrix.hint'))),
        show('lifecycle') ? h('div', { className: 'pdv-sec' },
          h('h3', null, t('overview.lifecycle'), lc.title ? h('span', { className: 'sub' }, lc.title) : null),
          h('div', { className: 'pdv-life' }, states.map((st, i) => h(Fragment, { key: i },
            h('div', { className: 'pdv-state' },
              h('div', { className: 'shd' }, h('span', { className: 'sno' }, String(i + 1).padStart(2, '0')), h('h5', null, st.name)),
              st.note ? h('small', null, st.note) : null,
              h('div', { className: 'pdv-state-list' }, arr(st.items).map(stateItemEl))),
            i < states.length - 1 ? h('div', { className: 'pdv-gap' },
              arr(lc.gaps?.[i]?.fwd).map((x, j) => gapTag(x, 'f' + j, false)),
              h('div', { className: 'arr' }),
              arr(lc.gaps?.[i]?.back).length ? h(Fragment, null, h('div', { className: 'arr back' }), arr(lc.gaps[i].back).map((x, j) => gapTag(x, 'b' + j, true))) : null,
              arr(lc.gaps?.[i]?.extra).map((x, j) => gapTag(x, 'e' + j, false))) : null))),
          (arr(lc.start).length || arr(lc.loops).length || arr(lc.always).length) ? h('div', { className: 'pdv-life-meta' },
            arr(lc.start).length ? h('div', { className: 'pdv-life-pill' }, h('div', { className: 'lh' }, '▶ ' + t('overview.start')),
              arr(lc.start).map((s, i) => h('div', { key: i, style: { marginBottom: 4 } }, h(Mini, { ctx, id: s.f, onDouble: ctx.openCard }), s.label ? h('span', { className: 'pdv-hint' }, s.label) : null))) : null,
            arr(lc.loops).length ? h('div', { className: 'pdv-life-pill' }, h('div', { className: 'lh' }, '↩ ' + t('overview.loops')),
              arr(lc.loops).map((l, i) => h('div', { key: i, style: { marginBottom: 4 } }, `${states[l.from]?.name ?? l.from} ⇢ ${states[l.to]?.name ?? l.to} `, l.f ? h(Mini, { ctx, id: l.f, onDouble: ctx.openCard }) : null, l.label ? h('span', { className: 'pdv-hint' }, l.label) : null))) : null,
            arr(lc.always).length ? h('div', { className: 'pdv-life-pill' }, h('div', { className: 'lh' }, '∞ ' + t('overview.always')),
              h('div', null, arr(lc.always).map((s, i) => h(Mini, { key: i, ctx, id: s.f, onDouble: ctx.openCard })))) : null) : null) : null,
        show('chain') && arr(data.chain).length ? h('div', { className: 'pdv-sec' },
          h('h3', null, t('overview.chain')),
          arr(data.chain).map((c, i) => h('div', { key: i, className: 'pdv-chain-card' },
            h('div', { className: 'chd' }, h('span', null, c.name), h('span', { className: 'cnt' }, `${arr(c.steps).length} 步`)),
            h('div', { className: 'pdv-chain-steps' }, arr(c.steps).map((s, j) => {
              const f = s.f ? index.byId.get(s.f)?.item : null
              const fp = f ? featureProgress(index, f) : null
              return h('div', {
                key: j,
                className: cx('pdv-chain-step', s.f && dimClass(ctx, s.f)),
                onClick: s.f ? e => { e.stopPropagation(); ctx.select({ id: s.f }, { anchor: anchorOf(e) }) } : undefined,
                onDoubleClick: s.f ? e => { e.stopPropagation(); ctx.openCard(s.f) } : undefined,
              },
              h('div', { className: 'top' },
                h('span', { className: 'idx' }, j + 1),
                s.f ? h('span', { className: 'pdv-id', style: { color: isFpDone(fp) ? 'var(--pdv-ok)' : 'var(--pdv-accent)', fontWeight: 700 } }, s.f) : null,
                f ? h('b', { style: { fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 } }, f.name) : null,
                isFpDone(fp) ? h('span', { style: { color: 'var(--pdv-ok)', fontWeight: 700, fontSize: 11 } }, '✓') : null),
              s.t ? h('div', { className: 'desc' }, s.t) : null)
            }))))) : null,
        show('map') ? h('div', { className: 'pdv-sec' },
          h('h3', null, t('overview.map')),
          h('div', { className: 'pdv-map-legend' },
            h('span', null, h('i', { style: { borderColor: 'var(--pdv-accent)', background: 'color-mix(in srgb,var(--pdv-accent) 12%,var(--pdv-bg))' } }), t('ov.legendObj')),
            h('span', null, h('i', { style: { borderColor: 'var(--pdv-accent)', borderStyle: 'dashed' } }), t('ov.legendNew')),
            h('span', null, h('i', { style: { borderColor: 'var(--pdv-warn)', background: 'color-mix(in srgb,var(--pdv-warn) 10%,var(--pdv-bg))' } }), t('ov.legendChg')),
            h('span', null, h('i'), t('ov.legendOk'))),
          h(ObjectMap, { ctx })) : null)
    }

    function ObjectMap({ ctx }) {
      const { index } = ctx
      const map = index.data.objMap ?? {}
      const nodes = Object.entries(map.nodes ?? {})
      if (!nodes.length) return h('div', { className: 'pdv-hint' }, '—')
      const W = map.width ?? 1000, H = map.height ?? 400
      const pos = Object.fromEntries(nodes.map(([id, v]) => [id, { x: v[0], y: v[1] }]))
      const bw = 158, bh = 48
      // 将线段端点裁剪到节点矩形边缘，避免线条与箭头扎进文字中心
      const clipEdge = (a, b) => {
        const dx = b.x - a.x, dy = b.y - a.y
        if (!dx && !dy) return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
        const step = (cx, cy, vx, vy) => {
          const sx = vx ? (bw / 2 + 2) / Math.abs(vx) : Infinity
          const sy = vy ? (bh / 2 + 2) / Math.abs(vy) : Infinity
          const k = Math.min(sx, sy, 0.45)
          return [cx + vx * k, cy + vy * k]
        }
        const [x1, y1] = step(a.x, a.y, dx, dy)
        const [x2, y2] = step(b.x, b.y, -dx, -dy)
        return { x1, y1, x2, y2 }
      }
      const cls = id => {
        const e = index.byId.get(id)
        const sel = ctx.selId === id, rel = ctx.related.has(id)
        return cx('n', e?.kind === 'object' && 'own', e?.kind === 'module' && 'need-' + e.item.need, ctx.selId && !sel && !rel && 'dim', (sel || rel) && 'rel')
      }
      return h(ZoomCanvas, { t: ctx.t, minHeight: 340, className: 'pdv-map-wrap', onBgClick: () => ctx.select(null) },
        h('svg', { className: 'pdv-map', viewBox: `0 0 ${W} ${H}`, style: { width: W, height: H, minWidth: W } },
          h('defs', null,
            h('marker', { id: 'pdv-arr', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' },
              h('path', { d: 'M 0 1.5 L 8.5 5 L 0 8.5 z', fill: 'var(--pdv-fg3)' })),
            h('marker', { id: 'pdv-arr-on', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' },
              h('path', { d: 'M 0 1.5 L 8.5 5 L 0 8.5 z', fill: 'var(--pdv-accent)' }))),
          arr(map.edges).map((e, i) => {
            const a = pos[e[0]], b = pos[e[1]]
            if (!a || !b) return null
            const isRel = Boolean(ctx.selId && [e[0], e[1]].includes(ctx.selId))
            const dim = Boolean(ctx.selId && !isRel)
            const { x1, y1, x2, y2 } = clipEdge(a, b)
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2
            const lbl = e[2] ? truncate(e[2], 12) : ''
            const lw = lbl ? Math.max(46, lbl.length * 10 + 12) : 0
            return h('g', { key: i, className: cx('e', dim && 'dim', isRel && 'rel') },
              h('line', { x1, y1, x2, y2, markerEnd: isRel ? 'url(#pdv-arr-on)' : 'url(#pdv-arr)' }),
              lbl ? h('rect', { className: 'elbl', x: mx - lw / 2, y: my - 9, width: lw, height: 18, rx: 9 }) : null,
              lbl ? h('text', { x: mx, y: my + 3.5, textAnchor: 'middle' }, lbl) : null)
          }),
          nodes.map(([id, v]) => h('g', { key: id, className: cls(id), onClick: ev => { ev.stopPropagation(); ctx.select({ id }, { anchor: anchorOf(ev) }) } },
            h('title', null, `${id} ${v[2] ?? ''}${v[3] ? ' — ' + v[3] : ''}`),
            h('rect', { className: 'box', x: v[0] - bw / 2, y: v[1] - bh / 2, width: bw, height: bh, rx: 9 }),
            h('text', { className: 'title', x: v[0], y: v[1] - (v[3] ? 4 : -4), textAnchor: 'middle' }, truncate(v[2] ?? id, 12)),
            v[3] ? h('text', { className: 'sub', x: v[0], y: v[1] + 13, textAnchor: 'middle' }, truncate(v[3], 15)) : null))))
    }

    /** 空视图或初始化未完成时的引导卡：支持填排除项、一键直发 AI 开始/续跑初始化分析。 */
    function InitGuideCard({ ctx, data, feats }) {
      const { t, genState } = ctx
      const [note, setNote] = useState('')
      const [sendState, setSendState] = useState(null)
      useEffect(() => { setSendState(null) }, [ctx.projectId])

      const phase = genState?.phase
      const isRunning = ['reading', 'code', 'cards', 'checking'].includes(phase)
      const isResume = ['failed', 'interrupted'].includes(phase)
      const shouldShow = !ctx.readOnly && (feats.length === 0 || (!genState?.quiet && (isRunning || isResume)))
      if (!shouldShow) return null

      const title = data.meta?.title || ctx.projectId
      const prdMeta = data.meta?.prd
      const savedBranches = parseViewBranches(data.meta)
      const planIds = arr(genState?.featureIds)
      const doneIds = arr(genState?.completedFeatureIds)
      const alreadySent = sendState === 'sent' || Boolean(ctx.autoSent)

      const buildInitPrompt = () => buildInitAnalysisPrompt({
        projectId: ctx.projectId,
        title,
        prdFile: ctx.prdFile,
        prdImages: ctx.prdImages,
        branches: savedBranches,
        note,
        isResume,
        planIds,
        doneIds,
        error: genState?.error || '',
      })

      const copyText = (text) => {
        if (globalThis.navigator?.clipboard?.writeText) {
          void globalThis.navigator.clipboard.writeText(text).catch(() => {})
          return true
        }
        return false
      }

      const onStart = async () => {
        const prompt = buildInitPrompt()
        if (ctx.sendChat) {
          const r = await ctx.sendChat(prompt)
          if (r?.cooldown) return
          if (r?.mode === 'attached') setSendState('attached')
          else if (r?.mode === 'copied') setSendState('copied')
          else if (!r || r.ok !== false) setSendState('sent')
        } else {
          const copied = copyText(prompt)
          if (!copied) ctx.quote(prompt, { key: `init:${ctx.projectId}`, copyAlso: true })
          setSendState('copied')
          ctx.notify?.(t('init.copied'))
        }
      }

      const onCopy = () => {
        const prompt = buildInitPrompt()
        const copied = copyText(prompt)
        if (!copied) ctx.quote(prompt, { key: `init:${ctx.projectId}`, copyAlso: true })
        setSendState('copied')
        ctx.notify?.(t('init.copied'))
      }

      const heading = isRunning ? t('init.titleRunning') : isResume ? t('init.titleResume') : t('init.titlePending')
      const desc = isRunning
        ? (genState?.detail || t('generation.' + phase))
        : isResume
          ? (genState?.error || genState?.detail || t('init.leadPending'))
          : (prdMeta ? t('init.leadPending') : t('init.leadNoPrd'))
      const statusHint = sendState === 'attached'
        ? t('init.attachedAndCopied')
        : sendState === 'copied'
          ? t('init.copied')
          : alreadySent
            ? t('init.sending')
            : null

      return h('section', { className: cx('pdv-init-card', isResume && 'warn') },
        h('div', { className: 'ihd' },
          h('h3', null, heading),
          phase && phase !== 'pending' ? h('span', { className: cx('pdv-cnt', isRunning ? 'doing' : isResume ? 'rv' : 'todo') }, t('generation.' + phase) + (Number.isFinite(genState?.total) ? ` ${genState.done ?? 0}/${genState.total}` : '')) : null),
        h('p', { className: 'idesc' }, desc),
        h('div', { className: 'imeta' },
          prdMeta ? h('span', { className: 'pdv-badge' }, `📄 ${prdMeta.file}${prdMeta.images ? ` · ${t('prd.imagesN', { n: prdMeta.images })}` : ''}`) : h('span', { className: 'pdv-badge' }, t('prd.missing')),
          savedBranches.length ? h('span', { className: 'pdv-badge' }, `分支：${savedBranches.join(', ')}`) : null),
        !isRunning ? h(Fragment, null,
          h('input', {
            type: 'text',
            className: 'pdv-input inote',
            'aria-label': t('init.noteLabel'),
            placeholder: t('init.notePh'),
            value: note,
            onChange: e => setNote(e.target.value),
          }),
          h('div', { className: 'iacts' },
            h('button', { type: 'button', className: 'pdv-btn pri', onClick: () => { void onStart() } },
              ctx.sendChat ? (isResume ? t('init.resumeBtn') : alreadySent ? t('init.resendBtn') : t('init.startBtn')) : t('init.copyBtn')),
            ctx.sendChat ? h('button', { type: 'button', className: 'pdv-btn', onClick: onCopy }, t('init.copyBtn')) : null),
          statusHint ? h('p', { className: 'pdv-hint', style: { marginTop: 6, color: 'var(--pdv-accent)' } }, '✓ ' + statusHint) : null) : null)
    }

    // ------------------------------------------------------------ 总览
    function SummaryView(ctx) {
      const { t, index } = ctx
      const { data, derived } = index
      const savedBranches = parseViewBranches(data.meta)
      const branchKey = savedBranches.join('\n')
      const [branchOpen, setBranchOpen] = useState(false)
      const [branchDraft, setBranchDraft] = useState(savedBranches)
      const [branchInput, setBranchInput] = useState('')
      const [branchBusy, setBranchBusy] = useState(false)
      useEffect(() => { setBranchDraft(savedBranches) }, [branchKey])

      const addBranchTokens = raw => {
        const next = [...branchDraft]
        for (const part of String(raw ?? '').split(/[,，;\r\n]+/)) {
          const s = part.trim()
          if (s && !next.includes(s)) next.push(s)
        }
        return next
      }
      const onAddBranch = () => {
        const next = addBranchTokens(branchInput)
        setBranchDraft(next)
        setBranchInput('')
      }
      const onSaveBranches = async () => {
        const finalList = branchInput.trim() ? addBranchTokens(branchInput) : branchDraft
        setBranchBusy(true)
        try {
          await ctx.doSaveBranches(finalList)
          setBranchInput('')
          setBranchOpen(false)
        } catch (e) {
          ctx.notify?.(e.message, true)
        } finally {
          setBranchBusy(false)
        }
      }
      const curBranch = ctx.code?.currentBranch || ''
      const counts = derived.counts
      const feats = arr(data.features)
      const issues = arr(data.issues), adjs = arr(data.adjustments)
      const blocking = issues.filter(q => q.sev === 'block' && !index.closed(q.id))
      const reviewing = [...feats, ...issues, ...adjs].filter(x => x.review?.state === 'pending')
      const recentLog = arr(data.log).slice(-8).reverse()
      const statusCount = s => feats.filter(f => f.status === s).length
      const progCounts = { done: 0, doing: 0, ok: 0, todo: 0 }
      for (const f of feats) {
        const st = featureProgress(index, f).state
        if (st === 'done' || st === 'verified') progCounts.done++
        else if (st === 'doing') progCounts.doing++
        else if (st === 'na' || st === 'ok') progCounts.ok++
        else progCounts.todo++
      }
      const needDev = progCounts.done + progCounts.doing + progCounts.todo
      const pct = feats.length === 0 ? 0 : (needDev > 0 ? Math.round((progCounts.done / needDev) * 100) : 100)
      const adjDone = counts.adjustments - counts.adjustmentsOpen
      const progressSummaryText = feats.length === 0
        ? t('sum.progressEmpty')
        : needDev === 0
          ? t('sum.progressNoDev', { total: feats.length })
          : progCounts.ok > 0
            ? t('sum.progressDetailWithOk', { done: progCounts.done, needDev, pct, ok: progCounts.ok, ad: adjDone, at: counts.adjustments })
            : t('sum.progressDetail', { done: progCounts.done, needDev, pct, ad: adjDone, at: counts.adjustments })
      const remaining = feats.map(f => ({ f, r: derived.featureRemaining[f.id] ?? { qs: 0, adj: 0 }, fp: featureProgress(index, f) }))
        .filter(x => x.r.qs + x.r.adj > 0).sort((a, b) => (b.r.qs + b.r.adj) - (a.r.qs + a.r.adj)).slice(0, 8)
      const shortReviewFile = files => {
        const list = arr(files)
        if (!list.length) return { label: '', tip: '' }
        const first = String(list[0]).replace(/\\/g, '/').split('/').pop()
        return { label: list.length > 1 ? `${first} +${list.length - 1}` : first, tip: list.join('\n') }
      }
      const row = (id, title, tail, opts = {}) => h('div', {
        key: id,
        className: cx('pdv-lrow', dimClass(ctx, id)),
        tabIndex: 0,
        onClick: () => ctx.select({ id }),
        onDoubleClick: opts.openCard ? e => { e.stopPropagation(); ctx.openCard(id) } : undefined,
        onKeyDown: e => { if (e.key === 'Enter') ctx.select({ id }) },
      },
      h('span', { className: 'pdv-id' }, id),
      h('span', { className: 'ttl', title }, title),
      tail ? h('span', { className: cx('tail', opts.plainTail && 'plain'), title: opts.tailTip || tail }, tail) : null,
      opts.openCard ? h('button', { type: 'button', className: 'pdv-btn go', onClick: e => { e.stopPropagation(); ctx.openCard(id) } }, t('sum.openCard') + ' ›') : null)
      const none = h('div', { className: 'pdv-hint' }, t('sum.none'))
      const latestLog = recentLog[0]

      const progressSection = full => h('section', { className: 'pdv-sec', style: full ? { gridColumn: '1 / -1' } : undefined },
        h('h3', null, t('sum.progress'), h('span', { className: 'pdv-cnt done' }, `${pct}%`)),
        h('div', { className: 'pdv-prog-track' },
          progCounts.done ? h('span', { className: 'seg-done', style: { flex: progCounts.done }, title: `${t('fp.done')} ${progCounts.done}` }) : null,
          progCounts.doing ? h('span', { className: 'seg-doing', style: { flex: progCounts.doing }, title: `${t('fp.doing')} ${progCounts.doing}` }) : null,
          progCounts.ok ? h('span', { className: 'seg-ok', style: { flex: progCounts.ok }, title: `${t('fs.ok')} ${progCounts.ok}` }) : null,
          progCounts.todo ? h('span', { className: 'seg-todo', style: { flex: progCounts.todo }, title: `${t('fp.todo')} ${progCounts.todo}` }) : null),
        h('div', { className: 'pdv-legend' },
          h('span', { style: { '--c': 'var(--pdv-ok)' } }, h('i'), `${t('fp.done')} ${progCounts.done}`),
          h('span', { style: { '--c': 'var(--pdv-accent)' } }, h('i'), `${t('fp.doing')} ${progCounts.doing}`),
          h('span', { style: { '--c': 'var(--pdv-idle)' } }, h('i'), `${t('fp.todo')} ${progCounts.todo}`),
          progCounts.ok ? h('span', { style: { '--c': 'color-mix(in srgb,var(--pdv-ok) 45%,var(--pdv-surface))' } }, h('i'), `${t('fs.ok')} ${progCounts.ok}`) : null),
        h('div', { className: 'pdv-sum-meta' },
          h('span', null, t('sum.dist') + '：'),
          ['new', 'change', 'minor', 'ok', 'pending'].filter(s => statusCount(s)).map(s => h('span', { key: s }, `${t('fs.' + s)} ${statusCount(s)}`))))

      return h(Fragment, null,
        h(PrdBar, { ctx, data }),
        h(InitGuideCard, { ctx, data, feats }),
        h('div', { className: 'pdv-bar pdv-summary-tools' },
          !ctx.readOnly ? h('button', { className: 'pdv-btn', onClick: ctx.doSync, disabled: !ctx.projectId }, t('top.sync')) : null,
          !ctx.readOnly && ctx.code?.configured && ctx.code?.head
            ? h('button', { type: 'button', className: 'pdv-btn', title: t('code.advanceTip'), onClick: ctx.doAdvanceBaseline, disabled: !ctx.projectId }, t('code.advance'))
            : null,
          !ctx.readOnly ? h('button', {
            type: 'button',
            className: cx('pdv-btn', ctx.code?.branchMismatch && 'danger'),
            title: t('code.branchTitle'),
            onClick: () => setBranchOpen(v => !v),
            disabled: !ctx.projectId,
          }, `${t('code.branches')}${savedBranches.length ? ` (${savedBranches.length})` : ''}`) : null,
          h('span', { className: cx('pdv-hint', ctx.code?.branchMismatch && 'err') },
            ctx.code?.error ?? (ctx.code?.configured === false
              ? (ctx.readOnly ? (savedBranches.length ? `关联分支：${savedBranches.join(' · ')}` : `${t('top.rev')} ${data.revision}`) : t('top.noRepo'))
              : ctx.code?.branchMismatch
                ? t('top.branchMismatch', { cur: ctx.code.currentBranch, exp: ctx.code.expectedBranch })
                : !ctx.code?.baseline
                  ? t('top.noBaseline')
                  : `${t('top.baseline')} ${String(ctx.code.baseline).slice(0, 7)}${ctx.code.changedFiles > 0 ? ' · ' + t('top.codeChanged', { n: ctx.code.changedFiles }) : ''}${ctx.readOnly && savedBranches.length ? ' · ' + savedBranches.join(', ') : ''}`)),
          h('span', { className: 'pdv-spacer' }),
          h('span', { className: 'pdv-badge ok' }, progressSummaryText)),
        !ctx.readOnly && branchOpen ? h('div', { className: 'pdv-branch-panel' },
          h('div', { className: 'bhd' },
            h('span', null, t('code.branchTitle')),
            curBranch ? h('span', { className: 'pdv-badge' }, `当前 Git：${curBranch}`) : null,
            curBranch && !branchDraft.includes(curBranch)
              ? h('button', { type: 'button', className: 'pdv-btn', onClick: () => setBranchDraft(prev => [...prev, curBranch]) }, t('code.branchAddCur'))
              : null),
          h('div', { className: 'pdv-branch-chips' },
            branchDraft.length
              ? branchDraft.map(b => h('span', { key: b, className: 'pdv-branch-chip' },
                h('span', null, b),
                h('button', { type: 'button', 'aria-label': `移除 ${b}`, title: `移除 ${b}`, onClick: () => setBranchDraft(prev => prev.filter(x => x !== b)) }, '×')))
              : h('span', { className: 'pdv-hint' }, t('code.branchEmpty'))),
          h('div', { className: 'pdv-branch-add' },
            h('input', {
              type: 'text',
              className: 'pdv-input',
              placeholder: t('code.branchPh'),
              value: branchInput,
              onChange: e => setBranchInput(e.target.value),
              onKeyDown: e => { if (e.key === 'Enter') { e.preventDefault(); onAddBranch() } },
            }),
            h('button', { type: 'button', className: 'pdv-btn', onClick: onAddBranch, disabled: !branchInput.trim() }, t('code.branchAdd')),
            h('button', { type: 'button', className: 'pdv-btn primary', onClick: onSaveBranches, disabled: branchBusy }, t('code.branchSave'))),
          h('div', { className: 'pdv-hint' }, t('code.branchHint'))) : null,
        h('div', { className: 'pdv-kpis big' },
          [['block', 'var(--pdv-err)', counts.issuesBlockOpen, undefined, 'stat.block'],
            ['issues', 'var(--pdv-err)', counts.issuesOpen, counts.issues, 'stat.issuesOpen'],
            ['adj', 'var(--pdv-warn)', counts.adjustmentsOpen, counts.adjustments, 'stat.adjOpen'],
            ['closed', 'var(--pdv-ok)', counts.closed, undefined, 'stat.closed'],
            ['review', 'var(--pdv-warn)', counts.review, undefined, 'stat.review']].map(([k, c, v, of, l]) =>
            h(Kpi, { key: k, c, v, of, l: t(l), onClick: () => ctx.openList(k) }))),
        blocking.length ? h('section', { className: 'pdv-sec alert-sec', style: { marginBottom: 14 } },
          h('h3', null, t('sum.block'), h('span', { className: 'pdv-cnt q' }, blocking.length),
            h('button', { className: 'pdv-btn more', onClick: () => ctx.openList('block') }, t('sum.all'))),
          blocking.map(q => row(q.id, q.title, arr(q.features).join(' · '), { plainTail: true }))) : null,
        h('div', { className: 'pdv-grid2' },
          h('section', { className: 'pdv-sec' },
            h('h3', null, t('sum.next'), h('span', { className: 'pdv-cnt a' }, remaining.length)),
            remaining.length ? remaining.map(({ f, r }) => row(f.id, f.name, [r.qs ? `Q ${r.qs}` : '', r.adj ? `A ${r.adj}` : ''].filter(Boolean).join(' · '), { plainTail: true, openCard: true })) : none),
          reviewing.length ? h('section', { className: 'pdv-sec' },
            h('h3', null, t('sum.review'), h('span', { className: 'pdv-cnt a' }, reviewing.length),
              h('button', { className: 'pdv-btn more', onClick: () => ctx.openList('review') }, t('sum.all'))),
            reviewing.slice(0, 8).map(x => {
              const sf = shortReviewFile(x.review.files)
              return row(x.id, x.title ?? x.name, sf.label, { tailTip: sf.tip })
            })) : progressSection(false),
          reviewing.length ? progressSection(true) : null),
        recentLog.length ? h('details', { className: 'pdv-log-fold' },
          h('summary', null,
            h('span', null, '▸ ' + t('sum.logToggle', { n: recentLog.length })),
            latestLog ? h('span', { className: 'latest' }, `${t('top.rev')} ${latestLog.rev} · ${String(latestLog.at ?? '').slice(5, 16).replace('T', ' ')} · ${latestLog.summary ?? ''}`) : null),
          h('div', { className: 'list' }, recentLog.map((l, i) => h('div', { key: i, className: 'pdv-logrow' },
            h('span', { className: 'pdv-id' }, `${t('top.rev')} ${l.rev}`),
            h('span', { className: 'pdv-hint' }, String(l.at ?? '').slice(0, 16).replace('T', ' ')),
            h('span', { className: 'pdv-badge' }, l.actor ?? ''),
            h('span', { className: 'ttl' }, l.summary ?? ''))))) : null)
    }

    // ------------------------------------------------------------ 共用规则
    function RulesView(ctx) {
      const { t, index } = ctx
      const feats = arr(index.data.features)
      const MARK = { ok: '✔', miss: '✖', q: '?', new: '○' }
      const rules = arr(index.data.rules).filter(g => !ctx.search || matchText(ctx, g.id, g.name, g.desc, ...Object.keys(g.uses ?? {}).flatMap(id => [id, index.byId.get(id)?.item.name])))
      // 选中焦点：规则 = 行，功能 = 列；其他类型的选中不影响本表
      const kind = ctx.selId ? index.byId.get(ctx.selId)?.kind : null
      const rowFocus = kind === 'rule' && rules.some(g => g.id === ctx.selId) ? ctx.selId : null
      const colFocus = kind === 'feature' ? ctx.selId : null
      const focusRule = rowFocus ? arr(index.data.rules).find(g => g.id === rowFocus) : null
      const colOn = f => colFocus ? colFocus === f.id : Boolean(focusRule?.uses?.[f.id])
      const rowFade = g => colFocus ? !g.uses?.[colFocus] : Boolean(rowFocus && rowFocus !== g.id)
      const colFade = f => (colFocus && colFocus !== f.id) || (focusRule && !focusRule.uses?.[f.id])
      const tally = g => Object.values(g.uses ?? {}).reduce((m, u) => { m[u] = (m[u] ?? 0) + 1; return m }, {})
      // 键盘：Enter/Space 与点击一致（再按取消），Esc 清除
      const keys = id => e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ctx.select({ id }) } else if (e.key === 'Escape') ctx.select(null)
      }
      const mk = u => h('span', { className: 'pdv-rk rk-' + u }, MARK[u])
      const focusText = colFocus
        ? t('rules.focusFeature', { id: colFocus, name: index.byId.get(colFocus)?.item.name ?? '', n: arr(index.data.rules).filter(g => g.uses?.[colFocus]).length })
        : focusRule ? t('rules.focusRule', { id: focusRule.id, name: focusRule.name, n: Object.keys(focusRule.uses ?? {}).length }) : null
      return h(Fragment, null,
        h('div', { className: 'pdv-bar pdv-sticky-bar' }, ctx.searchInput,
          h('span', { className: 'pdv-legend' }, ['ok', 'miss', 'q', 'new'].map(u => h('span', { key: u }, mk(u), ' ', t('rules.mk.' + u)))),
          h('span', { className: 'pdv-spacer' }),
          focusText
            ? h('span', { className: 'pdv-focus' }, focusText, h('button', { className: 'pdv-x', 'aria-label': t('rules.clear'), title: t('rules.clear'), onClick: () => ctx.select(null) }, '×'))
            : h('span', { className: 'pdv-hint' }, t('rules.howto'))),
        h('div', { className: 'pdv-rwrap' }, h('table', { className: cx('pdv-table', 'pdv-rtable', (rowFocus || colFocus) && 'focusing') },
          h('thead', null, h('tr', null, h('th', null, t('rules.col')), feats.map(f => h('th', {
            key: f.id, title: `${f.id} ${f.name}`, tabIndex: 0, scope: 'col', role: 'button', 'aria-pressed': colFocus === f.id ? 'true' : 'false', className: cx('fh', colOn(f) && 'col-on', colFade(f) && 'fade', colFocus === f.id && 'col-sel'),
            onClick: ev => ctx.select({ id: f.id }, { anchor: anchorOf(ev) }), onKeyDown: keys(f.id),
          }, h('span', { className: 'pdv-id' }, f.id), h('span', { className: 'fn' }, f.name))))),
          h('tbody', null,
            rules.map(g => {
              const c = tally(g)
              return h('tr', { key: g.id, className: cx('row', rowFocus === g.id && 'row-sel', rowFade(g) && 'fade'), tabIndex: 0, 'aria-selected': rowFocus === g.id ? 'true' : 'false', onClick: ev => ctx.select({ id: g.id }, { anchor: anchorOf(ev) }), onKeyDown: keys(g.id) },
                h('td', { className: 'rn' },
                  h('div', null, h('span', { className: 'pdv-id' }, g.id), ' ', h('b', null, g.name)),
                  g.desc ? h('div', { className: 'pdv-hint desc', title: g.desc }, g.desc) : null,
                  h('div', { className: 'sum' }, t('rules.applies', { n: Object.keys(g.uses ?? {}).length }),
                    c.miss ? h('span', { className: 'bad' }, ' · ' + t('rules.missN', { n: c.miss })) : null,
                    c.q ? h('span', { className: 'warn' }, ' · ' + t('rules.qN', { n: c.q })) : null)),
                feats.map(f => { const u = g.uses?.[f.id]; return h('td', { key: f.id, className: cx('mc', colOn(f) && 'col-on'), title: u ? `${f.id} ${f.name}：${t('rules.mk.' + u)}` : undefined }, u ? mk(u) : null) }))
            }),
            !rules.length ? h('tr', null, h('td', { colSpan: feats.length + 1, className: 'pdv-hint' }, t('sum.none'))) : null))))
    }

    // ------------------------------------------------------------ 详情抽屉
    /** 语义卡片块：自动按分号/序号轻量分段，长内容默认折叠展开，避免文字墙。 */
    function RichBlock({ t, label, text, tone }) {
      const [expanded, setExpanded] = useState(false)
      useEffect(() => { setExpanded(false) }, [text])
      if (!text) return null
      const str = String(text).trim()
      if (!str) return null
      // 按分号拆成清晰条目（仅在文本较长且分号分隔明确时拆分）
      const segs = str.length > 90 && !str.includes('\n')
        ? str.split(/；+/).map(s => s.trim()).filter(Boolean)
        : null
      const isLong = str.length > 180 || (segs && segs.length > 3)
      return h('div', { className: cx('pdv-card-sec', tone && 'tone-' + tone) },
        h('div', { className: 'hd' }, h('span', null, label)),
        h('div', { className: cx(isLong && !expanded && 'pdv-clamp') },
          segs && segs.length > 1
            ? h('ul', { className: 'pdv-prose-list' }, segs.map((s, i) => h('li', { key: i }, s)))
            : h('div', { className: 'pdv-prose' }, str)),
        isLong ? h('button', { type: 'button', className: 'pdv-more-btn', onClick: () => setExpanded(v => !v) }, expanded ? t('drawer.collapse') : t('drawer.expand')) : null)
    }

    /** 抽屉内嵌：按 prdRef 行号截取 PRD 原文段落与原型图（默认紧凑折叠，展开时按需懒加载 PRD），一键跳转定位。 */
    function PrdExcerptBox({ ctx, refText }) {
      const { t, hasPrd, prdDoc, prdLoading, ensurePrdDoc, openPrdAt } = ctx
      const ranges = useMemo(() => parsePrdRanges(refText), [refText])
      const [open, setOpen] = useState(false)
      useEffect(() => { setOpen(false) }, [refText])
      if (!hasPrd || !ranges.length) return null
      const rangeSummary = ranges.slice(0, 3).map(([s, e]) => (s === e ? `L${s}` : `L${s}-${e}`)).join(', ') + (ranges.length > 3 ? ` +${ranges.length - 3}` : '')
      const chunks = open && prdDoc?.available ? ranges.slice(0, 4).map(([s, e]) => {
        const start = Math.max(1, Math.min(s, prdDoc.lineCount))
        const end = Math.max(start, Math.min(e, Math.min(start + 16, prdDoc.lineCount)))
        const heading = [...arr(prdDoc.headings)].reverse().find(hd => hd.line <= start)
        let sliceStart = start
        if (/^\s*\|.*\|\s*$/.test(prdDoc.lines[sliceStart - 1] || '')) {
          while (sliceStart > 1 && /^\s*\|.*\|\s*$/.test(prdDoc.lines[sliceStart - 2] || '') && start - sliceStart < 6) sliceStart--
        }
        const blocks = parseMdBlocks(prdDoc.lines.slice(sliceStart - 1, end), sliceStart)
        return { start, end, heading, blocks }
      }) : []
      return h('div', { className: 'pdv-excerpt' },
        h('div', { className: 'hd' },
          h('span', null, '📄 ' + t('prdDoc.excerpt')),
          h('span', { className: 'ranges' }, rangeSummary),
          h('span', { className: 'acts' },
            h('button', { type: 'button', className: 'pdv-btn', onClick: () => { const next = !open; setOpen(next); if (next && !prdDoc) void ensurePrdDoc() } }, open ? t('drawer.collapse') : t('drawer.expand')),
            h('button', { type: 'button', className: 'pdv-btn', onClick: () => openPrdAt(refText) }, t('prdDoc.locate')))),
        open ? h('div', { className: 'pdv-excerpt-body' },
          !prdDoc || prdLoading
            ? h('div', { className: 'pdv-hint', style: { padding: '6px 0' } }, t('prdDoc.loading'))
            : chunks.map((ch, idx) => h('div', { key: idx, className: 'pdv-excerpt-chunk' },
              h('div', { className: 'pdv-excerpt-meta' },
                h('span', { className: 'pdv-id' }, ch.start === ch.end ? `L${ch.start}` : `L${ch.start}-${ch.end}`),
                ch.heading ? h('span', null, ch.heading.text) : null),
              h('div', { className: 'pdv-excerpt-lines' },
                ch.blocks.map((blk, i) => h(MdBlockContent, { key: i, block: blk, images: prdDoc.images })))))) : null)
    }

    /** 按当前条目/节点类型生成高信息密度的结构化 AI 提示词（含状态、代码证据与 PRD 定位）。 */
    function buildItemPrompt(ctx, target, mode = 'work') {
      const { t, index } = ctx
      const viewTitle = index?.data?.meta?.title || ''
      const fmtEv = list => arr(list).slice(0, 4).map(x => `${x.path}${x.lines ? ':' + x.lines : ''}`).filter(Boolean)
      if (!target) return { key: '', text: '' }
      if (target.local) {
        const n = target.local, it = n.item ?? {}, fid = target.fid || ''
        if (n.kind === 'mind') {
          const lines = [`请结合研发视图「${viewTitle}」功能 ${fid} 的逻辑/影响节点 ${n.id}（${it.label ?? ''}）进行分析与处理。`]
          if (it.symbol) lines.push(`方法/符号：${it.symbol}`)
          if (it.file) lines.push(`代码位置：${it.file}${it.lines ? ':' + it.lines : ''}`)
          if (it.detail) lines.push(`节点说明：${truncate(it.detail, 260)}`)
          return { key: `mind:${fid}:${n.id}`, text: lines.join('\n') }
        }
        const title = it.name ?? it.t ?? it.cond ?? ''
        const desc = [it.d, it.what, it.act, it.fail ? `不满足：${it.fail}` : '', it.impact, it.need ? `需调整：${it.need}` : '', it.note].filter(Boolean).join('；')
        const lines = [`请结合研发视图「${viewTitle}」功能 ${fid} 卡片节点 ${n.id}（${title}）进行分析与处理。`]
        if (desc) lines.push(`详情：${truncate(desc, 260)}`)
        if (it.prd) lines.push(`PRD 位置：${it.prd}`)
        if (it.code) lines.push(`代码位置：${truncate(codeText(it.code), 180)}`)
        return { key: `local:${fid}:${n.id}`, text: lines.join('\n') }
      }
      const e = index.byId.get(target.id)
      if (!e) return { key: String(target.id || ''), text: '' }
      const it = e.item
      if (mode === 'review') {
        const files = arr(it.review?.files)
        const fileList = files.slice(0, 6).join('、') + (files.length > 6 ? ` 等 ${files.length} 个文件` : '')
        return {
          key: `review:${it.id}`,
          text: `请复核研发视图「${viewTitle}」待复核条目 ${it.id}（${it.title ?? it.name ?? ''}）：基线后命中改动文件 ${fileList || '（无）'}。请对照当前代码变更核查该条目结论与逻辑脑图是否需要更新，并在确认后调用 prd_view_patch 标记已复核。`,
        }
      }
      if (e.kind === 'feature') {
        const fp = featureProgress(index, it)
        const openA = fp.adjs.filter(a => !index.closed(a.id)).map(a => a.id)
        const openQ = arr(index.derived.featureQs[it.id]).filter(id => !index.closed(id))
        const progLabel = t('fp.' + fp.state)
        const lines = [`请处理研发视图「${viewTitle}」功能 ${it.id}（${it.name}，性质：${t('fs.' + it.status)}，进度：${progLabel}）。`]
        if (openA.length) lines.push(`未完成改造：${openA.join('、')}`)
        if (openQ.length) lines.push(`未关闭问题：${openQ.join('、')}`)
        if (it.todo) lines.push(`需要做的事：${truncate(it.todo, 240)}`)
        else if (it.now) lines.push(`当前情况：${truncate(it.now, 240)}`)
        if (it.prdRef) lines.push(`PRD 位置：${it.prdRef}`)
        const ev = fmtEv(it.evidence)
        if (ev.length) lines.push(`代码依据：${ev.join('，')}`)
        return { key: `feature:${it.id}`, text: lines.join('\n') }
      }
      if (e.kind === 'issue') {
        const lines = [`请处理研发视图「${viewTitle}」问题 ${it.id}（${it.title}，${it.type ?? ''} · ${t('sev.' + it.sev)} · ${t('p.' + it.progress)}）。`]
        if (it.where) lines.push(`冲突/缺失：${truncate(it.where, 220)}`)
        if (it.suggest) lines.push(`处理建议：${truncate(it.suggest, 180)}`)
        if (arr(it.features).length) lines.push(`关联功能：${it.features.join('、')}`)
        if (it.prd) lines.push(`PRD 位置：${it.prd}`)
        const ev = fmtEv(it.evidence)
        if (ev.length) lines.push(`代码依据：${ev.join('，')}`)
        return { key: `issue:${it.id}`, text: lines.join('\n') }
      }
      if (e.kind === 'adjustment') {
        const lines = [`请推进研发视图「${viewTitle}」改造项 ${it.id}（${it.title}，${t('an.' + it.status)} · ${t('p.' + it.progress)}）。`]
        if (it.now) lines.push(`当前：${truncate(it.now, 180)}`)
        if (it.after) lines.push(`改后目标：${truncate(it.after, 220)}`)
        if (arr(it.blocked).length) lines.push(`前置阻塞：${it.blocked.join('、')}`)
        if (arr(it.features).length) lines.push(`关联功能：${it.features.join('、')}`)
        const ev = fmtEv(it.evidence)
        if (ev.length) lines.push(`代码依据：${ev.join('，')}`)
        return { key: `adj:${it.id}`, text: lines.join('\n') }
      }
      if (e.kind === 'rule') {
        const lines = [`请对照研发视图「${viewTitle}」共用规则 ${it.id}（${it.name}）核查相关代码实现。`]
        if (it.desc) lines.push(`规则说明：${truncate(it.desc, 220)}`)
        if (it.note) lines.push(`备注/PRD：${it.note}`)
        return { key: `rule:${it.id}`, text: lines.join('\n') }
      }
      const lines = [`请结合研发视图「${viewTitle}」${e.kind === 'module' ? '模块' : '业务对象'} ${it.id}（${it.name}）进行分析。`]
      if (it.sub) lines.push(`说明：${truncate(it.sub, 200)}`)
      if (arr(it.features).length) lines.push(`关联功能：${it.features.join('、')}`)
      return { key: `${e.kind}:${it.id}`, text: lines.join('\n') }
    }

    function Drawer(ctx) {
      const { t, index, sel } = ctx
      const [reason, setReason] = useState('')
      const [answer, setAnswer] = useState('')
      const [note, setNote] = useState('')
      const [busy, setBusy] = useState(false)
      const key = sel?.id ?? sel?.local?.id
      useEffect(() => { setReason(''); setAnswer(''); setNote('') }, [key])

      const run = async (ops, why) => {
        setBusy(true)
        try { await ctx.apply(ops, why) } catch (e) { ctx.notify(e.message, true) } finally { setBusy(false) }
      }
      const modeKey = { auto: 'drawer.modeAuto', float: 'drawer.modeFloat', bottom: 'drawer.modeBottom', dock: 'drawer.modeDock' }[ctx.drawerMode || 'auto']
      const modeLabel = t(modeKey)
      const head = (id, title, extra) => h('div', { className: 'pdv-dh' },
        h('div', { className: 't' }, h('span', { className: 'pdv-id' }, id), ' ', title, extra ? h('div', { style: { marginTop: 4 } }, extra) : null),
        h('div', { className: 'pdv-dh-acts' },
          ctx.collapseDrawer ? h('button', { type: 'button', className: 'pdv-dh-mode', onClick: ctx.collapseDrawer, title: t('drawer.peekFoldTip') }, t('drawer.peekFold')) : null,
          ctx.cycleDrawerMode ? h('button', { type: 'button', className: 'pdv-dh-mode', onClick: ctx.cycleDrawerMode, title: t('drawer.modeTip', { cur: modeLabel }) }, modeLabel) : null,
          h('button', { className: 'pdv-btn ghost', onClick: ctx.onClose, title: t('drawer.close') }, '✕')))
      const kv = pairs => h('dl', { className: 'pdv-kv' }, pairs.filter(p => p[1] !== undefined && p[1] !== null && p[1] !== '' && !(Array.isArray(p[1]) && !p[1].length)).map(([k, v], i) => h(Fragment, { key: i }, h('dt', null, k), h('dd', null, v))))
      const chips = ids => h('div', null, arr(ids).map(id => h(Mini, { key: id, ctx, id, onDouble: index.byId.get(id)?.kind === 'feature' ? ctx.openCard : undefined })))
      const extractPath = s => {
        const m = String(s || '').trim().match(/^([^\s：:；;#]+?\.[a-zA-Z0-9]{1,8})(?:(?:#L|[:：]\s*L?)([\d\-–—~;；,L]+))?/i)
        if (!m) return null
        const lines = String(m[2] || '').replace(/L(?=\d)/gi, '').replace(/[–—~]/g, '-')
        return { file: m[1], lines }
      }
      const renderFilePill = (filePath, lineRange, extraText, idx) => {
        const norm = String(filePath || '').replace(/\\/g, '/')
        const cleanLines = String(lineRange || '').trim().replace(/^L(?=\d)/i, '').replace(/L(?=\d)/gi, '')
        const segs = norm.split('/')
        const fname = segs.pop() || norm
        const dir = segs.length > 2 ? '…/' + segs.slice(-2).join('/') : segs.join('/')
        const clickable = Boolean(ctx.openFile)
        const tag = clickable ? 'button' : 'div'
        return h(tag, {
          key: norm + '|' + idx,
          type: clickable ? 'button' : undefined,
          className: cx('pdv-file-pill', clickable && 'clickable'),
          title: `${clickable ? t('drawer.openFile') + '：' : ''}${norm}${cleanLines ? ':' + cleanLines : ''}${extraText ? ' · ' + extraText : ''}`,
          onClick: clickable ? () => ctx.openFile(norm, cleanLines) : undefined,
        },
        h('span', { className: 'fn' }, fname),
        cleanLines ? h('span', { className: 'ln' }, 'L' + cleanLines) : null,
        extraText ? h('span', { className: 'ln' }, extraText) : null,
        dir ? h('span', { className: 'dir' }, dir) : null)
      }
      const evidenceEl = list => {
        const items = arr(list)
        if (!items.length) return null
        return h('div', null, items.map((x, i) => renderFilePill(x.path, x.lines || '', x.symbol || '', i)))
      }
      const codeEl = c => {
        if (!c) return null
        const raw = codeText(c)
        const parts = raw.split(/[\n；;]+/).map(s => s.trim()).filter(Boolean)
        const parsed = parts.map(extractPath)
        if (parsed.some(Boolean)) {
          return h('div', null, parts.map((line, i) => parsed[i]
            ? renderFilePill(parsed[i].file, parsed[i].lines, '', i)
            : h('div', { key: i, className: 'pdv-code' }, line)))
        }
        return h('div', { className: 'pdv-code' }, raw)
      }
      const prdRefEl = ref => {
        if (!ref) return null
        const ranges = parsePrdRanges(ref)
        const parsed = extractPath(ref)
        return h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' } },
          parsed ? renderFilePill(parsed.file, parsed.lines, '', 0) : h('span', { className: 'pdv-code' }, ref),
          ctx.hasPrd && ranges.length
            ? h('button', { type: 'button', className: 'pdv-btn', onClick: () => ctx.openPrdAt(ref) }, t('prdDoc.locate'))
            : null)
      }
      const promptSpec = buildItemPrompt(ctx, sel)
      const quoteBtn = (spec) => {
        const s = typeof spec === 'string' ? { text: spec, key: spec } : (spec || promptSpec)
        return h(Fragment, null,
          h('button', { className: 'pdv-btn', onClick: () => ctx.quote(s.text, { key: s.key }) }, ctx.quoteLabel ?? t('drawer.quote')),
          ctx.sendChat ? h('button', { className: 'pdv-btn', onClick: () => ctx.sendChat(s.text) }, t('drawer.sendChat')) : null)
      }
      const historyFold = list => {
        const items = arr(list)
        if (!items.length) return null
        return h('details', { className: 'pdv-fold' },
          h('summary', null, `${t('drawer.history')}（${items.length}）`),
          h('ul', { className: 'pdv-hist' }, items.slice().reverse().slice(0, 12).map((x, i) => h('li', { key: i },
            h('b', null, x.from && x.to ? `${t('p.' + x.from)} → ${t('p.' + x.to)}` : (x.op ?? '')), ' · ', shortDate(x.at), ' · ', x.actor ?? '',
            x.reason ? h('div', null, x.reason) : null, x.commit ? h('div', { className: 'pdv-code' }, x.commit) : null, x.answer ? h('div', null, x.answer) : null))))
      }
      const reviewBox = (kind, item) => {
        if (item.review?.state !== 'pending') return null
        const revPrompt = buildItemPrompt(ctx, { id: item.id }, 'review')
        // 关联证据与功能卡片中的精确行号，让点击「待复核命中文件」也能直接定位到行
        const lineByPath = new Map()
        const lineByName = new Map()
        const rememberLine = x => {
          const p = String(x?.path || x?.file || '').replace(/\\/g, '/')
          const l = String(x?.lines || '').trim()
          if (!p || !l) return
          if (!lineByPath.has(p)) lineByPath.set(p, l)
          const bn = p.split('/').pop()
          if (bn && !lineByName.has(bn)) lineByName.set(bn, l)
        }
        arr(item.evidence).forEach(rememberLine)
        if (kind === 'feature') {
          const impl = index.data.cards?.[item.id]?.impl
          arr(impl?.files).forEach(rememberLine)
          const walk = ns => { for (const n of arr(ns)) { if (n && typeof n === 'object') { rememberLine(n); walk(n.children) } } }
          walk(impl?.logicTree)
        }
        return h('div', { className: 'pdv-review' },
          h('b', null, '⟳ ' + t('drawer.reviewTitle')),
          h('div', { style: { margin: '6px 0' } }, arr(item.review.files).map((f, i) => {
            const norm = String(f || '').replace(/\\/g, '/')
            const bn = norm.split('/').pop()
            const matchedLines = lineByPath.get(norm) || (bn ? lineByName.get(bn) : '') || ''
            return renderFilePill(norm, matchedLines, '', i)
          })),
          !ctx.readOnly ? h(Fragment, null,
            h('textarea', { className: 'pdv-textarea', placeholder: t('drawer.reviewNote'), value: note, onChange: e => setNote(e.target.value) }),
            h('div', { className: 'pdv-actions' },
              h('button', { className: 'pdv-btn', disabled: busy || !note.trim(), onClick: () => run([{ op: 'review', kind, id: item.id, note }], note) }, t('drawer.reviewOk')),
              h('button', { type: 'button', className: 'pdv-btn', onClick: () => (ctx.sendChat ? ctx.sendChat(revPrompt.text) : ctx.quote(revPrompt.text, { key: revPrompt.key })) }, t('drawer.reviewAi')))) : null)
      }

      // 探索类视图单击选中态：在被点节点旁就地弹出紧凑气泡卡（Popover），鼠标零移动看说明/源码/直连 AI
      if (ctx.isPopover) {
        let pKind = 'k-feature', pId = '', pTitle = '', pDesc = '', pBadge = null, pCardId = null, pFile = null
        const firstCodePill = (evList, codeStr, fallbackFiles) => {
          const ev = [...arr(evList), ...arr(fallbackFiles)].find(x => x?.path || x?.file)
          if (ev) return renderFilePill(ev.path || ev.file, ev.lines || '', '', 0)
          if (codeStr) {
            const firstPart = codeText(codeStr).split(/[\n；;]+/).map(s => s.trim()).find(Boolean)
            const parsed = extractPath(firstPart)
            if (parsed) return renderFilePill(parsed.file, parsed.lines, '', 0)
          }
          return null
        }
        if (sel?.local) {
          const n = sel.local, it = n.item ?? {}
          pId = n.id
          if (n.kind === 'mind') {
            pKind = 'k-feature'; pTitle = it.label ?? ''; pDesc = it.detail || it.symbol || ''
            if (it.tag) pBadge = h('span', { className: 'pdv-pill' }, it.tag)
            if (it.target && index.byId.get(it.target)?.kind === 'feature') pCardId = it.target
            if (it.file) pFile = renderFilePill(it.file, it.lines || '', '', 0)
          } else {
            pKind = { rule: 'k-rule', compat: 'k-rule', step: 'k-feature', pre: 'k-module' }[n.kind] ?? 'k-module'
            pTitle = it.name ?? it.t ?? it.cond ?? ''
            pDesc = [it.d, it.what, it.act, it.fail ? `不满足：${it.fail}` : '', it.impact, it.need ? `需调整：${it.need}` : '', it.note].filter(Boolean).join('\n')
            if (it.tag) pBadge = h('span', { className: 'pdv-pill' }, it.tag)
            pFile = firstCodePill(null, it.code, null)
          }
        } else {
          const e = index.byId.get(sel?.id)
          if (!e) return null
          const it = e.item
          pKind = 'k-' + e.kind; pId = it.id; pTitle = it.title ?? it.name ?? ''
          if (e.kind === 'feature') {
            const fp = featureProgress(index, it)
            pCardId = it.id
            pDesc = it.now || it.prd || it.todo || ''
            pFile = firstCodePill(it.evidence, it.code, index.data.cards?.[it.id]?.impl?.files)
            pBadge = h(Fragment, null,
              h('span', { className: cx('pdv-pill', 'st-' + it.status) }, t('fs.' + it.status)),
              renderFeatProgBadge(t, fp),
              it.review?.state === 'pending' ? h('span', { className: 'pdv-cnt rv' }, '⟳ ' + t('flag.review')) : null)
          } else if (e.kind === 'issue') {
            pDesc = [it.where, it.suggest ? `建议：${it.suggest}` : ''].filter(Boolean).join('\n')
            pFile = firstCodePill(it.evidence, it.code, null)
            pBadge = h(Fragment, null, h('span', { className: cx('pdv-pill', 'sev-' + it.sev) }, t('sev.' + it.sev)), h(Prog, { ctx, kind: 'issue', progress: it.progress }))
          } else if (e.kind === 'adjustment') {
            pDesc = it.after || it.now || ''
            pFile = firstCodePill(it.evidence, it.code, null)
            pBadge = h(Fragment, null, h('span', { className: 'pdv-pill' }, t('an.' + it.status)), h(Prog, { ctx, kind: 'adjustment', progress: it.progress }))
          } else {
            pDesc = it.desc || it.sub || it.note || ''
            pFile = firstCodePill(it.evidence, it.code, null)
          }
        }
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1024
        const vh = typeof window !== 'undefined' ? window.innerHeight : 768
        const popW = Math.min(360, Math.max(240, vw - 20))
        const anc = ctx.selAnchor
        const popStyle = anc ? (() => {
          const left = Math.round(Math.max(10, Math.min(vw - popW - 10, anc.cx - popW / 2)))
          const below = vh - anc.bottom
          const above = anc.top
          if (below >= 185 || below >= above) {
            return { left, top: Math.round(Math.max(46, Math.min(vh - 150, anc.bottom + 8))) }
          }
          return { left, bottom: Math.round(Math.max(12, Math.min(vh - 150, vh - anc.top + 8))) }
        })() : { right: 14, top: 52 }
        const popQuoteLbl = ctx.quoteLabel === '附到下条消息' ? t('drawer.popQuote') : (ctx.quoteLabel || t('prdDoc.quote'))

        return h('aside', { className: cx('pdv-drawer is-popover', pKind), style: popStyle, onClick: ev => ev.stopPropagation() },
          h('div', { className: 'pdv-pop-hd' },
            h('div', { className: 'pdv-pop-title' },
              h('div', { className: 't' }, h('span', { className: 'pdv-id' }, pId), pTitle),
              pBadge ? h('div', { className: 'pdv-pop-badges' }, pBadge) : null),
            h('div', { className: 'pdv-pop-acts' },
              h('button', { type: 'button', className: 'pdv-btn', onClick: ctx.expandDrawer }, t('drawer.peekDetail')),
              h('button', { type: 'button', className: 'pdv-btn ghost', onClick: ctx.onClose, title: t('drawer.close') }, '✕'))),
          pDesc ? h('div', { className: 'pdv-pop-desc' }, pDesc) : null,
          h('div', { className: 'pdv-pop-foot' },
            pFile,
            pCardId ? h('button', { type: 'button', className: 'pdv-btn pri', onClick: () => ctx.openCard(pCardId) }, t('drawer.openCard')) : null,
            promptSpec.text ? h('button', { type: 'button', className: 'pdv-btn', onClick: () => ctx.quote(promptSpec.text, { key: promptSpec.key }) }, popQuoteLbl) : null,
            promptSpec.text && ctx.sendChat ? h('button', { type: 'button', className: 'pdv-btn', onClick: () => ctx.sendChat(promptSpec.text) }, t('drawer.popSend')) : null))
      }

      // 卡片内局部节点（步骤、前置、规则、兼容、思维脑图逻辑/影响节点）
      if (sel?.local) {
        const n = sel.local, it = n.item ?? {}
        if (n.kind === 'mind') {
          const targetEntry = it.target ? index.byId.get(it.target) : null
          return h('aside', { className: 'pdv-drawer k-feature', onClick: e => e.stopPropagation() },
            head(n.id, it.label ?? '', it.tag ? h('span', { className: 'pdv-pill' }, it.tag) : null),
            it.detail ? h(RichBlock, { t, label: t('drawer.desc'), text: it.detail, tone: 'prd' }) : null,
            kv([[it.symbol ? '方法 / 符号' : '', it.symbol ? h('span', { className: 'pdv-code' }, it.symbol) : null],
              [it.file ? t('drawer.code') : '', it.file ? renderFilePill(it.file, it.lines || '', '', 0) : null],
              [targetEntry ? '关联对象' : '', targetEntry ? chips([it.target]) : null]]),
            h('div', { className: 'pdv-actions' },
              targetEntry?.kind === 'feature' ? h('button', { className: 'pdv-btn pri', onClick: () => ctx.openCard(it.target) }, `打开 ${it.target} 卡片`) : null,
              quoteBtn(promptSpec)))
        }
        const fields = n.kind === 'rule' ? [[t('drawer.when'), it.when], [t('drawer.what'), it.what], [t('drawer.fail'), it.fail], [t('drawer.extra'), it.extra]]
          : n.kind === 'pre' ? [[t('drawer.cond'), it.cond], [t('drawer.act'), it.act], [t('drawer.msg'), it.msg], [t('drawer.extra'), it.note]]
            : n.kind === 'compat' ? [[t('drawer.impact'), it.impact], [t('drawer.need'), it.need], [t('drawer.regress'), it.regress]]
              : [[t('drawer.desc'), it.d], ['', it.tag]]
        return h('aside', { className: 'pdv-drawer ' + ({ rule: 'k-rule', compat: 'k-rule', step: 'k-feature', pre: 'k-module' }[n.kind] ?? 'k-module'), onClick: e => e.stopPropagation() },
          head(n.id, it.name ?? it.t ?? it.cond ?? ''),
          h(PrdExcerptBox, { ctx, refText: it.prd }),
          kv([...fields, [t('drawer.prdRef'), prdRefEl(it.prd)], [t('drawer.code'), codeEl(it.code)]]),
          h('div', { className: 'pdv-actions' }, quoteBtn(promptSpec)))
      }
      const e = index.byId.get(sel.id)
      if (!e) return null
      const it = e.item
      if (e.kind === 'feature') {
        const d = index.derived
        const fp = featureProgress(index, it)
        const progPill = renderFeatProgBadge(t, fp)
        const hasOpenAdj = fp.adjs.some(a => !index.closed(a.id))
        const featDone = isFpDone(fp)
        const featAct = (to, needReason, style) => h('button', {
          type: 'button',
          className: cx('pdv-btn', style),
          disabled: busy || (needReason && !reason.trim()),
          title: needReason && !reason.trim() ? t('act.needReason') : undefined,
          onClick: () => run([{ op: 'progress', kind: 'feature', id: it.id, to, reason: reason.trim() || undefined }], reason.trim() || undefined),
        }, busy ? t('drawer.saving') : t(to === 'todo' ? 'act.reopen' : 'act.' + to))
        return h('aside', { className: 'pdv-drawer k-' + e.kind, onClick: ev => ev.stopPropagation() },
          head(it.id, it.name, h(Fragment, null, h('span', { className: cx('pdv-pill', 'st-' + it.status) }, t('fs.' + it.status)), progPill ? ' ' : null, progPill)),
          reviewBox('feature', it),
          h('div', { className: 'pdv-actions' }, h('button', { className: 'pdv-btn pri', onClick: () => ctx.openCard(it.id) }, t('drawer.openCard')), quoteBtn(promptSpec)),
          fp.adjs.length ? h('div', { className: 'pdv-fadj-list' },
            h('div', { className: 'hd' }, ctx.readOnly ? t('card.adjs') : t('fp.adjQuick')),
            fp.adjs.map(a => {
              const closed = index.closed(a.id)
              return h('div', { key: a.id, className: cx('pdv-fadj-row', closed && 'closed') },
                h('span', { className: 'pdv-id' }, a.id),
                h('span', { className: 'ttl', onClick: () => ctx.select({ id: a.id }) }, a.title),
                h(Prog, { ctx, kind: 'adjustment', progress: a.progress }),
                ctx.readOnly ? null : (closed
                  ? h('button', { type: 'button', className: 'pdv-btn', disabled: busy, onClick: () => run([{ op: 'progress', kind: 'adjustment', id: a.id, to: 'todo' }], '重新打开 ' + a.id) }, t('act.reopen'))
                  : h(Fragment, null,
                    a.progress !== 'doing' ? h('button', { type: 'button', className: 'pdv-btn', disabled: busy, onClick: () => run([{ op: 'progress', kind: 'adjustment', id: a.id, to: 'doing' }], '开始处理 ' + a.id) }, t('act.doing')) : null,
                    h('button', { type: 'button', className: 'pdv-btn pri', disabled: busy || !reason.trim(), title: !reason.trim() ? t('act.needReason') : undefined, onClick: () => run([{ op: 'progress', kind: 'adjustment', id: a.id, to: 'done', reason: reason.trim() }], reason.trim()) }, t('act.done')))))
            }),
            !ctx.readOnly && hasOpenAdj ? h('div', { className: 'pdv-fadj-note' },
              h('input', { className: 'pdv-input', placeholder: t('fp.quickNote'), value: reason, onChange: ev => setReason(ev.target.value) })) : null,
            !ctx.readOnly ? h('div', { className: 'pdv-hint', style: { marginTop: 4 } }, t('fp.adjAutoHint')) : null)
            : (!ctx.readOnly && it.status !== 'ok' ? h('div', { className: 'pdv-fadj-list' },
              h('div', { className: 'hd' }, t('fp.featQuick')),
              fp.state !== 'verified' ? h('div', { className: 'pdv-fadj-note', style: { marginTop: 0, marginBottom: 6 } },
                h('input', { className: 'pdv-input', placeholder: t('fp.quickNote'), value: reason, onChange: ev => setReason(ev.target.value) })) : null,
              h('div', { className: 'pdv-actions', style: { margin: 0 } },
                featDone
                  ? h(Fragment, null,
                    fp.state !== 'verified' ? featAct('verified', true) : null,
                    featAct('todo', false))
                  : h(Fragment, null,
                    fp.state !== 'doing' ? featAct('doing', false) : null,
                    featAct('done', true, 'pri'),
                    featAct('verified', true)))) : null),
          h(RichBlock, { t, label: t('card.prd'), text: it.prd, tone: 'prd' }),
          h(PrdExcerptBox, { ctx, refText: it.prdRef || it.prd }),
          h(RichBlock, { t, label: t('card.now'), text: it.now, tone: 'now' }),
          h(RichBlock, { t, label: t('card.todo'), text: it.todo, tone: 'todo' }),
          kv([[t('card.issues'), d.featureQs[it.id]?.length ? chips(d.featureQs[it.id]) : null],
            [t('card.adjs'), d.featureAdj[it.id]?.length ? chips(d.featureAdj[it.id]) : null],
            [t('card.mods'), d.featureMods[it.id]?.length ? chips(d.featureMods[it.id]) : null],
            [t('card.rules'), Object.keys(d.featureRules[it.id] ?? {}).length ? chips(Object.keys(d.featureRules[it.id])) : null],
            (() => {
              const relIds = [...new Set([...arr(it.rel), ...arr(index.data.cards?.[it.id]?.related).map(r => normRel(r)?.id).filter(Boolean)])]
              return [t('card.related'), relIds.length ? chips(relIds) : null]
            })(),
            [t('drawer.evidence'), arr(it.evidence).length ? evidenceEl(it.evidence) : null]]),
          it.code ? h('details', { className: 'pdv-fold' }, h('summary', null, t('drawer.code')), codeEl(it.code)) : null,
          it.prdRef ? h('details', { className: 'pdv-fold' }, h('summary', null, t('drawer.prdRef')), prdRefEl(it.prdRef)) : null,
          historyFold(it.history))
      }
      if (e.kind === 'issue') {
        const closed = index.closed(it.id)
        const act = (to, needReason, style) => h('button', {
          className: cx('pdv-btn', style), disabled: busy || (needReason && !reason.trim()),
          title: needReason && !reason.trim() ? t('act.needReason') : undefined,
          onClick: () => {
            const op = { op: 'progress', kind: 'issue', id: it.id, to, reason: reason.trim() || undefined }
            if (to === 'answered' && answer.trim()) op.answer = answer.trim()
            void run([op], reason.trim() || undefined)
          },
        }, busy ? t('drawer.saving') : t(to === 'open' ? 'act.reopen' : 'act.' + to))
        return h('aside', { className: 'pdv-drawer k-' + e.kind, onClick: ev => ev.stopPropagation() },
          head(it.id, it.title, h(Fragment, null, h('span', { className: cx('pdv-pill', 'sev-' + it.sev) }, `${it.type} · ${t('sev.' + it.sev)}`), ' ', h(Prog, { ctx, kind: 'issue', progress: it.progress }))),
          ctx.readOnly
            ? h('div', { className: 'pdv-actions' }, quoteBtn(promptSpec))
            : h('div', { className: 'pdv-opbox' },
              closed ? null : h('textarea', { className: 'pdv-textarea', placeholder: t('drawer.answerPh'), value: answer, onChange: ev => setAnswer(ev.target.value), style: { marginBottom: 6 } }),
              h('textarea', { className: 'pdv-textarea', placeholder: t('drawer.reason'), value: reason, onChange: ev => setReason(ev.target.value) }),
              h('div', { className: 'pdv-actions' },
                closed ? act('open', false) : h(Fragment, null, act('resolved', true, 'pri'), act('answered', false), act('wontfix', true, 'danger')),
                quoteBtn(promptSpec)),
              closed ? null : h('div', { className: 'pdv-hint' }, t('drawer.closeHint'))),
          reviewBox('issue', it),
          h(RichBlock, { t, label: t('drawer.where'), text: it.where, tone: 'warn' }),
          h(PrdExcerptBox, { ctx, refText: it.prd }),
          h(RichBlock, { t, label: t('drawer.impact'), text: it.impact, tone: 'todo' }),
          h(RichBlock, { t, label: t('drawer.suggest'), text: it.suggest, tone: 'prd' }),
          h(RichBlock, { t, label: t('drawer.answer'), text: it.answer, tone: 'now' }),
          kv([[t('drawer.features'), chips(it.features)], [t('drawer.blocks'), index.derived.issueAdj[it.id]?.length ? chips(index.derived.issueAdj[it.id]) : null],
            [t('drawer.evidence'), arr(it.evidence).length ? evidenceEl(it.evidence) : null]]),
          it.code ? h('details', { className: 'pdv-fold' }, h('summary', null, t('drawer.code')), codeEl(it.code)) : null,
          it.prd ? h('details', { className: 'pdv-fold' }, h('summary', null, t('drawer.prdRef')), prdRefEl(it.prd)) : null,
          historyFold(it.history))
      }
      if (e.kind === 'adjustment') {
        const closed = index.closed(it.id)
        const act = (to, needReason, style) => h('button', {
          className: cx('pdv-btn', style), disabled: busy || (needReason && !reason.trim()),
          title: needReason && !reason.trim() ? t('act.needReason') : undefined,
          onClick: () => { void run([{ op: 'progress', kind: 'adjustment', id: it.id, to, reason: reason.trim() || undefined }], reason.trim() || undefined) },
        }, busy ? t('drawer.saving') : t(to === 'todo' ? 'act.reopen' : 'act.' + to))
        return h('aside', { className: 'pdv-drawer k-' + e.kind, onClick: ev => ev.stopPropagation() },
          head(it.id, it.title, h(Fragment, null, h('span', { className: 'pdv-pill' }, t('an.' + it.status)), ' ', h(Prog, { ctx, kind: 'adjustment', progress: it.progress }))),
          ctx.readOnly
            ? h('div', { className: 'pdv-actions' }, quoteBtn(promptSpec))
            : h('div', { className: 'pdv-opbox' },
              h('textarea', { className: 'pdv-textarea', placeholder: t('drawer.reason'), value: reason, onChange: ev => setReason(ev.target.value) }),
              h('div', { className: 'pdv-actions' },
                closed ? act('todo', false) : h(Fragment, null, act('done', true, 'pri'), it.progress !== 'doing' ? act('doing', false) : null, act('verified', true), act('dropped', true, 'danger')),
                quoteBtn(promptSpec)),
              closed ? null : h('div', { className: 'pdv-hint' }, t('drawer.closeHint'))),
          reviewBox('adjustment', it),
          h(RichBlock, { t, label: t('drawer.now'), text: it.now, tone: 'now' }),
          h(RichBlock, { t, label: t('drawer.after'), text: it.after, tone: 'todo' }),
          kv([[t('drawer.blockedBy'), arr(it.blocked).length ? chips(it.blocked) : null],
            [t('drawer.features'), chips(it.features)],
            [t('drawer.evidence'), arr(it.evidence).length ? evidenceEl(it.evidence) : null]]),
          historyFold(it.history))
      }
      if (e.kind === 'rule') {
        return h('aside', { className: 'pdv-drawer k-' + e.kind, onClick: ev => ev.stopPropagation() },
          head(it.id, it.name),
          h(RichBlock, { t, label: t('drawer.desc'), text: it.desc, tone: 'prd' }),
          h(PrdExcerptBox, { ctx, refText: it.note }),
          kv([[t('drawer.extra'), it.note], [t('drawer.uses'), chips(Object.keys(it.uses ?? {}))], [t('card.issues'), arr(it.q).length ? chips(it.q) : null], [t('card.adjs'), arr(it.adj).length ? chips(it.adj) : null]]),
          h('div', { className: 'pdv-actions' }, quoteBtn(promptSpec)))
      }
      return h('aside', { className: 'pdv-drawer k-' + e.kind, onClick: ev => ev.stopPropagation() },
        head(it.id, it.name, e.kind === 'module' ? h('span', { className: 'pdv-pill' }, t('need.' + it.need)) : null),
        h(RichBlock, { t, label: t('drawer.desc'), text: it.sub, tone: 'prd' }),
        h(RichBlock, { t, label: 'IO', text: it.io, tone: 'todo' }),
        h(RichBlock, { t, label: t('drawer.extra'), text: it.note, tone: 'now' }),
        kv([[t('drawer.features'), chips(it.features)],
          [t('card.adjs'), arr(it.adj).length ? chips(it.adj) : null], [t('card.issues'), arr(it.q).length ? chips(it.q) : null],
          [t('drawer.evidence'), arr(it.evidence).length ? evidenceEl(it.evidence) : null]]),
        it.code ? h('details', { className: 'pdv-fold' }, h('summary', null, t('drawer.code')), codeEl(it.code)) : null,
        h('div', { className: 'pdv-actions' }, quoteBtn(promptSpec)))
    }

    // ------------------------------------------------------------ PRD 原文双向联动页签
    /** 从 prdRef / prd 文本提取行号区间：如 xxx.md:95;110-115 或 PRD 243、294–308。 */
    function parsePrdRanges(refStr) {
      if (!refStr) return []
      const s = String(refStr)
      const tail = s.includes('.md:') ? s.slice(s.indexOf('.md:') + 4) : s
      const out = []
      for (const m of tail.matchAll(/(\d{1,5})(?:\s*[-–—~]\s*(\d{1,5}))?/g)) {
        const a = Number(m[1]), b = m[2] ? Number(m[2]) : a
        if (a > 0 && a < 50000 && b >= a && b - a <= 500) out.push([a, b])
      }
      const seen = new Set()
      return out.filter(([a, b]) => { const k = `${a}-${b}`; if (seen.has(k)) return false; seen.add(k); return true }).sort((x, y) => x[0] - y[0])
    }

    function buildPrdAnchorMap(data) {
      const byStart = new Map()
      const covered = new Set()
      const add = (id, ref) => {
        for (const [s, e] of parsePrdRanges(ref)) {
          if (!byStart.has(s)) byStart.set(s, [])
          const list = byStart.get(s)
          if (!list.includes(id)) list.push(id)
          for (let ln = s; ln <= Math.min(e, s + 60); ln++) covered.add(ln)
        }
      }
      for (const f of arr(data?.features)) add(f.id, f.prdRef || f.prd)
      for (const q of arr(data?.issues)) add(q.id, q.prd)
      for (const g of arr(data?.rules)) add(g.id, g.note)
      return { byStart, covered }
    }

    const MD_TBL_ROW = /^\s*\|.*\|\s*$/
    const MD_TBL_SEP = /^\s*\|[\s:|-]+\|\s*$/

    function splitMdTableCells(line) {
      const inner = String(line || '').trim().replace(/^\|/, '').replace(/\|$/, '')
      const cells = []
      let cur = ''
      for (let i = 0; i < inner.length; i++) {
        if (inner[i] === '\\' && inner[i + 1] === '|') { cur += '|'; i++; continue }
        if (inner[i] === '|') { cells.push(cur.trim()); cur = ''; continue }
        cur += inner[i]
      }
      cells.push(cur.trim())
      return cells
    }

    function serializeHtmlNode(node) {
      if (!node) return ''
      if (node.nodeType === 3) return node.nodeValue || ''
      if (node.nodeType !== 1) return ''
      const tag = node.tagName.toLowerCase()
      if (tag === 'img') {
        const src = node.getAttribute('src') || ''
        return src ? `![](${src})` : ''
      }
      if (tag === 'br') return '\n'
      if (tag === 'colgroup' || tag === 'col' || tag === 'style' || tag === 'script') return ''
      if (tag === 'table') {
        const subRows = []
        const trs = []
        for (const ch of node.children) {
          const ct = ch.tagName.toLowerCase()
          if (ct === 'tr') trs.push(ch)
          else if (ct === 'thead' || ct === 'tbody' || ct === 'tfoot') {
            for (const tr of ch.children) if (tr.tagName.toLowerCase() === 'tr') trs.push(tr)
          }
        }
        for (const tr of trs) {
          const cs = [...tr.children].filter(c => /^(td|th)$/i.test(c.tagName)).map(c => serializeHtmlNode(c).trim()).filter(Boolean)
          if (cs.length) subRows.push(cs.length === 1 ? `**${cs[0]}**` : cs.join(' ｜ '))
        }
        return subRows.join('\n')
      }
      const inner = [...node.childNodes].map(serializeHtmlNode).join('')
      if (tag === 'strong' || tag === 'b') { const t = inner.trim(); return t ? `**${t}**` : '' }
      if (tag === 'em' || tag === 'i') { const t = inner.trim(); return t ? `*${t}*` : '' }
      if (tag === 'code') { const t = inner.trim(); return t ? `\`${t}\`` : '' }
      if (tag === 'p' || tag === 'div' || tag === 'li') { const t = inner.trim(); return t ? `${t}\n` : '' }
      return inner
    }

    function parseHtmlTableBlock(rawLines, start) {
      const html = rawLines.join('\n')
      const rows = []
      if (typeof document !== 'undefined') {
        const tpl = document.createElement('template')
        tpl.innerHTML = html
        const tbl = tpl.content.querySelector('table')
        if (tbl) {
          const trs = []
          for (const ch of tbl.children) {
            const ct = ch.tagName.toLowerCase()
            if (ct === 'tr') trs.push(ch)
            else if (ct === 'thead' || ct === 'tbody' || ct === 'tfoot') {
              for (const tr of ch.children) if (tr.tagName.toLowerCase() === 'tr') trs.push(tr)
            }
          }
          for (const tr of trs) {
            const cells = []
            let isHead = false
            for (const cell of tr.children) {
              const ct = cell.tagName.toLowerCase()
              if (ct !== 'td' && ct !== 'th') continue
              if (ct === 'th') isHead = true
              const text = serializeHtmlNode(cell).replace(/\n{3,}/g, '\n\n').trim()
              cells.push(text)
            }
            if (cells.length && cells.some(c => c !== '')) rows.push({ lno: start, cells, isHead })
          }
        }
      }
      if (!rows.length) return null
      const firstIsHeader = rows.length > 1 && (rows[0].isHead || rows[0].cells.every(c => !c || /^\*\*[^*]+\*\*$/.test(c)))
      return {
        type: 'table',
        start,
        end: start + rawLines.length - 1,
        headers: firstIsHeader ? rows[0].cells : null,
        rows: firstIsHeader ? rows.slice(1) : rows,
        rawText: rows.map(r => r.cells.join(' ')).join('\n'),
      }
    }

    function matchHeadingLine(line) {
      const t = String(line || '').trim()
      const hm = t.match(/^(#{1,4})\s+(.+?)\s*#*$/)
      if (hm) return { level: hm[1].length, text: hm[2].trim() }
      const bm = t.match(/^\*\*([^*\n]{2,56})\*\*$/)
      if (bm && !/[。；;：:]$/.test(bm[1].trim())) {
        const title = bm[1].trim()
        const level = /^[一二三四五六七八九十]+[、.]/.test(title) ? 1 : /^（\d+）|\(\d+\)/.test(title) ? 3 : 2
        return { level, text: title }
      }
      const nm = t.match(/^(\d+(?:\.\d+)*)\\?\.\s+\*\*([^*\n]{2,56})\*\*$/)
      if (nm) {
        const depth = nm[1].split('.').length
        return { level: Math.min(4, depth + 1), text: `${nm[1]} ${nm[2].trim()}` }
      }
      return null
    }

    function isImgOnlyLine(line) {
      const t = String(line || '').trim()
      return /^!\[[^\]]*\]\((?:<[^>]+>|[^)\s]+)\)$/.test(t) || /^<img[^>]+src=["'][^"']+["'][^>]*>$/i.test(t)
    }

    /** 将 PRD 行数组解析为带精确起止行号的块级 Markdown AST，保留原始行号以便精准定位。 */
    function parseMdBlocks(lines, startOffset = 1) {
      const blocks = []
      const n = lines.length
      let i = 0
      while (i < n) {
        const line = lines[i] ?? ''
        const trimmed = line.trim()
        const lno = startOffset + i

        if (!trimmed) { i++; continue }

        // 1. 围栏代码块
        const fence = trimmed.match(/^(`{3,}|~{3,})(.*)$/)
        if (fence) {
          const mark = fence[1][0].repeat(fence[1].length)
          const codeLines = []
          const start = lno
          i++
          while (i < n && !lines[i].trim().startsWith(mark)) { codeLines.push(lines[i]); i++ }
          if (i < n) i++
          blocks.push({ type: 'code', start, end: startOffset + i - 1, lang: fence[2].trim(), text: codeLines.join('\n'), rawText: codeLines.join('\n') })
          continue
        }

        // 2. HTML 表格块（按嵌套深度收集完整外层 <table>...</table>）
        if (/^<table\b/i.test(trimmed)) {
          const start = lno
          const tblLines = []
          let depth = 0
          while (i < n) {
            const cur = lines[i]
            tblLines.push(cur)
            depth += (cur.match(/<table\b/gi) || []).length
            depth -= (cur.match(/<\/table>/gi) || []).length
            i++
            if (depth <= 0) break
          }
          const blk = parseHtmlTableBlock(tblLines, start)
          if (blk) blocks.push(blk)
          continue
        }

        // 3. Markdown 表格块（自动忽略 Pandoc 空首行与分隔行）
        if (MD_TBL_ROW.test(line)) {
          const start = lno
          const parsedRows = []
          while (i < n && MD_TBL_ROW.test(lines[i])) {
            const cur = lines[i]
            const curLno = startOffset + i
            i++
            if (MD_TBL_SEP.test(cur)) continue
            const cells = splitMdTableCells(cur)
            if (cells.every(c => c === '')) continue
            parsedRows.push({ lno: curLno, cells })
          }
          if (parsedRows.length) {
            const hasHeader = parsedRows.length > 1
            blocks.push({
              type: 'table',
              start,
              end: startOffset + i - 1,
              headers: hasHeader ? parsedRows[0].cells : null,
              headerLno: hasHeader ? parsedRows[0].lno : null,
              rows: hasHeader ? parsedRows.slice(1) : parsedRows,
              rawText: parsedRows.map(r => r.cells.join(' ')).join('\n'),
            })
          }
          continue
        }

        // 4. 标题块（Markdown # / Pandoc 加粗 / 编号章节）
        const hd = matchHeadingLine(line)
        if (hd) {
          blocks.push({ type: 'heading', start: lno, end: lno, level: hd.level, text: hd.text, rawText: hd.text })
          i++
          continue
        }

        // 5. 独立图片行
        if (isImgOnlyLine(line)) {
          blocks.push({ type: 'image', start: lno, end: lno, line: trimmed, rawText: trimmed })
          i++
          continue
        }

        // 6. 引用块
        if (/^>\s?/.test(trimmed)) {
          const start = lno
          const qLines = []
          while (i < n && /^>\s?/.test(lines[i].trim())) { qLines.push(lines[i].trim().replace(/^>\s?/, '')); i++ }
          blocks.push({ type: 'quote', start, end: startOffset + i - 1, lines: qLines, rawText: qLines.join('\n') })
          continue
        }

        // 7. 列表块（无序 - / * / + 或有序 1.）
        const ulm = trimmed.match(/^[-*+]\s+(.+)$/)
        const olm = !ulm ? trimmed.match(/^\d+\\?\.\s+(.+)$/) : null
        if (ulm || olm) {
          const start = lno
          const ordered = Boolean(olm)
          const items = []
          while (i < n) {
            const t = lines[i].trim()
            const m = ordered ? t.match(/^\d+\\?\.\s+(.+)$/) : t.match(/^[-*+]\s+(.+)$/)
            if (!m || matchHeadingLine(lines[i])) break
            items.push({ lno: startOffset + i, text: m[1] })
            i++
          }
          blocks.push({ type: 'list', ordered, start, end: startOffset + i - 1, items, rawText: items.map(x => x.text).join('\n') })
          continue
        }

        // 8. 普通段落（合并相邻正文行，遇特殊块停止）
        const start = lno
        const pLines = [trimmed]
        i++
        while (i < n) {
          const nxt = lines[i] ?? ''
          const nt = nxt.trim()
          if (!nt || /^(`{3,}|~{3,})/.test(nt) || /^<table\b/i.test(nt) || MD_TBL_ROW.test(nxt) || matchHeadingLine(nxt) || isImgOnlyLine(nxt) || /^>\s?/.test(nt) || /^[-*+]\s+/.test(nt)) break
          pLines.push(nt)
          i++
        }
        const joined = pLines.join('\n')
        blocks.push({ type: 'paragraph', start, end: startOffset + i - 1, text: joined, rawText: joined })
      }
      return blocks
    }

    /** 行内 Markdown 渲染（支持粗体、斜体、行内代码、内嵌原型图与清理 Pandoc 反斜杠转义）。 */
    function renderInlineMd(text, images) {
      const s = String(text ?? '').replace(/\\([.\[\]()*_~#<>])/g, '$1')
      if (!s) return null
      const lines = s.split('\n')
      return lines.map((ln, li) => {
        const tokens = []
        const re = /(!\[[^\]]*\]\((?:<[^>]+>|[^)\s]+)\)|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g
        let last = 0, idx = 0, m
        while ((m = re.exec(ln)) !== null) {
          if (m.index > last) tokens.push(ln.slice(last, m.index))
          const tok = m[0]
          if (tok.startsWith('![')) {
            const im = tok.match(/^!\[([^\]]*)\]\((?:<([^>]+)>|([^)\s]+))\)$/)
            const url = (im?.[2] || im?.[3] || '').trim()
            const src = images?.[url] || (/^data:/i.test(url) ? url : null)
            tokens.push(src ? h('img', { key: idx++, className: 'pdv-prd-img', src, alt: im?.[1] || url }) : tok)
          } else if (tok.startsWith('**')) {
            tokens.push(h('strong', { key: idx++ }, tok.slice(2, -2)))
          } else if (tok.startsWith('*')) {
            tokens.push(h('em', { key: idx++ }, tok.slice(1, -1)))
          } else {
            tokens.push(h('code', { key: idx++ }, tok.slice(1, -1)))
          }
          last = m.index + tok.length
        }
        if (last < ln.length) tokens.push(ln.slice(last))
        return h(Fragment, { key: li }, li > 0 ? h('br') : null, tokens.length ? tokens : ln)
      })
    }

    /** 单个 Markdown 块内容渲染器（抽屉摘录与 PRD 原文页签共享）。 */
    function MdBlockContent({ block, images, targetSet }) {
      if (block.type === 'heading') {
        const tag = 'h' + Math.min(4, Math.max(1, block.level))
        return h(tag, { className: 'pdv-md-' + tag }, renderInlineMd(block.text, images))
      }
      if (block.type === 'image') {
        const mdm = block.line.match(/!\[([^\]]*)\]\((?:<([^>]+)>|([^)\s]+))\)/)
        const htm = !mdm ? block.line.match(/<img[^>]+src=["']([^"']+)["']/i) : null
        const url = (mdm?.[2] || mdm?.[3] || htm?.[1] || '').trim()
        const src = images?.[url] || (/^data:/i.test(url) ? url : null)
        return src ? h('img', { className: 'pdv-prd-img', src, alt: mdm?.[1] || url }) : h('p', { className: 'pdv-md-p' }, block.line)
      }
      if (block.type === 'code') {
        return h('pre', { className: 'pdv-md-pre' }, h('code', null, block.text))
      }
      if (block.type === 'quote') {
        return h('blockquote', { className: 'pdv-md-quote' }, block.lines.map((ln, i) => h('div', { key: i }, renderInlineMd(ln, images))))
      }
      if (block.type === 'list') {
        return h(block.ordered ? 'ol' : 'ul', { className: 'pdv-md-list' },
          block.items.map((it, i) => h('li', { key: i }, renderInlineMd(it.text, images))))
      }
      if (block.type === 'table') {
        return h('div', { className: 'pdv-md-tblwrap' },
          h('table', { className: 'pdv-md-tbl' },
            block.headers ? h('thead', null, h('tr', { className: targetSet?.has(block.headerLno) ? 'row-target' : undefined },
              block.headers.map((c, ci) => h('th', { key: ci }, renderInlineMd(c.replace(/^\*\*|\*\*$/g, ''), images))))) : null,
            h('tbody', null, block.rows.map((r, ri) => h('tr', { key: ri, className: targetSet?.has(r.lno) ? 'row-target' : undefined },
              r.cells.map((c, ci) => h('td', { key: ci }, renderInlineMd(c, images))))))))
      }
      return h('p', { className: 'pdv-md-p' }, renderInlineMd(block.text, images))
    }

    function PrdDocView(ctx) {
      const { t, index, prdDoc, prdTarget } = ctx
      const [kw, setKw] = useState('')
      const [linkedOnly, setLinkedOnly] = useState(false)
      const [tocOpen, setTocOpen] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth >= 1080))
      const anchors = useMemo(() => buildPrdAnchorMap(index?.data), [index?.data])
      const blocks = useMemo(() => (prdDoc?.available ? parseMdBlocks(prdDoc.lines, 1) : []), [prdDoc])

      const targetSet = useMemo(() => {
        const set = new Set()
        for (const [s, e] of arr(prdTarget?.ranges)) {
          for (let ln = s; ln <= Math.min(e, s + 40); ln++) set.add(ln)
        }
        return set
      }, [prdTarget])

      // 为每个块聚合其行号区间内的关联条目 ID
      const enrichedBlocks = useMemo(() => blocks.map((b) => {
        const idSet = new Set()
        let hasCovered = false
        for (let ln = b.start; ln <= b.end; ln++) {
          if (anchors.covered.has(ln)) hasCovered = true
          for (const id of arr(anchors.byStart.get(ln))) idSet.add(id)
        }
        return { ...b, linked: hasCovered || idSet.size > 0, ids: [...idSet] }
      }), [blocks, anchors])

      const scrollToLine = useCallback((lno, blockPos = 'center') => {
        const hit = enrichedBlocks.find(b => b.start <= lno && lno <= b.end) || enrichedBlocks.find(b => b.start >= lno)
        if (!hit) return
        const el = document.getElementById('pdv-prd-blk-' + hit.start)
        if (el?.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: blockPos })
      }, [enrichedBlocks])

      useEffect(() => {
        const first = prdTarget?.ranges?.[0]?.[0]
        if (first) scrollToLine(first, 'center')
      }, [prdTarget, scrollToLine])

      if (ctx.prdLoading || (!prdDoc && ctx.hasPrd)) {
        return h('div', { className: 'pdv-empty' }, h('h3', null, t('prdDoc.loading')))
      }
      if (!prdDoc?.available) {
        return h('div', { className: 'pdv-empty' }, h('h3', null, t('prdDoc.empty')), h('p', null, prdDoc?.reason || ''))
      }

      const q = kw.trim().toLowerCase()
      const visibleBlocks = enrichedBlocks.filter((b) => {
        const isTarget = [...targetSet].some(ln => ln >= b.start && ln <= b.end)
        if (linkedOnly && !b.linked && b.type !== 'heading' && !isTarget) return false
        if (q && !b.rawText.toLowerCase().includes(q) && !b.ids.some(id => id.toLowerCase().includes(q))) return false
        return true
      })

      const hasToc = arr(prdDoc.headings).length > 0
      return h(Fragment, null,
        h('div', { className: 'pdv-bar pdv-sticky-bar' },
          hasToc ? h('button', { type: 'button', className: cx('pdv-btn', tocOpen && 'pri'), onClick: () => setTocOpen(v => !v) }, tocOpen ? t('prdDoc.hideToc') : t('prdDoc.showToc')) : null,
          h('input', { type: 'search', className: 'pdv-input search', placeholder: t('prdDoc.search'), value: kw, onChange: e => setKw(e.target.value) }),
          h('label', { className: 'pdv-check' }, h('input', { type: 'checkbox', checked: linkedOnly, onChange: e => setLinkedOnly(e.target.checked) }), t('prdDoc.linkedOnly')),
          h('span', { className: 'pdv-spacer' }),
          h('span', { className: 'pdv-hint' }, `${prdDoc.file} · ${t('prdDoc.lines', { n: prdDoc.lineCount })} · ${t('prdDoc.linkedCount', { n: anchors.byStart.size })}`)),
        h('div', { className: cx('pdv-doc-layout', (!hasToc || !tocOpen) && 'no-toc') },
          hasToc && tocOpen ? h('aside', { className: 'pdv-doc-toc' },
            h('div', { className: 'thd' },
              h('h4', null, t('prdDoc.toc')),
              h('button', { type: 'button', className: 'tclose', title: t('prdDoc.hideToc'), onClick: () => setTocOpen(false) }, '«')),
            prdDoc.headings.map((hd, i) => h('button', { key: i, type: 'button', style: { paddingLeft: (hd.level - 1) * 10 + 6 }, title: `L${hd.line} ${hd.text}`, onClick: () => scrollToLine(hd.line, 'start') }, hd.text))) : null,
          h('div', { className: 'pdv-doc-body' },
            visibleBlocks.length
              ? visibleBlocks.map((b) => {
                const isTarget = [...targetSet].some(ln => ln >= b.start && ln <= b.end)
                const lineTag = b.start === b.end ? `L${b.start}` : `L${b.start}-${b.end}`
                const excerpt = String(b.rawText || '').replace(/\s+/g, ' ').trim()
                const buildPrdPrompt = () => {
                  const vt = index?.data?.meta?.title || ''
                  const linked = b.ids.length ? `，关联条目：${b.ids.join('、')}` : ''
                  return `请对照研发视图「${vt}」的 PRD 原文（${prdDoc.file}:${lineTag}${linked}）分析并对照当前代码实现：\n「${truncate(excerpt, 360)}」`
                }
                const prdKey = `prd:${prdDoc.file}:${lineTag}`
                return h('div', { key: b.start + '-' + b.type, id: 'pdv-prd-blk-' + b.start, className: cx('pdv-md-block', b.linked && 'linked', isTarget && 'target') },
                  h('span', { className: 'pdv-md-tools' },
                    excerpt ? h('button', { type: 'button', className: 'pdv-md-ask', onClick: ev => { ev.stopPropagation(); ctx.quote(buildPrdPrompt(), { key: prdKey }) } }, ctx.quoteLabel === '附到下条消息' ? t('drawer.popQuote') : t('prdDoc.quote')) : null,
                    excerpt && ctx.sendChat ? h('button', { type: 'button', className: 'pdv-md-ask', onClick: ev => { ev.stopPropagation(); ctx.sendChat(buildPrdPrompt()) } }, t('prdDoc.askAi')) : null,
                    (b.linked || isTarget) ? h('span', { className: 'pdv-md-lbadge' }, lineTag) : null),
                  h(MdBlockContent, { block: b, images: prdDoc.images, targetSet }),
                  b.ids.length ? h('div', { className: 'pdv-doc-anchors' }, b.ids.map(id => h(Mini, { key: id, ctx, id, onDouble: index.byId.get(id)?.kind === 'feature' ? ctx.openCard : undefined }))) : null)
              })
              : h('div', { className: 'pdv-hint' }, t('prdDoc.noMatch')))))
    }

    // ------------------------------------------------------------ 设置页
    function PrdSettings(props) {
      const t = useT(props.t)
      const api = props.api
      const [list, setList] = useState(null)
      const [registryFile, setRegistryFile] = useState('')
      const [msg, setMsg] = useState(null)
      const [editing, setEditing] = useState(null)
      const [form, setForm] = useState({})
      const [imp, setImp] = useState({ source: '', repo: '', branch: '' })
      const [cfg, setCfg] = useState(null)
      const [busy, setBusy] = useState(false)
      const say = (text, err) => setMsg({ text, err })
      const reload = useCallback(async () => {
        try {
          const r = await api('projects'); setList(r.projects); setRegistryFile(r.registryFile)
          const c = await api('configGet'); setCfg(c.config)
        } catch (e) { say(e.message, true) }
      }, [api])
      useEffect(() => { void reload() }, [reload])
      const guard = fn => async () => { setBusy(true); try { await fn() } catch (e) { say(e.message, true) } finally { setBusy(false) } }

      const doImport = guard(async () => {
        const source = imp.source.trim().replace(/^"|"$/g, '')
        if (!source) return
        const r = source.endsWith('.prdview.json')
          ? await api('register', { dataFile: source, repo: imp.repo.trim() || undefined })
          : await api('import', { source, repo: imp.repo.trim() || undefined, branch: imp.branch.trim() || undefined })
        say(t('set.importDone', { file: r.dataFile ?? source }))
        setImp({ source: '', repo: '', branch: '' })
        await reload()
      })
      const saveEdit = id => guard(async () => { await api('updateProject', { id, ...form }); setEditing(null); await reload(); say(t('drawer.saved')) })
      const unregister = p => guard(async () => { if (!window.confirm(t('set.confirmUnregister', { t: p.title }))) return; await api('unregister', { id: p.id }); await reload() })
      const exportOne = p => guard(async () => { const r = await api('export', { project: p.id }); say(t('toast.exported', { file: r.file })) })
      const saveCfg = guard(async () => { await api('configSet', { config: cfg }); say(t('set.saved')) })

      const sw = (k) => h('button', { type: 'button', role: 'switch', 'aria-checked': cfg?.[k] ? 'true' : 'false', className: 'pdv-switch', onClick: () => setCfg({ ...cfg, [k]: !cfg[k] }) })
      return h('div', { className: 'pdv pdvs', style: { height: 'auto' } }, h(Style),
        h('h2', null, t('set.title')), h('p', { className: 'desc' }, t('set.desc')),
        msg ? h('div', { className: cx('msg', msg.err && 'err') }, msg.text) : null,
        h('h3', null, t('set.projects')),
        list === null ? h('div', { className: 'pdv-hint' }, t('loading')) : list.length === 0 ? h('div', { className: 'card pdv-hint' }, t('set.none')) : list.map(p => h('div', { key: p.id, className: 'card' },
          h('div', { className: 'row' }, h('b', null, p.title), h('span', { className: 'pdv-id' }, p.id), !p.exists ? h('span', { className: 'pdv-badge err' }, t('set.missingFile')) : null,
            p.counts ? h('span', { className: 'pdv-hint' }, t('set.counts', { q: p.counts.issuesOpen, qt: p.counts.issues, a: p.counts.adjustmentsOpen, at: p.counts.adjustments })) : null,
            h('span', { className: 'pdv-spacer' }),
            editing === p.id ? null : h(Fragment, null,
              h('button', { className: 'pdv-btn', onClick: () => { setEditing(p.id); setForm({ title: p.title ?? '', htmlFile: p.htmlFile ?? '', repo: p.repo ?? '' }) } }, t('set.edit')),
              h('button', { className: 'pdv-btn', disabled: busy || !p.exists, onClick: exportOne(p) }, t('set.export')),
              h('button', { className: 'pdv-btn danger', disabled: busy, onClick: unregister(p) }, t('set.unregister')))),
          editing === p.id ? h('div', { style: { marginTop: 8 } },
            ['title', 'htmlFile', 'repo'].map(k => h('label', { key: k, className: 'field' }, k === 'title' ? t('top.project') : t('set.' + k),
              h('input', { className: 'pdv-input', value: form[k] ?? '', onChange: e => setForm({ ...form, [k]: e.target.value }) }))),
            h('div', { className: 'row' }, h('button', { className: 'pdv-btn pri', disabled: busy, onClick: saveEdit(p.id) }, t('set.save')), h('button', { className: 'pdv-btn', onClick: () => setEditing(null) }, t('set.cancel'))))
            : h('div', { className: 'kv' },
              h('span', null, t('set.dataFile')), h('span', { className: 'pdv-code' }, p.dataFile),
              h('span', null, t('set.htmlFile')), h('span', { className: 'pdv-code' }, p.htmlFile ?? '—'),
              h('span', null, t('set.repo')), h('span', { className: 'pdv-code' }, p.repo ?? '—'),
              h('span', null, t('set.baseline')), h('span', { className: 'pdv-code' }, p.baseline ?? '—')))),
        registryFile ? h('div', { className: 'pdv-hint' }, t('set.registryFile', { f: registryFile })) : null,
        h('h3', null, t('set.import')),
        h('div', { className: 'card' },
          h('label', { className: 'field' }, t('set.importPath'), h('input', { className: 'pdv-input', value: imp.source, onChange: e => setImp({ ...imp, source: e.target.value }) })),
          h('label', { className: 'field' }, t('set.importRepo'), h('input', { className: 'pdv-input', value: imp.repo, onChange: e => setImp({ ...imp, repo: e.target.value }) })),
          h('label', { className: 'field' }, t('set.importBranch'), h('input', { className: 'pdv-input', value: imp.branch, onChange: e => setImp({ ...imp, branch: e.target.value }) })),
          h('button', { className: 'pdv-btn pri', disabled: busy || !imp.source.trim(), onClick: doImport }, t('set.importBtn'))),
        h('h3', null, t('set.options')),
        cfg ? h('div', { className: 'card' },
          [['autoExport', 'set.autoExport', 'set.autoExportDesc'], ['guardFiles', 'set.guard', 'set.guardDesc'], ['codeChangeReminder', 'set.reminder', 'set.reminderDesc']].map(([k, l, d]) =>
            h('div', { key: k, className: 'opt' }, h('div', { className: 'tx' }, t(l), h('small', null, t(d))), sw(k))),
          h('label', { className: 'field', style: { marginTop: 8 } }, t('set.gitPath'), h('input', { className: 'pdv-input', value: cfg.gitPath ?? '', onChange: e => setCfg({ ...cfg, gitPath: e.target.value }) })),
          h('label', { className: 'field' }, t('set.viewsDir'), h('input', { className: 'pdv-input', value: cfg.viewsDir ?? '', placeholder: '.dsh/prd-views', onChange: e => setCfg({ ...cfg, viewsDir: e.target.value }) }), h('small', { className: 'pdv-hint' }, t('set.viewsDirDesc'))),
          h('label', { className: 'field' }, t('set.registryDir'), h('input', { className: 'pdv-input', value: cfg.registryDir ?? '', onChange: e => setCfg({ ...cfg, registryDir: e.target.value }) })),
          h('button', { className: 'pdv-btn pri', disabled: busy, onClick: saveCfg }, t('set.saveOptions'))) : null)
    }

    function SidebarCreation(props) {
      const t = useT(props.t)
      const { value, error } = useBinding(props.store, props.sessionId)
      return h('div', { className: 'pdv pdv-dock' }, h(Style), value
        ? h(UnboundPanel, { ...props, t, binding: value })
        : h('p', { role: error ? 'alert' : 'status' }, error ?? t('loading')))
    }

    // The host's session-scoped options row sits beside the branch control.
    // Never wrap native chat/composer or replace the single agentPreset seat.
    const HOME_ENTRY_CSS = `
.pdv-home-entry{display:inline-flex;align-items:center;gap:4px;flex:none;min-width:0}
.pdv-home-entry button{display:inline-flex;align-items:center;white-space:nowrap;height:28px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.pdv-home-entry button:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.pdv-home-entry button:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}
.pdv-home-entry [role=alert]{font-size:12px;color:var(--dsw-alias-state-error-primary);max-width:240px}`
    function HomeEntry(props) {
      const { services, sessionId } = props
      const t = useT(props.t)
      const [mounted, setMounted] = useState(() => services.sidebar.mounted.getSnapshot())
      const [pending, setPending] = useState(() => services.pending)
      const [error, setError] = useState(null)
      useEffect(() => {
        const sync = () => { setMounted(services.sidebar.mounted.getSnapshot()); setPending(services.pending) }
        const stop = services.sidebar.mounted.subscribe(sync)
        services.listeners.add(sync); sync()
        return () => { stop(); services.listeners.delete(sync) }
      }, [services])
      useEffect(() => {
        if (!pending || services.pending !== pending) return
        // Scope changes cancel old intent; never open the previously mounted session.
        if (pending !== sessionId) { services.pending = null; setPending(null); return }
        if (mounted !== sessionId) return
        services.pending = null; setPending(null)
        try {
          if (window.innerWidth < 768) throw new Error(t('home.narrow'))
          // Effects run after the rightbar's store adoption in this React commit.
          services.sidebar.openTab(VIEW_ID)
        } catch (e) { setError(e.message) }
      }, [pending, mounted, sessionId, services, t])
      const open = () => {
        setError(null)
        if (window.innerWidth < 768) { setError(t('home.narrow')); return }
        if (!sessionId) return
        services.pending = sessionId
        for (const listener of services.listeners) listener()
      }
      if (!sessionId) return null
      return h('span', { className: 'pdv-home-entry' }, h('style', null, HOME_ENTRY_CSS),
        h('button', { type: 'button', title: t(pending === sessionId ? 'home.busy' : 'home.tip'), 'aria-busy': pending === sessionId, onClick: open }, t('home.open'), pending === sessionId ? ' …' : ''),
        error ? h('span', { role: 'alert' }, error) : null)
    }

    // ------------------------------------------------------------ 注册
    return {
      inject: ['slots', 'connection', 'locale', 'sessions', 'conversation', 'uiWorkspace', 'sidebarRight', 'sidebarRightTabs'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'prd-dev-view: dictionaries')
        const tr = ctx.locale.bind(NS)
        const connection = ctx.get('connection')
        const api = makeApi(connection.rpc)
        const store = createBindingStore(api)
        ctx.effect(() => () => store.dispose(), 'prd-dev-view: task subscriptions')
        // Session summaries exist before an agent starts; do not infer cwd from a live agent.
        const sessions = ctx.get('sessions')
        const seedSessionCwd = sessionId => {
          const cwd = sessions?.list?.getSnapshot().byId[sessionId]?.cwd
          if (typeof cwd === 'string' && cwd) store.setCwd(sessionId, cwd)
        }
        ctx.effect(() => sessions?.list?.subscribe(() => {
          const snapshot = sessions.list.getSnapshot()
          for (const sessionId of snapshot.ids) {
            const cwd = snapshot.byId[sessionId]?.cwd
            if (typeof cwd === 'string' && cwd && store.get(sessionId).cwd !== cwd) {
              store.setCwd(sessionId, cwd)
              if (store.get(sessionId).listeners.size) void store.refresh(sessionId)
            }
          }
        }) ?? (() => {}), 'prd-dev-view: cold session cwd')
        const insertDraft = sessionId => (text, explicit = true) => {
          try {
            const conversation = ctx.get('conversation')
            const sessions = ctx.get('sessions')
            const binding = sessions?.binding?.(sessionId)
            if (!conversation?.input || !binding) return 'blocked'
            const r = conversation.input.requestDraftInitialization(binding, { prompt: text, whenDraftExists: explicit ? 'append' : 'keep' })
            return r
          } catch { return 'blocked' }
        }
        const parseLineSpan = raw => {
          const firstSeg = String(raw || '').trim().split(/[;；,，]/)[0] || ''
          const m = firstSeg.match(/L?(\d+)(?:\s*[-–—~]\s*L?(\d+))?/i)
          if (!m) return {}
          const line = Number(m[1])
          const lineEnd = m[2] ? Number(m[2]) : undefined
          return Number.isFinite(line) && line > 0
            ? { line, ...(Number.isFinite(lineEnd) && lineEnd > line ? { lineEnd } : {}) }
            : {}
        }
        const buildDshFileAddress = (sessionId, cwd, filePath) => {
          const encodeSeg = seg => encodeURIComponent(seg).replace(/%3A/gi, ':')
          const encodePath = p => p.split('/').map(encodeSeg).join('/')
          let norm = String(filePath || '').trim().replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
          const isAbs = norm.startsWith('/') || /^[A-Za-z]:\//.test(norm) || norm.startsWith('//')
          if (isAbs && cwd) {
            const root = String(cwd).replace(/\\/g, '/').replace(/\/+$/, '')
            if (root && norm.toLowerCase().startsWith(root.toLowerCase() + '/')) norm = norm.slice(root.length + 1)
          }
          return `dsh-resource://file/session/${encodeSeg(sessionId)}/${encodePath(norm)}`
        }
        const openFile = sessionId => (rawPath, lineRange) => {
          const clean = String(rawPath || '').trim()
          if (!clean) return
          const norm = clean.replace(/\\/g, '/')
          const isAbs = norm.startsWith('/') || /^[A-Za-z]:\//.test(norm) || norm.startsWith('//')
          const cell = store.get(sessionId)
          const cwd = sessions?.list?.getSnapshot?.().byId?.[sessionId]?.cwd || cell?.cwd || cell?.value?.root || ''
          const absPath = isAbs || !cwd ? norm : `${String(cwd).replace(/\\/g, '/').replace(/\/+$/, '')}/${norm.replace(/^\/+/, '')}`
          const span = parseLineSpan(lineRange)
          const title = absPath.split('/').pop() || absPath
          try {
            const better = ctx.get?.('betterSidebar')
            if (typeof better?.openFile === 'function') {
              better.openFile({ sessionId, ...(cwd ? { cwd } : {}) }, absPath, title, span.line ? span : undefined)
              return
            }
          } catch { /* 回落到宿主原生资源打开 */ }
          try {
            const sr = ctx.get?.('sidebarRight') ?? ctx.sidebarRight
            if (typeof sr?.openResource === 'function') {
              sr.openResource(buildDshFileAddress(sessionId, cwd, absPath), span.line ? span : undefined)
              return
            }
          } catch { /* 回落到复制路径 */ }
          const text = span.line ? `${clean}:${lineRange}` : clean
          if (globalThis.navigator?.clipboard?.writeText) void globalThis.navigator.clipboard.writeText(text)
        }
        ctx.slots.inject('conversation.view', () => ctx.slots.register({
          name: 'conversation.view',
          id: VIEW_ID,
          order: 30,
          locale: NS,
          label: () => tr('tab'),
          inject: sessionId => { seedSessionCwd(sessionId); return { api, store, sessionId, insertDraft: insertDraft(sessionId), openFile: openFile(sessionId) } },
        }, PrdTab))
        const services = { sidebar: ctx.sidebarRight, pending: null, listeners: new Set() }
        ctx.effect(() => () => { services.pending = null; services.listeners.clear() }, 'prd-dev-view: home navigation')
        ctx.slots.inject('conversation.hero.options', () => ctx.slots.register({
          name: 'conversation.hero.options', id: VIEW_ID + '.home', order: 10, locale: NS,
          inject: sessionId => ({ services, sessionId }),
        }, HomeEntry))
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: VIEW_ID + '.create', kind: VIEW_ID, title: () => tr('tab'), keepMounted: true,
        }), 'prd-dev-view: sidebar type')
        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab', key: VIEW_ID + '.create', locale: NS,
          inject: sessionId => { seedSessionCwd(sessionId); return { api, store, sessionId, insertDraft: insertDraft(sessionId) } },
        }, SidebarCreation))
        // 会话头部右侧：选择本对话绑定的研发视图
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'prd-dev-view.binding',
          order: 5,
          locale: NS,
          inject: sessionId => { seedSessionCwd(sessionId); return { store, sessionId } },
        }, BindingPicker))
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'prd-dev-view',
          order: 95,
          locale: NS,
          label: () => tr('settings.nav'),
          inject: () => ({ api }),
        }, PrdSettings))
      },
    }
  },
})
