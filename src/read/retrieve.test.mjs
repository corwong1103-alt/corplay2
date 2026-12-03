// src/read/retrieve.test.mjs —— 逐步检索自测（node src/read/retrieve.test.mjs）
//
// 覆盖自审 P0-2 的修正：覆盖记录必须基于**完整匹配集**，与截断分离。
import { cast } from '../index.js';
import { retrieveAll, factsOf, pickLines, DOMAINS } from './retrieve.js';
import { readJson } from '../util/data.js';
import { assert, eq, done } from '../util/assert.js';

const base = {
  mode: 'solar', solar: '1993-05-12 02:00', lunar: null, pillars: null,
  sex: 'male', lng: 120, tzOffsetMin: 480, truesolar: false, lateZi: false,
  jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026, caliber: 'zhuqiao',
};
const c = cast(base);
const r = retrieveAll(c, c.reading.strength, c.reading.fortune);

// ── 1. 基本结构 ──────────────────────────────────────────────────
assert(r.ok, '检索成功');
assert(r.natal.candidates.length > 0, '本命有候选');
assert(r.dayun.length === 12, '大运 12 步');
assert(r.liunian.length === 10, '流年 10 年');

// ── 2. 覆盖记录基于完整匹配集（P0-2 回归）─────────────────────────
assert(r.natal.matched >= r.natal.selected, `匹配数(${r.natal.matched}) 必须 ≥ 入选数(${r.natal.selected})`);
eq(r.natal.truncated, r.natal.matched > r.natal.selected, 'truncated 标记与数值一致');
// 覆盖统计必须基于完整匹配集：各领域计数一律 ≤ 匹配总数
// （旺衰/用神/排盘等技术类判据不归任何生活领域，故总和会小于匹配数，这是正常的）
const covSum = r.natal.coverage.covered.reduce((s, x) => s + x.n, 0);
assert(covSum <= r.natal.matched, `已覆盖计数总和(${covSum}) 不可能超过匹配数(${r.natal.matched})`);
assert(covSum > 0, '至少有一个领域有依据');
// 关键回归：若覆盖是基于截断后列表算的，各领域计数会远小于完整匹配
const maxDomain = Math.max(...r.natal.coverage.covered.map((x) => x.n));
assert(maxDomain >= 30, `最大领域计数(${maxDomain}) 应达数十条量级，否则说明仍在按截断后列表统计`);
assert(r.natal.allKeys.length === r.natal.matched, 'allKeys 数量等于完整匹配数');

// ── 3. 去重 ──────────────────────────────────────────────────────
const keys = r.natal.candidates.map((x) => x.key);
eq(new Set(keys).size, keys.length, '本命候选无重复 key');

// ── 4. 每步大运各自检索，候选互不相同 ────────────────────────────
const sig = (d) => d.candidates.map((x) => x.key).slice(0, 5).join(',');
assert(sig(r.dayun[0]) !== sig(r.dayun[3]), '不同大运步骤的候选集合不同（按十神相关性打分）');

// ── 5. 核心事实 ──────────────────────────────────────────────────
const f = factsOf(c, c.reading.strength);
eq(f.dayGan, '癸', '日主');
eq(f.state, '身弱', '旺弱');
assert(f.cnt.印卩 > 0, '本盘有印');

// ── 6. 确定性 ────────────────────────────────────────────────────
const r2 = retrieveAll(c, c.reading.strength, c.reading.fortune);
eq(r.natal.candidates.map((x) => x.key).join(','), r2.natal.candidates.map((x) => x.key).join(','), '两次检索结果一致');

// ── 7. 缺柱容错 ──────────────────────────────────────────────────
eq(retrieveAll({ pillars: [] }).ok, false, '缺四柱返回 ok=false 不抛错');

// ── 8. 领域清单完整 ──────────────────────────────────────────────
eq(DOMAINS.length, 8, '八个解读领域');
for (const d of DOMAINS) {
  const inCovered = r.natal.coverage.covered.some((x) => x.domain === d);
  const inMissing = r.natal.coverage.missing.includes(d);
  assert(inCovered || inMissing, `领域「${d}」必须落在 covered 或 missing 之一`);
}

// ── 9. HB-06：每判据最多 lineCap 行（默认 2），被截掉的行数必须披露 ──
const allCands = [...r.natal.candidates, ...r.dayun.flatMap((d) => d.candidates),
  ...r.liunian.flatMap((d) => d.candidates)];
assert(allCands.every((x) => Number.isInteger(x.hiddenLines) && x.hiddenLines >= 0),
  'HB-06：每个候选都带 hiddenLines>=0');
assert(r.natal.candidates.every((x) => x.says.length <= 2), 'HB-06：默认 lineCap=2');
const hiddenOne = r.natal.candidates.find((x) => x.hiddenLines > 0);
assert(!!hiddenOne, 'HB-06：默认包里应至少有一条被 lineCap 截断的判据');
const rCap = retrieveAll(c, c.reading.strength, c.reading.fortune, { lineCap: 5 });
const capOne = rCap.natal.candidates.find((x) => x.key === hiddenOne.key);
assert(!!capOne, `HB-06：lineCap=5 时应仍检索到 ${hiddenOne.key}`);
assert(capOne.says.length > hiddenOne.says.length, 'HB-06：放大 lineCap 后展示行数应增加');
eq(capOne.says.length + capOne.hiddenLines, hiddenOne.says.length + hiddenOne.hiddenLines,
  'HB-06：says.length + hiddenLines = 过滤后适用行数，与 lineCap 无关');

// ── 10. HB-07：age 按 scope 注入；pickLines 按 age 决定是否保留「小兒」行 ──
eq(r.natal.step.age, null, 'HB-07：本命 age=null（童限规则不进本命）');
r.dayun.forEach((d) => {
  const m = /^(\d+)-/.exec(d.step.range);
  eq(d.step.age, m ? Number(m[1]) : null, `HB-07：大运 ${d.step.range} 的 age 应等于起运年龄`);
});
const birthY = c.resolved.civil.y;
r.liunian.forEach((d) => eq(d.step.age, d.step.year - birthY,
  `HB-07：流年 ${d.step.year} 的 age 应等于年份−出生年`));
const xiaoRec = readJson('rules/09-朱鹊桥-解释判据.json').records
  .find((x) => (x.logic || []).some((L) => /小兒|小儿/.test(L)));
assert(!!xiaoRec, 'HB-07：判据库里应有「小兒/小儿」样本');
const xiaoYoung = pickLines(xiaoRec, { ...f, age: 1 });
assert(xiaoYoung.total > 0 && xiaoYoung.lines.some((x) => /小兒|小儿/.test(x.text)),
  `HB-07：age=1 时应保留「小兒」行（${xiaoRec.key}）`);
const xiaoNull = pickLines(xiaoRec, { ...f, age: null });
assert(xiaoNull.lines.every((x) => !/小兒|小儿/.test(x.text)), 'HB-07：age=null 时「小兒」行应被过滤');
const xiaoOld = pickLines(xiaoRec, { ...f, age: 34 });
assert(xiaoOld.lines.every((x) => !/小兒|小儿/.test(x.text)), 'HB-07：age=34 时「小兒」行应被过滤');

// HB-07 修透：童限范围（age<12）必须真的把「小兒/童限」判据送进候选并入选，而不只是解除行过滤
const xiaoCands = (s) => s.candidates.filter((x) => x.says.some((L) => /小兒|小儿/.test(L)));
assert(xiaoCands(r.dayun[0]).length >= 1, 'HB-07：1-11岁 步（age=1）应至少有 1 条「小兒」判据入选');
eq(r.dayun[0].matched, 158, 'HB-07：2-12岁 步 matched 应含童限加分后的 158');
eq(xiaoCands(r.dayun[1]).length, 0, 'HB-07：12-22岁 步（age=12）不出现「小兒」判据');
eq(xiaoCands(r.natal).length, 0, 'HB-07：本命（age=null）不出现「小兒」判据');
assert(r.liunian.every((d) => d.step.age >= 12 && xiaoCands(d).length === 0),
  'HB-07：2026 起的流年（age≥12）不得出现「小兒」判据');
const c93 = cast({ ...base, refYear: 1994 });
const r93 = retrieveAll(c93, c93.reading.strength, c93.reading.fortune);
eq(r93.liunian[0].step.age, 1, 'HB-07：refYear=1994 首年 age=1');
assert(xiaoCands(r93.liunian[0]).length >= 1, 'HB-07：1994 流年（age=1）应至少有 1 条「小兒」判据入选');
eq(xiaoCands(r93.liunian[0]).length, 3, 'HB-07：1994 流年应有 3 条「小兒」判据入选');

// ── 11. HB-08：factsOf 不再产出 xi；liunianFrom/Count 仍不生效（不假装支持） ──
assert(!('xi' in f), 'HB-08：factsOf 不应再有 xi');
const rLnf = retrieveAll(c, c.reading.strength, c.reading.fortune, { liunianFrom: 2030, liunianCount: 3 });
eq(rLnf.liunian.length, 10, 'HB-08：liunianFrom/Count 不生效（口径由文档说明）');
eq(rLnf.liunian[0].step.year, r.liunian[0].step.year, 'HB-08：传 liunianFrom 不改变流年区间');

// ── 12. HB-29：allKeys 带 sel，且与入选 candidates 对齐 ──
for (const s of [r.natal, ...r.dayun, ...r.liunian]) {
  assert(s.allKeys.every((x) => typeof x.sel === 'boolean'), 'HB-29：allKeys 元素带 sel:boolean');
  eq(s.allKeys.filter((x) => x.sel).length, s.candidates.length, 'HB-29：sel=true 的数量 = 入选数');
  const selKeys = new Set(s.candidates.map((x) => x.key));
  assert(s.allKeys.filter((x) => x.sel).every((x) => selKeys.has(x.key)), 'HB-29：sel 与 candidates 对齐');
  assert(s.allKeys.filter((x) => !x.sel).every((x) => !selKeys.has(x.key)), 'HB-29：未入选的不在 candidates');
}

done('retrieve');
