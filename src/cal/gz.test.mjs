// src/cal/gz.test.mjs — 干支模块自测（独立运行：node src/cal/gz.test.mjs）
// 覆盖：六十甲子、年柱立春换年、五虎遁、五鼠遁、日柱锚点与连续纪日、旬空、序号与出处。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assert, eq, done } from '../util/assert.js';
import { epochDay, mk } from '../util/moment.js';
import {
  GAN, ZHI, SX, RULES, DAY_ANCHOR,
  gzIndex, gzOfIndex, yearGZ, monthGZ, hourGZ, dayGZ, kongWang, zhiIndex, ganIndex,
  yearGZProv, monthGZProv, dayGZProv, hourGZProv, kongWangProv,
} from './gz.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, 'gz.js'), 'utf8');
// 静态扫描前先剥掉注释：文件头注释里本身会提到「禁止 Date.now」等字样
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

// —— 0. 铁律静态扫描 ——
assert(!/Date\.now\s*\(|Math\.random\s*\(|new Date\s*\(\s*\)/.test(code), '确定性：模块内无 Date.now / Math.random / 无参 new Date');
assert(!/fetch\s*\(|\brequire\s*\(\s*['"]/.test(code), '零依赖：模块内无 fetch / require');
const imports = [...code.matchAll(/\bfrom\s+'([^']+)'/g)].map((m) => m[1]);
assert(
  imports.length > 0 && imports.every((s) => s.startsWith('.') || /^node:(fs|path|url|module)$/.test(s)),
  'import 仅限本地相对路径与 node 白名单',
);

// —— 1. 字表 ——
eq(GAN, ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], 'GAN 十天干');
eq(ZHI, ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'], 'ZHI 十二地支');
eq(SX.length, 12, 'SX 十二生肖');
eq([SX[0], SX[2], SX[11]], ['鼠', '虎', '猪'], '生肖首/寅/末');
eq(ganIndex('甲'), 0, "ganIndex('甲')=0");
eq(ganIndex('癸'), 9, "ganIndex('癸')=9");
eq(ganIndex(9), 9, 'ganIndex 数字原样返回');
eq(ganIndex('子'), -1, 'ganIndex 非干返回 -1');
eq(ganIndex(10), -1, 'ganIndex 越界返回 -1');
eq(zhiIndex('子'), 0, "zhiIndex('子')=0");
eq(zhiIndex('亥'), 11, "zhiIndex('亥')=11");
eq(zhiIndex(11), 11, 'zhiIndex 数字原样返回');
eq(zhiIndex('甲'), -1, 'zhiIndex 非支返回 -1');

// —— 2. 六十甲子 ——
eq(gzIndex('甲子'), 0, 'gzIndex(甲子)=0');
eq(gzIndex('乙丑'), 1, 'gzIndex(乙丑)=1');
eq(gzIndex('丙寅'), 2, 'gzIndex(丙寅)=2');
eq(gzIndex('癸亥'), 59, 'gzIndex(癸亥)=59');
eq(gzOfIndex(0), '甲子', 'gzOfIndex(0)=甲子');
eq(gzOfIndex(2), '丙寅', 'gzOfIndex(2)=丙寅');
eq(gzOfIndex(59), '癸亥', 'gzOfIndex(59)=癸亥');
eq(gzOfIndex(60), '甲子', 'gzOfIndex(60) 取模回甲子');
eq(gzOfIndex(-1), '癸亥', 'gzOfIndex(-1) 取模回癸亥');
eq(gzOfIndex(-60), '甲子', 'gzOfIndex(-60) 取模回甲子');
for (let i = 0; i < 60; i++) {
  assert(gzIndex(gzOfIndex(i)) === i, `六十甲子互逆 ${i}=${gzOfIndex(i)}`);
}
const throws = (fn, re, msg) => {
  try { fn(); assert(false, msg + '（未抛错）'); }
  catch (e) { assert(re.test(String(e.message)), msg + `（实际：${e.message}）`); }
};
throws(() => gzIndex('甲丑'), /E_BAD_GZ/, '阴阳不配 甲丑 → E_BAD_GZ');
throws(() => gzIndex('甲'), /E_BAD_GZ/, '长度不足 → E_BAD_GZ');
throws(() => gzIndex('子甲'), /E_BAD_GZ/, '干支倒序 → E_BAD_GZ');
throws(() => gzOfIndex(1.5), /E_BAD_INDEX/, '非整数序号 → E_BAD_INDEX');

// —— 3. 年柱（立春换年）——
eq(yearGZ(1984, true), '甲子', '1984 甲子年');
eq(yearGZ(1989, true), '己巳', '1989 己巳年');
eq(yearGZ(1990, false), '己巳', '1990 立春前 → 己巳（上一年）');
eq(yearGZ(1990, true), '庚午', '1990 立春后 → 庚午');
eq(yearGZ(2024, true), '甲辰', '2024 立春后 → 甲辰（T0005）');
eq(yearGZ(2024, false), '癸卯', '2024 立春前 → 癸卯（T0008）');
eq(yearGZ(1900), '庚子', '默认 isAfterLichun=true：1900 庚子');
eq(yearGZ(2100), '庚申', '2100 庚申');

// —— 4. 月柱五虎遁（要求 5）——
eq(monthGZ('己', '子'), '丙子', "monthGZ(己,子)=丙子（T0007 月柱）");
eq(monthGZ('己', 0), '丙子', '月支可传序号（子=0）');
eq(monthGZ(5, '子'), '丙子', '年干可传序号（己=5）');
eq(monthGZ('甲', '寅'), '丙寅', '甲年寅月丙寅（甲己之年丙作首）');
eq(monthGZ('乙', '寅'), '戊寅', '乙年寅月戊寅（乙庚之岁戊为头）');
eq(monthGZ('丙', '寅'), '庚寅', '丙年寅月庚寅（丙辛必定寻庚起）');
eq(monthGZ('丁', '寅'), '壬寅', '丁年寅月壬寅（丁壬壬位顺行流）');
eq(monthGZ('戊', '寅'), '甲寅', '戊年寅月甲寅（戊癸甲寅好追求）');
eq(monthGZ(0, 2), '丙寅', '数字入参：甲 + 寅(index 2) = 丙寅');
eq(monthGZ('癸', '丑'), '乙丑', '癸年丑月乙丑（寅起甲，顺行十二位）');
eq(monthGZ('己', '亥'), '乙亥', '己年亥月乙亥');
throws(() => monthGZ('子', '子'), /E_BAD_GAN/, '年干传地支 → E_BAD_GAN');
throws(() => monthGZ('甲', 'x'), /E_BAD_ZHI/, '月支非法 → E_BAD_ZHI');

// —— 5. 时柱五鼠遁（要求 5）——
eq(hourGZ('丙', '子'), '戊子', "hourGZ(丙,子)=戊子（T0007 时柱）");
eq(hourGZ('丙', 0), '戊子', '时支可传序号（子=0）');
eq(hourGZ('甲', '子'), '甲子', '甲日子时甲子（甲己还加甲）');
eq(hourGZ('乙', '子'), '丙子', '乙日子时丙子（乙庚丙作初）');
eq(hourGZ('丁', '子'), '庚子', '丁日子时庚子（丁壬庚子居）');
eq(hourGZ('戊', '子'), '壬子', '戊日子时壬子（壬子是真途）');
eq(hourGZ('丙', '午'), '甲午', '丙日午时甲午（戊子起顺推六位）');
eq(hourGZ('庚', '寅'), '戊寅', '庚日寅时戊寅');
throws(() => hourGZ('丙', '甲'), /E_BAD_ZHI/, '时支传天干 → E_BAD_ZHI');

// —— 6. 日柱锚点（要求 4）与连续纪日 ——
eq(DAY_ANCHOR.epochDay, epochDay(mk(1990, 1, 1)), '锚点 epochDay = epochDay(1990-01-01)');
eq(DAY_ANCHOR.gzIndex, gzIndex('丙寅'), '锚点序号 = gzIndex(丙寅)');
eq(epochDay(mk(1990, 1, 1)), 7305, 'epochDay(1990-01-01)=7305（1970-01-01 为 0）');
eq(dayGZ(7305), '丙寅', 'dayGZ(1990-01-01)=丙寅（T0007）');
eq(dayGZ(7306), '丁卯', 'dayGZ(1990-01-02)=丁卯（T0004）');
eq(dayGZ({ y: 1990, m: 1, d: 2 }), '丁卯', 'dayGZ 也接受 Moment 对象');
eq(dayGZ(epochDay(mk(1949, 10, 1))), '甲子', '独立锚点 1949-10-01=甲子（两者差 14702 天，14702 mod 60=2）');
eq(dayGZ(epochDay(mk(2024, 2, 4))), '戊戌', '2024-02-04 日柱戊戌（T0005）');
eq(dayGZ(epochDay(mk(2023, 3, 16))), '癸酉', '2023-03-16 日柱癸酉（T0017/T0018）');
eq(dayGZ(epochDay(mk(2023, 4, 15))), '癸卯', '2023-04-15 日柱癸卯（T0016 闰二月廿五）');
eq(dayGZ(epochDay(mk(1900, 1, 1))), '甲戌', '1900-01-01 日柱甲戌');
eq(dayGZ(epochDay(mk(2100, 12, 31))), '丁未', '2100-12-31 日柱丁未');
for (let k = 0; k < 60; k++) {
  const gz = dayGZ(7305 + k);
  assert(gz === gzOfIndex(2 + k), `连续纪日 1990-01-01+${k} 天 = ${gzOfIndex(2 + k)}`);
}
throws(() => dayGZ('x'), /E_BAD_EPOCHDAY/, '非数字 epochDay → E_BAD_EPOCHDAY');

// —— 7. 旬空（要求 5 的配套）——
eq(kongWang('甲子'), '戌亥', '甲子旬空戌亥');
eq(kongWang('甲戌'), '申酉', '甲戌旬空申酉');
eq(kongWang('甲申'), '午未', '甲申旬空午未');
eq(kongWang('甲午'), '辰巳', '甲午旬空辰巳');
eq(kongWang('甲辰'), '寅卯', '甲辰旬空寅卯');
eq(kongWang('甲寅'), '子丑', '甲寅旬空子丑');
eq(kongWang('癸亥'), '子丑', '癸亥（甲寅旬）空子丑');
eq(kongWang('丙寅'), '戌亥', '丙寅（甲子旬）空戌亥');
eq(kongWang('戊戌'), '辰巳', '戊戌（甲午旬）空辰巳');
for (let i = 0; i < 60; i += 9) {
  assert(kongWang(gzOfIndex(i)).length === 2, `旬空两位 ${gzOfIndex(i)}`);
}

// —— 8. prov 包装（D10）——
const py = yearGZProv(2024, true);
eq(py.value, '甲辰', 'yearGZProv.value=甲辰');
assert(py.rule && py.source && py.basis, 'yearGZProv 带 rule/source/basis');
eq(py.source, RULES.year.source, 'yearGZProv.source 来自 RULES.year');
eq(monthGZProv('己', '子').value, '丙子', 'monthGZProv.value=丙子');
eq(hourGZProv('丙', '子').value, '戊子', 'hourGZProv.value=戊子');
eq(dayGZProv(7305).value, '丙寅', 'dayGZProv.value=丙寅');
eq(kongWangProv('甲子').value, '戌亥', 'kongWangProv.value=戌亥');
assert(RULES.month.source.includes('五虎遁'), '月柱出处写明五虎遁');
assert(RULES.hour.source.includes('五鼠遁'), '时柱出处写明五鼠遁');

done('src/cal/gz');
