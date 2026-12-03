// src/read/explain-zq.js —— 解释检索器（朱鹊桥 + 渊海子平）
//
// 分工（用户定死的架构）：
//   · 逻辑层 = 问真口径：四柱 / 大运 / 十神 / 格局 / 神煞（本模块不重算，只读）
//   · 解释层 = 朱鹊桥 + 穷通宝鉴：解释「为什么这样断、喜什么忌什么」，每条带出处
//
// 本模块职责：给定已排好的盘（含格局 + 旺弱），从 923 条判据里挑出适用的解释条目。
//
// 来源：data/rules/09-朱鹊桥-解释判据.json（古籍录入工程产出，923 条，三道门全过）
// 条目带 match.tags（自动打标），本模块按命盘实际条件过滤。
//
// 铁律：
//   · 纯函数；不重算排盘；不打印、不写文件、不读时间、不用随机
//   · 每条解释走 prov()，缺 rule/source 不进输出
//   · 命盘不满足某条前提时**不输出**该条（宁少不错）
//   · 遇书内/跨书冲突，并列输出，不做折衷

import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';

const ZI_DANG = new Set(['比肩', '劫财', '正印', '偏印']);
const GROUP = { 印: ['正印', '偏印'], 財: ['正财', '偏财'], 官殺: ['正官', '七杀'], 食傷: ['食神', '伤官'], 比劫: ['比肩', '劫财'] };

let _db = null;
function db() {
  if (_db) return _db;
  const raw = readJson('rules/09-朱鹊桥-解释判据.json');
  _db = Array.isArray(raw.records) ? raw.records : [];
  return _db;
}

/** 从命盘提取可匹配的事实 */
export function chartFacts(chart, strength) {
  const p = (chart && chart.pillars) || [];
  if (p.length < 4) return null;
  const gan = p.map((x) => x.gan);
  const zhi = p.map((x) => x.zhi);
  const touGan = new Set(p.map((x) => x.ss).filter(Boolean)); // 天干十神（含元男/元女，不参与）
  const cang = new Set();
  for (const x of p) for (const s of x.cgss || []) cang.add(s);
  const has = (t) => touGan.has(t) || cang.has(t);

  const present = {};
  for (const [g, list] of Object.entries(GROUP)) present[g] = list.some(has);
  // 透/藏分别记录（朱鹊桥常以「透干」为条件）
  const tou = {};
  for (const [g, list] of Object.entries(GROUP)) tou[g] = list.some((t) => touGan.has(t));

  const geju = chart.reading && chart.reading.geju ? chart.reading.geju.name || null : null;
  const verdict = strength && strength.ok ? String(strength.verdict) : null;

  return {
    dayGan: gan[2], monthZhi: zhi[1],
    tou, present, cang: [...cang], geju, verdict,
    strength,
  };
}

/** 单条记录是否适用于本盘 */
function applies(rec, facts) {
  const tags = (rec.match && rec.match.tags) || [];
  // 定义 / 表格 / 流程类：一律归「参考条目」，不参与条件判断
  if (tags.some((t) => t.startsWith('reference:'))) return { ok: true, why: 'reference', reference: true };
  // 无标签：同样按参考层处理
  if (!tags.length) {
    const refKind = ['definition', 'table', 'procedure'].includes(rec.kind);
    return refKind ? { ok: true, why: 'reference', reference: true } : { ok: false, why: 'no-tag' };
  }
  // 多分支规则（同一条里同时讲身旺与身弱、或有/无印）未拆分前不参与条件检索：
  // 它无法被单一命盘状态精确命中，强行匹配会给出方向相反的结论。
  // ① 真·多分支（散文里同时讲身旺与身弱、无分支结构）→ 未拆分前不用，避免给出相反结论
  if (tags.some((t) => t.startsWith('multibranch:') || t.startsWith('unsplittable:'))) {
    return { ok: false, why: 'multibranch-needs-split' };
  }
  // ② 自带分支（if 身旺→…／if 身弱→…）→ 规则本身完整，可直接命中
  const hasBranch = tags.some((t) => t.startsWith('branch:'));
  for (const t of tags) {
    const [g, v] = t.split(':');
    if (g === '旺弱') {
      if (!facts.verdict) return { ok: false, why: 'no-strength' };
      if (!facts.verdict.startsWith(v)) return { ok: false, why: `旺弱不符(${facts.verdict}≠${v})` };
    } else if (g === '日主') {
      if (facts.dayGan !== v) return { ok: false, why: '日主不符' };
    } else if (g === '月支') {
      if (facts.monthZhi !== v) return { ok: false, why: '月支不符' };
    } else if (g === '印' || g === '財' || g === '官殺' || g === '食傷' || g === '比劫') {
      const want = v.startsWith('有');
      const got = facts.present[g];
      if (want !== got) return { ok: false, why: `${g}${v}不符` };
    } else if (g === '格') {
      const name = facts.geju || '';
      if (!name.includes(v)) return { ok: false, why: `格局不符(${name}≠${v})` };
    }
  }
  return { ok: true, why: '' };
}

/**
 * 检索适用于本盘的解释条目。
 * @param {object} chart cast() 产出（须含 reading.geju；建议同时传 caliber:'zhuqiao' 以得到 reading.strength）
 * @param {object} [opts] { topics?: string[], limit?: number }
 * 返回：items = 可判断条目（带条件命中）；references = 定义/表格/流程类参考条目（不参与判断）
 */
export function explainZQ(chart, opts = {}) {
  const strength = chart && chart.reading ? chart.reading.strength : null;
  const facts = chartFacts(chart, strength);
  if (!facts) return { ok: false, facts: null, items: [], warnings: ['缺四柱，无法检索解释'] };

  const topics = opts.topics ? new Set(opts.topics) : null;
  const limit = opts.limit || 40;
  const items = [];
  const refs = [];
  for (const rec of db()) {
    if (topics && !topics.has(rec.topic)) continue;
    const a = applies(rec, facts);
    if (!a.ok) continue;
    if (a.reference) { refs.push({ key: rec.key, title: rec.title, kind: rec.kind, topic: rec.topic, book: rec.book, book_page: rec.book_page }); continue; }
    const specificity = (rec.match.tags || []).length;
    const body = Array.isArray(rec.logic) ? rec.logic.join('\n') : String(rec.logic || '');
    const p = prov(body, {
      rule: rec.key,
      source: `${rec.book}·${(rec.systems || [])[0] || ''}`,
      basis: `书P.${rec.book_page}（PDF ${rec.pdf_page}）；命盘事实：日主${facts.dayGan}·月支${facts.monthZhi}` +
        (facts.verdict ? `·旺弱${facts.verdict}` : '') + (facts.geju ? `·格局${facts.geju}` : ''),
    });
    items.push({
      key: rec.key, title: rec.title, topic: rec.topic, kind: rec.kind,
      text: p.value, prov: p,
      quote: rec.quote || '', book: rec.book, book_page: rec.book_page, pdf_page: rec.pdf_page,
      confidence: rec.confidence, specificity,
      exceptions: rec.exceptions || [], conflicts: rec.conflicts || [],
      corroborates: rec.corroborates || [], derivation: rec.derivation || null,
    });
  }
  // 排序：先看置信（page_verified 优先），再看特异性
  const CONF = { page_verified: 2, page_ocr_reviewed: 1 };
  items.sort((a, b) => (CONF[b.confidence] || 0) - (CONF[a.confidence] || 0) || b.specificity - a.specificity);
  const out = items.slice(0, limit);
  const warnings = [];
  const mb = db().filter((r) => ((r.match && r.match.tags) || []).some((t) => t.startsWith('multibranch:') || t.startsWith('unsplittable:'))).length;
  if (mb) warnings.push(`另有 ${mb} 条属「多分支规则」（同条兼述身旺/身弱或有无印财），未拆分前不参与检索——需先拆条才能用`);
  if (!facts.verdict) warnings.push('未计算旺弱：请以 caliber:\'zhuqiao\' 调用 cast()，否则旺弱类解释无法匹配');
  if (items.length > limit) warnings.push(`匹配 ${items.length} 条，已截断至 ${limit} 条`);
  return { ok: true, facts, matched: items.length, items: out,
           allItems: items,                      // 未截断的完整命中集，供分领域取用
           references: refs.slice(0, 50), reference_total: refs.length, warnings };
}

export default explainZQ;
