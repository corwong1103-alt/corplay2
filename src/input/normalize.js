// 输入归一化：把 ChartInput 的 solar / lunar 两种录入口径统一成 civil Moment，
// 并把真太阳时、早晚子时、节气源、人元司令流派等参数校验后原样透传。
// 不做 IO、不打印、不用 Date.now / Math.random；非法输入一律抛带错误码的 Error。
import { mk, parse, fmt } from '../util/moment.js';
import { lunarToSolar, solarDaysInMonth, SOLAR_YEAR_MIN, SOLAR_YEAR_MAX } from '../cal/lunar.js';
import { SOURCES } from '../cal/jieqi.js';

// 性别白名单（契约 §2）
export const SEX = ['male', 'female'];
// 人元司令流派白名单（契约 §2）
export const RYSL = [
  'zipingzhenquan', 'sanmingtonghui', 'yuanhaiziping',
  'shenfengtongkao', 'xingpinghuihai', 'wanyuwu',
];
// 小运口径白名单（HB-13）：child=童限（默认，起运前逐年）；full=旧行为 110 柱
export const XIAOYUN_MODES = ['child', 'full'];
export const DEFAULTS = Object.freeze({
  lng: 120.0,
  tzOffsetMin: 480,
  truesolar: true,
  lateZi: false,
  jieqiSource: 'lunar-js',
  rysl: 'zipingzhenquan',
  xiaoyunMode: 'child',
});

function needInt(v, name, lo, hi, code = 'E_INVALID_DATE') {
  if (!Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`${code}: ${name}=${v} 必须是 ${lo}..${hi} 的整数`);
  }
  return v;
}

// 公历日期/时刻校验（2/30、13 月、24 时等都在这里挡住）
function checkCivil(t, label) {
  if (!Number.isInteger(t.y)) throw new Error(`E_INVALID_DATE: ${label}年 y=${t.y} 必须是整数`);
  if (t.y < SOLAR_YEAR_MIN || t.y > SOLAR_YEAR_MAX) {
    throw new Error(`E_OUT_OF_RANGE: ${label} ${t.y} 年超出 ${SOLAR_YEAR_MIN}–${SOLAR_YEAR_MAX} 支持范围`);
  }
  needInt(t.m, label + '月 m', 1, 12);
  needInt(t.d, label + '日 d', 1, solarDaysInMonth(t.y, t.m));
  needInt(t.h, label + '时 h', 0, 23);
  needInt(t.mi, label + '分 mi', 0, 59);
  needInt(t.s, label + '秒 s', 0, 59);
  return t;
}

// 公历输入：既接受 {y,m,d,h,mi,s} 对象（golden/CLI 解析后），也接受 "YYYY-MM-DD HH:mm[:ss]" 字符串
// （tests/golden.json 直接给的是字符串）。
function toCivilSolar(value) {
  if (typeof value === 'string') {
    const t = parse(value); // 格式非法时抛 E_INVALID_DATE
    checkCivil(t, 'solar ');
    if (!/[ T]\d{1,2}:\d{1,2}/.test(value.trim())) throw new Error('E_UNKNOWN_TIME: 必须明确提供出生小时，日期字符串不能当作零点');
    return { civil: t, fromString: true };
  }
  if (!value || typeof value !== 'object') {
    throw new Error('E_INVALID_DATE: mode=solar 需要 solar:{y,m,d,h,mi,s} 或 "YYYY-MM-DD HH:mm" 字符串');
  }
  const t = mk(
    value.y, value.m, value.d,
    value.h == null ? 0 : value.h,
    value.mi == null ? 0 : value.mi,
    value.s == null ? 0 : value.s,
  );
  checkCivil(t, 'solar ');
  if (value.h == null) throw new Error('E_UNKNOWN_TIME: 必须明确提供出生小时，未知时辰不能当作零点');
  return { civil:t, fromString: false };
}

// 农历输入：{y,m,d,isLeap,h,mi,s}；换算失败（闰月不存在、月大月小不符）由 lunarToSolar 抛 E_INVALID_DATE
function toCivilLunar(value) {
  if (!value || typeof value !== 'object') {
    throw new Error('E_INVALID_DATE: mode=lunar 需要 lunar:{y,m,d,isLeap,h,mi,s}');
  }
  const y = value.y;
  const m = value.m;
  const d = value.d;
  if (!Number.isInteger(y)) throw new Error(`E_INVALID_DATE: 农历年 y=${y} 必须是整数`);
  if (y < 1899 || y > SOLAR_YEAR_MAX) {
    throw new Error(`E_OUT_OF_RANGE: 农历年 ${y} 超出 1899–${SOLAR_YEAR_MAX} 支持范围`);
  }
  needInt(m, '农历月 m', 1, 12);
  needInt(d, '农历日 d', 1, 30);
  const isLeap = value.isLeap == null ? false : value.isLeap;
  if (typeof isLeap !== 'boolean') throw new Error('E_INVALID_INPUT: lunar.isLeap 必须是布尔值');
  const h = value.h == null ? 0 : value.h;
  const mi = value.mi == null ? 0 : value.mi;
  const s = value.s == null ? 0 : value.s;
  needInt(h, '农历时 h', 0, 23);
  needInt(mi, '农历分 mi', 0, 59);
  needInt(s, '农历秒 s', 0, 59);

  const solar = lunarToSolar({ y, m, d, isLeap }); // 内部已校验闰月是否存在、月内日数
  const civil = checkCivil(mk(solar.y, solar.m, solar.d, h, mi, s), 'lunar→solar ');
  if (value.h == null) throw new Error('E_UNKNOWN_TIME: 必须明确提供农历出生小时');
  return { civil, lunar: { y, m, d, isLeap, h, mi, s } };
}

function optBool(input, key, dflt, used) {
  const v = input[key];
  if (v == null) { used.push(key); return dflt; }
  if (typeof v !== 'boolean') throw new Error(`E_INVALID_INPUT: ${key} 必须是布尔值，收到 ${typeof v}`);
  return v;
}
function optNum(input, key, dflt, lo, hi, used, mustInt = false) {
  const v = input[key];
  if (v == null) { used.push(key); return dflt; }
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`E_INVALID_INPUT: ${key} 必须是数字`);
  if (mustInt && !Number.isInteger(v)) throw new Error(`E_INVALID_INPUT: ${key} 必须是整数`);
  if (v < lo || v > hi) throw new Error(`E_INVALID_INPUT: ${key}=${v} 超出 ${lo}..${hi}`);
  return v;
}
function optEnum(input, key, dflt, allowed, used) {
  const v = input[key];
  if (v == null) { used.push(key); return dflt; }
  if (!allowed.includes(v)) throw new Error(`E_INVALID_INPUT: ${key}=${v} 不在 ${allowed.join('/')} 内`);
  return v;
}

// 主入口：normalize(input) → 规范对象
//   {civil, sex, lng, tzOffsetMin, truesolar, lateZi, jieqiSource, rysl, xiaoyunMode, notes}
// notes 为字符串数组（给上层直接并进 meta.caveats）。mode='pillars' 需先经 src/read/anticipate.js 反查。
export function normalize(input) {
  if (!input || typeof input !== 'object') throw new Error('E_INVALID_INPUT: input 必须是对象');

  const notes = [];
  const used = [];
  const mode = input.mode == null ? 'solar' : input.mode;

  // —— 参数校验与透传（先做，失败早报）——
  if (input.sex == null) throw new Error('E_INVALID_SEX: 缺少 sex（male/female）');
  if (!SEX.includes(input.sex)) throw new Error(`E_INVALID_SEX: sex=${input.sex} 只能是 ${SEX.join(' / ')}`);
  const sex = input.sex;
  const lng = optNum(input, 'lng', DEFAULTS.lng, -180, 180, used);
  const tzOffsetMin = optNum(input, 'tzOffsetMin', DEFAULTS.tzOffsetMin, -1440, 1440, used, true);
  const truesolar = optBool(input, 'truesolar', DEFAULTS.truesolar, used);
  const lateZi = optBool(input, 'lateZi', DEFAULTS.lateZi, used);
  const jieqiSource = optEnum(input, 'jieqiSource', DEFAULTS.jieqiSource, SOURCES, used);
  const rysl = optEnum(input, 'rysl', DEFAULTS.rysl, RYSL, used);
  // 小运口径（HB-13）：默认 child（童限）；非法值报 E_INVALID_INPUT，不静默降级
  const xiaoyunMode = optEnum(input, 'xiaoyunMode', DEFAULTS.xiaoyunMode, XIAOYUN_MODES, used);

  for (const key of ['unknowhour','unknownhour','unknownHour']) {
    if (input[key] != null && input[key] !== false) throw new Error('E_UNKNOWN_TIME: 不支持未知时辰完整四柱');
  }

  // —— 日期归一化 ——
  let civil;
  if (mode === 'solar') {
    const r = toCivilSolar(input.solar);
    civil = r.civil;
    if (r.fromString) notes.push('solar 字符串已按「无时区墙钟」解析为 Moment');
    notes.push(`公历 ${fmt(civil)} 直用（真太阳时修正由 src/input/truesolar.js 负责）`);
  } else if (mode === 'lunar') {
    const r = toCivilLunar(input.lunar);
    civil = r.civil;
    const L = r.lunar;
    notes.push(`农历 ${L.y} 年${L.isLeap ? '闰' : ''}${L.m} 月${L.d} 日 ${fmt(civil).slice(11)} → 公历 ${fmt(civil).slice(0, 10)}`);
  } else if (mode === 'pillars') {
    // 四柱反查不在本模块做（契约 §3.5）
    throw new Error('E_MODE_PILLARS: mode=pillars 需先由 src/read/anticipate.js 反查出公历再归一化');
  } else {
    throw new Error(`E_BAD_MODE: 未知 mode=${mode}（只支持 solar / lunar / pillars）`);
  }

  // —— 透传参数的说明性 notes（顺序固定，便于快照对比）——
  if (used.length) {
    const parts = used.map((k) => `${k}=${String(DEFAULTS[k])}`);
    notes.push(`未提供参数，取默认值：${parts.join(', ')}`);
  }
  if (jieqiSource === 'wz') {
    notes.push('节气源 wz：仅覆盖已实测到的节气时刻，未覆盖项回落 lunar-js（D3）');
  }
  if (!truesolar) {
    notes.push('真太阳时已关闭：civil 直接作为与节气比较的墙钟');
  } else if (lng === tzOffsetMin / 4) {
    notes.push(`经度 ${lng} 等于标准子午线 ${tzOffsetMin / 4}：按站点特判整段跳过真太阳时修正（D9），非天文规则`);
  }
  if (lateZi) {
    notes.push('早晚子时：23:00–24:00 作当日夜子时，日柱不变、时柱仍为子（D4）');
  }
  notes.push('节气比较按分钟粒度（D1）');

  return { civil, sex, lng, tzOffsetMin, truesolar, lateZi, jieqiSource, rysl, xiaoyunMode, notes };
}
