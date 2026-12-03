// src/cal/lunar.test.mjs — 农历换算自测（独立运行：node src/cal/lunar.test.mjs）
// 覆盖：公历↔农历双向、闰月、月名日名、边界年份、非法日期、往返一致。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assert, eq, done } from '../util/assert.js';
import {
  lunarToSolar, solarToLunar, solarDaysInMonth,
  LUNAR_YEAR_MIN, LUNAR_YEAR_MAX, SOLAR_YEAR_MIN, SOLAR_YEAR_MAX,
} from './lunar.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, 'lunar.js'), 'utf8');
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

// —— 0. 铁律静态扫描 ——
assert(!/Date\.now\s*\(|Math\.random\s*\(|new Date\s*\(\s*\)/.test(code), '确定性：模块内无 Date.now / Math.random / 无参 new Date');
assert(!/fetch\s*\(|\bhttps?\b|\bnet\b/.test(code), '零依赖：模块内无 fetch / http / net');
assert(/createRequire/.test(code) && /vendor\/lunar\.js/.test(code), '只用 createRequire 载入本地 vendor/lunar.js');
assert(!/getJieQi/.test(code), '不用 lunar.js 的节气接口（节气一律读表）');
const imports = [...code.matchAll(/\bfrom\s+'([^']+)'/g)].map((m) => m[1]);
assert(
  imports.every((s) => s.startsWith('.') || /^node:(fs|path|url|module)$/.test(s)),
  'import 仅限本地相对路径与 node 白名单',
);
eq([SOLAR_YEAR_MIN, SOLAR_YEAR_MAX, LUNAR_YEAR_MIN, LUNAR_YEAR_MAX], [1900, 2100, 1899, 2100], '支持范围 1900–2100（农历年下探 1899）');

// —— 1. 要求 6：1990-01-01 = 农历 1989 年腊月初五 ——
eq(solarToLunar({ y: 1990, m: 1, d: 1 }), {
  y: 1989, m: 12, d: 5, isLeap: false, cnm: '腊', cnd: '初五', cnYear: '一九八九年',
}, '1990-01-01 → 农历 1989 年腊月初五');

// —— 2. 要求 6：2023-04-15 = 农历 闰二月廿五；lunarToSolar 反查 ——
eq(solarToLunar({ y: 2023, m: 4, d: 15 }), {
  y: 2023, m: 2, d: 25, isLeap: true, cnm: '闰二', cnd: '廿五', cnYear: '二〇二三年',
}, '2023-04-15 → 农历 2023 年闰二月廿五');
eq(lunarToSolar({ y: 2023, m: 2, d: 25, isLeap: true }), { y: 2023, m: 4, d: 15 }, '闰二月廿五 → 2023-04-15');
eq(lunarToSolar({ y: 2023, m: 2, d: 25, isLeap: false }), { y: 2023, m: 3, d: 16 }, '非闰二月廿五 → 2023-03-16（T0017/T0018 对照）');
eq(lunarToSolar({ y: 1989, m: 12, d: 5 }), { y: 1990, m: 1, d: 1 }, '农历 1989 年腊月初五 → 1990-01-01');
eq(lunarToSolar({ y: 2023, m: 2, d: 1, isLeap: true }), { y: 2023, m: 3, d: 22 }, '2023 闰二月初一 → 2023-03-22');
eq(solarToLunar({ y: 2023, m: 3, d: 22 }), {
  y: 2023, m: 2, d: 1, isLeap: true, cnm: '闰二', cnd: '初一', cnYear: '二〇二三年',
}, '2023-03-22 → 闰二月初一');
assert(lunarToSolar({ y: 2023, m: 2, d: 1 }) .d === 20, '同一月数非闰版本的日期不同（闰月标志生效）');

// —— 3. 边界年份 ——
eq(lunarToSolar({ y: 1899, m: 12, d: 1 }), { y: 1900, m: 1, d: 1 }, '农历 1899 年腊月初一 → 1900-01-01');
eq(lunarToSolar({ y: 2100, m: 12, d: 1 }), { y: 2100, m: 12, d: 31 }, '农历 2100 年腊月初一 → 2100-12-31');
eq(solarToLunar({ y: 1900, m: 1, d: 1 }), {
  y: 1899, m: 12, d: 1, isLeap: false, cnm: '腊', cnd: '初一', cnYear: '一八九九年',
}, '1900-01-01 → 农历 1899 年腊月初一');
eq(solarToLunar({ y: 2100, m: 12, d: 31 }), {
  y: 2100, m: 12, d: 1, isLeap: false, cnm: '腊', cnd: '初一', cnYear: '二一〇〇年',
}, '2100-12-31 → 农历 2100 年腊月初一');

// —— 4. 往返一致 ——
const round = [[1990, 1, 1], [1900, 1, 1], [2023, 3, 22], [2023, 4, 15], [2024, 2, 4], [2100, 12, 31]];
for (const [y, m, d] of round) {
  const L = solarToLunar({ y, m, d });
  const S = lunarToSolar(L);
  eq(S, { y, m, d }, `公历 ${y}-${m}-${d} → 农历 → 公历 往返一致`);
  const L2 = solarToLunar(S);
  eq(L2, L, `农历 ${L.y}-${L.isLeap ? '闰' : ''}${L.m}-${L.d} → 公历 → 农历 往返一致`);
}
const lunarRound = [
  { y: 1989, m: 12, d: 5, isLeap: false },
  { y: 2023, m: 2, d: 25, isLeap: true },
  { y: 2023, m: 2, d: 25, isLeap: false },
];
for (const L of lunarRound) {
  const S = lunarToSolar(L);
  const back = solarToLunar(S);
  eq([back.y, back.m, back.d, back.isLeap], [L.y, L.m, L.d, L.isLeap], `农历往返 ${L.y}-${L.m}-${L.d}(闰=${L.isLeap})`);
}

// —— 5. 公历月天数（自校验用，不依赖 Date）——
eq(solarDaysInMonth(2024, 2), 29, '2024 年 2 月 29 天（闰年）');
eq(solarDaysInMonth(2023, 2), 28, '2023 年 2 月 28 天');
eq(solarDaysInMonth(1900, 2), 28, '1900 年 2 月 28 天（整百不闰）');
eq(solarDaysInMonth(2000, 2), 29, '2000 年 2 月 29 天（四百年闰）');
eq(solarDaysInMonth(2023, 4), 30, '4 月 30 天');

// —— 6. 非法输入 ——
const throws = (fn, re, msg) => {
  try { fn(); assert(false, msg + '（未抛错）'); }
  catch (e) { assert(re.test(String(e.message)), msg + `（实际：${e.message}）`); }
};
throws(() => solarToLunar({ y: 2023, m: 2, d: 30 }), /E_INVALID_DATE/, '2/30 非法 → E_INVALID_DATE');
throws(() => solarToLunar({ y: 2023, m: 13, d: 1 }), /E_INVALID_DATE/, '13 月非法 → E_INVALID_DATE');
throws(() => solarToLunar({ y: 2023, m: 4, d: 31 }), /E_INVALID_DATE/, '4/31 非法 → E_INVALID_DATE');
throws(() => solarToLunar({ y: 1899, m: 6, d: 1 }), /E_OUT_OF_RANGE/, '公历 1899 越界 → E_OUT_OF_RANGE');
throws(() => solarToLunar({ y: 2101, m: 1, d: 1 }), /E_OUT_OF_RANGE/, '公历 2101 越界 → E_OUT_OF_RANGE');
throws(() => solarToLunar(null), /E_INVALID_DATE/, 'solar 为空 → E_INVALID_DATE');
throws(() => lunarToSolar({ y: 2023, m: 1, d: 31 }), /E_INVALID_DATE/, '农历正月只有 29 天，31 日 → E_INVALID_DATE');
throws(() => lunarToSolar({ y: 2023, m: 1, d: 1, isLeap: true }), /E_INVALID_DATE/, '2023 闰月在二月，闰正月 → E_INVALID_DATE');
throws(() => lunarToSolar({ y: 2023, m: 13, d: 1 }), /E_INVALID_DATE/, '农历 13 月 → E_INVALID_DATE');
throws(() => lunarToSolar({ y: 2023, m: 0, d: 1 }), /E_INVALID_DATE/, '农历 0 月 → E_INVALID_DATE');
throws(() => lunarToSolar({ y: 2023, m: 2, d: 0 }), /E_INVALID_DATE/, '农历 0 日 → E_INVALID_DATE');
throws(() => lunarToSolar({ y: 1898, m: 12, d: 1 }), /E_OUT_OF_RANGE/, '农历 1898 越界 → E_OUT_OF_RANGE');
throws(() => lunarToSolar(undefined), /E_INVALID_DATE/, 'lunar 为空 → E_INVALID_DATE');

done('src/cal/lunar');
