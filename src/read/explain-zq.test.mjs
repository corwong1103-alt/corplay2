// src/read/explain-zq.test.mjs —— 解释检索器自测（node src/read/explain-zq.test.mjs）
//
// 架构约定（用户定）：
//   逻辑层 = 问真口径（排盘/格局不重算）；解释层 = 朱鹊桥 + 穷通宝鉴（带出处）
//
// 本测试验证：① 能检索到带出处的解释 ② 身弱盘不混入身旺条目
// ③ 多分支规则不参与检索 ④ 无旺弱时给出警告而非乱猜 ⑤ 缺柱容错
import { cast } from '../index.js';
import { explainZQ, chartFacts } from './explain-zq.js';
import { assert, eq, done } from '../util/assert.js';

const base = {
  mode: 'solar', solar: '1986-06-20 06:00', lunar: null, pillars: null,
  sex: 'male', lng: 113.26, tzOffsetMin: 480, truesolar: true, lateZi: false,
  jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026,
};

// ── 1. 基础：四柱与格局沿用问真口径，旺弱由朱鹊桥补 ──────────────────
const c = cast({ ...base, caliber: 'zhuqiao' });
eq(c.pillars.map((p) => p.gz).join('/'), '丙寅/甲午/乙未/己卯', '四柱（问真口径）');
assert(c.reading.geju && c.reading.geju.name, '格局由问真口径算出');
assert(c.reading.strength && c.reading.strength.ok, '旺弱由朱鹊桥模块补上');

// ── 2. 命盘事实提取 ────────────────────────────────────────────────
const facts = chartFacts(c, c.reading.strength);
eq(facts.dayGan, '乙', '命盘事实：日主');
eq(facts.monthZhi, '午', '命盘事实：月支');
eq(facts.geju, c.reading.geju.name, '命盘事实：格局取自问真口径');
assert(String(facts.verdict).startsWith('身弱'), '命盘事实：旺弱取自朱鹊桥');

// ── 3. 检索：必须带出处 ────────────────────────────────────────────
const r = explainZQ(c);
assert(r.ok, '检索成功');
assert(r.matched > 0, '有匹配条目');
assert(r.items.length > 0, '输出非空');
for (const it of r.items) {
  assert(it.prov && it.prov.rule && it.prov.source && it.prov.basis, `条目 ${it.key} 带 rule/source/basis`);
  assert(it.book_page != null, `条目 ${it.key} 带书页`);
  assert(it.book && it.book.length > 0, `条目 ${it.key} 带书名`);
}

// ── 4. 方向正确性：身弱盘不得混入「身旺」专属条目 ──────────────────
// 允许「自带分支」的规则（标题虽以"身旺"起头，但 logic 里 if 身旺→… / if 身弱→… 两态都覆盖）
const isBranchRule = (it) => {
  const t = (it.text || '');
  return /if\s*身旺/.test(t) && /if\s*身弱/.test(t);
};
const wrongDir = r.items.filter((it) => /^身旺/.test(it.title) && !isBranchRule(it));
eq(wrongDir.length, 0, '身弱盘未混入「仅适用身旺」的条目（自带分支者除外）');

// ── 5. 多分支规则：要么被排除，要么已清零；两者都不许静默 ─────────
// 2026-11-11：19 条 unsplittable 经回原页核对后全部恢复（0 条硬拆），
// 因此现在应无此类告警。若将来重新引入，必须恢复告警。
const mbWarn = r.warnings.some((w) => w.includes('多分支'));
import('node:fs').then(()=>{});  // noop，保持 ESM 结构
const _raw = JSON.parse((await import('node:fs')).readFileSync(new URL('../../data/rules/09-朱鹊桥-解释判据.json', import.meta.url), 'utf8'));
const mbInData = _raw.records.some((x) => ((x.match && x.match.tags) || []).some((t) => t.startsWith('multibranch:') || t.startsWith('unsplittable:')));
eq(mbWarn, mbInData, '有多分支数据就必须告警，没有就不该告警');

// ── 6. 未传 caliber 时不该有旺弱，且给出警告而非乱猜 ────────────────
const noCal = cast(base);
const r2 = explainZQ(noCal);
assert(r2.warnings.some((w) => w.includes('旺弱')), '无旺弱时给出警告');
const wrong2 = r2.items.filter((it) => /^身[旺弱]/.test(it.title) && !isBranchRule(it));
eq(wrong2.length, 0, '无旺弱时不检索「仅适用单一旺弱态」的条目（自带分支者除外）');

// ── 7. 缺柱容错 ────────────────────────────────────────────────────
const bad = explainZQ({ pillars: [] });
eq(bad.ok, false, '缺四柱：返回 ok=false 不抛错');

// ── 8. 确定性：同一输入两次调用结果一致 ────────────────────────────
const a1 = explainZQ(c).items.map((x) => x.key).join(',');
const a2 = explainZQ(c).items.map((x) => x.key).join(',');
eq(a1, a2, '确定性：两次调用结果一致');

done('explain-zq');
