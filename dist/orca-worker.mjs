import { createRequire as __pdvCreateRequire } from "node:module";
const require = __pdvCreateRequire(import.meta.url);

// orca/worker/main.mjs
import fs3 from "node:fs";
import path4 from "node:path";

// antigravity/server/store.mjs
import crypto from "node:crypto";
import { execFile, execFileSync } from "node:child_process";
import fs2 from "node:fs";
import os from "node:os";
import path2 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { promisify } from "node:util";

// lib/model.js
var SCHEMA = "prd-dev-view/2";
var ENUMS = {
  featureStatus: ["new", "change", "minor", "ok", "pending"],
  featureProgress: ["todo", "doing", "done", "verified"],
  issueType: ["\u51B2\u7A81", "\u7F3A\u5931", "\u7B14\u8BEF"],
  issueSev: ["block", "impact", "low"],
  adjNature: ["merge", "new", "change", "pending", "confirm", "defer", "ok"],
  modNeed: ["ok", "new", "change", "confirm", "pending"],
  ruleUse: ["ok", "miss", "q", "new"],
  issueProgress: ["open", "answered", "resolved", "wontfix", "superseded"],
  adjProgress: ["todo", "doing", "done", "verified", "dropped", "superseded"]
};
var CLOSED = {
  feature: /* @__PURE__ */ new Set(["done", "verified"]),
  issue: /* @__PURE__ */ new Set(["resolved", "wontfix", "superseded"]),
  adjustment: /* @__PURE__ */ new Set(["done", "verified", "dropped", "superseded"])
};
var LABELS = {
  featureStatus: { new: "\u65B0\u589E", change: "\u6539\u9020", minor: "\u5C0F\u6539", ok: "\u65E0\u9700\u6539", pending: "\u5F85\u5B9A" },
  featureProgress: { todo: "\u5F85\u5F00\u53D1", doing: "\u5F00\u53D1\u4E2D", done: "\u5DF2\u5B8C\u6210", verified: "\u5DF2\u9A8C\u8BC1", na: "\u65E0\u9700\u6539" },
  issueSev: { block: "\u963B\u585E\u5F00\u53D1", impact: "\u5F71\u54CD\u884C\u4E3A", low: "\u6587\u6863\u95EE\u9898" },
  adjNature: { merge: "\u5408\u5E76", new: "\u65B0\u589E", change: "\u6539\u9020", pending: "\u5F85\u5B9A", confirm: "\u9700\u786E\u8BA4", defer: "\u5EF6\u671F", ok: "\u65E0\u9700\u6539" },
  modNeed: { ok: "\u65E0\u9700\u6539", new: "\u65B0\u589E", change: "\u9700\u6539\u52A8", confirm: "\u9700\u786E\u8BA4", pending: "\u5F85\u5B9A" },
  issueProgress: { open: "\u5F85\u786E\u8BA4", answered: "\u5DF2\u7B54\u590D", resolved: "\u5DF2\u89E3\u51B3", wontfix: "\u4E0D\u5904\u7406", superseded: "\u88AB\u53D6\u4EE3" },
  adjProgress: { todo: "\u5F85\u5904\u7406", doing: "\u8FDB\u884C\u4E2D", done: "\u5DF2\u5B8C\u6210", verified: "\u5DF2\u9A8C\u8BC1", dropped: "\u653E\u5F03", superseded: "\u88AB\u53D6\u4EE3" }
};
var KINDS = {
  feature: "features",
  issue: "issues",
  adjustment: "adjustments",
  rule: "rules",
  module: "modules",
  object: "objects"
};
var clone = (value) => value === void 0 ? void 0 : JSON.parse(JSON.stringify(value));
var arr = (value) => Array.isArray(value) ? value : [];
function normalize(input) {
  const d = clone(input) ?? {};
  d.schema = SCHEMA;
  d.revision = Number.isInteger(d.revision) ? d.revision : 0;
  d.meta = d.meta ?? {};
  d.meta.title = d.meta.title ?? "\u672A\u547D\u540D PRD";
  for (const key of ["objs", "caps", "features", "issues", "adjustments", "rules", "modules", "objects", "chain", "log"]) {
    d[key] = arr(d[key]);
  }
  d.lifecycle = d.lifecycle ?? { title: "", start: [], states: [], gaps: [], loops: [], always: [] };
  d.objMap = d.objMap ?? { width: 1e3, height: 400, nodes: {}, edges: [] };
  d.cards = d.cards ?? {};
  for (const f of d.features) {
    delete f.qs;
    delete f.adj;
    delete f.mods;
    f.rel = arr(f.rel);
    f.review = f.review ?? null;
    if (f.progress !== void 0 && !ENUMS.featureProgress.includes(f.progress)) delete f.progress;
    if (f.history !== void 0) f.history = arr(f.history);
  }
  for (const q of d.issues) {
    q.features = arr(q.features);
    q.progress = ENUMS.issueProgress.includes(q.progress) ? q.progress : "open";
    q.history = arr(q.history);
    q.evidence = arr(q.evidence);
    q.review = q.review ?? null;
  }
  for (const a of d.adjustments) {
    a.features = arr(a.features);
    a.blocked = arr(a.blocked);
    a.progress = ENUMS.adjProgress.includes(a.progress) ? a.progress : "todo";
    a.history = arr(a.history);
    a.evidence = arr(a.evidence);
    a.review = a.review ?? null;
  }
  for (const m of d.modules) {
    m.features = arr(m.features);
    m.adj = arr(m.adj);
    m.q = arr(m.q);
  }
  for (const g of d.rules) {
    g.uses = g.uses ?? {};
    g.q = arr(g.q);
    g.adj = arr(g.adj);
  }
  for (const o of d.objects) o.features = arr(o.features);
  return d;
}
var OpError = class extends Error {
};
function derive(data) {
  const featureQs = {}, featureAdj = {}, featureMods = {}, featureRules = {}, featureObjects = {};
  for (const f of data.features) {
    featureQs[f.id] = [];
    featureAdj[f.id] = [];
    featureMods[f.id] = [];
    featureRules[f.id] = {};
    featureObjects[f.id] = [];
  }
  const push = (map, f, id) => {
    if (map[f] && !map[f].includes(id)) map[f].push(id);
  };
  for (const q of data.issues) for (const f of q.features) push(featureQs, f, q.id);
  for (const a of data.adjustments) for (const f of a.features) push(featureAdj, f, a.id);
  for (const m of data.modules) for (const f of m.features) push(featureMods, f, m.id);
  for (const o of data.objects) for (const f of o.features) push(featureObjects, f, o.id);
  for (const g of data.rules) for (const [f, use] of Object.entries(g.uses)) if (featureRules[f]) featureRules[f][g.id] = use;
  const issueAdj = {};
  for (const q of data.issues) issueAdj[q.id] = [];
  for (const a of data.adjustments) for (const q of a.blocked) if (issueAdj[q]) issueAdj[q].push(a.id);
  const isClosed = (kind, item) => CLOSED[kind].has(item.progress);
  const openIssues = new Set(data.issues.filter((q) => !isClosed("issue", q)).map((q) => q.id));
  const issueById = new Map(data.issues.map((q) => [q.id, q]));
  const adjById = new Map(data.adjustments.map((a) => [a.id, a]));
  const blockedBy = {};
  for (const a of data.adjustments) blockedBy[a.id] = a.blocked.filter((q) => openIssues.has(q));
  const featureProgress = {};
  for (const f of data.features) {
    const adjs = featureAdj[f.id].map((id) => adjById.get(id)).filter(Boolean);
    const qs = featureQs[f.id].map((id) => issueById.get(id)).filter(Boolean);
    const adjTotal = adjs.length;
    const adjDone = adjs.filter((a) => isClosed("adjustment", a)).length;
    const adjActive = adjs.filter((a) => a.progress !== "dropped" && a.progress !== "superseded");
    const qTotal = qs.length;
    const qDone = qs.filter((q) => isClosed("issue", q)).length;
    const qBlockOpen = qs.filter((q) => q.sev === "block" && !isClosed("issue", q)).length;
    let state = "todo";
    let source = "derived";
    if (f.status === "ok") {
      state = "na";
      source = "status";
    } else if (adjTotal > 0) {
      if (adjDone === adjTotal) {
        if (f.progress === "verified") {
          state = "verified";
          source = "explicit";
        } else if (adjActive.length > 0 && adjActive.every((a) => a.progress === "verified")) {
          state = "verified";
          source = "derived";
        } else {
          state = "done";
          source = "derived";
        }
      } else if (adjs.some((a) => a.progress === "doing") || adjDone > 0) {
        state = "doing";
        source = "derived";
      } else if (f.progress === "doing") {
        state = "doing";
        source = "explicit";
      } else {
        state = "todo";
        source = "derived";
      }
    } else if (ENUMS.featureProgress.includes(f.progress)) {
      state = f.progress;
      source = "explicit";
    } else {
      state = "todo";
      source = "derived";
    }
    featureProgress[f.id] = { state, source, adjDone, adjTotal, qDone, qTotal, qBlockOpen };
  }
  const featureStates = Object.values(featureProgress);
  const counts = {
    features: data.features.length,
    featuresNeedDev: featureStates.filter((x) => x.state !== "na").length,
    featuresNoChange: featureStates.filter((x) => x.state === "na").length,
    featuresTodo: featureStates.filter((x) => x.state === "todo").length,
    featuresDoing: featureStates.filter((x) => x.state === "doing").length,
    featuresDone: featureStates.filter((x) => x.state === "done" || x.state === "verified").length,
    issues: data.issues.length,
    issuesOpen: data.issues.filter((q) => !isClosed("issue", q)).length,
    issuesBlockOpen: data.issues.filter((q) => q.sev === "block" && !isClosed("issue", q)).length,
    adjustments: data.adjustments.length,
    adjustmentsOpen: data.adjustments.filter((a) => !isClosed("adjustment", a)).length,
    review: [...data.issues, ...data.adjustments, ...data.features].filter((x) => x.review?.state === "pending").length,
    cardsMissing: data.features.filter((f) => !data.cards[f.id]).length
  };
  counts.closed = counts.issues - counts.issuesOpen + counts.adjustments - counts.adjustmentsOpen;
  const featureRemaining = {};
  for (const f of data.features) {
    featureRemaining[f.id] = {
      qs: featureQs[f.id].filter((id) => openIssues.has(id)).length,
      adj: featureAdj[f.id].filter((id) => {
        const a = adjById.get(id);
        return a && !isClosed("adjustment", a);
      }).length
    };
  }
  const lastChange = (item) => item.history.length ? item.history[item.history.length - 1].at : void 0;
  const rows = [
    ...data.issues.map((q) => ({
      id: q.id,
      kind: "issue",
      title: q.title,
      type: q.type,
      sev: q.sev,
      nature: void 0,
      progress: q.progress,
      closed: isClosed("issue", q),
      features: q.features,
      review: q.review?.state === "pending",
      lastChange: lastChange(q),
      related: issueAdj[q.id]
    })),
    ...data.adjustments.map((a) => ({
      id: a.id,
      kind: "adjustment",
      title: a.title,
      type: "\u6539\u9020",
      sev: void 0,
      nature: a.status,
      progress: a.progress,
      closed: isClosed("adjustment", a),
      features: a.features,
      review: a.review?.state === "pending",
      lastChange: lastChange(a),
      related: a.blocked,
      blockedBy: blockedBy[a.id]
    }))
  ];
  return { featureQs, featureAdj, featureMods, featureRules, featureObjects, featureProgress, issueAdj, blockedBy, counts, featureRemaining, rows };
}
function lint(input) {
  const rawFeatures = new Map(arr(input?.features).filter((f) => f?.id).map((f) => [f.id, f]));
  const data = normalize(input);
  const errors = [], warnings = [];
  const ids = /* @__PURE__ */ new Map();
  for (const [kind, key] of Object.entries(KINDS)) {
    for (const item of data[key]) {
      if (!item.id) {
        errors.push(`${kind} \u7F3A\u5C11\u7F16\u53F7`);
        continue;
      }
      if (ids.has(item.id)) errors.push(`\u7F16\u53F7\u91CD\u590D\uFF1A${item.id}`);
      ids.set(item.id, kind);
    }
  }
  const feat = new Set(data.features.map((f) => f.id));
  const objIds = new Set(data.objs.map((o) => o.id ?? o));
  const capIds = new Set(data.caps.map((c) => c.id ?? c));
  for (const f of data.features) {
    if (!ENUMS.featureStatus.includes(f.status)) errors.push(`${f.id} \u6027\u8D28 ${f.status} \u4E0D\u5408\u6CD5`);
    const rawProg = rawFeatures.get(f.id)?.progress;
    if (rawProg !== void 0 && !ENUMS.featureProgress.includes(rawProg)) {
      errors.push(`${f.id} \u5F00\u53D1\u8FDB\u5EA6 ${rawProg} \u4E0D\u5408\u6CD5\uFF0C\u53EF\u7528\uFF1A${ENUMS.featureProgress.join(" / ")}`);
    }
    if (objIds.size && !objIds.has(f.obj)) errors.push(`${f.id} \u7684\u4E1A\u52A1\u5BF9\u8C61 ${f.obj} \u4E0D\u5728\u77E9\u9635\u884C\u91CC`);
    if (capIds.size && !capIds.has(f.cap)) errors.push(`${f.id} \u7684\u80FD\u529B ${f.cap} \u4E0D\u5728\u77E9\u9635\u5217\u91CC`);
    for (const r of f.rel) if (!feat.has(r)) errors.push(`${f.id} \u7684\u76F8\u5173\u529F\u80FD ${r} \u4E0D\u5B58\u5728`);
    if (!data.cards[f.id]) errors.push(`${f.id} \u6CA1\u6709\u5B8C\u6574\u5361\u7247`);
  }
  for (const q of data.issues) {
    if (!ENUMS.issueType.includes(q.type)) errors.push(`${q.id} \u7C7B\u578B ${q.type} \u4E0D\u5408\u6CD5`);
    if (!ENUMS.issueSev.includes(q.sev)) errors.push(`${q.id} \u4E25\u91CD\u5EA6 ${q.sev} \u4E0D\u5408\u6CD5`);
    for (const f of q.features) if (!feat.has(f)) errors.push(`${q.id} \u5173\u8054\u7684\u529F\u80FD ${f} \u4E0D\u5B58\u5728`);
    if (!q.features.length) warnings.push(`${q.id} \u6CA1\u6709\u5173\u8054\u529F\u80FD`);
    if (q.progress === "superseded" && !ids.has(q.supersededBy)) errors.push(`${q.id} \u88AB\u53D6\u4EE3\u4F46\u53D6\u4EE3\u8005\u4E0D\u5B58\u5728`);
  }
  for (const a of data.adjustments) {
    if (!ENUMS.adjNature.includes(a.status)) errors.push(`${a.id} \u6027\u8D28 ${a.status} \u4E0D\u5408\u6CD5`);
    for (const f of a.features) if (!feat.has(f)) errors.push(`${a.id} \u5173\u8054\u7684\u529F\u80FD ${f} \u4E0D\u5B58\u5728`);
    for (const q of a.blocked) if (ids.get(q) !== "issue") errors.push(`${a.id} \u7684\u524D\u7F6E\u95EE\u9898 ${q} \u4E0D\u5B58\u5728`);
    if (!a.features.length) warnings.push(`${a.id} \u6CA1\u6709\u5173\u8054\u529F\u80FD`);
  }
  for (const m of data.modules) {
    if (!ENUMS.modNeed.includes(m.need)) errors.push(`${m.id} \u6539\u52A8\u7A0B\u5EA6 ${m.need} \u4E0D\u5408\u6CD5`);
    for (const f of m.features) if (!feat.has(f)) errors.push(`${m.id} \u6D89\u53CA\u7684\u529F\u80FD ${f} \u4E0D\u5B58\u5728`);
  }
  for (const g of data.rules) {
    for (const [f, use] of Object.entries(g.uses)) {
      if (!feat.has(f)) errors.push(`${g.id} \u7684\u4F7F\u7528\u8868\u91CC ${f} \u4E0D\u5B58\u5728`);
      if (!ENUMS.ruleUse.includes(use)) errors.push(`${g.id} \u5BF9 ${f} \u7684\u4F7F\u7528\u60C5\u51B5 ${use} \u4E0D\u5408\u6CD5`);
    }
  }
  const lc = data.lifecycle;
  const placed = /* @__PURE__ */ new Set();
  for (const s of arr(lc.start)) placed.add(s.f);
  for (const st of arr(lc.states)) for (const it of arr(st.items)) if (it.f) placed.add(it.f);
  for (const g of arr(lc.gaps)) for (const side of ["fwd", "back", "extra"]) for (const it of arr(g?.[side])) if (it.f) placed.add(it.f);
  for (const l of arr(lc.loops)) if (l.f) placed.add(l.f);
  for (const s of arr(lc.always)) placed.add(s.f);
  for (const p of placed) if (p && !feat.has(p)) errors.push(`\u72B6\u6001\u4E3B\u7EBF\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u529F\u80FD ${p}`);
  if (arr(lc.states).length && arr(lc.gaps).length !== arr(lc.states).length - 1) errors.push("\u72B6\u6001\u4E3B\u7EBF\u7684\u7BAD\u5934\u6570\u91CF\u5E94\u7B49\u4E8E\u72B6\u6001\u6570\u51CF\u4E00");
  for (const f of data.features) if (arr(lc.states).length && !placed.has(f.id)) warnings.push(`${f.id} \u6CA1\u6709\u51FA\u73B0\u5728\u72B6\u6001\u4E3B\u7EBF\u4E0A`);
  const d = derive(data);
  const adjById = new Map(data.adjustments.map((a) => [a.id, a]));
  for (const f of data.features) {
    const linkedAdjs = d.featureAdj[f.id].map((id) => adjById.get(id)).filter(Boolean);
    const hasWorkAdj = linkedAdjs.some((a) => a.status !== "ok");
    if (f.status === "ok" && (hasWorkAdj || Boolean(data.cards[f.id]?.impl))) {
      warnings.push(`${f.id} \u6027\u8D28\u4E3A\u201C\u65E0\u9700\u6539(ok)\u201D\uFF0C\u4F46\u5173\u8054\u4E86\u6539\u52A8\u9879\u6216\u5DF2\u8BB0\u5F55\u5B9E\u73B0\u8111\u56FE(card.impl)\uFF0C\u7591\u4F3C\u5F00\u53D1\u5B8C\u6210\u540E\u8BEF\u6539 status`);
    }
    if (f.progress && CLOSED.feature.has(f.progress) && d.featureRemaining[f.id]?.adj > 0) {
      warnings.push(`${f.id} \u663E\u5F0F\u8FDB\u5EA6\u4E3A\u201C${LABELS.featureProgress[f.progress]}\u201D\uFF0C\u4F46\u4ECD\u6709 ${d.featureRemaining[f.id].adj} \u9879\u5173\u8054\u6539\u9020\u672A\u5173\u95ED`);
    }
  }
  for (const [fid, card] of Object.entries(data.cards)) {
    if (!feat.has(fid)) {
      errors.push(`\u5361\u7247 ${fid} \u5BF9\u5E94\u7684\u529F\u80FD\u4E0D\u5B58\u5728`);
      continue;
    }
    const stages = arr(card.stages);
    if (stages.length < 2) errors.push(`${fid} \u5361\u7247\u9636\u6BB5\u5C11\u4E8E 2 \u4E2A`);
    const local = /* @__PURE__ */ new Set();
    for (const p of arr(card.pre)) local.add(p.id);
    for (const r of arr(card.rules)) local.add(r.id);
    for (const c of arr(card.compat)) local.add(c.id);
    for (const st of stages.slice(1)) for (const s of arr(card.steps?.[st.id])) local.add(s.id);
    for (const x of arr(card.adj)) local.add(x.id);
    for (const x of arr(card.qs)) local.add(x.id);
    for (const r of arr(card.related)) local.add(r.id);
    const stageIds = new Set(stages.map((s) => s.id));
    for (const sid of Object.keys(card.steps ?? {})) if (!stageIds.has(sid)) errors.push(`${fid} \u5361\u7247\u7684\u6B65\u9AA4\u6302\u5728\u4E0D\u5B58\u5728\u7684\u9636\u6BB5 ${sid}`);
    if (stages[0] && arr(card.steps?.[stages[0].id]).length) warnings.push(`${fid} \u7B2C 1 \u4E2A\u9636\u6BB5\u653E\u4E86\u5904\u7406\u6B65\u9AA4\uFF08\u7B2C 1 \u9636\u6BB5\u53EA\u653E\u524D\u7F6E\u6761\u4EF6\uFF09`);
    const ruleIds = new Set(arr(card.rules).map((r) => r.id));
    const attached = /* @__PURE__ */ new Set();
    for (const st of stages) for (const s of arr(card.steps?.[st.id])) {
      for (const r of arr(s.rules)) {
        attached.add(r);
        if (!ruleIds.has(r)) errors.push(`${fid} \u6B65\u9AA4 ${s.id} \u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u89C4\u5219 ${r}`);
      }
      for (const l of arr(s.links)) if (!local.has(l) && !ids.has(l)) warnings.push(`${fid} \u6B65\u9AA4 ${s.id} \u7684\u5173\u8054 ${l} \u65E0\u6CD5\u89E3\u6790`);
    }
    for (const r of ruleIds) if (!attached.has(r)) warnings.push(`${fid} \u89C4\u5219 ${r} \u6CA1\u6709\u6302\u5728\u4EFB\u4F55\u6B65\u9AA4\u4E0A`);
    const cardQs = new Set(arr(card.qs).map((x) => x.id));
    const cardAdj = new Set(arr(card.adj).map((x) => x.id));
    if (card.banner?.adj) cardAdj.add(card.banner.adj);
    for (const q of d.featureQs[fid]) if (!cardQs.has(q)) warnings.push(`${fid} \u5361\u7247\u91CC\u7F3A\u5C11\u95EE\u9898 ${q} \u7684\u4F4D\u7F6E`);
    for (const a of d.featureAdj[fid]) if (!cardAdj.has(a)) warnings.push(`${fid} \u5361\u7247\u91CC\u7F3A\u5C11\u8C03\u6574 ${a} \u7684\u4F4D\u7F6E`);
    for (const x of [...arr(card.qs), ...arr(card.adj), ...arr(card.compat)]) {
      const span = arr(x.span);
      if (span.length === 2 && (span[0] < 0 || span[1] >= stages.length || span[0] > span[1])) errors.push(`${fid} \u4E2D ${x.id} \u7684\u8DE8\u5EA6 [${span}] \u8D85\u51FA\u9636\u6BB5\u8303\u56F4`);
    }
    for (const x of arr(card.qs)) if (ids.get(x.id) !== "issue") errors.push(`${fid} \u5361\u7247\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u95EE\u9898 ${x.id}`);
    for (const x of arr(card.adj)) if (ids.get(x.id) !== "adjustment") errors.push(`${fid} \u5361\u7247\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u8C03\u6574 ${x.id}`);
  }
  return { errors, warnings };
}

// lib/generation-state.js
var text = (value) => typeof value === "string" && Boolean(value.trim());
function cardProblems(card) {
  if (!card || typeof card !== "object" || Array.isArray(card)) return ["\u7F3A\u5C11\u5361\u7247"];
  const problems = [];
  if (!text(card.title)) problems.push("\u7F3A\u5C11\u5361\u7247\u6807\u9898");
  if (!text(card.lead)) problems.push("\u7F3A\u5C11\u529F\u80FD\u8BF4\u660E lead");
  const stages = Array.isArray(card.stages) ? card.stages : [];
  if (stages.length < 3) problems.push("\u81F3\u5C11\u9700\u8981 3 \u4E2A\u9636\u6BB5");
  if (stages.some((stage) => !text(stage?.id) || !text(stage?.name)) || new Set(stages.map((stage) => stage?.id)).size !== stages.length) problems.push("\u9636\u6BB5\u7F16\u53F7\u548C\u540D\u79F0\u987B\u5B8C\u6574\u4E14\u7F16\u53F7\u552F\u4E00");
  if (!Array.isArray(card.pre) || !card.pre.length || card.pre.some((item) => !text(item?.id) || !text(item?.cond) || !text(item?.act))) problems.push("\u524D\u7F6E\u6761\u4EF6\u987B\u5305\u542B id\u3001cond\u3001act");
  if (Array.isArray(card.steps?.[stages[0]?.id]) && card.steps[stages[0].id].length) problems.push("\u7B2C\u4E00\u4E2A\u9636\u6BB5\u53EA\u80FD\u653E\u524D\u7F6E\u6761\u4EF6");
  for (const stage of stages.slice(1)) {
    const steps = card.steps?.[stage?.id];
    if (!Array.isArray(steps) || !steps.length || steps.some((step) => !text(step?.id) || !text(step?.t) || !text(step?.d))) problems.push(`\u9636\u6BB5 ${stage?.id ?? "?"} \u7F3A\u5C11\u5B8C\u6574\u5904\u7406\u6B65\u9AA4 id\u3001t\u3001d`);
  }
  return problems;
}

// lib/prd-doc.js
import { promises as fs, existsSync } from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
async function renameWithRetry(from, to) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fs.rename(from, to);
    } catch (error) {
      if (process.platform !== "win32" || !["EPERM", "EBUSY"].includes(error.code) || attempt >= 3) throw error;
      await delay(20 * (attempt + 1));
    }
  }
}
var PRD_MAX = 8 * 1024 * 1024;
var IMAGE_MAX = 20 * 1024 * 1024;
var ASSETS_MAX = 200 * 1024 * 1024;
var IMAGE_EXT = /\.(png|jpe?g|gif|svg|webp|bmp|ico|tiff?|avif)$/i;
var UNSAFE = /[\\/:*?"<>|#%'`()[\]{}^]+/g;
function cleanPath(input) {
  let s = String(input ?? "").trim().replace(/^["'“”]+|["'“”]+$/g, "").trim();
  if (/^file:\/\//i.test(s)) {
    try {
      s = fileURLToPath(s);
    } catch {
    }
  }
  return s;
}
async function readMarkdown(file, size) {
  if (size > PRD_MAX) throw new OpError("PRD \u6587\u6863\u8FC7\u5927\uFF08\u4E0A\u9650 8 MB\uFF09");
  const buf = await fs.readFile(file);
  let text2, encoding = "utf-8";
  try {
    text2 = new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    try {
      text2 = new TextDecoder("gbk").decode(buf);
      encoding = "gbk";
    } catch {
      text2 = buf.toString("utf8");
    }
  }
  text2 = text2.replace(/^\uFEFF/, "");
  if (!text2.trim()) throw new OpError("PRD \u6587\u6863\u662F\u7A7A\u7684");
  return { text: text2, encoding, bytes: buf.length };
}
async function checkSource(input) {
  const src = cleanPath(input);
  if (!src) throw new OpError("\u8BF7\u586B\u5199 PRD \u6587\u6863\u7684\u8DEF\u5F84\uFF08.md \u6587\u4EF6\uFF09");
  if (!path.isAbsolute(src)) throw new OpError(`\u8BF7\u586B\u5199\u5B8C\u6574\u8DEF\u5F84\uFF08\u4F8B\u5982 D:\\\u6587\u6863\\\u4EA7\u54C1PRD.md\uFF09\uFF1A${src}`);
  if (!/\.(md|markdown)$/i.test(src)) throw new OpError(`PRD \u6587\u6863\u53EA\u652F\u6301 Markdown\uFF08.md\uFF09\u6587\u4EF6\uFF1A${path.basename(src)}`);
  const st = await fs.stat(src).catch(() => null);
  if (!st) throw new OpError(`\u627E\u4E0D\u5230\u6587\u4EF6\uFF1A${src}`);
  if (!st.isFile()) throw new OpError(`\u4E0D\u662F\u6587\u4EF6\uFF1A${src}`);
  return { source: path.resolve(src), size: st.size };
}
function rangeSet(ranges) {
  const r = ranges.sort((a, b) => a[0] - b[0]);
  return (i) => {
    let lo = 0, hi = r.length - 1;
    while (lo <= hi) {
      const mid = lo + hi >> 1;
      if (r[mid][1] <= i) lo = mid + 1;
      else if (r[mid][0] > i) hi = mid - 1;
      else return true;
    }
    return false;
  };
}
function codeRanges(text2) {
  const out = [];
  const fence = /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[^\n]*$|(?![\s\S]))/gm;
  for (const m of text2.matchAll(fence)) out.push([m.index, m.index + m[0].length]);
  const indented = /(?:^|\n[ \t]*\n)((?:(?: {4}|\t)[^\n]*(?:\n|$))+)/g;
  for (const m of text2.matchAll(indented)) {
    const s = m.index + m[0].length - m[1].length;
    out.push([s, s + m[1].length]);
  }
  const inline = /(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g;
  for (const m of text2.matchAll(inline)) {
    if (!m[0].includes("\n\n")) out.push([m.index, m.index + m[0].length]);
  }
  return out;
}
function readBracket(text2, i) {
  if (text2[i] !== "[") return -1;
  let depth = 0;
  for (let j = i; j < text2.length; j++) {
    const c = text2[j];
    if (c === "\\") {
      j++;
      continue;
    }
    if (c === "\n" && text2[j + 1] === "\n") return -1;
    if (c === "[") depth++;
    else if (c === "]") {
      depth--;
      if (depth === 0) return j + 1;
    }
  }
  return -1;
}
function readDest(text2, i) {
  let j = i;
  while (text2[j] === " " || text2[j] === "	") j++;
  if (text2[j] === "<") {
    const k2 = text2.indexOf(">", j + 1);
    if (k2 < 0 || text2.slice(j + 1, k2).includes("\n")) return null;
    return { start: j + 1, end: k2, angle: true };
  }
  let depth = 0, k = j;
  for (; k < text2.length; k++) {
    const c = text2[k];
    if (c === "\\") {
      k++;
      continue;
    }
    if (/\s/.test(c)) break;
    if (c === "(") depth++;
    else if (c === ")") {
      if (depth === 0) break;
      depth--;
    }
  }
  return k > j ? { start: j, end: k, angle: false } : null;
}
var normLabel = (s) => s.trim().replace(/\s+/g, " ").toLowerCase();
function findImageRefs(text2) {
  const refs = [];
  const inCode = rangeSet(codeRanges(text2));
  const used = /* @__PURE__ */ new Set();
  for (let i = text2.indexOf("!["); i >= 0; i = text2.indexOf("![", i + 1)) {
    if (inCode(i) || i > 0 && text2[i - 1] === "\\") continue;
    const close = readBracket(text2, i + 1);
    if (close < 0) continue;
    if (text2[close] === "(") {
      const d = readDest(text2, close + 1);
      if (d) refs.push({ start: d.start, end: d.end, url: text2.slice(d.start, d.end), angle: d.angle });
    } else if (text2[close] === "[") {
      const c2 = readBracket(text2, close);
      if (c2 > 0) used.add(normLabel(text2.slice(close + 1, c2 - 1) || text2.slice(i + 2, close - 1)));
    } else {
      used.add(normLabel(text2.slice(i + 2, close - 1)));
    }
  }
  const def = /^ {0,3}\[([^\]\n]+)\]:[ \t]*(<[^>\n]*>|[^\s]+)/gm;
  for (let m; m = def.exec(text2); ) {
    if (inCode(m.index) || !used.has(normLabel(m[1]))) continue;
    let raw = m[2], start = m.index + m[0].length - raw.length;
    const angle = raw.startsWith("<");
    if (angle) {
      raw = raw.slice(1, -1);
      start += 1;
    }
    refs.push({ start, end: start + raw.length, url: raw, angle });
  }
  const img = /<img\b[^>]*?(?<![\w-])src\s*=\s*(?:(["'])([^"'>]*?)\1|([^\s"'=<>`]+))/gi;
  for (let m; m = img.exec(text2); ) {
    if (inCode(m.index)) continue;
    const raw = m[2] ?? m[3];
    const end = m.index + m[0].length - (m[1] ? 1 : 0);
    refs.push({ start: end - raw.length, end, url: raw, html: true, quote: m[1] ?? "" });
  }
  return refs.sort((a, b) => a.start - b.start);
}
function classify(url, baseDir) {
  const u = url.trim();
  if (!u || u.startsWith("#")) return { kind: "skip" };
  if (/^data:/i.test(u)) return { kind: "data" };
  const winAbs = /^[a-zA-Z]:[\\/]/.test(u);
  if (!winAbs && !/^file:/i.test(u) && (/^\/\//.test(u) || /^[a-z][a-z0-9+.-]*:/i.test(u))) return { kind: "remote" };
  const toAbs = (p) => {
    if (/^file:/i.test(p)) {
      try {
        p = fileURLToPath(p);
      } catch {
        return void 0;
      }
    }
    try {
      p = decodeURI(p);
    } catch {
    }
    if (/^[a-zA-Z]:[\\/]/.test(p) || /^\\\\/.test(p)) return path.resolve(p);
    if (/^[\\/]/.test(p)) return path.resolve(path.parse(baseDir).root, p.replace(/^[\\/]+/, ""));
    return path.resolve(baseDir, p);
  };
  const cands = [...new Set([toAbs(u), toAbs(u.replace(/[?#].*$/, ""))].filter(Boolean))];
  return cands.length ? { kind: "local", cands } : { kind: "skip" };
}
function lineIndex(text2) {
  const starts = [0];
  for (let i = 0; i < text2.length; i++) if (text2.charCodeAt(i) === 10) starts.push(i + 1);
  return (pos) => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) {
      const mid = lo + hi + 1 >> 1;
      if (starts[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}
async function inspectPrd(input, { onProgress } = {}) {
  await onProgress?.({ stage: "inspect" });
  const { source, size } = await checkSource(input);
  const { text: text2, encoding, bytes } = await readMarkdown(source, size);
  const baseDir = path.dirname(source);
  const refs = findImageRefs(text2);
  const lineOf = lineIndex(text2);
  const images = /* @__PURE__ */ new Map(), missing = /* @__PURE__ */ new Map(), notImage = /* @__PURE__ */ new Map();
  const statCache = /* @__PURE__ */ new Map();
  const stat = async (p) => {
    if (!statCache.has(p)) statCache.set(p, await fs.stat(p).catch(() => null));
    return statCache.get(p);
  };
  const note = (map, r, reason) => {
    const prev = map.get(r.url);
    if (prev) prev.count++;
    else map.set(r.url, { url: r.url, line: lineOf(r.start), count: 1, ...reason ? { reason } : {} });
  };
  let remote = 0, inline = 0;
  for (const r of refs) {
    const c = classify(r.url, baseDir);
    if (c.kind === "remote") {
      remote++;
      continue;
    }
    if (c.kind === "data") {
      inline++;
      continue;
    }
    if (c.kind !== "local") continue;
    let hit;
    for (const p of c.cands) {
      const st = await stat(p);
      if (st?.isFile()) {
        hit = { abs: p, st };
        break;
      }
    }
    if (!hit) {
      note(missing, r);
      continue;
    }
    const key = hit.abs.toLowerCase();
    if (images.has(key)) {
      images.get(key).refs.push(r);
      continue;
    }
    if (!IMAGE_EXT.test(hit.abs)) {
      note(notImage, r);
      continue;
    }
    if (hit.st.size > IMAGE_MAX) {
      note(missing, r, "\u8D85\u8FC7 20 MB");
      continue;
    }
    images.set(key, { abs: hit.abs, size: hit.st.size, mtimeMs: hit.st.mtimeMs, refs: [r] });
  }
  const list = [...images.values()];
  const totalBytes = list.reduce((s, x) => s + x.size, 0);
  if (totalBytes > ASSETS_MAX) throw new OpError(`\u5F15\u7528\u7684\u56FE\u7247\u5408\u8BA1 ${Math.round(totalBytes / 1048576)} MB\uFF0C\u8D85\u8FC7\u4E0A\u9650 200 MB`);
  const info = { source, name: path.basename(source), text: text2, encoding, bytes, images: list, missing: [...missing.values()], notImage: [...notImage.values()], remote, inline, totalBytes };
  await onProgress?.({ stage: "inspect", inspection: summarize(info) });
  return info;
}
function summarize(info) {
  return {
    source: info.source,
    name: info.name,
    encoding: info.encoding,
    bytes: info.bytes,
    images: info.images.length,
    imageBytes: info.totalBytes,
    remote: info.remote,
    inline: info.inline,
    missing: info.missing,
    notImage: info.notImage
  };
}
function planPrd(info) {
  const base = safeBase(info.name);
  const mdName = `${base}.md`;
  const assetsName = `${base}.assets`;
  const used = /* @__PURE__ */ new Set();
  const files = [], edits = [];
  for (const img of info.images) {
    const fname = uniqueName(img.abs, used);
    files.push({ from: img.abs, name: fname, size: img.size, mtimeMs: img.mtimeMs });
    const rel = `${assetsName}/${fname}`;
    for (const r of img.refs) edits.push({ ...r, to: linkText(rel, r) });
  }
  let text2 = info.text;
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    const s = e.angle ? e.start - 1 : e.start;
    const t = e.angle ? e.end + 1 : e.end;
    text2 = text2.slice(0, s) + e.to + text2.slice(t);
  }
  if (text2.split("\n").length !== info.text.split("\n").length) throw new OpError("\u6539\u5199\u56FE\u7247\u94FE\u63A5\u65F6\u884C\u6570\u53D1\u751F\u53D8\u5316\uFF0C\u5DF2\u53D6\u6D88");
  const sig = createHash("sha1").update(text2);
  for (const f of files) sig.update(`\0${f.name}\0${f.size}\0${f.mtimeMs}`);
  return { mdName, assetsName: files.length ? assetsName : void 0, text: text2, files, sig: sig.digest("hex").slice(0, 12) };
}
function samePrd(plan, oldMeta) {
  return Boolean(oldMeta && oldMeta.file === plan.mdName && (oldMeta.assets ?? void 0) === plan.assetsName && oldMeta.sig === plan.sig);
}
async function writePrd({ dir, plan, info, oldMeta, isProtected, onProgress }) {
  const mdPath = path.join(dir, plan.mdName);
  const assetsPath = plan.assetsName ? path.join(dir, plan.assetsName) : null;
  const oldMd = oldMeta?.file ? path.join(dir, oldMeta.file) : null;
  const oldAssets = oldMeta?.assets ? path.join(dir, oldMeta.assets) : null;
  const ownMd = oldMd && oldMd.toLowerCase() === mdPath.toLowerCase();
  const ownAssets = oldAssets && assetsPath && oldAssets.toLowerCase() === assetsPath.toLowerCase();
  if (existsSync(mdPath) && !ownMd) throw new OpError(`\u89C6\u56FE\u76EE\u5F55\u4E2D\u5DF2\u6709\u4E0D\u5F52\u672C\u89C6\u56FE\u7BA1\u7406\u7684\u540C\u540D\u6587\u4EF6\u300C${plan.mdName}\u300D\uFF0C\u8BF7\u628A\u539F\u6587\u4EF6\u6539\u540D\u540E\u518D\u8BD5`);
  if (assetsPath && existsSync(assetsPath) && !ownAssets) throw new OpError(`\u89C6\u56FE\u76EE\u5F55\u4E2D\u5DF2\u6709\u4E0D\u5F52\u672C\u89C6\u56FE\u7BA1\u7406\u7684\u540C\u540D\u76EE\u5F55\u300C${plan.assetsName}\u300D\uFF0C\u8BF7\u628A\u539F\u6587\u4EF6\u6539\u540D\u540E\u518D\u8BD5`);
  const tag = randomUUID().slice(0, 8);
  const stage = path.join(dir, `.prd-stage-${tag}`);
  const done = [];
  const cleanupStage = () => fs.rm(stage, { recursive: true, force: true }).catch(() => {
  });
  try {
    await fs.mkdir(stage, { recursive: true });
    let completed = 0, bytesCompleted = 0;
    const total = plan.files.length, bytesTotal = plan.files.reduce((sum, f) => sum + f.size, 0);
    await onProgress?.({ stage: "copy", completed, total, bytesCompleted, bytesTotal });
    if (plan.files.length) {
      await fs.mkdir(path.join(stage, "assets"));
      for (const f of plan.files) {
        const target = path.join(stage, "assets", f.name);
        await fs.copyFile(f.from, target);
        const copied = await fs.stat(target);
        if (copied.size !== f.size) throw new OpError(`\u56FE\u7247\u5728\u68C0\u67E5\u540E\u53D1\u751F\u53D8\u5316\uFF0C\u8BF7\u91CD\u8BD5\uFF1A${f.from}`);
        completed++;
        bytesCompleted += copied.size;
        await onProgress?.({ stage: "copy", completed, total, bytesCompleted, bytesTotal, currentFile: f.name });
      }
    }
    await fs.writeFile(path.join(stage, "doc.md"), plan.text, "utf8");
    const swap = async (staged, target) => {
      let backup = null;
      if (existsSync(target)) {
        backup = `${target}.prd-old-${tag}`;
        await renameWithRetry(target, backup);
      }
      done.push({ target, backup });
      await renameWithRetry(staged, target);
    };
    if (assetsPath) await swap(path.join(stage, "assets"), assetsPath);
    await swap(path.join(stage, "doc.md"), mdPath);
  } catch (error) {
    try {
      await restore(done);
    } catch (rollbackError) {
      throw rollbackFailure(error, rollbackError);
    }
    await cleanupStage();
    throw error instanceof OpError ? error : new OpError(`\u5199\u5165 PRD \u6587\u6863\u5931\u8D25\uFF08\u6587\u4EF6\u53EF\u80FD\u88AB\u5360\u7528\uFF09\uFF1A${error.message}`);
  }
  await cleanupStage();
  const stale = [];
  if (oldMd && !ownMd && /\.md$/i.test(oldMd) && path.dirname(oldMd) === dir && !isProtected(oldMd)) stale.push(oldMd);
  if (oldAssets && !ownAssets && /\.assets$/i.test(oldAssets) && path.dirname(oldAssets) === dir) stale.push(oldAssets);
  const meta = {
    file: plan.mdName,
    ...plan.assetsName ? { assets: plan.assetsName } : {},
    source: info.name,
    images: plan.files.length,
    missing: info.missing.length,
    remote: info.remote,
    sig: plan.sig,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  return {
    meta,
    mdPath,
    assetsPath,
    async commit() {
      for (const d of done) if (d.backup) await fs.rm(d.backup, { recursive: true, force: true }).catch(() => {
      });
      for (const p of stale) await fs.rm(p, { recursive: true, force: true }).catch(() => {
      });
    },
    async rollback() {
      await restore(done);
    }
  };
}
async function restore(done) {
  const failures = [];
  for (const d of [...done].reverse()) {
    try {
      await fs.rm(d.target, { recursive: true, force: true });
      if (d.backup) await renameWithRetry(d.backup, d.target);
      done.splice(done.indexOf(d), 1);
    } catch (error) {
      failures.push(`${d.target}${d.backup ? `\uFF08\u5907\u4EFD\uFF1A${d.backup}\uFF09` : ""}\uFF1A${error.message}`);
    }
  }
  if (failures.length) {
    const error = new OpError(`\u56DE\u6EDA\u672A\u5B8C\u6210\uFF0C\u5DF2\u4FDD\u7559\u6062\u590D\u6240\u9700\u6587\u4EF6\uFF0C\u8BF7\u68C0\u67E5\u540E\u518D\u64CD\u4F5C\uFF1A${failures.join("\uFF1B")}`);
    error.rollbackFailed = true;
    throw error;
  }
}
function rollbackFailure(error, rollbackError) {
  const failure = new OpError(`${error.message}\uFF1B${rollbackError.message}`);
  failure.rollbackFailed = true;
  failure.cause = error;
  return failure;
}
function safeBase(name) {
  const b = path.basename(String(name)).replace(/\.(md|markdown)$/i, "").replace(UNSAFE, "_").replace(/_+/g, "_").trim();
  return b && !/^[._]+$/.test(b) ? b : "PRD";
}
function uniqueName(abs, used) {
  const ext = path.extname(abs).toLowerCase();
  const stem = path.basename(abs, path.extname(abs)).replace(/\s+/g, "_").replace(UNSAFE, "_").replace(/_+/g, "_") || "image";
  let name = `${stem}${ext}`, i = 2;
  while (used.has(name.toLowerCase())) name = `${stem}-${i++}${ext}`;
  used.add(name.toLowerCase());
  return name;
}
function linkText(rel, ref) {
  if (ref.html) return !ref.quote && /\s/.test(rel) ? `"${rel}"` : rel;
  return ref.angle || /\s/.test(rel) ? `<${rel}>` : rel;
}

// antigravity/server/store.mjs
var execFileAsync = promisify(execFile);
var discoverCache = /* @__PURE__ */ new Map();
var prdContentCache = /* @__PURE__ */ new Map();
var codeStatusCache = /* @__PURE__ */ new Map();
var mainWorktreeCache = /* @__PURE__ */ new Map();
var branchCache = { value: "", at: 0 };
var CLOSED_PROGRESS = {
  feature: ["done", "verified"],
  issue: ["resolved", "wontfix", "superseded"],
  adjustment: ["done", "verified", "dropped", "superseded"]
};
var ENUM_RULES = {
  features: {
    status: ["new", "change", "minor", "ok", "pending"],
    progress: ["todo", "doing", "done", "verified"]
  },
  issues: {
    sev: ["block", "impact", "low"],
    progress: ["open", "answered", "resolved", "wontfix", "superseded", "deferred"]
  },
  adjustments: {
    status: ["merge", "new", "change", "pending", "confirm", "defer", "ok"],
    progress: ["todo", "doing", "done", "verified", "dropped", "superseded", "deferred", "wontfix"]
  }
};
var ACTIVE_SESSION_KEY = "active";
var createTaskStore = /* @__PURE__ */ new Map();
var detectedWorkspaceRoot = "";
var pluginDataDir = "";
var preferCwdWorkspace = false;
var activeWsCache = { mtimeMs: -1, activeWorkspace: "", recentWorkspaces: [] };
var lastHookWorkspace = "";
function getSharedStateDirs() {
  const dirs = [];
  const seen = /* @__PURE__ */ new Set();
  const push = (raw) => {
    const s = String(raw || "").trim();
    if (!s || s.includes("${")) return;
    const abs = path2.resolve(s);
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
  push(pluginDataDir);
  push(process.env.PLUGIN_DATA);
  push(path2.join(os.tmpdir(), "agy-prd-dev-view-state"));
  return dirs;
}
var ORCA_ACP_TEMP_CWD_RE = /\/orca\/acp-temp\/[^/]+\/[^/]+\/cwd(?:\/|$)/i;
function isPluginInternalDir(dir) {
  const norm = toPosix(dir).toLowerCase();
  return norm.includes("/.gemini/config/plugins/") || norm.includes("/.agents/plugins/") || ORCA_ACP_TEMP_CWD_RE.test(norm) || norm.endsWith("/.orca") || norm.includes("/.orca/");
}
function clearWorkspaceCaches() {
  discoverCache.clear();
  prdContentCache.clear();
  codeStatusCache.clear();
  mainWorktreeCache.clear();
  branchCache = { value: "", at: 0 };
}
function readActiveWorkspaceState() {
  let newestFile = "";
  let newestMtime = -1;
  for (const dir of getSharedStateDirs()) {
    const file = path2.join(dir, "active-workspace.json");
    if (!fs2.existsSync(file)) continue;
    try {
      const st = fs2.statSync(file);
      if (st.mtimeMs > newestMtime) {
        newestMtime = st.mtimeMs;
        newestFile = file;
      }
    } catch {
    }
  }
  if (!newestFile) {
    return { activeWorkspace: "", recentWorkspaces: [] };
  }
  try {
    if (activeWsCache.mtimeMs === newestMtime && activeWsCache.file === newestFile) {
      return activeWsCache;
    }
    const raw = JSON.parse(fs2.readFileSync(newestFile, "utf8"));
    const active = typeof raw?.activeWorkspace === "string" && raw.activeWorkspace.trim() && fs2.existsSync(raw.activeWorkspace) ? path2.resolve(raw.activeWorkspace) : "";
    const recent = Array.isArray(raw?.recentWorkspaces) ? raw.recentWorkspaces.filter((p) => typeof p === "string" && p.trim() && fs2.existsSync(p)).map((p) => toPosix(path2.resolve(p))) : [];
    activeWsCache = { file: newestFile, mtimeMs: newestMtime, activeWorkspace: active, recentWorkspaces: recent };
    if (active && active !== lastHookWorkspace) {
      lastHookWorkspace = active;
      clearWorkspaceCaches();
    }
    return activeWsCache;
  } catch {
    return { activeWorkspace: "", recentWorkspaces: [] };
  }
}
function setActiveWorkspace(dir) {
  const cleaned = cleanPath(dir);
  if (!cleaned) {
    throw new Error("\u8BF7\u586B\u5199\u6709\u6548\u7684\u9879\u76EE\u5DE5\u4F5C\u533A\u76EE\u5F55\u8DEF\u5F84\u3002");
  }
  const abs = path2.resolve(cleaned);
  if (!fs2.existsSync(abs) || !fs2.statSync(abs).isDirectory()) {
    throw new Error(`\u5DE5\u4F5C\u533A\u76EE\u5F55\u4E0D\u5B58\u5728\u6216\u4E0D\u662F\u6587\u4EF6\u5939\uFF1A${abs}`);
  }
  detectedWorkspaceRoot = abs;
  clearWorkspaceCaches();
  const prev = readActiveWorkspaceState();
  const normAbs = toPosix(abs);
  const recent = [
    normAbs,
    ...(prev.recentWorkspaces || []).filter((x) => x.toLowerCase() !== normAbs.toLowerCase())
  ].slice(0, 12);
  const payload = `${JSON.stringify({
    activeWorkspace: normAbs,
    recentWorkspaces: recent,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  }, null, 2)}
`;
  for (const stateDir of getSharedStateDirs()) {
    try {
      fs2.mkdirSync(stateDir, { recursive: true });
      fs2.writeFileSync(path2.join(stateDir, "active-workspace.json"), payload, "utf8");
    } catch {
    }
  }
  activeWsCache = { file: "", mtimeMs: -1, activeWorkspace: abs, recentWorkspaces: recent };
  lastHookWorkspace = abs;
  return abs;
}
function locateProjectWorkspaceFromCwd(startDir) {
  const start = path2.resolve(startDir || process.cwd());
  if (isPluginInternalDir(start)) {
    return "";
  }
  let dir = start;
  for (; ; ) {
    if (isPluginInternalDir(dir)) {
      return "";
    }
    if (fs2.existsSync(path2.join(dir, ".dsh", "prd-views")) || fs2.existsSync(path2.join(dir, ".git"))) {
      return dir;
    }
    const parent = path2.dirname(dir);
    if (parent === dir) {
      break;
    }
    dir = parent;
  }
  return "";
}
function locateWorkspaceFromCwd(startDir) {
  let dir = path2.resolve(startDir || process.cwd());
  for (; ; ) {
    if (fs2.existsSync(path2.join(dir, ".dsh", "prd-views")) || fs2.existsSync(path2.join(dir, ".git"))) {
      return dir;
    }
    const parent = path2.dirname(dir);
    if (parent === dir) {
      break;
    }
    dir = parent;
  }
  return path2.resolve(startDir || process.cwd());
}
function getWorkspaceRoot() {
  if (process.env.PRD_VIEW_WORKSPACE) {
    return path2.resolve(process.env.PRD_VIEW_WORKSPACE);
  }
  if (detectedWorkspaceRoot) {
    return detectedWorkspaceRoot;
  }
  if (preferCwdWorkspace) {
    const cwdProject = locateProjectWorkspaceFromCwd(process.cwd());
    if (cwdProject) {
      return cwdProject;
    }
  }
  const hookState = readActiveWorkspaceState();
  if (hookState.activeWorkspace && !isPluginInternalDir(hookState.activeWorkspace)) {
    return hookState.activeWorkspace;
  }
  return locateWorkspaceFromCwd(process.cwd());
}
function hasViewsInDir(viewsDir) {
  if (!viewsDir || !fs2.existsSync(viewsDir)) {
    return false;
  }
  try {
    const entries = fs2.readdirSync(viewsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const sub = path2.join(viewsDir, entry.name);
      const files = fs2.readdirSync(sub);
      if (files.some((f) => f.endsWith(".prdview.json"))) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}
function getMainWorktreeRoot(workspaceRoot = getWorkspaceRoot()) {
  const absRoot = workspaceRoot ? path2.resolve(workspaceRoot) : "";
  if (!absRoot || !fs2.existsSync(absRoot)) {
    return "";
  }
  const cacheKey = absRoot.toLowerCase();
  if (mainWorktreeCache.has(cacheKey)) {
    return mainWorktreeCache.get(cacheKey);
  }
  let mainRoot = "";
  try {
    const raw = execFileSync("git", ["rev-parse", "--git-common-dir"], {
      cwd: absRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true
    }).trim();
    if (raw) {
      const commonGitDir = path2.isAbsolute(raw) ? path2.resolve(raw) : path2.resolve(absRoot, raw);
      if (path2.basename(commonGitDir).toLowerCase() === ".git") {
        const candidate = path2.dirname(commonGitDir);
        if (candidate.toLowerCase() !== absRoot.toLowerCase() && fs2.existsSync(candidate)) {
          mainRoot = candidate;
        }
      }
    }
  } catch {
    mainRoot = "";
  }
  mainWorktreeCache.set(cacheKey, mainRoot);
  return mainRoot;
}
function getViewsDir() {
  if (process.env.PRD_VIEWS_DIR) {
    return path2.resolve(process.env.PRD_VIEWS_DIR);
  }
  const root = getWorkspaceRoot();
  const localDir = path2.join(root, ".dsh", "prd-views");
  if (hasViewsInDir(localDir)) {
    return localDir;
  }
  const mainRoot = getMainWorktreeRoot(root);
  if (mainRoot) {
    const mainDir = path2.join(mainRoot, ".dsh", "prd-views");
    if (hasViewsInDir(mainDir)) {
      return mainDir;
    }
  }
  return localDir;
}
function getBindingsFile() {
  return path2.join(getViewsDir(), ".session-bindings.json");
}
function getSourcesFile() {
  return path2.join(getViewsDir(), ".prd-sources.json");
}
function getGenerationFile() {
  return path2.join(getViewsDir(), ".generation-state.json");
}
var RUNNING_GEN_PHASES = /* @__PURE__ */ new Set(["reading", "code", "cards", "checking"]);
var generationBootRecovered = /* @__PURE__ */ new Set();
function resolveWorkspacePath(inputPath) {
  const cleaned = cleanPath(inputPath);
  if (!cleaned) {
    return "";
  }
  return path2.isAbsolute(cleaned) ? path2.resolve(cleaned) : path2.resolve(getWorkspaceRoot(), cleaned);
}
function getConversationId(explicitSessionId) {
  const raw = String(explicitSessionId || process.env.ANTIGRAVITY_CONVERSATION_ID || "").trim();
  return raw || ACTIVE_SESSION_KEY;
}
function toPosix(p) {
  return String(p || "").split(path2.sep).join("/");
}
function getCurrentGitBranch() {
  const now = Date.now();
  if (now - branchCache.at < 5e3) {
    return branchCache.value;
  }
  try {
    const name = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd: getWorkspaceRoot(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
    const val = name && name !== "HEAD" ? name : "";
    branchCache = { value: val, at: now };
    return val;
  } catch {
    branchCache = { value: "", at: now };
    return "";
  }
}
async function execGitAsync(args) {
  try {
    const { stdout } = await execFileAsync("git", args, {
      cwd: getWorkspaceRoot(),
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true
    });
    return String(stdout || "");
  } catch {
    return "";
  }
}
async function getCurrentGitBranchAsync() {
  const now = Date.now();
  if (now - branchCache.at < 5e3) {
    return branchCache.value;
  }
  const name = (await execGitAsync(["rev-parse", "--abbrev-ref", "HEAD"])).trim();
  const val = name && name !== "HEAD" ? name : "";
  branchCache = { value: val, at: now };
  return val;
}
async function getChangedFilesSinceAsync(baseline) {
  if (!baseline) {
    return [];
  }
  const [diff, untracked] = await Promise.all([
    execGitAsync(["-c", "core.quotepath=false", "diff", "--name-only", baseline]),
    execGitAsync(["-c", "core.quotepath=false", "ls-files", "--others", "--exclude-standard"])
  ]);
  return [...new Set([...diff.split(/\r?\n/), ...untracked.split(/\r?\n/)].map((s) => s.trim()).filter(Boolean))];
}
function parseAllowedBranches(meta) {
  const raw = [];
  if (typeof meta?.branch === "string" && meta.branch.trim()) {
    raw.push(...meta.branch.split(/[,，;\n]+/));
  }
  if (Array.isArray(meta?.branches)) {
    raw.push(...meta.branches);
  }
  const seen = /* @__PURE__ */ new Set();
  const list = [];
  for (const item of raw) {
    const s = String(item || "").trim();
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
  if (!pattern.includes("*")) return false;
  const re = new RegExp("^" + pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
  return re.test(currentBranch);
}
function isBranchMismatch(currentBranch, expectedBranchOrMeta) {
  if (!currentBranch) {
    return false;
  }
  const allowed = typeof expectedBranchOrMeta === "string" ? parseAllowedBranches({ branch: expectedBranchOrMeta }) : parseAllowedBranches(expectedBranchOrMeta);
  if (!allowed.length) {
    return false;
  }
  return !allowed.some((pat) => matchBranchPattern(currentBranch, pat));
}
function getGitHead() {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: getWorkspaceRoot(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
  } catch {
    return "";
  }
}
function getChangedFilesSince(baseline) {
  if (!baseline) {
    return [];
  }
  try {
    const diff = execFileSync("git", ["-c", "core.quotepath=false", "diff", "--name-only", baseline], {
      cwd: getWorkspaceRoot(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    });
    const untracked = execFileSync("git", ["-c", "core.quotepath=false", "ls-files", "--others", "--exclude-standard"], {
      cwd: getWorkspaceRoot(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    });
    return [...new Set([...diff.split(/\r?\n/), ...untracked.split(/\r?\n/)].map((s) => s.trim()).filter(Boolean))];
  } catch {
    return [];
  }
}
function discoverViews() {
  const viewsDir = getViewsDir();
  if (!fs2.existsSync(viewsDir)) {
    return [];
  }
  const root = getWorkspaceRoot();
  const entries = fs2.readdirSync(viewsDir, { withFileTypes: true });
  const list = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const dirPath = path2.join(viewsDir, entry.name);
    const files = fs2.readdirSync(dirPath);
    const jsonFile = files.find((f) => f.endsWith(".prdview.json"));
    if (!jsonFile) {
      continue;
    }
    const baseName = jsonFile.replace(/\.prdview\.json$/, "");
    const htmlFile = files.find((f) => f.endsWith("-\u7814\u53D1\u89C6\u56FE.html")) || `${baseName}-\u7814\u53D1\u89C6\u56FE.html`;
    const jsonPath = path2.join(dirPath, jsonFile);
    const stat = fs2.statSync(jsonPath);
    const cacheKey = `${stat.mtimeMs}:${stat.size}`;
    const cached = discoverCache.get(jsonPath);
    let metaInfo;
    if (cached && cached.key === cacheKey) {
      metaInfo = cached.metaInfo;
    } else {
      const data = readJsonSafe(jsonPath);
      metaInfo = {
        title: data?.meta?.title || entry.name,
        branch: data?.meta?.branch || "",
        branches: parseAllowedBranches(data?.meta),
        revision: data?.revision ?? 0,
        updatedAt: data?.updatedAt || ""
      };
      discoverCache.set(jsonPath, { key: cacheKey, metaInfo });
    }
    list.push({
      id: entry.name,
      name: entry.name,
      title: metaInfo.title,
      branch: metaInfo.branch,
      branches: metaInfo.branches || parseAllowedBranches({ branch: metaInfo.branch }),
      revision: metaInfo.revision,
      updatedAt: metaInfo.updatedAt,
      dirPath,
      jsonPath,
      htmlPath: path2.join(dirPath, htmlFile),
      dataFile: toPosix(jsonPath),
      relPath: toPosix(path2.relative(root, jsonPath)),
      scope: "project"
    });
  }
  return list.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
}
function findView(query) {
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
    throw new Error(`\u89C6\u56FE\u540D\u300C${query}\u300D\u5339\u914D\u5230\u591A\u4E2A\u5019\u9009\uFF1A${partials.map((v) => v.id).join("\u3001")}`);
  }
  throw new Error(`\u672A\u627E\u5230\u7814\u53D1\u89C6\u56FE\u300C${query}\u300D\u3002\u53EF\u7528\u89C6\u56FE\uFF1A${views.map((v) => v.id).join("\u3001") || "\uFF08\u65E0\uFF09"}`);
}
function readBindings() {
  const file = getBindingsFile();
  if (!fs2.existsSync(file)) {
    return {};
  }
  try {
    return JSON.parse(fs2.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}
function writeBindings(bindings) {
  const file = getBindingsFile();
  fs2.mkdirSync(path2.dirname(file), { recursive: true });
  fs2.writeFileSync(file, `${JSON.stringify(bindings, null, 2)}
`, "utf8");
}
function readPrdSources() {
  const file = getSourcesFile();
  if (!fs2.existsSync(file)) {
    return {};
  }
  try {
    return JSON.parse(fs2.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}
function writePrdSource(viewId, sourcePath) {
  const file = getSourcesFile();
  const map = readPrdSources();
  map[viewId] = sourcePath;
  fs2.mkdirSync(path2.dirname(file), { recursive: true });
  fs2.writeFileSync(file, `${JSON.stringify(map, null, 2)}
`, "utf8");
}
function getBindingState(sessionId) {
  const sid = getConversationId(sessionId);
  const views = discoverViews();
  const bindings = readBindings();
  const ownEntry = bindings[sid];
  const sharedEntry = sid === ACTIVE_SESSION_KEY ? void 0 : bindings[ACTIVE_SESSION_KEY];
  const branch = getCurrentGitBranch();
  const candidates = views.map((v) => ({
    id: v.id,
    title: v.title,
    relPath: v.relPath,
    dataFile: v.dataFile,
    scope: v.scope,
    branch: v.branch,
    branches: v.branches || parseAllowedBranches({ branch: v.branch }),
    revision: v.revision
  }));
  const branchHits = branch ? candidates.filter((c) => {
    const allowed = parseAllowedBranches({ branch: c.branch, branches: c.branches });
    return allowed.length > 0 && allowed.some((pat) => matchBranchPattern(branch, pat));
  }) : [];
  let project = null;
  let source = "none";
  if (ownEntry) {
    if (ownEntry.view === null) {
      project = null;
      source = "explicit-none";
    } else {
      const matched = candidates.find((c) => c.id === ownEntry.view);
      if (matched) {
        project = matched;
        source = "session";
      } else {
        source = "missing";
      }
    }
  } else if (branchHits.length === 1) {
    project = branchHits[0];
    source = "branch";
  } else if (sharedEntry) {
    if (sharedEntry.view === null) {
      project = null;
      source = "explicit-none";
    } else {
      const matched = candidates.find((c) => c.id === sharedEntry.view);
      if (matched) {
        project = matched;
        source = "session";
      } else {
        source = "missing";
      }
    }
  } else if (candidates.length > 0) {
    const latest = [...views].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
    project = candidates.find((c) => c.id === latest.id) || candidates[0];
    source = "default";
  }
  const root = getWorkspaceRoot();
  const viewsDir = getViewsDir();
  const localViewsDir = path2.join(root, ".dsh", "prd-views");
  const inherited = path2.resolve(viewsDir).toLowerCase() !== path2.resolve(localViewsDir).toLowerCase();
  const hookState = readActiveWorkspaceState();
  return {
    sessionId: sid,
    root: toPosix(root),
    workspaceIsPluginDir: isPluginInternalDir(root),
    recentWorkspaces: hookState.recentWorkspaces || [],
    viewsRel: ".dsh/prd-views",
    viewsDir: toPosix(viewsDir),
    viewsInheritedFrom: inherited ? toPosix(path2.dirname(path2.dirname(viewsDir))) : "",
    currentBranch: branch,
    source,
    project,
    candidates
  };
}
function syncActiveBinding(projectId) {
  if (!projectId) return;
  try {
    const view = findView(projectId);
    const bindings = readBindings();
    if (bindings[ACTIVE_SESSION_KEY]?.view === view.id) {
      return;
    }
    bindings[ACTIVE_SESSION_KEY] = { view: view.id, boundAt: (/* @__PURE__ */ new Date()).toISOString() };
    writeBindings(bindings);
  } catch {
  }
}
function bindSession(sessionId, projectId) {
  const sid = getConversationId(sessionId);
  const bindings = readBindings();
  const record = !projectId ? { view: null, boundAt: (/* @__PURE__ */ new Date()).toISOString() } : { view: findView(projectId).id, boundAt: (/* @__PURE__ */ new Date()).toISOString() };
  bindings[sid] = record;
  bindings[ACTIVE_SESSION_KEY] = record;
  writeBindings(bindings);
  return getBindingState(sid);
}
function resolveView(explicitId, sessionId) {
  if (explicitId) {
    return findView(explicitId);
  }
  const state = getBindingState(sessionId);
  if (state.project) {
    return findView(state.project.id);
  }
  throw new Error("\u5F53\u524D\u4F1A\u8BDD\u672A\u7ED1\u5B9A\u7814\u53D1\u89C6\u56FE\u3002\u8BF7\u5148\u9009\u62E9\u6216\u7ED1\u5B9A\u4E00\u4EFD\u7814\u53D1\u89C6\u56FE\u3002");
}
function readJsonSafe(filePath) {
  return JSON.parse(fs2.readFileSync(filePath, "utf8"));
}
function writeViewJson(filePath, data) {
  fs2.writeFileSync(filePath, `${JSON.stringify(data, null, 1)}
`, "utf8");
}
function computeDerived(data) {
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
    const closed2 = isIssueClosed(q);
    for (const fid of q.features || []) {
      if (!featureQs[fid]) {
        featureQs[fid] = [];
        featureRemaining[fid] = featureRemaining[fid] || { qs: 0, adj: 0 };
      }
      featureQs[fid].push(q.id);
      if (!closed2) {
        featureRemaining[fid].qs += 1;
      }
    }
  }
  for (const a of adjustments) {
    const closed2 = isAdjClosed(a);
    for (const fid of a.features || []) {
      if (!featureAdj[fid]) {
        featureAdj[fid] = [];
        featureRemaining[fid] = featureRemaining[fid] || { qs: 0, adj: 0 };
      }
      featureAdj[fid].push(a.id);
      if (!closed2) {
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
    const adjActive = adjs.filter((a) => a.progress !== "dropped" && a.progress !== "superseded");
    const qTotal = qs.length;
    const qDone = qs.filter((q) => isIssueClosed(q)).length;
    const qBlockOpen = qs.filter((q) => q.sev === "block" && !isIssueClosed(q)).length;
    let state = "todo";
    let source = "derived";
    if (f.status === "ok") {
      state = "na";
      source = "status";
    } else if (adjTotal > 0) {
      if (adjDone === adjTotal) {
        if (f.progress === "verified") {
          state = "verified";
          source = "explicit";
        } else if (adjActive.length > 0 && adjActive.every((a) => a.progress === "verified")) {
          state = "verified";
          source = "derived";
        } else {
          state = "done";
          source = "derived";
        }
      } else if (adjs.some((a) => a.progress === "doing") || adjDone > 0) {
        state = "doing";
        source = "derived";
      } else if (f.progress === "doing") {
        state = "doing";
        source = "explicit";
      } else {
        state = "todo";
        source = "derived";
      }
    } else if (ENUM_RULES.features.progress.includes(f.progress)) {
      state = f.progress;
      source = "explicit";
    } else {
      state = "todo";
      source = "derived";
    }
    featureProgress[f.id] = { state, source, adjDone, adjTotal, qDone, qTotal, qBlockOpen };
  }
  const lastAt = (item) => {
    const hist = Array.isArray(item.history) ? item.history : [];
    return hist.length ? hist[hist.length - 1].at : data.updatedAt || "";
  };
  const rows = [
    ...issues.map((q) => ({
      id: q.id,
      kind: "issue",
      type: q.type || "\u95EE\u9898",
      sev: q.sev || "impact",
      title: q.title || "",
      progress: q.progress || "open",
      closed: isIssueClosed(q),
      features: q.features || [],
      review: q.review?.state === "pending",
      blockedBy: [],
      lastChange: lastAt(q)
    })),
    ...adjustments.map((a) => ({
      id: a.id,
      kind: "adjustment",
      nature: a.status || "change",
      title: a.title || "",
      progress: a.progress || "todo",
      closed: isAdjClosed(a),
      features: a.features || [],
      review: a.review?.state === "pending",
      blockedBy: (a.blocked || []).filter((qid) => {
        const q = issueById.get(qid);
        return q && !isIssueClosed(q);
      }),
      lastChange: lastAt(a)
    }))
  ];
  const featureStates = Object.values(featureProgress);
  const featuresNeedDev = featureStates.filter((x) => x.state !== "na").length;
  const featuresNoChange = featureStates.filter((x) => x.state === "na").length;
  const featuresTodo = featureStates.filter((x) => x.state === "todo").length;
  const featuresDoing = featureStates.filter((x) => x.state === "doing").length;
  const featuresDone = featureStates.filter((x) => x.state === "done" || x.state === "verified").length;
  const issuesOpen = issues.filter((q) => !isIssueClosed(q)).length;
  const issuesBlockOpen = issues.filter((q) => q.sev === "block" && !isIssueClosed(q)).length;
  const adjustmentsOpen = adjustments.filter((a) => !isAdjClosed(a)).length;
  const closed = issues.length - issuesOpen + (adjustments.length - adjustmentsOpen);
  const review = [...features, ...issues, ...adjustments].filter((x) => x.review?.state === "pending").length;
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
      review
    },
    featureQs,
    featureAdj,
    featureMods,
    featureRules,
    featureObjects,
    featureProgress,
    featureRemaining,
    issueAdj,
    rows
  };
}
function loadViewPayload(viewId, sessionId) {
  const view = resolveView(viewId, sessionId);
  const data = readJsonSafe(view.jsonPath);
  const derived = computeDerived(data);
  const prdName = data.meta?.prd?.file;
  const prdFullPath = prdName ? path2.join(view.dirPath, prdName) : null;
  const prdAssetsName = data.meta?.prd?.assets || data.meta?.prd?.assetsDir;
  const prdAssetsPath = prdAssetsName ? path2.join(view.dirPath, prdAssetsName) : null;
  const prdMissing = Boolean(prdFullPath && !fs2.existsSync(prdFullPath));
  const savedSource = readPrdSources()[view.id];
  const prdSource = savedSource ? { path: savedSource, exists: fs2.existsSync(savedSource) } : null;
  return {
    project: {
      id: view.id,
      title: view.title,
      relPath: view.relPath,
      dataFile: view.dataFile
    },
    workspaceRoot: toPosix(getWorkspaceRoot()),
    data,
    derived,
    prdFile: prdFullPath ? toPosix(prdFullPath) : null,
    prdImages: prdAssetsPath && fs2.existsSync(prdAssetsPath) ? toPosix(prdAssetsPath) : null,
    prdMissing,
    prdSource
  };
}
var IMAGE_MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".bmp": "image/bmp"
};
function readPrdContent(viewId, sessionId) {
  const view = resolveView(viewId, sessionId);
  const data = readJsonSafe(view.jsonPath);
  const prdMeta = data.meta?.prd;
  if (!prdMeta?.file) {
    return { available: false, reason: "\u672A\u5173\u8054 PRD \u6587\u6863" };
  }
  const mdPath = path2.join(view.dirPath, prdMeta.file);
  if (!fs2.existsSync(mdPath)) {
    return { available: false, reason: `PRD \u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A${prdMeta.file}` };
  }
  const mdStat = fs2.statSync(mdPath);
  const prdCacheKey = `${mdStat.mtimeMs}:${mdStat.size}:${prdMeta.updatedAt || ""}`;
  const prdCached = prdContentCache.get(mdPath);
  if (prdCached && prdCached.key === prdCacheKey) {
    return prdCached.value;
  }
  const raw = fs2.readFileSync(mdPath, "utf8").replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/);
  const headings = [];
  const imageRefs = /* @__PURE__ */ new Set();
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
        const depth = nm[1].split(".").length;
        headings.push({ line: i + 1, level: Math.min(4, depth + 1), text: `${nm[1]} ${nm[2].trim()}` });
      }
    }
    for (const m of line.matchAll(/!\[[^\]]*\]\((?:<([^>]+)>|([^)\s]+))/g)) {
      const url = (m[1] || m[2] || "").trim();
      if (url && !/^(?:https?:|data:)/i.test(url)) {
        imageRefs.add(url);
      }
    }
    for (const m of line.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) {
      const url = (m[1] || "").trim();
      if (url && !/^(?:https?:|data:)/i.test(url)) {
        imageRefs.add(url);
      }
    }
  }
  const images = {};
  let totalImgBytes = 0;
  const baseDir = path2.dirname(mdPath);
  for (const rel of imageRefs) {
    if (totalImgBytes > 8 * 1024 * 1024) {
      break;
    }
    const decoded = (() => {
      try {
        return decodeURIComponent(rel);
      } catch {
        return rel;
      }
    })();
    const abs = path2.resolve(baseDir, decoded);
    if (!abs.toLowerCase().startsWith(baseDir.toLowerCase()) || !fs2.existsSync(abs)) {
      continue;
    }
    const stat = fs2.statSync(abs);
    if (!stat.isFile() || stat.size > 2 * 1024 * 1024) {
      continue;
    }
    const mime = IMAGE_MIME[path2.extname(abs).toLowerCase()];
    if (!mime) {
      continue;
    }
    totalImgBytes += stat.size;
    images[rel] = `data:${mime};base64,${fs2.readFileSync(abs).toString("base64")}`;
  }
  const payloadValue = {
    available: true,
    file: prdMeta.file,
    relPath: toPosix(path2.relative(getWorkspaceRoot(), mdPath)),
    lineCount: lines.length,
    lines,
    headings,
    images,
    updatedAt: prdMeta.updatedAt || null
  };
  prdContentCache.set(mdPath, { key: prdCacheKey, value: payloadValue });
  return payloadValue;
}
var SKIP_SCAN_DIRS = /* @__PURE__ */ new Set([
  ".git",
  ".dsh",
  ".gemini",
  ".agents",
  "node_modules",
  "dist",
  "build",
  "target",
  ".next",
  ".nuxt",
  "vendor",
  "coverage",
  ".idea",
  ".vscode",
  "out",
  "tmp"
]);
var LOW_PRIORITY_MD = /* @__PURE__ */ new Set([
  "readme.md",
  "changelog.md",
  "license.md",
  "contributing.md",
  "agents.md",
  "claude.md",
  "skill.md",
  "code_of_conduct.md",
  "security.md"
]);
function listPrdCandidates(limit = 30) {
  const root = getWorkspaceRoot();
  if (!root || !fs2.existsSync(root)) {
    return { root: toPosix(root), candidates: [] };
  }
  const found = [];
  const walk = (dir, depth) => {
    if (depth > 3 || found.length >= 200) {
      return;
    }
    let entries;
    try {
      entries = fs2.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (SKIP_SCAN_DIRS.has(entry.name) || entry.name.startsWith(".")) {
          continue;
        }
        walk(path2.join(dir, entry.name), depth + 1);
      } else if (entry.isFile() && /\.(md|markdown)$/i.test(entry.name)) {
        const abs = path2.join(dir, entry.name);
        let stat;
        try {
          stat = fs2.statSync(abs);
        } catch {
          continue;
        }
        if (stat.size <= 0 || stat.size > 8 * 1024 * 1024) {
          continue;
        }
        const rel = toPosix(path2.relative(root, abs));
        const lowerName = entry.name.toLowerCase();
        const lowerRel = rel.toLowerCase();
        let score = 1;
        if (LOW_PRIORITY_MD.has(lowerName)) {
          score = 0;
        } else if (/prd|需求|规格|设计|方案|功能清单|spec/i.test(lowerName)) {
          score = 3;
        } else if (/^(docs?|prd|requirements?|specs?)\//i.test(lowerRel)) {
          score = 2;
        }
        found.push({
          relPath: rel,
          absPath: toPosix(abs),
          name: entry.name,
          size: stat.size,
          mtimeMs: stat.mtimeMs,
          updatedAt: new Date(stat.mtimeMs).toISOString(),
          priority: score
        });
      }
    }
  };
  walk(root, 0);
  found.sort((a, b) => b.priority - a.priority || b.mtimeMs - a.mtimeMs);
  return {
    root: toPosix(root),
    candidates: found.slice(0, limit).map(({ mtimeMs: _m, ...rest }) => rest)
  };
}
async function inspectPrdFile(inputPath) {
  const resolved = resolveWorkspacePath(inputPath);
  const info = await inspectPrd(resolved || inputPath);
  return summarize(info);
}
async function setViewPrd(viewId, newPath, sessionId) {
  const view = resolveView(viewId, sessionId);
  const data = readJsonSafe(view.jsonPath);
  const oldMeta = data.meta?.prd || null;
  const rawSource = newPath ? resolveWorkspacePath(newPath) : readPrdSources()[view.id];
  if (!rawSource) {
    throw new Error("\u672A\u627E\u5230\u539F PRD \u6587\u4EF6\u8DEF\u5F84\uFF0C\u8BF7\u4F7F\u7528\u300C\u66F4\u6362 PRD\u300D\u91CD\u65B0\u6307\u5B9A\u3002");
  }
  const info = await inspectPrd(rawSource);
  const plan = planPrd(info);
  if (!newPath && samePrd(plan, oldMeta)) {
    return { unchanged: true, prdFile: oldMeta.file, prd: summarize(info), verb: "\u66F4\u65B0" };
  }
  const staged = await writePrd({
    dir: view.dirPath,
    plan,
    info,
    oldMeta,
    isProtected: (p) => path2.resolve(p).toLowerCase() === path2.resolve(view.jsonPath).toLowerCase()
  });
  const verb = !oldMeta ? "\u5173\u8054" : newPath ? "\u66F4\u6362" : "\u66F4\u65B0";
  const now = (/* @__PURE__ */ new Date()).toISOString();
  try {
    data.meta = data.meta || {};
    data.meta.prd = staged.meta;
    data.revision = (Number(data.revision) || 0) + 1;
    data.updatedAt = now;
    data.log = data.log || [];
    data.log.push({ rev: data.revision, at: now, actor: "user", summary: `${verb} PRD \u6587\u6863\uFF1A${staged.meta.file}`, ops: 1 });
    writeViewJson(view.jsonPath, data);
    await staged.commit();
    writePrdSource(view.id, info.source);
    exportViewHtml(view, data);
  } catch (err) {
    await staged.rollback().catch(() => {
    });
    throw err;
  }
  return {
    unchanged: false,
    verb,
    prdFile: staged.meta.file,
    prd: summarize(info)
  };
}
async function createViewTask({ sessionId, requestId, title, branch, location, prdPath }) {
  const rawPrd = String(prdPath || "").trim();
  let info = null;
  let plan = null;
  if (rawPrd) {
    const resolvedPrd = resolveWorkspacePath(rawPrd);
    info = await inspectPrd(resolvedPrd);
    plan = planPrd(info);
  }
  const derivedTitle = info ? info.name.replace(/\.(md|markdown)$/i, "") : "";
  const safeTitle = String(title || derivedTitle || "").trim();
  if (!safeTitle) {
    throw new Error("\u8BF7\u586B\u5199\u89C6\u56FE\u540D\u79F0\uFF08\u6216\u63D0\u4F9B PRD \u6587\u6863\u8DEF\u5F84\u4EE5\u81EA\u52A8\u5E26\u51FA\u540D\u79F0\uFF09\u3002");
  }
  const dirName = safeTitle.replace(/[\\/:*?"<>|]/g, "_").trim();
  if (!dirName || /^\.+$/.test(dirName)) {
    throw new Error("\u89C6\u56FE\u540D\u79F0\u5305\u542B\u975E\u6CD5\u5B57\u7B26\u3002");
  }
  const baseDir = location ? path2.isAbsolute(location) ? path2.resolve(location) : path2.resolve(getWorkspaceRoot(), location) : getViewsDir();
  const targetDir = path2.join(baseDir, dirName);
  const jsonPath = path2.join(targetDir, `${dirName}.prdview.json`);
  const htmlPath = path2.join(targetDir, `${dirName}-\u7814\u53D1\u89C6\u56FE.html`);
  if (fs2.existsSync(jsonPath)) {
    throw new Error(`\u76EE\u6807\u4F4D\u7F6E\u5DF2\u5B58\u5728\u7814\u53D1\u89C6\u56FE\uFF1A${toPosix(jsonPath)}`);
  }
  const taskId = requestId || crypto.randomUUID();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  fs2.mkdirSync(targetDir, { recursive: true });
  let staged = null;
  if (info && plan) {
    staged = await writePrd({
      dir: targetDir,
      plan,
      info,
      oldMeta: null,
      isProtected: () => false
    });
  }
  const meta = {
    title: safeTitle,
    branch: String(branch || getCurrentGitBranch() || "").trim(),
    badge: "",
    codeNote: "",
    scopeNote: "",
    baseline: getGitHead() || void 0,
    baselineAt: now,
    ...staged ? { prd: staged.meta } : {}
  };
  const data = {
    schema: "prd-dev-view/2",
    revision: 0,
    meta,
    objs: [],
    caps: ["\u65B0\u589E", "\u4FEE\u6539", "\u5220\u9664", "\u67E5\u8BE2", "\u6D41\u7A0B", "\u5F15\u7528\u4E0E\u5173\u8054", "\u5BFC\u5165\u5BFC\u51FA", "\u81EA\u52A8\u5904\u7406", "\u751F\u547D\u5468\u671F"],
    features: [],
    issues: [],
    adjustments: [],
    rules: [],
    modules: [],
    objects: [],
    chain: [],
    lifecycle: { title: "", start: [], states: [], gaps: [], loops: [], always: [] },
    objMap: { width: 1200, height: 600, nodes: {}, edges: [] },
    cards: {},
    log: [{ rev: 0, at: now, actor: "user", summary: `\u521B\u5EFA\u7814\u53D1\u89C6\u56FE\uFF1A${safeTitle}`, ops: 0 }],
    updatedAt: now
  };
  try {
    writeViewJson(jsonPath, data);
    if (staged) {
      await staged.commit();
      writePrdSource(dirName, info.source);
    }
    discoverCache.clear();
    exportViewHtml({ id: dirName, dirPath: targetDir, jsonPath, htmlPath }, data);
  } catch (err) {
    if (staged) {
      await staged.rollback().catch(() => {
      });
    }
    throw err;
  }
  const binding = bindSession(sessionId, dirName);
  const prdFile = staged ? toPosix(path2.join(targetDir, staged.meta.file)) : null;
  const prdAssetsName = staged?.meta?.assets || staged?.meta?.assetsDir;
  const prdImages = prdAssetsName ? toPosix(path2.join(targetDir, prdAssetsName)) : null;
  const task = {
    id: taskId,
    sessionId: getConversationId(sessionId),
    status: "completed",
    stage: "complete",
    form: { title: safeTitle, branch: data.meta.branch, location, prdPath: rawPrd },
    created: {
      ...binding.project,
      prdFile,
      prdImages
    },
    view: dirName,
    title: safeTitle,
    dataFile: toPosix(jsonPath),
    prdFile,
    prdImages,
    prd: info ? summarize(info) : null,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    progress: { completed: plan ? plan.files.length : 0, total: plan ? plan.files.length : 0 }
  };
  createTaskStore.set(taskId, task);
  return task;
}
function listCreateTasks(sessionId) {
  const sid = getConversationId(sessionId);
  return [...createTaskStore.values()].filter((t) => t.sessionId === sid);
}
function lintViewData(data) {
  const normalized = normalize(data);
  const base = lint(normalized);
  const cardIssues = {};
  let cardProblemCount = 0;
  for (const f of normalized.features) {
    const probs = cardProblems(normalized.cards?.[f.id]);
    if (probs.length > 0) {
      cardIssues[f.id] = probs;
      cardProblemCount += probs.length;
    }
  }
  return {
    errors: base.errors,
    warnings: base.warnings,
    cardProblems: cardIssues,
    cardProblemCount,
    ok: base.errors.length === 0 && cardProblemCount === 0
  };
}
function lintView(viewId, sessionId) {
  const view = resolveView(viewId, sessionId);
  const data = readJsonSafe(view.jsonPath);
  const res = lintViewData(data);
  return {
    view: view.id,
    revision: data.revision ?? 0,
    ...res
  };
}
function readGenerationStore() {
  const file = getGenerationFile();
  let store = { version: 1, views: {} };
  if (fs2.existsSync(file)) {
    try {
      const raw = JSON.parse(fs2.readFileSync(file, "utf8"));
      if (raw && raw.version === 1 && raw.views && typeof raw.views === "object" && !Array.isArray(raw.views)) {
        store = raw;
      }
    } catch {
      store = { version: 1, views: {} };
    }
  }
  const key = path2.resolve(file).toLowerCase();
  if (!generationBootRecovered.has(key)) {
    generationBootRecovered.add(key);
    let changed = false;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    for (const rec of Object.values(store.views)) {
      if (!rec || !RUNNING_GEN_PHASES.has(rec.phase)) {
        continue;
      }
      if (rec.pid && rec.pid === process.pid) {
        continue;
      }
      rec.previousPhase = rec.phase;
      rec.phase = "interrupted";
      rec.error = "\u670D\u52A1\u5DF2\u91CD\u542F\uFF0C\u539F\u521D\u59CB\u5316\u5206\u6790\u9636\u6BB5\u72B6\u6001\u65E0\u6CD5\u7EE7\u7EED\u786E\u8BA4\uFF1B\u53EF\u4ECE\u65AD\u70B9\u7EE7\u7EED\u5E76\u91CD\u65B0\u4E0A\u62A5\u8FDB\u5EA6\u3002";
      rec.interruptedAt = now;
      rec.updatedAt = now;
      changed = true;
    }
    if (changed) {
      writeGenerationStore(store);
    }
  }
  return store;
}
function writeGenerationStore(store) {
  const file = getGenerationFile();
  fs2.mkdirSync(path2.dirname(file), { recursive: true });
  fs2.writeFileSync(file, `${JSON.stringify(store, null, 2)}
`, "utf8");
}
function buildGenerationSnapshot(view, data, rec) {
  const normalized = normalize(data);
  const derived = computeDerived(normalized);
  const counts = {
    ...derived.counts,
    rules: normalized.rules.length,
    modules: normalized.modules.length,
    objects: normalized.objects.length,
    cards: Object.keys(normalized.cards || {}).length
  };
  if (!rec && normalized.features.length > 0) {
    return {
      project: view.id,
      projectId: view.id,
      phase: "complete",
      quiet: true,
      detail: "",
      startedAt: null,
      updatedAt: normalized.updatedAt || null,
      lastReportedAt: null,
      completedAt: normalized.updatedAt || null,
      interruptedAt: null,
      previousPhase: null,
      featureIds: null,
      reportedCompletedFeatureIds: [],
      completedFeatureIds: [],
      invalidFeatureIds: [],
      done: normalized.features.length,
      total: null,
      error: null,
      counts,
      revision: normalized.revision ?? 0,
      lint: null,
      validatedRevision: null
    };
  }
  const base = {
    project: view.id,
    projectId: view.id,
    sessionId: rec?.sessionId ?? null,
    phase: rec?.phase ?? "pending",
    quiet: false,
    detail: rec?.detail ?? "\u89C6\u56FE\u5DF2\u521B\u5EFA\uFF0C\u5185\u5BB9\u5F85\u751F\u6210\u3002",
    startedAt: rec?.startedAt ?? null,
    updatedAt: rec?.updatedAt ?? normalized.updatedAt ?? null,
    lastReportedAt: rec?.lastReportedAt ?? null,
    completedAt: rec?.completedAt ?? null,
    interruptedAt: rec?.interruptedAt ?? null,
    previousPhase: rec?.previousPhase ?? null,
    featureIds: rec?.featureIds ?? null,
    reportedCompletedFeatureIds: rec?.completedFeatureIds ?? [],
    completedFeatureIds: [],
    invalidFeatureIds: [],
    done: 0,
    total: rec?.featureIds?.length ?? null,
    error: rec?.error ?? null,
    counts,
    revision: normalized.revision ?? 0,
    lint: rec?.lint ?? null,
    validatedRevision: rec?.validatedRevision ?? null
  };
  const featureSet = new Set(normalized.features.map((f) => f.id));
  const planSet = new Set(base.featureIds ?? []);
  for (const id of base.reportedCompletedFeatureIds) {
    if (planSet.has(id) && featureSet.has(id) && cardProblems(normalized.cards?.[id]).length === 0) {
      base.completedFeatureIds.push(id);
    } else {
      base.invalidFeatureIds.push(id);
    }
  }
  base.done = base.completedFeatureIds.length;
  if (base.phase === "complete" && (base.done !== base.total || featureSet.size !== planSet.size || [...featureSet].some((id) => !planSet.has(id)))) {
    base.phase = "interrupted";
    base.error = "\u5B8C\u6210\u68C0\u67E5\u540E\u529F\u80FD\u6E05\u5355\u5DF2\u53D8\u5316\u6216\u5B58\u5728\u4E0D\u5B8C\u6574\u5361\u7247\uFF0C\u9700\u8981\u91CD\u65B0\u68C0\u67E5\u5E76\u4E0A\u62A5 complete\u3002";
  }
  if (base.phase === "complete" && !base.error) {
    base.quiet = true;
  }
  return base;
}
function getGenerationState(viewId, sessionId) {
  const view = resolveView(viewId, sessionId);
  const data = readJsonSafe(view.jsonPath);
  const store = readGenerationStore();
  return buildGenerationSnapshot(view, data, store.views[view.id] || null);
}
function applyUiOps(viewId, { ops, reason, expectRevision, actor = "user" }, sessionId) {
  const view = resolveView(viewId, sessionId);
  const data = readJsonSafe(view.jsonPath);
  if (expectRevision !== void 0 && Number(expectRevision) !== Number(data.revision)) {
    throw new Error(`\u7248\u672C\u51B2\u7A81\uFF1A\u5F53\u524D\u4FEE\u8BA2\u53F7\u4E3A ${data.revision}\uFF0C\u8BF7\u5148\u5237\u65B0\u540E\u518D\u64CD\u4F5C\u3002`);
  }
  if (!Array.isArray(ops) || ops.length === 0) {
    throw new Error("ops \u4E0D\u80FD\u4E3A\u7A7A\u3002");
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const changes = [];
  const cascades = [];
  for (const op of ops) {
    if (op.op === "progress") {
      const col = op.kind === "feature" ? "features" : op.kind === "issue" ? "issues" : op.kind === "adjustment" ? "adjustments" : null;
      if (!col) {
        throw new Error(`\u4E0D\u652F\u6301\u7684\u6761\u76EE\u7C7B\u578B\uFF1A${op.kind}`);
      }
      const item = (data[col] || []).find((x) => x.id === op.id);
      if (!item) {
        throw new Error(`\u672A\u627E\u5230\u6761\u76EE\uFF1A${op.id}`);
      }
      if (col === "features" && item.status === "ok") {
        throw new Error(`\u529F\u80FD ${op.id} \u6027\u8D28\u4E3A\u201C\u65E0\u9700\u6539(ok)\u201D\uFF0C\u65E0\u9700\u8BBE\u7F6E\u5F00\u53D1\u8FDB\u5EA6\uFF1B\u5982\u5B9E\u9645\u9700\u8981\u6539\u9020\uFF0C\u8BF7\u5148\u4FEE\u6B63 status`);
      }
      const from = col === "features" ? item.progress || computeDerived(data).featureProgress[op.id]?.state || "todo" : item.progress;
      const to = op.to;
      validateEnumFields(col, { progress: to }, op.id);
      if (!op.reason && !reason && (CLOSED_PROGRESS[op.kind] || []).includes(to)) {
        throw new Error("\u5173\u95ED\u6761\u76EE\u65F6\u5FC5\u987B\u586B\u5199\u8BF4\u660E\uFF08reason\uFF09");
      }
      item.progress = to;
      if (op.answer !== void 0) {
        item.answer = op.answer;
      }
      if (item.review?.state === "pending") {
        item.review = { state: "ok", at: now, actor };
      }
      item.history = item.history || [];
      item.history.push({
        at: now,
        op: "progress",
        from,
        to,
        actor,
        reason: op.reason || reason || void 0,
        answer: op.answer || void 0
      });
      changes.push(`${op.id}\uFF1A${from} \u2192 ${to}`);
    } else if (op.op === "review") {
      const col = op.kind === "feature" ? "features" : op.kind === "issue" ? "issues" : "adjustments";
      const item = (data[col] || []).find((x) => x.id === op.id);
      if (!item) {
        throw new Error(`\u672A\u627E\u5230\u6761\u76EE\uFF1A${op.id}`);
      }
      item.review = null;
      if (Array.isArray(item.history) || col !== "features") {
        item.history = item.history || [];
        item.history.push({
          at: now,
          op: "review",
          actor,
          reason: op.note || reason || "\u786E\u8BA4\u5DF2\u590D\u6838"
        });
      }
      changes.push(`${op.id} \u5DF2\u786E\u8BA4\u590D\u6838`);
    } else if (op.op === "set" && op.kind === "meta") {
      data.meta = data.meta || {};
      const fields = op.fields || {};
      for (const [k, v] of Object.entries(fields)) {
        if (k === "baseline" || k === "prd" || k === "creationTaskId") {
          continue;
        }
        data.meta[k] = v;
      }
      codeStatusCache.clear();
      discoverCache.clear();
      changes.push(`\u66F4\u65B0\u89C6\u56FE\u914D\u7F6E\uFF1A${Object.keys(fields).join("\u3001")}`);
    } else if (op.op === "baseline") {
      const pending = [...data.features || [], ...data.issues || [], ...data.adjustments || []].filter((x) => x.review?.state === "pending");
      if (pending.length && !op.force) {
        throw new Error(`\u8FD8\u6709 ${pending.length} \u9879\u5F85\u590D\u6838\uFF08${pending.slice(0, 5).map((x) => x.id).join("\u3001")}\u2026\uFF09\uFF0C\u8BF7\u5148\u590D\u6838\u6216\u9009\u62E9\u5F3A\u5236\u63A8\u8FDB\u57FA\u7EBF`);
      }
      const commit = String(op.commit || getGitHead() || "").trim();
      if (!commit) {
        throw new Error("\u5F53\u524D\u5DE5\u4F5C\u533A\u4E0D\u662F\u6709\u6548\u7684 Git \u4ED3\u5E93\uFF0C\u65E0\u6CD5\u63A8\u8FDB\u57FA\u7EBF");
      }
      const prevBase = data.meta?.baseline ? String(data.meta.baseline).slice(0, 7) : "\u65E0";
      data.meta = data.meta || {};
      data.meta.baseline = commit;
      data.meta.baselineAt = now;
      codeStatusCache.clear();
      changes.push(`\u63A8\u8FDB\u4EE3\u7801\u57FA\u7EBF ${prevBase} \u2192 ${commit.slice(0, 7)}`);
    } else {
      throw new Error(`\u6682\u4E0D\u652F\u6301\u7684\u9762\u677F\u64CD\u4F5C\uFF1A${op.op}`);
    }
  }
  data.revision = (Number(data.revision) || 0) + 1;
  data.updatedAt = now;
  data.log = data.log || [];
  data.log.push({
    rev: data.revision,
    at: now,
    actor,
    summary: reason || changes.join("\uFF1B"),
    ops: ops.length
  });
  writeViewJson(view.jsonPath, data);
  const exported = exportViewHtml(view, data);
  return {
    revision: data.revision,
    changes,
    cascades,
    htmlFile: toPosix(path2.relative(getWorkspaceRoot(), exported.htmlPath)),
    fingerprint: exported.fingerprint
  };
}
async function getCodeStatus(viewId, sessionId) {
  const view = resolveView(viewId, sessionId);
  const data = readJsonSafe(view.jsonPath);
  const baseline = data.meta?.baseline || "";
  const allowedBranches = parseAllowedBranches(data.meta);
  const expectedBranch = allowedBranches.join(", ") || String(data.meta?.branch || "").trim();
  const cacheKey = `${view.id}|${baseline}|${expectedBranch}`;
  const cached = codeStatusCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 15e3) {
    return cached.value;
  }
  const [headRaw, currentBranch] = await Promise.all([
    execGitAsync(["rev-parse", "HEAD"]),
    getCurrentGitBranchAsync()
  ]);
  const head = headRaw.trim();
  const branchMismatch = isBranchMismatch(currentBranch, data.meta);
  if (!head) {
    const res2 = { configured: false, baseline, currentBranch, expectedBranch, allowedBranches, branchMismatch, changedFiles: 0 };
    codeStatusCache.set(cacheKey, { at: Date.now(), value: res2 });
    return res2;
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
    changedFiles: changed.length
  };
  codeStatusCache.set(cacheKey, { at: Date.now(), value: res });
  return res;
}
function syncViewWithCode(viewId, { force = false } = {}, sessionId) {
  codeStatusCache.clear();
  branchCache = { value: "", at: 0 };
  const view = resolveView(viewId, sessionId);
  const data = readJsonSafe(view.jsonPath);
  const head = getGitHead();
  if (!head) {
    throw new Error("\u5F53\u524D\u5DE5\u4F5C\u533A\u4E0D\u662F\u6709\u6548\u7684 Git \u4ED3\u5E93\uFF0C\u65E0\u6CD5\u6267\u884C\u4EE3\u7801\u540C\u6B65\u3002");
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const baseline = data.meta?.baseline;
  const allowedBranches = parseAllowedBranches(data.meta);
  const expectedBranch = allowedBranches.join(", ") || String(data.meta?.branch || "").trim();
  const currentBranch = getCurrentGitBranch();
  if (baseline && isBranchMismatch(currentBranch, data.meta) && !force) {
    throw new Error(`\u5F53\u524D Git \u5206\u652F\u4E3A\u300C${currentBranch}\u300D\uFF0C\u672A\u547D\u4E2D\u89C6\u56FE\u5173\u8054\u5206\u652F\u300C${expectedBranch}\u300D\uFF0C\u5DF2\u963B\u6B62\u540C\u6B65\u4EE5\u514D\u8BEF\u6807\u5F85\u590D\u6838\uFF1B\u8BF7\u5207\u6362\u5206\u652F\u3001\u5728\u603B\u89C8\u4E2D\u6DFB\u52A0\u8BE5\u5206\u652F\uFF0C\u6216\u4F20\u5165 force=true \u5F3A\u5236\u540C\u6B65`);
  }
  if (!baseline) {
    data.meta = data.meta || {};
    data.meta.baseline = head;
    data.meta.baselineAt = now;
    data.revision = (Number(data.revision) || 0) + 1;
    data.updatedAt = now;
    data.log = data.log || [];
    data.log.push({ rev: data.revision, at: now, actor: "sync", summary: "\u8BBE\u5B9A\u4EE3\u7801\u57FA\u7EBF", ops: 0 });
    writeViewJson(view.jsonPath, data);
    exportViewHtml(view, data);
    return { files: 0, newlyMarked: 0, baseline: head, note: "baselineSet" };
  }
  const changedSet = new Set(getChangedFilesSince(baseline).map(toPosix));
  let newlyMarked = 0;
  for (const col of ["features", "issues", "adjustments"]) {
    for (const item of data[col] || []) {
      const evPaths = (item.evidence || []).map((e) => toPosix(e.path));
      if (col === "features") {
        const implFiles = data.cards?.[item.id]?.impl?.files || [];
        for (const fl of implFiles) {
          if (fl?.path) evPaths.push(toPosix(fl.path));
        }
      }
      const hits = evPaths.filter((p) => changedSet.has(p));
      if (hits.length === 0) {
        continue;
      }
      const wasPending = item.review?.state === "pending";
      item.review = {
        state: "pending",
        files: [...new Set(hits)],
        since: baseline,
        head,
        at: now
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
      actor: "sync",
      summary: `\u4EE3\u7801\u540C\u6B65\uFF1A\u65B0\u589E ${newlyMarked} \u9879\u5F85\u590D\u6838`,
      ops: 0
    });
    writeViewJson(view.jsonPath, data);
    exportViewHtml(view, data);
  }
  return { files: changedSet.size, newlyMarked, baseline, head, currentBranch, expectedBranch };
}
function advanceViewBaseline(viewId, { force = false } = {}, sessionId) {
  return applyUiOps(
    viewId,
    {
      ops: [{ op: "baseline", commit: getGitHead(), force }],
      reason: "\u63A8\u8FDB\u4EE3\u7801\u57FA\u7EBF\u5230\u6700\u65B0\u63D0\u4EA4"
    },
    sessionId
  );
}
function resolveSnapshotTemplatePath() {
  const baseDir = path2.dirname(fileURLToPath2(import.meta.url));
  const candidates = [
    path2.resolve(baseDir, "../assets/template/snapshot-app.html"),
    path2.resolve(baseDir, "../../assets/template/snapshot-app.html"),
    path2.resolve(baseDir, "../ui/dist/snapshot-app.html")
  ];
  return candidates.find((p) => fs2.existsSync(p)) || candidates[0];
}
var SNAPSHOT_PLACEHOLDER = "__PDV_SNAPSHOT_JSON__";
function escapeHtmlAttr(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function safeJsonForScript(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function exportViewHtml(view, dataArg) {
  const data = dataArg || readJsonSafe(view.jsonPath);
  const snapshotTemplatePath = resolveSnapshotTemplatePath();
  if (!fs2.existsSync(snapshotTemplatePath)) {
    throw new Error(`\u7F3A\u5C11\u65B0\u7248\u5FEB\u7167\u6A21\u677F\uFF0C\u8BF7\u5148\u6267\u884C\u6784\u5EFA\uFF08npm run build:agy\uFF09\uFF1A${snapshotTemplatePath}`);
  }
  const template = fs2.readFileSync(snapshotTemplatePath, "utf8");
  if (!template.includes(SNAPSHOT_PLACEHOLDER)) {
    throw new Error(`\u5FEB\u7167\u6A21\u677F\u7F3A\u5C11\u6570\u636E\u5360\u4F4D\u7B26\uFF1A${snapshotTemplatePath}`);
  }
  const derived = computeDerived(data);
  let prdDoc = null;
  try {
    const doc = readPrdContent(view.id);
    if (doc?.available) {
      prdDoc = doc;
    }
  } catch {
  }
  const title = data.meta?.title || view.title || "PRD \u7814\u53D1\u89C6\u56FE";
  const allowedBranches = parseAllowedBranches(data.meta);
  const snapshot = {
    schema: "prd-dev-view/snapshot@2",
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    project: {
      id: view.id,
      title,
      relPath: view.relPath || "",
      dataFile: path2.basename(view.jsonPath)
    },
    payload: {
      project: { id: view.id, title },
      data,
      derived,
      prdFile: prdDoc?.available ? prdDoc.file : data.meta?.prd?.file || null,
      prdMissing: Boolean(data.meta?.prd?.file && !prdDoc?.available),
      prdSource: null
    },
    codeStatus: data.meta?.baseline ? {
      configured: true,
      baseline: data.meta.baseline,
      changedFiles: 0,
      pendingReview: derived.counts?.review ?? 0,
      expectedBranch: allowedBranches.join(", "),
      allowedBranches,
      branchMismatch: false
    } : { configured: false },
    prdDoc: prdDoc?.available ? prdDoc : null
  };
  const fingerprint2 = crypto.createHash("sha256").update(JSON.stringify(data)).digest("hex").slice(0, 16);
  const headerLine = `<!-- prd-dev-view:generated format=v2 revision=${data.revision ?? 0} fingerprint=${fingerprint2} \u2014 \u7531 PRD \u7814\u53D1\u89C6\u56FE\u63D2\u4EF6\u751F\u6210\uFF0C\u8BF7\u52FF\u76F4\u63A5\u4FEE\u6539\uFF1B\u4FEE\u6539\u6570\u636E\u6587\u4EF6\u540E\u91CD\u65B0\u5BFC\u51FA -->`;
  const safeJson = safeJsonForScript(snapshot);
  const rendered = template.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtmlAttr(title)} - \u7814\u53D1\u89C6\u56FE</title>`).replace(SNAPSHOT_PLACEHOLDER, () => safeJson);
  const output = `${headerLine}
${rendered}`;
  fs2.writeFileSync(view.htmlPath, output, "utf8");
  return { htmlPath: view.htmlPath, file: toPosix(path2.relative(getWorkspaceRoot(), view.htmlPath)), revision: data.revision, fingerprint: fingerprint2 };
}
function validateEnumFields(collection, fields, id) {
  const rules = ENUM_RULES[collection];
  if (!rules) {
    return;
  }
  for (const [field, allowed] of Object.entries(rules)) {
    if (fields[field] !== void 0 && !allowed.includes(fields[field])) {
      throw new Error(`${collection}/${id} \u5B57\u6BB5 ${field} \u503C\u300C${fields[field]}\u300D\u4E0D\u5408\u6CD5\uFF0C\u5141\u8BB8\u503C\uFF1A${allowed.join(", ")}`);
    }
  }
}

// orca/worker/helpers.mjs
import crypto2 from "node:crypto";
import path3 from "node:path";
var toPosix2 = (p) => String(p || "").replace(/\\/g, "/");
var WRITE_TOOL_RE = /(?:^|[_.:/-])(write|edit|multiedit|multi_edit|replace|patch|create|save|notebookedit|notebook_edit|delete|remove|move|rename)(?:$|[_.:/-])/i;
var READ_ONLY_TOOL_RE = /^(read|read_file|view|view_file|grep|search|glob|find|list|ls|get|stat|inspect|cat|head|tail|prd_view_)/i;
function isWriteToolName(toolName) {
  const clean = String(toolName || "").trim();
  if (!clean) {
    return false;
  }
  const lower = clean.toLowerCase();
  if (lower.startsWith("mcp__") || lower.includes("prd_view_")) {
    return false;
  }
  if (READ_ONLY_TOOL_RE.test(lower)) {
    return false;
  }
  return WRITE_TOOL_RE.test(lower);
}
function extractToolTargetPath(input) {
  if (!input || typeof input !== "object") {
    return "";
  }
  const keys = [
    "file_path",
    "filePath",
    "path",
    "Path",
    "TargetFile",
    "target_file",
    "targetFile",
    "destination",
    "new_path",
    "notebook_path"
  ];
  for (const key of keys) {
    if (typeof input[key] === "string" && input[key].trim()) {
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
  return "";
}
function isProtectedPrdPath(targetPath) {
  const norm = toPosix2(targetPath).toLowerCase();
  if (!norm) {
    return false;
  }
  if (norm.endsWith(".prdview.json") || norm.endsWith("-\u7814\u53D1\u89C6\u56FE.html")) {
    return true;
  }
  if (norm.includes("/.dsh/prd-views/") || norm.startsWith(".dsh/prd-views/")) {
    if (norm.endsWith(".md") || norm.includes(".assets/")) {
      return true;
    }
  }
  return false;
}
var GUARD_DENY_REASON = "\u7981\u6B62\u76F4\u63A5\u7F16\u8F91 PRD \u7814\u53D1\u89C6\u56FE\u6570\u636E\u6587\u4EF6\uFF08.prdview.json\uFF09\u3001\u5BFC\u51FA HTML \u6216\u6258\u7BA1\u7684 PRD \u6587\u6863/\u56FE\u7247\u3002\u8BF7\u6539\u7528 prd_view_patch MCP \u5DE5\u5177\u5B89\u5168\u66F4\u65B0\uFF08\u81EA\u52A8\u6821\u9A8C\u4EE3\u7801\u8BC1\u636E\u884C\u53F7\u3001\u9012\u589E revision \u5E76\u91CD\u65B0\u5BFC\u51FA HTML\uFF09\u3002";
function evaluateToolBeforeGuard(event, guardEnabled = true) {
  if (!guardEnabled || !event || typeof event !== "object") {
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
function isLocalReadableWorkspace(ws) {
  if (!ws || typeof ws.path !== "string" || !ws.path.trim()) {
    return false;
  }
  const hostId = ws.hostId ?? null;
  if (hostId !== null && hostId !== "local") {
    return false;
  }
  const lower = ws.path.trim().toLowerCase();
  if (lower.startsWith("\\\\wsl.localhost\\") || lower.startsWith("\\\\wsl$\\") || lower.startsWith("//wsl.localhost/") || lower.startsWith("//wsl$/")) {
    return false;
  }
  return true;
}
function resolveEditorPathCandidates(rawPath, workspaceRoot) {
  const clean = String(rawPath || "").trim();
  if (!clean) {
    return [];
  }
  const root = workspaceRoot ? path3.resolve(workspaceRoot) : "";
  const abs = path3.isAbsolute(clean) ? path3.resolve(clean) : root ? path3.resolve(root, clean) : path3.resolve(clean);
  const list = [];
  if (root) {
    const rel = toPosix2(path3.relative(root, abs));
    if (rel && !rel.startsWith("..") && !path3.isAbsolute(rel)) {
      list.push(rel);
    }
  }
  const normClean = toPosix2(clean).replace(/^\.\//, "");
  if (normClean && !path3.isAbsolute(normClean) && !normClean.startsWith("..") && !list.includes(normClean)) {
    list.push(normClean);
  }
  const normAbs = toPosix2(abs);
  if (!list.includes(normAbs)) {
    list.push(normAbs);
  }
  return list;
}
function pickTargetTerminal(agents = [], terminals = []) {
  const validAgents = (Array.isArray(agents) ? agents : []).filter((a) => a && a.terminalId);
  const waiting = validAgents.find((a) => a.state === "waiting" || a.state === "done");
  if (waiting) {
    return { terminalId: waiting.terminalId, title: waiting.title || waiting.agent || "Agent", agent: waiting.agent || null };
  }
  const blocked = validAgents.find((a) => a.state === "blocked");
  if (blocked) {
    return { terminalId: blocked.terminalId, title: blocked.title || blocked.agent || "Agent", agent: blocked.agent || null };
  }
  if (validAgents[0]) {
    return { terminalId: validAgents[0].terminalId, title: validAgents[0].title || validAgents[0].agent || "Agent", agent: validAgents[0].agent || null };
  }
  const firstTerm = (Array.isArray(terminals) ? terminals : []).find((t) => t && t.id);
  if (firstTerm) {
    return { terminalId: firstTerm.id, title: firstTerm.title || "Terminal", agent: null };
  }
  return null;
}
function buildStatusBarPatch({ visible, viewTitle, revision, branch, counts }) {
  if (!visible || !counts) {
    return { id: "prd-summary", visible: false };
  }
  const needDev = Number(counts.featuresNeedDev || 0);
  const done = Number(counts.featuresDone || 0);
  const review = Number(counts.review || 0);
  const block = Number(counts.issuesBlockOpen || 0);
  const total = Number(counts.features || 0);
  const progressStr = needDev > 0 ? `${done}/${needDev}` : `${total}\u9879`;
  const parts = [`PRD ${progressStr}`];
  if (block > 0) {
    parts.push(`${block}\u963B\u585E`);
  } else if (review > 0) {
    parts.push(`${review}\u5F85\u590D\u6838`);
  }
  let tone = "neutral";
  if (block > 0) {
    tone = "danger";
  } else if (review > 0) {
    tone = "warning";
  } else if (needDev > 0 && done >= needDev) {
    tone = "success";
  }
  const tipParts = [
    `\u7814\u53D1\u89C6\u56FE\uFF1A${viewTitle || "\u672A\u547D\u540D"}\uFF08r${revision ?? 0}\uFF09`,
    needDev > 0 ? `\u5F00\u53D1\u8FDB\u5EA6\uFF1A${done}/${needDev}\uFF08\u603B\u529F\u80FD ${total}\uFF09` : `\u603B\u529F\u80FD\uFF1A${total}`
  ];
  if (block > 0) tipParts.push(`\u963B\u585E\u95EE\u9898\uFF1A${block}`);
  if (review > 0) tipParts.push(`\u5F85\u590D\u6838\uFF1A${review}`);
  if (branch) tipParts.push(`\u5206\u652F\uFF1A${branch}`);
  tipParts.push("\u70B9\u51FB\u540C\u6B65\u4EE3\u7801\u57FA\u7EBF");
  return {
    id: "prd-summary",
    text: parts.join(" \xB7 ").slice(0, 64),
    icon: "layers",
    tone,
    tooltip: tipParts.join(" | ").slice(0, 256),
    visible: true
  };
}
function matchDocumentToViews(docHint, candidates = []) {
  if (!docHint || !Array.isArray(candidates) || candidates.length === 0) {
    return null;
  }
  const hintTitle = String(docHint.title || "").trim();
  const hintUpdatedAt = String(docHint.updatedAt || "").trim();
  const hintRevision = Number.isFinite(Number(docHint.revision)) ? Number(docHint.revision) : null;
  const hintIds = Array.isArray(docHint.featureIds) ? docHint.featureIds.join(",") : "";
  let best = null;
  let bestScore = 0;
  for (const cand of candidates) {
    let score = 0;
    if (hintTitle && cand.title === hintTitle) score += 4;
    if (hintUpdatedAt && cand.updatedAt && cand.updatedAt === hintUpdatedAt) score += 5;
    if (hintRevision !== null && Number(cand.revision) === hintRevision) score += 2;
    if (hintIds && Array.isArray(cand.featureIds) && cand.featureIds.join(",") === hintIds) score += 4;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return bestScore >= 4 ? best : null;
}
var ChunkStore = class {
  constructor({ maxBytes = 720 * 1024, chunkChars = 22e4, ttlMs = 6e4, maxEntries = 8 } = {}) {
    this.maxBytes = maxBytes;
    this.chunkChars = chunkChars;
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.entries = /* @__PURE__ */ new Map();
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
    if (Buffer.byteLength(serialized, "utf8") <= this.maxBytes) {
      return JSON.parse(serialized);
    }
    this.prune();
    const chunks = [];
    for (let i = 0; i < serialized.length; i += this.chunkChars) {
      chunks.push(serialized.slice(i, i + this.chunkChars));
    }
    const id = crypto2.randomBytes(8).toString("hex");
    this.entries.set(id, { chunks, createdAt: Date.now() });
    return { __pdvChunked: true, id, total: chunks.length };
  }
  take(id, index) {
    this.prune();
    const entry = this.entries.get(id);
    if (!entry) {
      throw new Error("\u5206\u7247\u6570\u636E\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u5237\u65B0\u91CD\u8BD5\u3002");
    }
    const idx = Number(index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= entry.chunks.length) {
      throw new Error(`\u65E0\u6548\u7684\u5206\u7247\u7D22\u5F15\uFF1A${index}`);
    }
    const data = entry.chunks[idx];
    if (idx === entry.chunks.length - 1) {
      this.entries.delete(id);
    }
    return { data, index: idx, total: entry.chunks.length };
  }
};

// orca/worker/main.mjs
var UNIFIED_SESSION_ID = "active";
var activeCleanup = null;
async function activate(orca) {
  const disposables = [];
  const chunkStore = new ChunkStore();
  let focusedContext = null;
  let focusedWorkspace = null;
  let manualWorkspaceOverride = "";
  let latestFocusContext = "";
  let watcher = null;
  let watchedDir = "";
  let watchTimer = null;
  let statusTimer = null;
  let settingsCache = {
    guardAgentWrites: true,
    sendToAgentEnter: true,
    showStatusBar: true
  };
  const safeCall = async (method, params) => {
    try {
      if (typeof orca.host?.has === "function" && !orca.host.has(method)) {
        return null;
      }
      return await orca.host.call(method, params);
    } catch {
      return null;
    }
  };
  const refreshSettings = async () => {
    const res = await safeCall("settings.get", {});
    const s = res?.settings && typeof res.settings === "object" ? res.settings : {};
    settingsCache = {
      guardAgentWrites: s.guardAgentWrites !== false,
      sendToAgentEnter: s.sendToAgentEnter !== false,
      showStatusBar: s.showStatusBar !== false
    };
    return settingsCache;
  };
  const closeWatcher = () => {
    if (watchTimer) {
      clearTimeout(watchTimer);
      watchTimer = null;
    }
    if (watcher) {
      try {
        watcher.close();
      } catch {
      }
      watcher = null;
    }
    watchedDir = "";
  };
  const postPanelEvent = (eventName, payload) => {
    try {
      if (typeof orca.panels?.post === "function") {
        orca.panels.post(eventName, payload);
      }
    } catch {
    }
  };
  const getCurrentSessionId = () => focusedContext?.workspaceId ? `orca-ws:${focusedContext.workspaceId}` : UNIFIED_SESSION_ID;
  const updateStatusBarNow = async () => {
    if (!settingsCache.showStatusBar) {
      await safeCall("statusBar.update", { id: "prd-summary", visible: false });
      return;
    }
    try {
      const root = getWorkspaceRoot();
      if (!root || isPluginInternalDir(root)) {
        await safeCall("statusBar.update", { id: "prd-summary", visible: false });
        return;
      }
      const sid = getCurrentSessionId();
      const state = getBindingState(sid);
      if (!state?.project) {
        await safeCall("statusBar.update", { id: "prd-summary", visible: false });
        return;
      }
      const view = resolveView(state.project.id, sid);
      const data = readJsonSafe(view.jsonPath);
      const derived = computeDerived(data);
      const patch = buildStatusBarPatch({
        visible: true,
        viewTitle: data?.meta?.title || state.project.title,
        revision: data?.revision ?? 0,
        branch: state.currentBranch || data?.meta?.branch || "",
        counts: derived.counts
      });
      await safeCall("statusBar.update", patch);
    } catch {
      await safeCall("statusBar.update", { id: "prd-summary", visible: false });
    }
  };
  const scheduleRefresh = (reason, delayMs = 260) => {
    if (statusTimer) {
      clearTimeout(statusTimer);
    }
    statusTimer = setTimeout(() => {
      statusTimer = null;
      postPanelEvent("prd-view.updated", {
        reason,
        workspacePath: toPosix2(getWorkspaceRoot()),
        ts: Date.now()
      });
      void updateStatusBarNow();
    }, delayMs);
    statusTimer.unref?.();
  };
  const ensureWatcher = (workspaceRoot) => {
    const root = workspaceRoot ? path4.resolve(workspaceRoot) : "";
    const resolvedViewsDir = getViewsDir();
    const targetDir = resolvedViewsDir && fs3.existsSync(resolvedViewsDir) ? resolvedViewsDir : root && fs3.existsSync(path4.join(root, ".dsh")) ? path4.join(root, ".dsh") : "";
    if (!targetDir) {
      closeWatcher();
      return;
    }
    if (watchedDir && watchedDir.toLowerCase() === targetDir.toLowerCase() && watcher) {
      return;
    }
    closeWatcher();
    try {
      watcher = fs3.watch(targetDir, { recursive: true }, (_eventType, filename) => {
        const name = String(filename || "").toLowerCase();
        if (name.endsWith(".tmp") || name.includes(".session-bindings.json")) {
          return;
        }
        if (watchTimer) {
          clearTimeout(watchTimer);
        }
        watchTimer = setTimeout(() => {
          watchTimer = null;
          scheduleRefresh("fs-watch", 80);
        }, 220);
        watchTimer.unref?.();
      });
      watcher.on("error", () => {
        closeWatcher();
      });
      watcher.unref?.();
      watchedDir = targetDir;
    } catch {
      try {
        watcher = fs3.watch(targetDir, () => {
          if (watchTimer) clearTimeout(watchTimer);
          watchTimer = setTimeout(() => {
            watchTimer = null;
            scheduleRefresh("fs-watch", 80);
          }, 300);
          watchTimer.unref?.();
        });
        watcher.on("error", () => closeWatcher());
        watcher.unref?.();
        watchedDir = targetDir;
      } catch {
        closeWatcher();
      }
    }
  };
  const syncFocusedWorkspace = async (contextOverride, { clearManual = false } = {}) => {
    const ctx = contextOverride !== void 0 ? contextOverride : await safeCall("workspace.readContext", {});
    const prevWorkspaceId = focusedContext?.workspaceId || "";
    focusedContext = ctx || null;
    if (clearManual || ctx?.workspaceId && ctx.workspaceId !== prevWorkspaceId) {
      manualWorkspaceOverride = "";
    }
    let matched = null;
    if (ctx?.workspaceId) {
      const listRes = await safeCall("workspace.list", {});
      const list = Array.isArray(listRes?.workspaces) ? listRes.workspaces : [];
      matched = list.find((w) => w.id === ctx.workspaceId) || null;
    }
    focusedWorkspace = matched;
    if (!manualWorkspaceOverride && isLocalReadableWorkspace(matched) && fs3.existsSync(matched.path)) {
      try {
        const current = getWorkspaceRoot();
        if (path4.resolve(current).toLowerCase() !== path4.resolve(matched.path).toLowerCase()) {
          setActiveWorkspace(matched.path);
        }
        ensureWatcher(matched.path);
      } catch {
      }
    } else if (manualWorkspaceOverride && fs3.existsSync(manualWorkspaceOverride)) {
      ensureWatcher(manualWorkspaceOverride);
    }
    try {
      const wsState = getBindingState(getCurrentSessionId());
      if (wsState?.project?.id && (wsState.source === "session" || wsState.source === "branch")) {
        syncActiveBinding(wsState.project.id);
      }
    } catch {
    }
    await updateStatusBarNow();
    return { context: focusedContext, workspace: focusedWorkspace };
  };
  const dispatchRpc = async (endpoint, payload = {}) => {
    const sid = getCurrentSessionId();
    switch (endpoint) {
      case "binding": {
        await syncFocusedWorkspace(void 0);
        const state = getBindingState(sid);
        return {
          ...state,
          orcaWorkspaceId: focusedContext?.workspaceId || null,
          orcaWorkspaceName: focusedContext?.displayName || focusedWorkspace?.name || "",
          orcaHostId: focusedWorkspace?.hostId ?? "local"
        };
      }
      case "setWorkspace": {
        const abs = setActiveWorkspace(payload.workspace);
        manualWorkspaceOverride = abs;
        ensureWatcher(abs);
        await updateStatusBarNow();
        return getBindingState(sid);
      }
      case "bind": {
        const res = bindSession(sid, payload.project);
        await updateStatusBarNow();
        return res;
      }
      case "projects":
        return discoverViews();
      case "load":
        return loadViewPayload(payload.project, sid);
      case "prdContent":
        return readPrdContent(payload.project, sid);
      case "status": {
        const view = resolveView(payload.project, sid);
        const data = readJsonSafe(view.jsonPath);
        return { revision: data.revision, updatedAt: data.updatedAt };
      }
      case "apply": {
        const res = applyUiOps(payload.project, payload, sid);
        scheduleRefresh("ui-apply", 120);
        return res;
      }
      case "codeStatus":
        return getCodeStatus(payload.project, sid);
      case "sync": {
        const res = syncViewWithCode(payload.project, { force: payload.force === true }, sid);
        scheduleRefresh("sync", 120);
        return res;
      }
      case "advanceBaseline": {
        const res = advanceViewBaseline(payload.project, { force: payload.force === true }, sid);
        scheduleRefresh("advance-baseline", 120);
        return res;
      }
      case "export": {
        const view = resolveView(payload.project, sid);
        return exportViewHtml(view);
      }
      case "inspectPrd":
        return inspectPrdFile(payload.path);
      case "listPrdCandidates":
        return listPrdCandidates(payload.limit);
      case "setPrd": {
        const res = setViewPrd(payload.project, payload.path || void 0, sid);
        scheduleRefresh("set-prd", 120);
        return res;
      }
      case "lint":
        return lintView(payload.project, sid);
      case "createTask": {
        const res = await createViewTask({ ...payload, sessionId: sid });
        ensureWatcher(getWorkspaceRoot());
        scheduleRefresh("create-task", 120);
        return res;
      }
      case "creationTasks":
        return listCreateTasks(sid);
      case "retryCreation":
        return listCreateTasks(sid).find((t) => t.id === payload.id) || null;
      case "setContext":
        latestFocusContext = String(payload.text || "");
        return { ok: true };
      case "getContext":
        return { text: latestFocusContext };
      case "getGeneration":
        return getGenerationState(payload.project, sid);
      case "orcaInfo": {
        const settings = await refreshSettings();
        const ctx = focusedContext || await safeCall("workspace.readContext", {});
        const agentsRes = ctx?.workspaceId ? await safeCall("agents.list", { workspaceId: ctx.workspaceId }) : await safeCall("agents.list", {});
        return {
          workspaceId: ctx?.workspaceId || null,
          displayName: ctx?.displayName || focusedWorkspace?.name || "",
          branch: ctx?.branch || "",
          workspacePath: toPosix2(getWorkspaceRoot()),
          hostId: focusedWorkspace?.hostId ?? "local",
          agents: Array.isArray(agentsRes?.agents) ? agentsRes.agents : [],
          terminals: Array.isArray(ctx?.terminals) ? ctx.terminals : [],
          settings
        };
      }
      case "openFile": {
        const ctx = focusedContext || await safeCall("workspace.readContext", {});
        const workspaceId = ctx?.workspaceId;
        if (!workspaceId) {
          return { opened: false, reason: "no_workspace" };
        }
        const root = getWorkspaceRoot();
        const candidates = resolveEditorPathCandidates(payload.path, root);
        for (const filePath of candidates) {
          try {
            const res = await orca.host.call("editor.open", { workspaceId, path: filePath });
            if (res?.opened) {
              return { opened: true, path: filePath, lineRange: payload.lineRange || "" };
            }
          } catch {
          }
        }
        return { opened: false, reason: "open_failed" };
      }
      case "sendToAgent": {
        const text2 = String(payload.text || "").trim();
        if (!text2) {
          return { ok: false, reason: "empty" };
        }
        const settings = await refreshSettings();
        const ctx = focusedContext || await safeCall("workspace.readContext", {});
        const agentsRes = ctx?.workspaceId ? await safeCall("agents.list", { workspaceId: ctx.workspaceId }) : await safeCall("agents.list", {});
        const target = pickTargetTerminal(agentsRes?.agents, ctx?.terminals);
        if (!target?.terminalId) {
          return { ok: false, reason: "no_terminal" };
        }
        const enter = typeof payload.enter === "boolean" ? payload.enter : settings.sendToAgentEnter;
        const res = await orca.host.call("terminal.sendText", {
          terminalId: target.terminalId,
          text: text2,
          enter
        });
        return {
          ok: Boolean(res?.accepted),
          terminalId: target.terminalId,
          title: target.title,
          agent: target.agent,
          enter
        };
      }
      case "matchDocument": {
        await syncFocusedWorkspace(void 0);
        const buildCandidates = () => discoverViews().map((v) => {
          let featureIds = [];
          try {
            const raw = readJsonSafe(v.jsonPath);
            featureIds = Array.isArray(raw?.features) ? raw.features.map((f) => f.id) : [];
          } catch {
          }
          return {
            id: v.id,
            title: v.title,
            revision: v.revision,
            updatedAt: v.updatedAt,
            featureIds,
            workspacePath: toPosix2(getWorkspaceRoot())
          };
        });
        let hit = matchDocumentToViews(payload, buildCandidates());
        if (hit) {
          return { matched: true, viewId: hit.id, workspacePath: hit.workspacePath };
        }
        const listRes = await safeCall("workspace.list", {});
        const list = Array.isArray(listRes?.workspaces) ? listRes.workspaces : [];
        const prevRoot = getWorkspaceRoot();
        for (const ws of list) {
          if (!isLocalReadableWorkspace(ws) || !fs3.existsSync(path4.join(ws.path, ".dsh", "prd-views"))) {
            continue;
          }
          if (path4.resolve(ws.path).toLowerCase() === path4.resolve(prevRoot).toLowerCase()) {
            continue;
          }
          try {
            setActiveWorkspace(ws.path);
            hit = matchDocumentToViews(payload, buildCandidates());
            if (hit) {
              manualWorkspaceOverride = path4.resolve(ws.path);
              ensureWatcher(ws.path);
              return { matched: true, viewId: hit.id, workspacePath: hit.workspacePath };
            }
          } catch {
          }
        }
        if (prevRoot && fs3.existsSync(prevRoot)) {
          try {
            setActiveWorkspace(prevRoot);
          } catch {
          }
        }
        return { matched: false };
      }
      default:
        throw new Error(`\u5F53\u524D Orca \u63D2\u4EF6\u7248\u672C\u6682\u4E0D\u652F\u6301\u7AEF\u70B9\uFF1A${endpoint}`);
    }
  };
  orca.panels.handle("prd-view.rpc", async (input) => {
    const endpoint = String(input?.endpoint || "");
    const payload = input?.payload && typeof input.payload === "object" ? input.payload : {};
    try {
      const value = await dispatchRpc(endpoint, payload);
      return chunkStore.pack({ ok: true, value });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: { message } };
    }
  });
  orca.panels.handle("prd-view.chunk", async (input) => {
    return chunkStore.take(String(input?.id || ""), input?.index);
  });
  if (typeof orca.events?.on === "function") {
    disposables.push(
      orca.events.on("workspace.changed", async (payload) => {
        await refreshSettings();
        await syncFocusedWorkspace(payload?.context ?? null, { clearManual: true });
        postPanelEvent("prd-view.workspace-changed", {
          workspaceId: payload?.context?.workspaceId || null,
          branch: payload?.context?.branch || "",
          workspacePath: toPosix2(getWorkspaceRoot()),
          ts: Date.now()
        });
      })
    );
    disposables.push(
      orca.events.on("agent.status.changed", (payload) => {
        if (payload?.state === "done" || payload?.state === "waiting") {
          scheduleRefresh("agent-status", 350);
        }
      })
    );
  }
  if (typeof orca.hooks?.on === "function") {
    disposables.push(
      orca.hooks.on("agent.tool.before", (event, next) => {
        const decision = evaluateToolBeforeGuard(event, settingsCache.guardAgentWrites);
        if (decision) {
          orca.log?.(`[guard] \u5DF2\u62E6\u622A ${event.agent || "agent"} \u7684 ${event.tool} \u76F4\u63A5\u5199\u5165\u53D7\u4FDD\u62A4\u7814\u53D1\u89C6\u56FE\u6587\u4EF6`);
          return decision;
        }
        return next(event);
      })
    );
    disposables.push(
      orca.hooks.on("agent.tool.after", (event) => {
        const tool = String(event?.tool || "").toLowerCase();
        if (tool.includes("prd_view_") || tool.includes("write") || tool.includes("edit")) {
          scheduleRefresh("agent-tool-after", 300);
        }
      })
    );
  }
  if (typeof orca.commands?.register === "function") {
    disposables.push(
      orca.commands.register("prd-dev-view.sync", async () => {
        await syncFocusedWorkspace(void 0);
        const sid = getCurrentSessionId();
        const state = getBindingState(sid);
        if (!state?.project) {
          return "\u5F53\u524D\u5DE5\u4F5C\u533A\u6682\u65E0\u5DF2\u7ED1\u5B9A\u7684 PRD \u7814\u53D1\u89C6\u56FE\u3002";
        }
        const res = syncViewWithCode(state.project.id, { force: false }, sid);
        scheduleRefresh("command-sync", 80);
        const summary = res?.note ? `\u5DF2\u4E3A\u300C${state.project.title}\u300D\u521D\u59CB\u5316\u4EE3\u7801\u57FA\u7EBF\u3002` : `\u5DF2\u540C\u6B65\u300C${state.project.title}\u300D\uFF1A\u68C0\u6D4B\u5230 ${res?.files ?? 0} \u4E2A\u6539\u52A8\u6587\u4EF6\uFF0C\u65B0\u589E ${res?.newlyMarked ?? 0} \u6761\u5F85\u590D\u6838\u3002`;
        await safeCall("notifications.show", { title: "PRD \u7814\u53D1\u89C6\u56FE\u540C\u6B65\u5B8C\u6210", body: summary });
        return summary;
      })
    );
    disposables.push(
      orca.commands.register("prd-dev-view.export", async () => {
        await syncFocusedWorkspace(void 0);
        const view = resolveView(void 0, getCurrentSessionId());
        const res = exportViewHtml(view);
        const msg = `\u5DF2\u5BFC\u51FA\u79BB\u7EBF HTML\uFF1A${res.file}\uFF08r${res.revision}\uFF09`;
        await safeCall("notifications.show", { title: "PRD \u7814\u53D1\u89C6\u56FE\u5BFC\u51FA\u5B8C\u6210", body: msg });
        return msg;
      })
    );
    disposables.push(
      orca.commands.register("prd-dev-view.lint", async () => {
        await syncFocusedWorkspace(void 0);
        const sid = getCurrentSessionId();
        const view = resolveView(void 0, sid);
        const res = lintView(view.id, sid);
        const msg = `\u6821\u9A8C\u300C${view.title}\u300D\uFF1A\u9519\u8BEF ${res.errors.length}\uFF0C\u8B66\u544A ${res.warnings.length}\uFF0C\u5361\u7247\u7F3A\u5931 ${res.cardProblemCount}\u3002`;
        await safeCall("notifications.show", { title: "PRD \u7814\u53D1\u89C6\u56FE\u6821\u9A8C\u5B8C\u6210", body: msg });
        return msg;
      })
    );
    disposables.push(
      orca.commands.register("prd-dev-view.refresh", async () => {
        await refreshSettings();
        await syncFocusedWorkspace(void 0, { clearManual: true });
        scheduleRefresh("command-refresh", 50);
        const state = getBindingState(getCurrentSessionId());
        return state?.project ? `\u5DF2\u5237\u65B0\u5DE5\u4F5C\u533A\u300C${state.root}\u300D\uFF0C\u5F53\u524D\u7ED1\u5B9A\u89C6\u56FE\uFF1A${state.project.title}\uFF08r${state.project.revision}\uFF09` : `\u5DF2\u5237\u65B0\u5DE5\u4F5C\u533A\u300C${state?.root || ""}\u300D\uFF08\u6682\u672A\u68C0\u6D4B\u5230 .dsh/prd-views/ \u89C6\u56FE\uFF09`;
      })
    );
  }
  await refreshSettings();
  await syncFocusedWorkspace(void 0);
  orca.log?.(`PRD \u7814\u53D1\u89C6\u56FE Worker \u5DF2\u5C31\u7EEA\uFF0C\u5F53\u524D\u5DE5\u4F5C\u533A\uFF1A${toPosix2(getWorkspaceRoot())}`);
  activeCleanup = () => {
    closeWatcher();
    if (statusTimer) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }
    for (const d of disposables) {
      try {
        d?.dispose?.();
      } catch {
      }
    }
    disposables.length = 0;
  };
}
async function deactivate() {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}
export {
  deactivate,
  activate as default
};
