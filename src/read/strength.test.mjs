// src/read/strength.test.mjs —— 旺弱判定自测（node src/read/strength.test.mjs）
//
// 三个书内用例直接构造四柱 mock（不依赖万年历反查），十神依原书逐柱标注。
// 可回页核对：
//   1.《鹊桥命理【四】》P.75 岳飞之造 癸未/乙卯/甲子/己巳
//   2.《子平命理初阶》P.27 例1 男命 丙寅/甲午/丁酉/癸卯
//   3.《初阶》P.27 例2 身弱    丁未/丁亥/丙子/壬子
import { cast } from '../index.js';
import { judgeStrength } from './strength.js';
import { assert, eq, done } from '../util/assert.js';

const base = {
  mode: 'solar', solar: '1990-01-01 00:00', lunar: null, pillars: null,
  sex: 'male', lng: 120.0, tzOffsetMin: 480, truesolar: true, lateZi: false,
  jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026,
};

/** 构造最小 chart：judgeStrength 只读 pillars[].ss / .cgss */
function mk(rows) {
  return {
    pillars: rows.map(([gz, ss, cgss]) => ({ gz, ss, cgss })),
  };
}

// ── 1.《【四】》P.75 岳飞之造：癸未 / 乙卯 / 甲子 / 己巳（日主甲）──────
// 月提卯 主气乙=劫财 → 得令
// 三支主气：未己=正财(异)、子癸=正印(自)、巳丙=食神(异) → 1自2异 → 失地
// 天干：癸=正印(自)、乙=劫财(自)、己=正财(异) → 自2 → 得势
// 三判准得令+得势=2 → 身旺；且 P.58 例外（劫秉令＋天干透劫乙）命中
const yuefei = mk([
  ['癸未', '正印', ['正财', '伤官', '劫财']],
  ['乙卯', '劫财', ['劫财']],
  ['甲子', '元男', ['正印']],
  ['己巳', '正财', ['食神', '七杀', '偏财']],
]);
{
  const s = judgeStrength(yuefei);
  eq(s.detail.得令.value, true, '岳飞：得令');
  eq(s.detail.得地.value, false, '岳飞：失地（1自2异）');
  eq(s.detail.得势.value, true, '岳飞：得势');
  eq(s.ambiguous, true, '岳飞：得地存两说（ambiguous）');
  eq(s.exception.hit, true, '岳飞：命中 P.58 例外覆写');
  eq(s.verdict, '身旺（例外）', '岳飞：判身旺（例外）');
  assert(s.exception.rule && s.exception.source, '岳飞：例外带 rule+source');
}

// ── 2.《初阶》P.27 例1 男命：丙寅 / 甲午 / 丁酉 / 癸卯（日主丁）──────
// 月提午 主气丁=比肩 → 得令
// 三支主气：寅甲=正印(自)、酉辛=偏财(异)、卯乙=偏印(自) → 2自1异 → 得地
// 天干：丙=劫财(自)、甲=正印(自)、癸=七杀(异) → 自2 → 得势
// 三得 → 身旺
const e1 = mk([
  ['丙寅', '劫财', ['正印', '劫财', '伤官']],
  ['甲午', '正印', ['比肩', '食神']],
  ['丁酉', '元男', ['偏财']],
  ['癸卯', '七杀', ['偏印']],
]);
{
  const s = judgeStrength(e1);
  eq(s.detail.得令.value, true, '例1：得令');
  eq(s.detail.得地.value, true, '例1：得地');
  eq(s.detail.得势.value, true, '例1：得势');
  eq(s.verdict, '身旺', '例1：身旺');
  eq(s.exception.hit, false, '例1：比肩秉令不套用 P.58（原文只言劫星）');
}

// ── 3.《初阶》P.27 例2 身弱：丁未 / 丁亥 / 丙子 / 壬子（日主丙）──────
// 月提亥 主气壬=七杀 → 失令
// 三支主气：未己=伤官(异)、子癸=正官(异)、子癸=正官(异) → 0自3异 → 失地
// 天干：丁=劫财(自)、丁=劫财(自)、壬=七杀(异) → 自2 → 得势
// 1得2失 → 身弱
const e2 = mk([
  ['丁未', '劫财', ['伤官', '劫财', '正印']],
  ['丁亥', '劫财', ['七杀', '偏印']],
  ['丙子', '元男', ['正官']],
  ['壬子', '七杀', ['正官']],
]);
{
  const s = judgeStrength(e2);
  eq(s.detail.得令.value, false, '例2：失令');
  eq(s.detail.得地.value, false, '例2：失地');
  eq(s.detail.得势.value, true, '例2：得势');
  eq(s.verdict, '身弱', '例2：身弱');
}

// ── 4. 通用：prov 齐备、次序表、derived 声明 ─────────────────────────
const anyChart = cast(base);
const s2 = judgeStrength(anyChart);
assert(s2.ok, '通用：判定成功');
assert(s2.detail.得令.rule && s2.detail.得令.source, '通用：得令带 rule+source');
assert(s2.detail.得地.rule && s2.detail.得地.source, '通用：得地带 rule+source');
assert(s2.detail.得势.rule && s2.detail.得势.source, '通用：得势带 rule+source');
assert(Array.isArray(s2.order.value) && s2.order.value.length === 6, '通用：影响力次序 6 级');
eq(s2.order.value[0], '月提主气', '通用：次序首位为月提主气');
eq(s2.derived.derived, true, '通用：组合推导已声明 derived');

// ── 5. 缺柱容错 ────────────────────────────────────────────────────
eq(judgeStrength({ pillars: [] }).ok, false, '缺四柱：返回 ok=false 不抛错');

done('strength');
