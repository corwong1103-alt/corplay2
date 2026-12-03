// 自测：src/read/sixkin.js（node src/read/sixkin.test.mjs）
import { assert, eq, done } from '../util/assert.js';
import { sixKin, shiShen } from './sixkin.js';

const P = (s) => s.split('/');
const kinOf = (items, gong, from, ss) =>
  items.find((x) => x.kind === '亲属' && x.gong.includes(gong) && x.from === from && x.shishen === ss);

console.log('[sixkin] 六亲落宫');

// ── 主用例：男命 年干 伤官 → 奶奶 / 孙女 / 外母 ──
const male = sixKin(P('丁丑/丙寅/甲子/乙丑'), 'male');
const yearShang = kinOf(male, '年', '干', '伤官');
assert(!!yearShang, '男命 年柱天干 有伤官条');
assert(yearShang.kin.includes('奶奶'), '男命 年干 伤官 含 奶奶');
assert(yearShang.kin.includes('孙女'), '男命 年干 伤官 含 孙女');
assert(yearShang.kin.includes('外母'), '男命 年干 伤官 含 外母');
eq(yearShang.gong, '年·祖辈父母', '年柱宫位＝祖辈父母');
eq(yearShang.kind, '亲属', '该条 kind 为 亲属');

// ── 宫位口径：年祖辈父母 / 月事业兄弟 / 日自己夫妻 / 时子女 ──
const gongs = new Set(male.map((x) => x.gong));
assert(gongs.has('年·祖辈父母'), '宫位含 年·祖辈父母');
assert(gongs.has('月·事业兄弟'), '宫位含 月·事业兄弟');
assert(gongs.has('日·自己夫妻'), '宫位含 日·自己夫妻');
assert(gongs.has('时·子女'), '宫位含 时·子女');

// ── 男命亲属表：财妻父、官杀子女、印母、比劫兄弟姐妹 ──
eq(kinOf(sixKin(P('己丑/丙寅/甲子/乙丑'), 'male'), '年', '干', '正财').kin, ['妻子'], '男命 正财 → 妻子');
eq(kinOf(sixKin(P('戊辰/丙寅/甲子/乙丑'), 'male'), '年', '干', '偏财').kin.includes('父亲'), true, '男命 偏财 → 父亲');
eq(kinOf(sixKin(P('庚午/丙寅/甲子/乙丑'), 'male'), '年', '干', '七杀').kin, ['儿子'], '男命 七杀 → 儿子');
eq(kinOf(sixKin(P('辛丑/丙寅/甲子/乙丑'), 'male'), '年', '干', '正官').kin, ['女儿'], '男命 正官 → 女儿');
eq(kinOf(sixKin(P('癸酉/丙寅/甲子/乙丑'), 'male'), '年', '干', '正印').kin, ['母亲'], '男命 正印 → 母亲');

// ── 女命另一套：正官为夫、七杀为偏夫、食伤为子女 ──
const female = sixKin(P('辛丑/丙寅/甲子/乙丑'), 'female');
eq(kinOf(female, '年', '干', '正官').kin, ['丈夫'], '女命 正官 → 丈夫');
const female2 = sixKin(P('庚午/丙寅/甲子/乙丑'), 'female');
eq(kinOf(female2, '年', '干', '七杀').kin.includes('情人'), true, '女命 七杀 → 情人/偏夫');
const female3 = sixKin(P('丙寅/丙寅/甲子/乙丑'), 'female');
eq(kinOf(female3, '年', '干', '食神').kin, ['儿子'], '女命 食神 → 儿子');

// ── 社会关系一套（与性别无关） ──
const soc = male.filter((x) => x.kind === '社会');
assert(soc.length > 0, '有 社会 类条目');
const socGuan = soc.find((x) => x.shishen === '正官');
assert(!!socGuan && socGuan.kin.includes('上司'), '社会一套：正官 → 上司');
eq(sixKin(P('丁丑/丙寅/甲子/乙丑'), 'female').filter((x) => x.kind === '社会' && x.shishen === '正官')[0].kin,
  socGuan.kin, '社会一套男女同表');

// ── 日干不作十神（日主不出现），日支藏干仍论十神 ──
const dayStem = male.filter((x) => x.pos === 'day' && x.from === '干');
eq(dayStem.length, 0, '日干＝日主，不作十神条目');
assert(male.some((x) => x.pos === 'day' && x.from === '藏干'), '日支藏干仍出六亲（夫妻宫）');

// ── 条目完整性 ──
const allOk = male.every((x) => (x.kind === '亲属' || x.kind === '社会') && typeof x.gong === 'string'
  && typeof x.shishen === 'string' && Array.isArray(x.kin) && x.kin.length > 0 && !!x.prov);
assert(allOk, '每条含 kind/gong/shishen/kin/prov 且 kin 非空');

// ── 计数：3 个天干（日干除外）+ 10 个藏干（丑3/寅3/子1/丑3）= 13 个十神位 × 2 类 = 26 ──
eq(male.length, 26, '四柱共 13 个十神位 × （亲属＋社会）＝ 26 条');

// ── prov 出处 ──
const first = male[0];
assert(first.prov.rule.startsWith('SK-') && !!first.prov.source && !!first.prov.basis, 'prov 带 rule/source/basis');

// ── 入口兼容 ──
eq(sixKin(P('丁丑/丙寅/甲子/乙丑'), '男')[0].shishen, sixKin(P('丁丑/丙寅/甲子/乙丑'), 'male')[0].shishen, '性别支持 男/女');
eq(sixKin({ year: '丁丑', month: '丙寅', day: '甲子', hour: '乙丑' }, 'male').length, 26, '支持四柱对象');

// ── 底层十神 ──
eq(shiShen('甲', '丁'), '伤官', '甲见丁 → 伤官');
eq(shiShen('甲', '乙'), '劫财', '甲见乙 → 劫财');

// ── 确定性 ──
const sig = (xs) => xs.map((x) => [x.kind, x.gong, x.shishen, x.kin.join(',')].join('|')).join(';');
eq(sig(sixKin(P('丁丑/丙寅/甲子/乙丑'), 'male')), sig(male), '同参两次调用结果一致');

// ── 异常 ──
let e1 = null;
try { sixKin(P('丁丑/丙寅/甲子/乙丑'), 'x'); } catch (e) { e1 = e.message; }
assert(/E_SEX/.test(e1 || ''), '非法性别抛 E_SEX');
let e2 = null;
try { sixKin(P('丁丑/丙寅/甲子'), 'male'); } catch (e) { e2 = e.message; }
assert(/E_PILLARS/.test(e2 || ''), '三柱抛 E_PILLARS');

done('sixkin');
