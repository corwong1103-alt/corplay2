// src/cal/jieqi.test.mjs — 节气模块自测（独立运行：node src/cal/jieqi.test.mjs）
// 覆盖：双数据源时刻、分钟粒度换月/换年、前后节气定位、展示文案、越界、拍平表不变量。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assert, eq, done } from '../util/assert.js';
import { mk, addMinutes, parse } from '../util/moment.js';
import {
  TERMS, JIE, SOURCES, loadTable, termAt, monthZhi, isAfterLichun, jieqiForDisplay,
  monthZhiProv, isAfterLichunProv,
} from './jieqi.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, 'jieqi.js'), 'utf8');

// —— 0. 铁律静态扫描 ——
assert(!/Date\.now\s*\(|Math\.random\s*\(|new Date\s*\(\s*\)/.test(src), '确定性：模块内无 Date.now / Math.random / 无参 new Date');
assert(!/fetch\s*\(|\brequire\s*\(\s*['"]|createRequire/.test(src), '零依赖：模块内无 fetch / require');
const imports = [...src.matchAll(/\bfrom\s+'([^']+)'/g)].map((m) => m[1]);
assert(
  imports.length > 0 && imports.every((s) => s.startsWith('.') || /^node:(fs|path|url|module)$/.test(s)),
  'import 仅限本地相对路径与 node 白名单',
);
assert(!/from\s+'[^']*vendor|require\s*\(\s*['"][^'"]*vendor/.test(src), '节气一律读表，不 import vendor/lunar.js');

// —— 1. 表结构与两源差异 ——
eq(TERMS.length, 24, 'TERMS 24 项');
eq(TERMS[0], '小寒', 'TERMS 从「小寒」起（1 月）');
eq(TERMS[23], '冬至', 'TERMS 止于「冬至」');
eq(JIE.length, 12, 'JIE 12 节');
eq(JIE[0], '立春', 'JIE 从「立春」起（寅月）');
eq(JIE[11], '小寒', 'JIE 末为「小寒」（丑月）');
assert(JIE.every((n) => TERMS.includes(n)), '12 节都属 24 节气');
eq(SOURCES, ['lunar-js', 'wz'], '双数据源 lunar-js / wz');

const t1 = loadTable('lunar-js');
const t2 = loadTable('wz');
const at = (tb, y, n) => (tb.years[String(y)].find((r) => r[0] === n) || [])[1];

// 要求 1：2024 立春 两源
eq(at(t1, 2024, '立春'), '2024-02-04 16:27:07', 'lunar-js 2024 立春 = 16:27:07');
eq(at(t2, 2024, '立春'), '2024-02-04 16:26:53', 'wz 2024 立春 = 16:26:53（覆盖生效）');
assert(t2.meta.overrides && t2.meta.overrides.applied.includes('立春@2024'), 'wz meta 记录了已应用的覆盖');
assert(t1.meta.overrides === undefined, 'lunar-js 不带覆盖元数据');

// 要求 2：1989 大雪 / 1990 小寒 两源完全一致
for (const [label, tb] of [['lunar-js', t1], ['wz', t2]]) {
  eq(at(tb, 1989, '大雪'), '1989-12-07 11:20:57', `${label} 1989 大雪 = 11:20:57`);
  eq(at(tb, 1990, '小寒'), '1990-01-05 22:33:14', `${label} 1990 小寒 = 22:33:14`);
}
eq(t2.years['2024'].length, 24, 'wz 2024 年仍 24 条');
eq(t2.years['1989'][23][1], '1989-12-22 05:22:00', '未覆盖年份原样保留（1989 冬至）');

// —— 2. 要求 3：分钟粒度换月 ——
eq(monthZhi(mk(2024, 2, 4, 16, 26), 'lunar-js'), '丑', 'lunar-js 16:26（早于 16:27:07）→ 丑月');
eq(monthZhi(mk(2024, 2, 4, 16, 27), 'lunar-js'), '寅', 'lunar-js 16:27（= 节气分钟）→ 寅月');
eq(monthZhi(mk(2024, 2, 4, 16, 28), 'lunar-js'), '寅', 'lunar-js 16:28 → 寅月');
eq(monthZhi(mk(2024, 2, 4, 16, 26), 'wz'), '寅', 'wz 16:26（= 16:26:53 的分钟）→ 寅月');
eq(monthZhi(mk(2024, 2, 4, 16, 25), 'wz'), '丑', 'wz 16:25 → 丑月');
eq(monthZhi(mk(1990, 1, 1, 0, 0), 'lunar-js'), '子', '1990-01-01 属子月（大雪后，黄金集 T0007 月柱丙子）');
eq(monthZhi(mk(2024, 1, 20, 22, 30), 'lunar-js'), '丑', '中气大寒不换月：仍为丑月');

// —— 3. 要求 4/5：前后节气定位与立春换年 ——
const r1 = termAt(mk(2024, 2, 4, 16, 26), 'lunar-js');
eq(r1.prev.name, '大寒', '16:26 前一节气 = 大寒（1/20，中气不换月）');
eq(r1.prev.atText, '2024-01-20 22:07:22', '大寒时刻文本');
eq(r1.next.name, '立春', '16:26 后一节气 = 立春');
eq(r1.next.atText, '2024-02-04 16:27:07', '立春时刻文本');
eq(r1.next.idx, r1.prev.idx + 1, 'prev/next 在拍平表中相邻');
assert(r1.prev.at && r1.prev.at.y === 2024 && r1.prev.at.m === 1 && r1.prev.at.h === 22, 'prev.at 是 Moment 对象');
const r2 = termAt(mk(2024, 2, 4, 16, 28), 'lunar-js');
eq(r2.prev.name, '立春', '16:28 已过立春');
eq(r2.next.name, '雨水', '16:28 后一节气 = 雨水');
const r3 = termAt(mk(2024, 2, 4, 16, 26), 'wz');
eq(r3.prev.name, '立春', 'wz 16:26 已过立春（覆盖后）');
eq(r3.prev.atText, '2024-02-04 16:26:53', 'wz 立春时刻文本');
assert(r3.prev.idx === r2.prev.idx, '两源同一条立春的全局序号一致');

assert(isAfterLichun(mk(2024, 2, 4, 16, 26), 'lunar-js') === false, 'lunar-js 16:26 未过立春');
assert(isAfterLichun(mk(2024, 2, 4, 16, 27), 'lunar-js') === true, 'lunar-js 16:27 已过立春（分钟粒度）');
assert(isAfterLichun(mk(2024, 2, 4, 16, 26), 'wz') === true, 'wz 16:26 已过立春');
assert(isAfterLichun(mk(1990, 1, 1, 0, 0), 'lunar-js') === false, '1990-01-01 未过 1990 立春（属己巳年）');
assert(isAfterLichun(mk(1990, 2, 5, 0, 0), 'lunar-js') === true, '1990-02-05 已过 1990 立春');

// —— 4. 要求 6：展示用（相距天/小时）——
const d1 = jieqiForDisplay(mk(2024, 2, 10, 0, 0), 'lunar-js');
eq(d1.prev.name, '立春', '2024-02-10 前一节气 = 立春');
eq([d1.prev.days, d1.prev.hours, d1.prev.minutes], [5, 7, 33], '距立春 5 天 7 小时 33 分');
eq(d1.next.name, '雨水', '2024-02-10 后一节气 = 雨水');
eq([d1.next.days, d1.next.hours, d1.next.minutes], [9, 12, 13], '距雨水 9 天 12 小时 13 分');
assert(d1.text.startsWith('出生于立春后5天7小时'), '展示文本以「出生于…后」开头');
assert(d1.prov && d1.prov.rule && d1.prov.source && d1.prov.basis, '展示文本带 prov 出处');
const d2 = jieqiForDisplay(mk(2024, 2, 4, 16, 26), 'wz');
eq([d2.prev.days, d2.prev.hours, d2.prev.minutes], [0, 0, 0], 'wz 16:26 恰在立春分钟上：相距 0');
eq(d2.text, '出生于立春后0天0小时0分', 'wz 边界展示文本');

// —— 5. 要求 7：越界与非法输入 ——
const throws = (fn, re, msg) => {
  try { fn(); assert(false, msg + '（未抛错）'); }
  catch (e) { assert(re.test(String(e.message)), msg + `（实际：${e.message}）`); }
};
throws(() => termAt(mk(1899, 12, 31, 23, 59), 'lunar-js'), /E_OUT_OF_RANGE/, '1899-12-31 早于表起点 → E_OUT_OF_RANGE');
throws(() => termAt(mk(1900, 1, 1, 0, 0), 'lunar-js'), /E_OUT_OF_RANGE/, '1900-01-01 早于首个节气 → E_OUT_OF_RANGE');
throws(() => termAt(mk(2100, 12, 31, 0, 0), 'lunar-js'), /E_OUT_OF_RANGE/, '2100-12-31 晚于表终点 → E_OUT_OF_RANGE');
throws(() => monthZhi(mk(1899, 12, 31), 'lunar-js'), /E_OUT_OF_RANGE/, 'monthZhi 越界同样抛错');
throws(() => isAfterLichun(mk(1899, 6, 1), 'lunar-js'), /E_OUT_OF_RANGE/, 'isAfterLichun 越界抛错');
throws(() => loadTable('nope'), /E_BAD_SOURCE/, '未知数据源 → E_BAD_SOURCE');
throws(() => termAt(mk(2024, 13, 1), 'lunar-js'), /E_INVALID_DATE/, '月份非法 → E_INVALID_DATE');
throws(() => termAt(mk(2023, 2, 30), 'lunar-js'), /E_INVALID_DATE/, '2/30 非法 → E_INVALID_DATE');
throws(() => termAt(mk(2024, 1, 1, 24, 0), 'lunar-js'), /E_INVALID_DATE/, '24 时非法 → E_INVALID_DATE');
throws(() => termAt(mk(2024, 2, 4, 16, 26, 0), 'nope'), /E_BAD_SOURCE/, 'termAt 也校验数据源');

// 表尾之后（2100-12-22 冬至之后）termAt 抛错，但 monthZhi 只依赖前一个节，仍可算
eq(monthZhi(mk(2100, 12, 25), 'lunar-js'), '子', '2100-12-25 仍为子月（表尾只需前一节）');
eq(monthZhi(mk(2100, 12, 31, 23, 59), 'lunar-js'), '子', '2100-12-31 仍为子月');
throws(() => termAt(mk(2100, 12, 25), 'lunar-js'), /E_OUT_OF_RANGE/, 'table 尾部 termAt 无 next → 抛错');

// —— 6. 表不变量：每个「节」的分钟边界前后各换一次月 ——
const EXPECT = { 立春: '寅', 惊蛰: '卯', 清明: '辰', 立夏: '巳', 芒种: '午', 小暑: '未', 立秋: '申', 白露: '酉', 寒露: '戌', 立冬: '亥', 大雪: '子', 小寒: '丑' };
const rows2023 = t1.years['2023'];
let checked = 0;
for (let i = 0; i < JIE.length; i++) {
  const name = JIE[i];
  const row = rows2023.find((r) => r[0] === name);
  assert(!!row, '2023 年有节气 ' + name);
  const when = parse(row[1]);
  const before = EXPECT[JIE[(i - 1 + JIE.length) % JIE.length]];
  eq(monthZhi(when, 'lunar-js'), EXPECT[name], `${row[1]} 起为 ${EXPECT[name]} 月`);
  eq(monthZhi(addMinutes(when, -1), 'lunar-js'), before, `${row[1]} 前 1 分钟仍为 ${before} 月`);
  checked += 2;
}
assert(checked === 24, '12 个节 × 前后边界共 24 次校验');

// —— 7. 副本隔离：改 loadTable 返回值不影响内部缓存/其他源 ——
const mut = loadTable('lunar-js');
mut.years['2024'][2][1] = '9999-01-01 00:00:00';
eq(at(loadTable('lunar-js'), 2024, '立春'), '2024-02-04 16:27:07', 'loadTable 返回独立副本，改不坏缓存');
eq(at(loadTable('wz'), 2024, '立春'), '2024-02-04 16:26:53', 'wz 覆盖不污染 lunar-js');

// —— 8. prov 包装 ——
const p = monthZhiProv(mk(2024, 2, 4, 16, 26), 'lunar-js');
eq(p.value, '丑', 'monthZhiProv.value = 丑');
assert(p.rule === 'JQ-节令定月' && p.source.includes('lunar-js') && p.basis.length > 0, 'monthZhiProv 带 rule/source/basis');
const p2 = isAfterLichunProv(mk(2024, 2, 4, 16, 26), 'wz');
eq(p2.value, true, 'isAfterLichunProv.value = true');

done('src/cal/jieqi');
