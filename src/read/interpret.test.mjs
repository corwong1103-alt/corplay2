// src/read/interpret.test.mjs —— 解读层自测（node src/read/interpret.test.mjs）
// 覆盖：reading 五段组装、断语 ≥6 条且 rule/source 非空、古籍命中/空命中、缺字段时的容错、确定性。
import { interpret, ORDER } from './interpret.js';
import { cast } from '../index.js';
import { assert, eq, done } from '../util/assert.js';

const base = {
  mode: 'solar', solar: '1990-01-01 00:00', lunar: null, pillars: null,
  sex: 'male', lng: 120.0, tzOffsetMin: 480, truesolar: true, lateZi: false,
  jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026,
};
const chart = cast(base);
const r = chart.reading;

// ── 1. 五段齐全 ────────────────────────────────────────────────────────
assert(r !== null && typeof r === 'object', 'reading 是对象');
assert(r.geju && r.geju.name === '正官格', '格局：正官格');
eq(r.geju.basis, 'order-based', '格局 basis 固定 order-based');
assert(typeof r.geju.rule === 'string' && r.geju.rule.length > 0, '格局带 rule');
assert(typeof r.geju.source === 'string' && r.geju.source.length > 0, '格局带 source');
assert(Array.isArray(r.geju.path) && r.geju.path.length >= 3, '格局带推导路径');

assert(r.tiaohou && r.tiaohou.yongshen.join('') === '壬戊己', '调候用神壬戊己');
assert(r.tiaohou.source.includes('穷通宝鉴'), '调候出处为穷通宝鉴');
assert(r.tiaohou.tou.join('') === '戊己', '透干：戊己');
eq(r.tiaohou.cang, [], '藏干：无（壬不及藏）');

assert(r.relations && Array.isArray(r.relations.items) && r.relations.items.length > 0, '关系 items 非空');
assert(r.relations.summary && Array.isArray(r.relations.summary.zhi), '关系 summary.zhi 是数组');
assert(r.relations.items.some((it) => it.kind === '暗合'), '本例有子巳暗合');

assert(Array.isArray(r.sixKin) && r.sixKin.length > 0, '六亲非空');
assert(r.sixKin.every((k) => k.kind === '亲属' || k.kind === '社会'), '六亲 kind 只有亲属/社会');
assert(r.sixKin.some((k) => k.kind === '亲属' && k.kin.includes('父亲')), '男命偏财为父亲（巳藏庚）');

assert(Array.isArray(r.guji) && r.guji.length === 1, '古籍命中 1 条');
eq(r.guji[0].book, '穷通宝鉴', '古籍书名');
eq(r.guji[0].section, '论丙生子月', '古籍索引键');
assert(r.guji[0].text.length > 20, '古籍正文非空');
assert(r.guji[0].hits.length >= 1, '古籍命中用神落位');
assert(r.guji[0].hits.every((h) => h.inChart === '透' || h.inChart === '藏'), 'hits 只标透/藏');

// ── 2. 断语：≥6 条，每条带 rule/source/basis ─────────────────────────
assert(r.notes.length >= 6, `断语 ≥6 条（实际 ${r.notes.length}）`);
assert(r.notes.every((n) => typeof n.text === 'string' && n.text.length > 0), '每条断语有正文');
assert(r.notes.every((n) => typeof n.rule === 'string' && n.rule.length > 0), '每条断语有 rule');
assert(r.notes.every((n) => typeof n.source === 'string' && n.source.length > 0), '每条断语有 source');
assert(r.notes.every((n) => typeof n.basis === 'string'), '每条断语有 basis 字段');
assert(r.notes.every((n) => !/undefined|null|NaN/.test(n.text)), '断语正文无 undefined/null/NaN');
assert(r.warnings.length === 0, `完整盘无解读 warning（实际 ${JSON.stringify(r.warnings)}）`);

// 断语必须覆盖关键结论
const joined = r.notes.map((n) => n.text).join('\n');
assert(joined.includes('正官格'), '断语含格局');
assert(joined.includes('壬、戊、己') || joined.includes('壬戊己'), '断语含调候用神');
assert(joined.includes('大运'), '断语含大运');
assert(joined.includes('流年 丙午'), '断语含流年（refYear=2026）');
assert(joined.includes('人元司令'), '断语含人元司令');
assert(joined.includes('穷通宝鉴'), '断语含古籍');
assert(joined.includes('四柱 己巳 丙子 丙寅 戊子'), '断语含四柱');

// ── 3. 解读顺序固定 ───────────────────────────────────────────────────
eq(r.order, ['格局', '用神', '喜忌', '十神落宫', '大运流年', '断语'], 'order 六段固定');
eq(ORDER, ['格局', '用神', '喜忌', '十神落宫', '大运流年', '断语'], 'ORDER 常量与 reading.order 一致');
assert(Object.isFrozen(ORDER), 'ORDER 冻结');

// ── 4. 确定性 ─────────────────────────────────────────────────────────
eq(JSON.stringify(cast(base).reading), JSON.stringify(cast(base).reading), '两次解读逐字节一致');
eq(JSON.stringify(interpret(cast(base))), JSON.stringify(interpret(cast(base))), 'interpret 幂等');

// ── 5. 古籍命中（120 组合全量接入后必有对应篇章）─────────────────────
const other = cast({ ...base, solar: '1990-06-01 00:00' });
eq(other.reading.guji.length, 1, '有对应篇章时返回 1 条');
assert(other.reading.guji[0].text.trim().length > 0, '条文非空');
assert(other.reading.notes.length >= 6, `有古籍时断语仍 ≥6 条（实际 ${other.reading.notes.length}）`);
assert(other.reading.warnings.length === 0, '古籍命中不算 warning');

// ── 6. 容错：只给 pillars 的最小 chart ───────────────────────────────
const minimal = {
  pillars: [
    { pos: 'year', gz: '己巳', gan: '己', zhi: '巳' },
    { pos: 'month', gz: '丙子', gan: '丙', zhi: '子' },
    { pos: 'day', gz: '丙寅', gan: '丙', zhi: '寅' },
    { pos: 'hour', gz: '戊子', gan: '戊', zhi: '子' },
  ],
  input: { sex: 'male' },
};
const mr = interpret(minimal);
assert(mr.geju && mr.geju.name === '正官格', '最小 chart 仍能取格局');
assert(mr.notes.length >= 6, `最小 chart 断语 ≥6 条（实际 ${mr.notes.length}）`);
assert(mr.notes.every((n) => n.rule && n.source), '最小 chart 断语也带出处');
assert(mr.relations.items.length > 0, '最小 chart 自行补算关系');
assert(mr.sixKin.length > 0, '最小 chart 六亲非空');
eq(mr.tiaohou.yongshen.join(''), '壬戊己', '最小 chart 调候用神');

// ── 7. 异常入参：解释层只组装，不重复校验干支阴阳 ────────────────────
let err = null;
try { interpret(null); } catch (e) { err = e.message; }
assert(err && err.startsWith('E_CHART'), 'interpret(null) → E_CHART');
err = null;
try { interpret({ pillars: ['己巳', '丙子'] }); } catch (e) { err = e.message; }
assert(err && err.startsWith('E_CHART'), '柱数不足 → E_CHART');

// 非法地支：各子模块报错 → 记进 reading.warnings，不让 interpret 崩
const broken = interpret({
  pillars: [
    { pos: 'year', gz: '己巳', gan: '己', zhi: '巳' },
    { pos: 'month', gz: '丙X', gan: '丙', zhi: 'X' },
    { pos: 'day', gz: '丙寅', gan: '丙', zhi: '寅' },
    { pos: 'hour', gz: '戊子', gan: '戊', zhi: '子' },
  ],
  input: { sex: 'male' },
});
assert(Array.isArray(broken.warnings) && broken.warnings.length >= 1, `非法地支 → warnings 记录（${broken.warnings.length} 条）`);
assert(broken.relations && Array.isArray(broken.relations.items), '关系失败后回落空结构');
assert(broken.notes.length >= 1, '仍产出可用的断语（不崩）');

// 「甲丑」这类阴阳不配的柱：解释层不校验（校验在 derive/cast），照常组装
const odd = interpret({
  pillars: [
    { pos: 'year', gz: '甲丑', gan: '甲', zhi: '丑' },
    { pos: 'month', gz: '丙子', gan: '丙', zhi: '子' },
    { pos: 'day', gz: '丙寅', gan: '丙', zhi: '寅' },
    { pos: 'hour', gz: '戊子', gan: '戊', zhi: '子' },
  ],
  input: { sex: 'male' },
});
assert(odd.geju !== null, '阴阳不配的柱不阻断解释层（校验职责在 derive/cast）');

// ── 8. 同盘不同性别：结论随之变化 ─────────────────────────────────────
const female = cast({ ...base, sex: 'female' });
assert(female.reading.sixKin.some((k) => k.kind === '亲属' && k.kin.includes('丈夫')), '女命正官为丈夫');
assert(JSON.stringify(female.reading.notes) !== JSON.stringify(r.notes), '性别不同 → 断语不同');

done('interpret');
