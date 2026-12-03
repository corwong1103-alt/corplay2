// 节气模块：1900–2100 节气表读取、时刻定位、月支、立春判定。
// 口径：docs/DECISIONS.md D1（一律分钟粒度比较）、D2（与真太阳时墙钟比）、D3（双数据源）。
// 数据只读 data/jieqi/*.json；不用 vendor/lunar.js 算节气（轨道上禁止）。
import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';
import { minuteKey, diffMin, fmt, parse } from '../util/moment.js';

// 24 节气，1 月「小寒」起，太阳黄经每 15° 一个
export const TERMS = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];

// 12 「节」（月建之界），按寅月起的顺序；「中气」不换月
export const JIE = ['立春', '惊蛰', '清明', '立夏', '芒种', '小暑', '立秋', '白露', '寒露', '立冬', '大雪', '小寒'];

// 节 → 月支（五虎遁的月序基础）
const JIE_ZHI = Object.freeze({
  立春: '寅', 惊蛰: '卯', 清明: '辰', 立夏: '巳', 芒种: '午', 小暑: '未',
  立秋: '申', 白露: '酉', 寒露: '戌', 立冬: '亥', 大雪: '子', 小寒: '丑',
});

// 数据源：lunar-js = 节气表原样；wz = 叠加 data/jieqi/overrides-wz.json 的实测覆盖
export const SOURCES = ['lunar-js', 'wz'];

const BASE_FILE = 'jieqi/jieqi-1900-2100.json';
const OVERRIDE_FILE = 'jieqi/overrides-wz.json';

function assertSource(source) {
  if (!SOURCES.includes(source)) {
    throw new Error(`E_BAD_SOURCE: 不支持的节气源 ${source}，只支持 ${SOURCES.join(' / ')}`);
  }
}

// 表内时刻都是无时区墙钟 {y,m,d,h,mi,s}；解析失败抛 E_INVALID_DATE
function asMoment(moment) {
  if (!moment || typeof moment !== 'object') throw new Error('E_INVALID_DATE: moment 必须是 {y,m,d,h,mi,s}');
  const t = {
    y: moment.y, m: moment.m, d: moment.d,
    h: moment.h == null ? 0 : moment.h,
    mi: moment.mi == null ? 0 : moment.mi,
    s: moment.s == null ? 0 : moment.s,
  };
  for (const k of ['y', 'm', 'd', 'h', 'mi', 's']) {
    if (!Number.isInteger(t[k])) throw new Error(`E_INVALID_DATE: moment.${k}=${t[k]} 必须是整数`);
  }
  if (t.m < 1 || t.m > 12) throw new Error(`E_INVALID_DATE: moment.m=${t.m} 必须是 1..12`);
  if (t.d < 1 || t.d > daysInMonth(t.y, t.m)) throw new Error(`E_INVALID_DATE: moment.${t.y}-${t.m} 无 ${t.d} 日`);
  if (t.h < 0 || t.h > 23 || t.mi < 0 || t.mi > 59 || t.s < 0 || t.s > 59) {
    throw new Error(`E_INVALID_DATE: 时刻越界 ${t.h}:${t.mi}:${t.s}`);
  }
  return t;
}

// 本地小工具（不引 lunar.js，节气模块对自己的输入自洽校验）
function daysInMonth(y, m) {
  if (m === 2) return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28;
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

// 载入节气表（每次返回独立副本，调用方随便改不会污染缓存）。
// source='lunar-js' 直读 data/jieqi/jieqi-1900-2100.json；
// source='wz' 先直读，再把 overrides-wz.json 里「节气名@年」的时刻覆盖上去。
export function loadTable(source = 'lunar-js') {
  assertSource(source);
  const base = readJson(BASE_FILE);
  const years = {};
  for (const y of Object.keys(base.years)) {
    years[y] = base.years[y].map((row) => [row[0], row[1]]);
  }
  const table = { meta: { ...base.meta }, years };

  if (source === 'wz') {
    const ov = readJson(OVERRIDE_FILE);
    const overrides = ov.overrides || {};
    const applied = [];
    for (const key of Object.keys(overrides).sort()) {
      const m = /^(.+?)@(\d{4})$/.exec(key);
      if (!m) throw new Error('E_OVERRIDE_KEY: 覆盖键必须是「节气名@年」，收到 ' + key);
      const name = m[1];
      const year = String(Number(m[2]));
      const rows = table.years[year];
      if (!rows) throw new Error('E_OVERRIDE_YEAR: 节气表无年份 ' + year + '（' + key + '）');
      const row = rows.find((r) => r[0] === name);
      if (!row) throw new Error('E_OVERRIDE_TERM: ' + year + ' 年无节气 ' + name + '（' + key + '）');
      row[1] = fmt(parse(overrides[key])); // parse 校验格式，fmt 统一成 YYYY-MM-DD HH:mm:ss
      applied.push(key);
    }
    table.meta = {
      ...table.meta,
      source: 'lunar-javascript (MIT) jieqi + 问真站点覆盖',
      overrides: { file: 'data/' + OVERRIDE_FILE, applied },
    };
  }
  return table;
}

// —— 内部索引：把 1900–2100 全部节气拍平成有序数组，并记录每条的前一个「节」——
const indexCache = new Map();

function getIndex(source) {
  const hit = indexCache.get(source);
  if (hit) return hit;

  const table = loadTable(source);
  const years = Object.keys(table.years).map(Number).sort((a, b) => a - b);
  const flat = [];
  for (const y of years) {
    const rows = table.years[String(y)];
    if (!Array.isArray(rows) || rows.length !== TERMS.length) {
      throw new Error('E_TABLE_BAD: ' + y + ' 年节气条数应为 ' + TERMS.length);
    }
    for (const row of rows) {
      const at = parse(row[1]);
      if (at.y !== y) throw new Error('E_TABLE_YEAR: ' + y + ' 年 ' + row[0] + ' 时刻落在 ' + at.y + ' 年');
      flat.push({ name: row[0], at, atText: fmt(at), key: minuteKey(at) });
    }
  }
  // 全表必须严格递增，否则二分定位无意义
  for (let i = 1; i < flat.length; i++) {
    if (flat[i].key <= flat[i - 1].key) {
      throw new Error(`E_TABLE_ORDER: ${flat[i - 1].name} ${flat[i - 1].atText} 与 ${flat[i].name} ${flat[i].atText} 未递增`);
    }
  }
  // 写回全局序号（flat 下标即全局序号），并预计算「上一条 节」的下标
  const prevJie = new Array(flat.length);
  let lastJie = -1;
  for (let i = 0; i < flat.length; i++) {
    flat[i].idx = i;
    if (JIE_ZHI[flat[i].name]) lastJie = i;
    prevJie[i] = lastJie;
  }
  const lichun = new Map(); // 年 → 该年立春条目
  for (const it of flat) if (it.name === '立春') lichun.set(it.at.y, it);

  const index = { flat, prevJie, lichun, source };
  indexCache.set(source, index);
  return index;
}

function pack(it) {
  // 对外返回独立 Moment 副本，避免调用方改到缓存
  return { name: it.name, at: { y: it.at.y, m: it.at.m, d: it.at.d, h: it.at.h, mi: it.at.mi, s: it.at.s }, atText: it.atText, idx: it.idx };
}

// 二分：最后一个「分钟键 <= key」的下标（含相等），没有则返回 -1。
// 相等算「已过」——这是 D1 的站点口径（16:26 对 16:26:53 判入节后）。
function findPrevIndex(flat, key) {
  let lo = 0;
  let hi = flat.length - 1;
  let pos = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (flat[mid].key <= key) { pos = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return pos;
}

// 定位：返回 [prev, next) 区间，prev 为「分钟键 <= 输入」的最后一个节气（含相等），
// next 为之后第一个节气。比较一律走 minuteKey（D1）。
// 表尾之后（> 2100-12-22 03:50）没有「下一节气」，此时抛 E_OUT_OF_RANGE；
// 只要前一个节/中气的场景（monthZhi）不走这里，见下方 findPrevIndex 的用法。
export function termAt(moment, source = 'lunar-js') {
  assertSource(source);
  const t = asMoment(moment);
  const key = minuteKey(t);
  const { flat } = getIndex(source);
  const pos = findPrevIndex(flat, key);

  if (pos < 0) {
    throw new Error(`E_OUT_OF_RANGE: ${fmt(t)} 早于节气表起点 ${flat[0].atText}（1900–2100）`);
  }
  if (pos + 1 >= flat.length) {
    throw new Error(`E_OUT_OF_RANGE: ${fmt(t)} 晚于节气表终点 ${flat[flat.length - 1].atText}（1900–2100）`);
  }
  return { prev: pack(flat[pos]), next: pack(flat[pos + 1]) };
}

// 月支：取「上一个节」所定的月建。中气（大寒/雨水/春分…）不换月，因此要回溯到最近一个节。
// 只依赖前一个节气，所以表尾之后（只要不超过 2100-12-31）仍可算月建。
export function monthZhi(moment, source = 'lunar-js') {
  const t = asMoment(moment);
  const { flat, prevJie } = getIndex(source);
  const pos = findPrevIndex(flat, minuteKey(t));
  if (pos < 0) {
    throw new Error(`E_OUT_OF_RANGE: ${fmt(t)} 早于节气表起点 ${flat[0].atText}（1900–2100）`);
  }
  const jieIdx = prevJie[pos];
  if (jieIdx < 0) {
    throw new Error(`E_OUT_OF_RANGE: ${fmt(t)} 之前无「节」可定月建`);
  }
  return JIE_ZHI[flat[jieIdx].name];
}

// 是否已过「当年立春」：与 moment 所在年份的立春按分钟比较（D1）。
// 年初（1 月）天然为 false，属上一年（年柱用 year-1）。
export function isAfterLichun(moment, source = 'lunar-js') {
  const t = asMoment(moment);
  const lichun = getIndex(source).lichun.get(t.y);
  if (!lichun) throw new Error(`E_OUT_OF_RANGE: 节气表无 ${t.y} 年立春（1900–2100）`);
  return minuteKey(t) >= lichun.key;
}

// 展示用：前后节气 + 相距天数/小时/分钟 + 一句人话。
// 相距时长按**分钟粒度**截断秒后再求差（与 D1 的判定口径一致：16:26 与 16:26:53 视为同一分钟）。
export function jieqiForDisplay(moment, source = 'lunar-js') {
  const t = asMoment(moment);
  const { prev, next } = termAt(t, source);

  const trunc = (m) => ({ y: m.y, m: m.m, d: m.d, h: m.h, mi: m.mi, s: 0 });
  const pTotal = diffMin(trunc(t), trunc(prev.at)); // 已过多少分钟
  const nTotal = diffMin(trunc(next.at), trunc(t)); // 还差多少分钟
  const split = (total) => ({
    days: Math.floor(total / 1440),
    hours: Math.floor((total % 1440) / 60),
    minutes: total % 60,
    totalMinutes: total,
  });
  const p = { ...prev, ...split(pTotal) };
  const n = { ...next, ...split(nTotal) };
  const text = `出生于${prev.name}后${p.days}天${p.hours}小时${p.minutes}分`;
  return {
    prev: p,
    next: n,
    text,
    prov: prov(text, {
      rule: 'JQ-节气距',
      source: `节气表（${source}）· ${source === 'wz' ? '问真实测覆盖' : 'lunar-javascript'}`,
      basis: '与前后节气按分钟粒度（D1）求差：先截断秒再相减，天=向下取整',
    }),
  };
}

// —— 带出处的包装版本（D10）——
const PROV_RULES = Object.freeze({
  monthZhi: {
    rule: 'JQ-节令定月',
    source: '干支历·以节换月（节气表）',
    basis: '立春寅、惊蛰卯、清明辰、立夏巳、芒种午、小暑未、立秋申、白露酉、寒露戌、立冬亥、大雪子、小寒丑',
  },
  isAfterLichun: {
    rule: 'JQ-立春换年',
    source: '干支历·立春为岁首（节气表）',
    basis: '立春时刻（分钟粒度）之前属上一年，之后属本年',
  },
});

export function monthZhiProv(moment, source = 'lunar-js') {
  const meta = PROV_RULES.monthZhi;
  return prov(monthZhi(moment, source), { ...meta, source: `${meta.source}（${source}）` });
}

export function isAfterLichunProv(moment, source = 'lunar-js') {
  const meta = PROV_RULES.isAfterLichun;
  return prov(isAfterLichun(moment, source), { ...meta, source: `${meta.source}（${source}）` });
}
