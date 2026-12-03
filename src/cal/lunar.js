// 农历换算模块：农历 ↔ 公历。
// 实现只用 vendor/lunar.js（6tail/lunar-javascript，MIT，本地文件，经 createRequire 载入）。
// 铁律：本模块**不得**用它算节气（节气一律读 data/jieqi 的表，见 src/cal/jieqi.js）。
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// vendor 是普通 CommonJS 包，require 后拿到 { Solar, Lunar, SolarUtil, ... }
const LunarJS = require('../../vendor/lunar.js');

// 支持范围（与 data/jieqi 表一致的 1900–2100；农历年允许 1899，因为 1900-01-01 属农历 1899 年腊月）
export const LUNAR_YEAR_MIN = 1899;
export const LUNAR_YEAR_MAX = 2100;
export const SOLAR_YEAR_MIN = 1900;
export const SOLAR_YEAR_MAX = 2100;

// —— 基础校验（不依赖 Date，纯算术）——
function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function solarDaysInMonth(y, m) {
  if (m === 2) return isLeapYear(y) ? 29 : 28;
  return MDAYS[m - 1];
}
function needInt(v, name, lo, hi) {
  if (!Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`E_INVALID_DATE: ${name}=${v} 必须是 ${lo}..${hi} 的整数`);
  }
  return v;
}
// 年份越界单独给 E_OUT_OF_RANGE（「超出支持范围」与「日期不存在」是两类问题）
function needYear(v, name, lo, hi) {
  if (!Number.isInteger(v)) throw new Error(`E_INVALID_DATE: ${name}=${v} 必须是整数`);
  if (v < lo || v > hi) throw new Error(`E_OUT_OF_RANGE: ${name} ${v} 超出 ${lo}–${hi} 支持范围`);
  return v;
}
function needSolarYmd(y, m, d) {
  needYear(y, '公历年', SOLAR_YEAR_MIN, SOLAR_YEAR_MAX);
  needInt(m, '公历月', 1, 12);
  needInt(d, '公历日', 1, solarDaysInMonth(y, m));
}

// 农历 → 公历。{y,m,d,isLeap} → {y,m,d}（只到日粒度，时分秒由调用方拼）
// isLeap=true 表示闰月；该年无此闰月时 lunar.js 会抛错，这里统一转成 E_INVALID_DATE。
export function lunarToSolar(lunar) {
  if (!lunar || typeof lunar !== 'object') throw new Error('E_INVALID_DATE: lunar 必须是 {y,m,d,isLeap}');
  const y = needYear(lunar.y, '农历年', LUNAR_YEAR_MIN, LUNAR_YEAR_MAX);
  const m = needInt(lunar.m, '农历月', 1, 12);
  const d = needInt(lunar.d, '农历日', 1, 30);
  const isLeap = Boolean(lunar.isLeap);
  let solar;
  try {
    // lunar.js 约定：闰月用负数月份，如 2023 闰二月 = -2
    solar = LunarJS.Lunar.fromYmd(y, isLeap ? -m : m, d).getSolar();
  } catch (e) {
    const msg = e && e.message ? e.message : String(e);
    throw new Error(`E_INVALID_DATE: 农历 ${y}-${isLeap ? '闰' : ''}${m}-${d} 非法（${msg}）`);
  }
  const out = { y: solar.getYear(), m: solar.getMonth(), d: solar.getDay() };
  if (out.y < SOLAR_YEAR_MIN || out.y > SOLAR_YEAR_MAX) {
    throw new Error(
      `E_OUT_OF_RANGE: 农历 ${y}-${isLeap ? '闰' : ''}${m}-${d} 对应公历 ${out.y}-${out.m}-${out.d}，超出 ${SOLAR_YEAR_MIN}–${SOLAR_YEAR_MAX} 表范围`,
    );
  }
  return out;
}

// 公历 → 农历。{y,m,d} → {y,m,d,isLeap,cnm,cnd,cnYear}
// cnm 为月名（闰月带「闰」字，如「闰二」），cnd 为日名（如「廿五」），cnYear 为汉字年份（如「一九八九年」）。
export function solarToLunar(solar) {
  if (!solar || typeof solar !== 'object') throw new Error('E_INVALID_DATE: solar 必须是 {y,m,d}');
  const y = solar.y;
  const m = solar.m;
  const d = solar.d;
  needSolarYmd(y, m, d);
  let lu;
  try {
    lu = LunarJS.Solar.fromYmd(y, m, d).getLunar();
  } catch (e) {
    const msg = e && e.message ? e.message : String(e);
    throw new Error(`E_INVALID_DATE: 公历 ${y}-${m}-${d} 换算失败（${msg}）`);
  }
  const lm = lu.getMonth(); // 闰月为负
  return {
    y: lu.getYear(),
    m: Math.abs(lm),
    d: lu.getDay(),
    isLeap: lm < 0,
    cnm: lu.getMonthInChinese(),
    cnd: lu.getDayInChinese(),
    cnYear: lu.getYearInChinese() + '年',
  };
}
