// src/core/derive.test.mjs —— 派生盘自测（node src/core/derive.test.mjs）
// 只验证本模块；fixture 自造，不 import 其他未完成模块（仅用 src/util/*）。
import { assert, eq, done } from '../util/assert.js';
import { readJson } from '../util/data.js';
import {
  derive, normalizePillars, shiShen, changSheng, kongWang,
  nayinOf, nayinElement, gzIndex, gzOfIndex, cangGanOf, GZ60, WX, CHANG_SHENG, NAYIN_NAMES,
} from './derive.js';

const P = (gz, pos) => ({ pos, gz, gan: gz[0], zhi: gz[1] });

// 主 fixture：己巳 / 丙子 / 丙寅 / 戊子（日干 丙）
const F1 = [P('己巳', 'year'), P('丙子', 'month'), P('丙寅', 'day'), P('戊子', 'hour')];

console.log('— 十神（主星） —');
const d1 = derive(F1);
eq(d1.ss, ['伤官', '比肩', '日主', '食神'], '主星：己=伤官、丙=比肩、日主丙、戊=食神');

console.log('— 藏干 / 副星 —');
eq(d1.cg, [['丙', '庚', '戊'], ['癸'], ['甲', '丙', '戊'], ['癸']], '藏干：巳=丙庚戊、子=癸、寅=甲丙戊');
eq(d1.cgss, [['比肩', '偏财', '食神'], ['正官'], ['偏印', '比肩', '食神'], ['正官']],
  '巳之副星=比肩/偏财/食神（对应契约用例）');

console.log('— 十二长生：星运与自坐 —');
eq(d1.changSheng, ['临官', '胎', '长生', '胎'], '丙对巳=临官、丙对子=胎、丙对寅=长生');
eq(d1.ziZuo, ['帝旺', '胎', '长生', '胎'], '自坐：己巳=帝旺、丙子=胎、丙寅=长生、戊子=胎');
assert(changSheng('甲', '亥') === '长生', '甲长生在亥');
assert(changSheng('乙', '午') === '长生', '乙长生在午（阴干逆行）');
assert(changSheng('辛', '子') === '长生', '辛长生在子');
assert(changSheng('癸', '子') === '临官', '癸临官在子（癸禄在子）');
assert(changSheng('丙', '午') === '帝旺', '丙帝旺在午');
assert(changSheng('己', '酉') === '长生', '己长生在酉');

console.log('— 旬空（年柱法 / 日柱法） —');
eq(d1.kongWang, { byYear: '戌亥', byDay: '戌亥' }, '己巳年柱得戌亥；丙寅日柱得戌亥');
assert(kongWang('甲子') === '戌亥', '甲子旬空戌亥');
assert(kongWang('甲戌') === '申酉', '甲戌旬空申酉');
assert(kongWang('甲申') === '午未', '甲申旬空午未');
assert(kongWang('甲午') === '辰巳', '甲午旬空辰巳');
assert(kongWang('甲辰') === '寅卯', '甲辰旬空寅卯');
assert(kongWang('癸亥') === '子丑', '癸亥（甲寅旬）空子丑');
assert(kongWang('丙子') === '申酉', '丙子（甲戌旬）空申酉');

console.log('— 纳音（60 甲子表） —');
eq(d1.nayin, ['大林木', '涧下水', '炉中火', '霹雳火'], '己巳=大林木、丙子=涧下水、丙寅=炉中火、戊子=霹雳火');
assert(nayinOf('甲子') === '海中金', '甲子=海中金（表首）');
assert(nayinOf('壬戌') === '大海水', '壬戌=大海水（表末）');
assert(nayinOf('庚申') === '石榴木', '庚申=石榴木');
assert(nayinElement('己巳') === '木', '己巳纳音五行=木');
assert(GZ60.length === 60 && GZ60[0] === '甲子' && GZ60[59] === '癸亥', 'GZ60 首尾正确（甲子…癸亥）');
assert(gzIndex('甲子') === 0 && gzIndex('癸亥') === 59, '干支序号 0..59');
assert(gzOfIndex(60) === '甲子' && gzOfIndex(-1) === '癸亥', '序号取模回绕');

console.log('— 五行/阴阳统计 —');
eq(d1.counts.wx, { 木: 1, 火: 3, 土: 2, 金: 0, 水: 2 }, 'wx=天干+地支本气（共 8）');
eq(Object.keys(d1.counts.wx), WX, 'wx 键序=木火土金水');
eq(d1.counts.yy, { 阳: 5, 阴: 3 }, 'yy（本气版）阳 5 阴 3');
eq(d1.counts.wxCang, { 木: 1, 火: 4, 土: 4, 金: 1, 水: 2 }, 'wxCang=天干+全部藏干（共 12）');
eq(d1.counts.yyCang, { 阳: 9, 阴: 3 }, 'yyCang 阳 9 阴 3');
assert(Object.values(d1.counts.wx).reduce((a, b) => a + b, 0) === 8, 'wx 合计=4 干+4 本气=8');
assert(Object.values(d1.counts.wxCang).reduce((a, b) => a + b, 0) === 12, 'wxCang 合计=4 干+8 藏干=12');

console.log('— 性别 → 日柱主星 —');
assert(derive(F1, { sex: 'male' }).ss[2] === '元男', 'male → 元男');
assert(derive(F1, { sex: 'female' }).ss[2] === '元女', 'female → 元女');
assert(derive(F1, {}).ss[2] === '日主', '未给 sex → 日主');

console.log('— 十神关系（单点） —');
assert(shiShen('丙', '己') === '伤官' && shiShen('丙', '戊') === '食神', '丙日：己=伤官、戊=食神');
assert(shiShen('丙', '癸') === '正官' && shiShen('丙', '壬') === '七杀', '丙日：癸=正官、壬=七杀');
assert(shiShen('甲', '己') === '正财' && shiShen('甲', '戊') === '偏财', '甲日：己=正财、戊=偏财');
assert(shiShen('甲', '庚') === '七杀' && shiShen('甲', '辛') === '正官', '甲日：庚=七杀、辛=正官');
assert(shiShen('甲', '壬') === '偏印' && shiShen('甲', '癸') === '正印', '甲日：壬=偏印、癸=正印');
assert(shiShen('甲', '乙') === '劫财' && shiShen('甲', '甲') === '比肩', '甲日：乙=劫财、甲=比肩');

console.log('— 输入规范化与异常 —');
const reordered = derive([P('戊子', 'hour'), P('己巳', 'year'), P('丙寅', 'day'), P('丙子', 'month')]);
eq(reordered.ss, ['伤官', '比肩', '日主', '食神'], '四柱按 pos 重排后结果一致');
eq(normalizePillars([{ gz: '己巳' }, { gz: '丙子' }, { gz: '丙寅' }, { gz: '戊子' }]).map((p) => p.pos),
  ['year', 'month', 'day', 'hour'], '缺 pos 时按序补 year/month/day/hour');
assert(cangGanOf('巳')[0] === '丙', '藏干取本气在首（巳→丙）');
assert(CHANG_SHENG.length === 12 && CHANG_SHENG[0] === '长生' && CHANG_SHENG[11] === '养', '十二长生序完整');
let threw = 0;
try { derive([P('己巳', 'year'), P('丙子', 'month')]); } catch (e) { threw = e.message.startsWith('E_PILLARS') ? 1 : 0; }
assert(threw === 1, '不足 4 柱抛 E_PILLARS');
threw = 0;
try { derive([P('己巳', 'year'), P('丙子', 'month'), P('甲丑', 'day'), P('戊子', 'hour')]); } catch (e) { threw = e.message.startsWith('E_PILLARS') ? 1 : 0; }
assert(threw === 1, '非法干支（甲丑）抛 E_PILLARS');
threw = 0;
try { derive([{ gz: '己巳', gan: '庚' }, P('丙子', 'month'), P('丙寅', 'day'), P('戊子', 'hour')]); } catch (e) { threw = e.message.startsWith('E_PILLARS') ? 1 : 0; }
assert(threw === 1, 'gan 与 gz 不一致抛 E_PILLARS');

console.log('— 出处（D10） —');
for (const k of ['ss', 'cg', 'cgss', 'changSheng', 'ziZuo', 'kongWang', 'nayin', 'counts']) {
  const p = d1.prov[k];
  assert(!!(p && p.rule && p.source && typeof p.value !== 'undefined'), `prov.${k} 带 rule/source/basis`);
}

console.log('— 确定性 —');
assert(JSON.stringify(derive(F1)) === JSON.stringify(derive(F1)), '两次调用结果完全一致');
assert(JSON.stringify(derive(F1, { sex: 'female' })) === JSON.stringify(derive(F1, { sex: 'female' })), '带 sex 亦确定');

console.log('— 独立数据交叉验证（不自证） —');
// 1) 旬空：60 甲子逐柱与 data/rules/02 的 131（旬空首字）/133（次字）两表比对
{
  const R = readJson('rules/02-神煞查法-78条.json');
  const r131 = R.find((x) => x.id === 131), r133 = R.find((x) => x.id === 133);
  const diff = GZ60.filter((gz) => kongWang(gz) !== r131.data[gz] + r133.data[gz]);
  eq(diff, [], '旬空 60 甲子 100% 对齐 02 数据（131+133 两字表）');
}
// 2) 十二长生：120 组（10 干×12 支）逐条对齐 data/rules/08 的张生查法原文
{
  const T = readJson('rules/08-断语库-十神长生纳音神煞.json');
  const bad = [];
  let n = 0;
  for (const st of T.ZhangShengTips) {
    for (const m of String(st.chafa).matchAll(/([甲乙丙丁戊己庚辛壬癸])日见([子丑寅卯辰巳午未申酉戌亥])/g)) {
      n++;
      if (changSheng(m[1], m[2]) !== st.name) bad.push(m[1] + '见' + m[2] + '→' + changSheng(m[1], m[2]) + '≠' + st.name);
    }
  }
  eq(bad, [], '十二长生 120 组对齐 08「以日干查四地支」查法（共 ' + n + ' 组）');
}
// 3) 纳音：30 名称集合与 08 纳音条目一致
{
  const T = readJson('rules/08-断语库-十神长生纳音神煞.json');
  eq(T.NaYinTips.map((x) => x.name).sort(), NAYIN_NAMES.slice().sort(), '30 个纳音名与 08 纳音条目一一对应');
}

done('derive');
