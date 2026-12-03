// 自测：src/read/geju.js（node src/read/geju.test.mjs）
import { assert, eq, done } from '../util/assert.js';
import { pickGeju, shiShen } from './geju.js';

const P = (s) => s.split('/');
const pick = (s, extra) => pickGeju({ pillars: P(s), rysl: 'zipingzhenquan', opts: extra || {} });

console.log('[geju] 格局取法（序判据）');

// ── 主用例：己巳/丙子/丙寅/戊子 → 正官格（子藏癸，癸不透，取主气癸为正官） ──
const r1 = pick('己巳/丙子/丙寅/戊子');
eq(r1.name, '正官格', '丙日子月，癸不透 → 取主气癸 → 正官格');
eq(r1.rule, 'GJ-4', '走「月令藏干都不透 → 取主气」条');
eq(r1.basis, 'order-based', 'basis 固定 order-based（禁用能量百分比）');
assert(typeof r1.confidence === 'number' && r1.confidence > 0 && r1.confidence <= 1, 'confidence 为 0~1 数值');
assert(Array.isArray(r1.path) && r1.path.length >= 4, 'path 记录推导步骤');
assert(r1.path.join(' ').includes('癸') && r1.path.join(' ').includes('正官'), 'path 写明取癸为正官');
assert(!!r1.rule && !!r1.source, 'rule/source 齐备');
assert(r1.prov && r1.prov.basis === 'order-based', 'prov 包装且 basis 为 order-based');
assert(!/%|energy|score|weight/i.test(JSON.stringify(r1)), '输出不含百分比 / 能量字段');

// ── 例外一：甲日寅月 → 建禄格 ──
const r2 = pick('丙寅/庚寅/甲子/甲子');
eq(r2.name, '建禄格', '甲日寅月（寅为甲禄）→ 建禄格');
eq(r2.rule, 'GJ-LU', '建禄规则号 GJ-LU');

// ── 例外二：甲日卯月 → 羊刃格 ──
const r3 = pick('丙寅/辛卯/甲午/甲子');
eq(r3.name, '羊刃格', '甲日卯月（卯为甲刃）→ 羊刃格');
eq(r3.rule, 'GJ-REN', '羊刃规则号 GJ-REN');

// ── 规则（一）本气透 ──
const r4 = pick('庚午/甲申/丙寅/庚寅');
eq(r4.name, '偏财格', '丙日申月，本气庚透 → 偏财格');
eq(r4.rule, 'GJ-1', '走本气透出条');

// ── 规则（三）中余双透取中气 ──
const r5 = pick('壬申/戊申/甲子/丙寅');
eq(r5.name, '偏印格', '甲日申月，本气庚不透，壬戊双透 → 取中气壬 → 偏印格');
eq(r5.rule, 'GJ-3', '走中余双透条');

// ── 附加：墓库透出优先墓库 ──
const r6 = pick('乙丑/庚辰/戊子/壬子');
eq(r6.name, '正官格', '戊日辰月，本气戊为比劫不作格，乙透 → 墓库取乙为正官');
eq(r6.rule, 'GJ-MUKU', '走墓库优先条');

// ── 附加：三合局优先于月令 ──
const r7 = pick('戊辰/甲子/丙申/庚寅');
eq(r7.rule, 'GJ-SANHE', '丙日子月，申子辰三合水局 → 三合优先');
eq(r7.name, '正官格', '取局中旺神子本气癸 → 正官格');
assert(r7.path.join(' ').includes('三合水局'), 'path 写明三合水局');

// ── 附加：三会局优先于月令 ──
const r8 = pick('己亥/丙子/丙申/己丑');
eq(r8.rule, 'GJ-SANHUI', '丙日子月，亥子丑三会水局 → 三会优先');
eq(r8.name, '正官格', '三会水局取旺神子 → 正官格');

// ── 附加：局气与日主同气 → 专旺格 ──
const r9 = pick('庚辰/戊子/壬申/庚子');
eq(r9.name, '润下格', '壬日子月，申子辰水局且日主同气 → 润下格');
eq(r9.rule, 'GJ-SANHE', '专旺格仍记三合条');

// ── 比劫藏干不作取格之物（八个月中余气为比劫等同于不透） ──
const r10 = pick('丙寅/庚寅/丙子/戊子');
eq(r10.name, '食神格', '丙日寅月，中气丙为比劫被排除，戊透 → 食神格');
assert(r10.path.join(' ').includes('比劫'), 'path 注明比劫被排除');

// ── 入口兼容：对象四柱、带 pos 的对象数组 ──
const r11 = pickGeju({ pillars: { year: '己巳', month: '丙子', day: '丙寅', hour: '戊子' } });
eq(r11.name, '正官格', '支持 {year,month,day,hour} 四柱对象');
const r12 = pickGeju({
  pillars: [
    { pos: 'year', gz: '己巳' }, { pos: 'month', gz: '丙子' },
    { pos: 'day', gz: '丙寅' }, { pos: 'hour', gz: '戊子' },
  ],
});
eq(r12.name, '正官格', '支持 {pos,gz} 四柱数组');

// ── 十神底层自检 ──
eq(shiShen('丙', '癸'), '正官', '丙见癸 → 正官');
eq(shiShen('甲', '甲'), '比肩', '甲见甲 → 比肩');
eq(shiShen('甲', '己'), '正财', '甲见己 → 正财');
eq(shiShen('甲', '庚'), '七杀', '甲见庚 → 七杀');
eq(shiShen('甲', '壬'), '偏印', '甲见壬 → 偏印');

// ── 确定性 ──
eq(JSON.stringify(pick('己巳/丙子/丙寅/戊子')), JSON.stringify(r1), '同参两次调用结果一致');

// ── 异常 ──
let e1 = null;
try { pickGeju({ pillars: P('己巳/丙子/丙寅') }); } catch (e) { e1 = e.message; }
assert(/E_PILLARS/.test(e1 || ''), '三柱抛 E_PILLARS');
let e2 = null;
try { pickGeju({ pillars: P('己巳/丙子/丙寅/戊X') }); } catch (e) { e2 = e.message; }
assert(/E_PILLARS/.test(e2 || ''), '非法干支抛 E_PILLARS');
let e3 = null;
try { pickGeju({}); } catch (e) { e3 = e.message; }
assert(/E_PILLARS/.test(e3 || ''), '缺四柱抛 E_PILLARS');

done('geju');
