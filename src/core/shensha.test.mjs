// src/core/shensha.test.mjs —— 神煞自测（node src/core/shensha.test.mjs）
// 只验证本模块；fixture 自造，不 import 其他未完成模块（仅用 src/util/* 与本目录 derive.js）。
import { assert, eq, done } from '../util/assert.js';
import { readJson } from '../util/data.js';
import { computeShensha } from './shensha.js';

const POS = ['year', 'month', 'day', 'hour'];
const F = (arr) => arr.map((gz, i) => ({ pos: POS[i], gz, gan: gz[0], zhi: gz[1] }));
const ORDER = readJson('rules/03-神煞顺序-59名.json');
const ORDER_IDX = new Map(ORDER.map((n, i) => [n, i]));
const byName = (r, name) => r.detail.filter((d) => d.name === name);
const one = (r, name, id) => r.detail.find((d) => d.name === name && d.rule === `SS-${name}#${id}`);

// 造例
const A = F(['己巳', '乙亥', '癸酉', '庚申']); // 日干癸；年支巳；月支亥（驿马/空亡用）
const A2 = F(['癸卯', '乙卯', '癸酉', '庚申']); // 日干癸，卯在年支/月支（天乙贵人用）
const B = F(['甲午', '丙子', '丙寅', '戊子']); // 日干丙，午在年支（羊刃用）
const KUI = F(['己巳', '丙子', '庚辰', '丙子']); // 日柱庚辰（魁罡日）
const JIN = F(['己巳', '丙子', '己巳', '甲子']); // 日柱己巳（金神）
const GONG = F(['甲子', '丙子', '癸亥', '癸丑']); // 时柱癸丑 + 日柱癸亥（拱禄）
const SANQI = F(['甲子', '戊辰', '庚午', '丙子']); // 年/月/日干 甲戊庚（三奇）
const YM = F(['甲子', '丙子', '丙寅', '乙未']); // 男元辰：年支子 → 未
const YF = F(['甲子', '丙子', '丙寅', '乙巳']); // 女元辰：年支子 → 巳

console.log('— 用例 1：癸日 天乙贵人见卯 —');
const rA2 = computeShensha({ pillars: A2, sex: 'male' });
const tianyi = one(rA2, '天乙贵人', 2);
assert(!!tianyi, '天乙贵人（癸→卯，查法 #2）命中');
assert(tianyi && tianyi.pillars.join(',') === '年支,月支', '天乙贵人落在年支卯、月支卯');
assert(rA2.byPillar[0].includes('天乙贵人') && rA2.byPillar[1].includes('天乙贵人'), '年柱/月柱 byPillar 均含天乙贵人');
assert(!one(rA2, '天乙贵人', 1), '癸→巳（查法 #1）无巳，不应命中');

console.log('— 用例 2：丙日 地支含午 → 羊刃 —');
const rB = computeShensha({ pillars: B, sex: 'male' });
const yangren = one(rB, '羊刃', 13);
assert(!!yangren, '羊刃（丙→午，查法 #13）命中');
assert(yangren && yangren.pillars.includes('年支'), '羊刃落在年支午');
assert(rB.byPillar[0].includes('羊刃'), '年柱 byPillar 含羊刃');

console.log('— 用例 3：年支巳 → 驿马为亥 —');
const rA = computeShensha({ pillars: A, sex: 'male' });
const yima17 = one(rA, '驿马', 17);
const yima18 = one(rA, '驿马', 18);
assert(!!yima17 && yima17.pillars.join(',') === '月支', '年支巳 → 驿马亥，落在月支（查法 #17）');
assert(!!yima18, '日支酉 → 驿马亥（查法 #18）同样命中：多查法并存（D7）');
assert(byName(rA, '驿马').length === 2, '同名两条查法各出一条 detail');
assert(rA.byPillar[1].includes('驿马'), '月柱 byPillar 含驿马');

console.log('— 用例 4：空亡（年柱法/日柱法） —');
const kw133 = one(rA, '空亡', 133); // 年柱己巳 → 旬空 戌亥，本表取「亥」
const kw134 = one(rA, '空亡', 134); // 日柱癸酉 → 旬空 戌亥，本表取「亥」
assert(!!kw133 && kw133.pillars.includes('月支'), '己巳年柱空亡含亥，且亥在月支 → 命中');
assert(!!kw134 && kw134.pillars.includes('月支'), '癸酉日柱空亡含亥 → 命中');
assert(!one(rA, '空亡', 131) && !one(rA, '空亡', 132), '另一字戌不在四支，对应查法不命中');
assert(rA.byPillar[1].includes('空亡'), '月柱 byPillar 含空亡（去重后只出现一次）');

console.log('— 用例 5：性别限定的条目（元辰） —');
const rYM = computeShensha({ pillars: YM, sex: 'male' });
const rYF = computeShensha({ pillars: YF, sex: 'female' });
assert(!!one(rYM, '元辰', 37) && one(rYM, '元辰', 37).pillars.includes('时支'), '男命：年支子 → 元辰未（时支）');
assert(byName(rYM, '元辰').every((d) => d.rule.endsWith('#37')), '男命不取 #38');
assert(!!one(rYF, '元辰', 38) && one(rYF, '元辰', 38).pillars.includes('时支'), '女命：年支子 → 元辰巳（时支）');
assert(byName(rYF, '元辰').every((d) => d.rule.endsWith('#38')), '女命不取 #37');
assert(byName(computeShensha({ pillars: YM }), '元辰').length === 0, '未给 sex 时性别限定条目不参与');

console.log('— 用例 6：日柱成员式查法 —');
const rKUI = computeShensha({ pillars: KUI, sex: 'male' });
assert(!!one(rKUI, '魁罡日', 58) && one(rKUI, '魁罡日', 58).pillars.includes('日柱'), '庚辰日 → 魁罡日');
const rJIN = computeShensha({ pillars: JIN, sex: 'male' });
assert(!!one(rJIN, '金神', 49) && one(rJIN, '金神', 49).pillars.includes('日柱'), '己巳日 → 金神');
const rGONG = computeShensha({ pillars: GONG, sex: 'male' });
assert(!!one(rGONG, '拱禄', 151) && one(rGONG, '拱禄', 151).pillars.includes('日柱'), '癸丑时 + 癸亥日 → 拱禄');
const rSQ = computeShensha({ pillars: SANQI, sex: 'male' });
const sq = one(rSQ, '三奇贵人', 130);
assert(!!sq && sq.pillars.join(',') === '年干,月干,日干', '甲戊庚 三干顺排 → 三奇贵人');

console.log('— 用例 7：以年纳音起算（学堂） —');
assert(one(rA, '学堂', 129) && one(rA, '学堂', 129).pillars.includes('月支'),
  '己巳年纳音大林木（木）→ 学堂亥，月支亥命中');

console.log('— 用例 8：大运 / 流年位置码 —');
const rYun = computeShensha({ pillars: A, sex: 'male', extraPositions: { dayun: ['乙亥'], liunian: ['乙亥'] } });
assert(rYun.byDayun.length === 1 && rYun.byDayun[0].gz === '乙亥', 'byDayun 返回大运干支');
assert(rYun.byDayun[0].list.includes('驿马'), '大运支亥 → 驿马（位置码 11）命中');
assert(rYun.byLiunian.length === 1 && rYun.byLiunian[0].list.includes('驿马'), '流年支亥 → 驿马（位置码 12）命中');
eq(computeShensha({ pillars: A, sex: 'male' }).byDayun, [], '未给大运时 byDayun 为 []');

console.log('— 用例 9：以年纳音起算（天罗 / 地网） —');
const LUO = F(['丙寅', '庚寅', '甲戌', '甲子']); // 丙寅年纳音炉中火 → 火 → 天罗戌亥
const WANG = F(['庚午', '丙子', '戊辰', '壬子']); // 庚午年纳音路旁土 → 土 → 地网辰巳
assert(one(computeShensha({ pillars: LUO, sex: 'male' }), '天罗', 135) &&
  one(computeShensha({ pillars: LUO, sex: 'male' }), '天罗', 135).pillars.includes('日支'),
  '年纳音火 → 天罗戌亥，日支戌命中');
assert(one(computeShensha({ pillars: WANG, sex: 'male' }), '地网', 136) &&
  one(computeShensha({ pillars: WANG, sex: 'male' }), '地网', 136).pillars.includes('日支'),
  '年纳音土 → 地网辰巳，日支辰命中');

console.log('— 大批量不变量（穷举 60 日柱 × 年月时组合） —');
{
  const { GZ60 } = await import('./derive.js');
  const ys = ['甲子', '己巳', '丙寅', '癸卯'], ms = ['丙子', '乙亥', '戊寅', '辛巳'], hs = ['甲子', '戊子', '庚申', '乙巳'];
  let n = 0, badName = [], badSort = [], badRule = 0;
  for (const d of GZ60) for (const y of ys) for (const m of ms) for (const h of hs) {
    const r = computeShensha({ pillars: F([y, m, d, h]), sex: 'male', extraPositions: { dayun: ['乙亥'], liunian: ['丙子'] } });
    n++;
    for (const x of r.detail) {
      if (!ORDER_IDX.has(x.name)) badName.push(x.name);
      if (!/^SS-.+#\d+$/.test(x.rule) || !x.source) badRule++;
    }
    for (const list of r.byPillar) {
      let last = -1;
      for (const x of list) { const i = ORDER_IDX.get(x); if (i < last) badSort.push(x); last = i; }
    }
  }
  assert(n >= 900, '跑满 ' + n + ' 个盘不抛异常（穷举 60 日柱）');
  eq(badName, [], '全部盘的神煞名都在 59 名单内');
  eq(badSort, [], '全部盘的 byPillar 都按 59 名单排序');
  assert(badRule === 0, '全部 detail 的 rule 形如 SS-名#id 且带 source');
}

console.log('— 输出结构与排序 —');
const allNames = new Set();
for (const [label, ps] of [['A', A], ['A2', A2], ['B', B], ['KUI', KUI], ['JIN', JIN], ['GONG', GONG], ['SQ', SANQI], ['YM', YM]]) {
  const r = computeShensha({ pillars: ps, sex: 'male' });
  assert(Array.isArray(r.byPillar) && r.byPillar.length === 4, label + '：byPillar 为四柱数组');
  for (const d of r.detail) allNames.add(d.name);
  for (const [pi, list] of r.byPillar.entries()) {
    let last = -1, okSort = true, okUniq = new Set(list).size === list.length;
    for (const n of list) { const idx = ORDER_IDX.has(n) ? ORDER_IDX.get(n) : 999; if (idx < last) okSort = false; last = idx; }
    assert(okSort, label + '：第' + (pi + 1) + '柱按 59 名单排序');
    assert(okUniq, label + '：第' + (pi + 1) + '柱无重名');
  }
  assert(r.detail.every((d) => /^SS-.+#\d+$/.test(d.rule) && d.source && d.basis && d.pillars.length),
    label + '：detail 每条都带 rule/source/basis/pillars');
  assert(r.detail.every((d) => Array.isArray(d.pos) && d.pos.every((i) => i >= 0 && i < 4)),
    label + '：detail.pos 为四柱下标');
}
// 用例 8：所有神煞名必须属于 59 名单
const outside = [...allNames].filter((n) => !ORDER_IDX.has(n));
eq(outside, [], '所有出现的神煞名都在 59 名单内');
assert(allNames.size >= 20, '造例覆盖到足够多的神煞名（' + allNames.size + ' 种）');

console.log('— 异常与确定性 —');
let threw = 0;
try { computeShensha({ pillars: F(['己巳', '乙亥']) }); } catch (e) { threw = e.message.startsWith('E_PILLARS') ? 1 : 0; }
assert(threw === 1, '不足 4 柱抛 E_PILLARS');
threw = 0;
try { computeShensha(); } catch (e) { threw = e.message.startsWith('E_PILLARS') ? 1 : 0; }
assert(threw === 1, '无入参抛 E_PILLARS');
assert(JSON.stringify(computeShensha({ pillars: A, sex: 'male' })) === JSON.stringify(computeShensha({ pillars: A, sex: 'male' })),
  '两次调用结果完全一致（确定性）');
assert(JSON.stringify(rA.byPillar) !== JSON.stringify(rB.byPillar), '不同盘的神煞结果不同（非恒定输出）');

done('shensha');
