// 运程：大运顺逆、起运（三天折一年）、大运 12 步、小运（童限 / full）、交运文本。
// 口径：docs/CONTRACT.md §3.10、docs/DECISIONS.md D5（三天折一年，只承诺公式与量级）。
// 铁律：零运行时依赖（只读 data/rules/07 藏干）、纯函数、不打印、无 Date.now / new Date() / Math.random。
//
// 顺逆：阳年男、阴年女顺排，否则逆排（看年干阴阳，SOURCES #17）。
// 起运：顺排数到「下一个节」，逆排数从「前一个节」到今天；一天折四月、一时辰（2h）折十天，
//        即 1 日 ≈ 120 日龄 → 年 = 360 日龄、月 = 30 日龄。
// 交运：逢X、Y年 节气名后N天 交大运（X=交运年年干，Y=X 之天干五合对宫；精确交脱以 start 为准）。
//
// 返回（契约 §3.10）：
//   { direction, start:{y,m,d,h,mi,s,basis}, jiaoYun, dayun:[{startAge,endAge,gz,ss,ssZhi}], xiaoyun:[{year,gz}], caveats }
// 另附（不改变契约字段）：
//   prov    —— 各结论的 prov() 出处对象（D10）
//   start.age / start.jieqi / dayun[].startAt —— 便于上层渲染流年与交运时刻

import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';
import { epochSec, fromEpochSec } from '../util/moment.js';
import { termAt, isAfterLichun, JIE as JIE_NAMES } from '../cal/jieqi.js';

// ——— 局部干支常量（不 import 他人模块，保证本模块可独立自测）———
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const POS = ['year', 'month', 'day', 'hour'];

// 24 节气（1 月起，与契约 §3.1 同序）；偶数下标为「节」，奇数为「中气」
const TERMS = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];
const MEAN_TERM_DAYS = 365.2425 / 24; // 相邻节气平均间距（≈15.218）
const MEAN_JIE_DAYS = 365.2425 / 12;  // 相邻「节」平均间距（≈30.437）

const WX = ['木', '火', '土', '金', '水'];
const GAN_WX = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
const ZHI_WX = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水'];

const RULES = {
  direction: {
    rule: 'YUN-大运顺逆',
    source: '《渊海子平·论大运》（阳男阴女顺排，阴男阳女逆排）',
    basis: '以年干阴阳与性别定顺逆',
  },
  qiyun: {
    rule: 'YUN-起运·三天折一年',
    source: '古法起运（三天折一年、一天折四月、一时辰折十天）',
    basis: '顺排数至下一节、逆排数自前一节，按 1 日=120 日龄折算',
  },
  dayun: {
    rule: 'YUN-大运十二步',
    source: '《渊海子平·论大运》（自月柱起，顺逆各十二步，一步十年）',
    basis: '以月柱为起点按六十甲子顺/逆推',
  },
  xiaoyun: {
    rule: 'YUN-小运',
    // 权威依据：《三命通会·论小运》「大运司十年之休咎，小运掌一岁之灾祥…童限未交大运，专用此法」
    source: '《三命通会·论小运》（自时柱起，顺逆一年一柱；童限未交大运专用此法）',
    basis: '以时柱为起点按六十甲子顺/逆推，一年一柱；child 只排童限（出生年 → 交首运年，含），full 排 110 柱',
  },
  jiaoYun: {
    rule: 'YUN-交运文本',
    source: '站点表达形式（docs/SOURCES.md #19）',
    basis: '「逢X、Y年 节气名后N天 交大运」，X=交运年年干，Y=X 之五合对宫干',
  },
};

// ——— 基础工具 ———
const isGan = (c) => GAN.indexOf(c) >= 0;
const isZhi = (c) => ZHI.indexOf(c) >= 0;

function checkGz(s) {
  if (typeof s !== 'string' || s.length !== 2 || !isGan(s[0]) || !isZhi(s[1])) throw new Error('E_BAD_PILLARS: ' + s);
  if ((GAN.indexOf(s[0]) % 2) !== (ZHI.indexOf(s[1]) % 2)) throw new Error('E_BAD_PILLARS: 阴阳不配 ' + s);
  return s;
}
function gzIndex(gz) {
  for (let i = 0; i < 60; i++) if (GAN[i % 10] === gz[0] && ZHI[i % 12] === gz[1]) return i;
  throw new Error('E_BAD_GZ: ' + gz);
}
function gzOfIndex(i) {
  const n = ((i % 60) + 60) % 60;
  return GAN[n % 10] + ZHI[n % 12];
}

// 十神：以日干为「我」，同性取偏（比/食/财/杀/枭），异性取正
function shiShen(dayGan, other) {
  const di = GAN.indexOf(dayGan), oi = GAN.indexOf(other);
  if (di < 0 || oi < 0) throw new Error('E_BAD_GAN: ' + dayGan + '/' + other);
  const dw = WX.indexOf(GAN_WX[di]), ow = WX.indexOf(GAN_WX[oi]);
  const same = (di % 2) === (oi % 2);
  if (dw === ow) return same ? '比肩' : '劫财';
  if ((dw + 1) % 5 === ow) return same ? '食神' : '伤官';  // 我生
  if ((dw + 2) % 5 === ow) return same ? '偏财' : '正财';  // 我克
  if ((ow + 2) % 5 === dw) return same ? '七杀' : '正官';  // 克我
  return same ? '偏印' : '正印';                            // 生我
}

// 藏干（本气用于大运支十神）：data/rules/07-地支藏干默认.json；数据缺失时退回内置本气
const CG_KEYS = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
const BENQI_FALLBACK = ['癸', '己', '甲', '乙', '戊', '丙', '丁', '己', '庚', '辛', '戊', '壬'];
let CG_CACHE = null;
function benQiOf(zhi) {
  const zi = ZHI.indexOf(zhi);
  if (zi < 0) throw new Error('E_BAD_ZHI: ' + zhi);
  if (!CG_CACHE) {
    CG_CACHE = BENQI_FALLBACK.slice();
    try {
      const rows = readJson('rules/07-地支藏干默认.json');
      for (const row of rows || []) {
        const k = CG_KEYS.indexOf(String(row.id).replace(/^CG_/, ''));
        if (k >= 0 && typeof row.value === 'string' && row.value.trim()) {
          CG_CACHE[k] = row.value.trim().split(/\s+/)[0];
        }
      }
    } catch (e) { /* 无数据文件时用内置本气，保持纯函数可测 */ }
  }
  return CG_CACHE[zi];
}

// ——— 时间工具（全部经 util/moment，确定性）———
const DAY_SEC = 86400;
function requireMoment(t, tag) {
  if (!t || typeof t.y !== 'number' || typeof t.m !== 'number' || typeof t.d !== 'number') {
    throw new Error('E_BAD_MOMENT: ' + tag);
  }
  return { y: t.y, m: t.m, d: t.d, h: t.h || 0, mi: t.mi || 0, s: t.s || 0 };
}
function daysBetween(a, b) { return (epochSec(a) - epochSec(b)) / DAY_SEC; }
function addHours(t, h) { return h ? fromEpochSec(epochSec(t) + h * 3600) : t; }
// 按「年/月/日」推移墙钟（Date.UTC 是纯函数，允许）。fromEpochSec 吃「秒」，故除 1000。
function addYMD(t, y = 0, m = 0, d = 0) {
  const ms = Date.UTC(t.y + y, t.m - 1 + m, t.d + d, t.h, t.mi, t.s);
  return fromEpochSec(Math.floor(ms / 1000));
}
function addDays(t, days) { return addYMD(t, 0, 0, days); }

const isJieName = (n) => TERMS.indexOf(n) >= 0 && TERMS.indexOf(n) % 2 === 0;

// 把入参的 prev/next 归一到「节」：若给的是中气，按平均节气间距折算到相邻的节（并在 caveats 注明）
function toJie(term, dir) {
  const t = requireMoment(term && term.at, 'jieqi.at');
  const name = String((term && term.name) || '');
  const ti = TERMS.indexOf(name);
  if (ti < 0) throw new Error('E_BAD_JIEQI: ' + name);
  if (isJieName(name)) return { name, at: t, approx: false };
  if (dir === 'prev') {
    const ni = (ti - 1 + 24) % 24;
    return { name: TERMS[ni], at: addDays(t, -MEAN_TERM_DAYS), approx: true, from: name };
  }
  const ni = (ti + 1) % 24;
  return { name: TERMS[ni], at: addDays(t, MEAN_TERM_DAYS), approx: true, from: name };
}

// 年干支（以立春为界的年份直接按公历年取，仅用于交运年标签）
function yearGanOf(year) { return GAN[((year - 4) % 10 + 10) % 10]; }

// ——— 主入口 ———
export function buildYun({ pillars, sex, birth, jieqi, source, xiaoyunMode } = {}) {
  if (!Array.isArray(pillars) || pillars.length !== 4) throw new Error('E_BAD_PILLARS: 需要 4 柱');
  if (sex !== 'male' && sex !== 'female') throw new Error('E_BAD_SEX: ' + sex);
  // HB-13：小运口径。default = child（童限），full 保留旧的 110 柱行为。
  // 非法值直接报错，不静默降级（同 --caliber 的风格）。
  const xyMode = xiaoyunMode == null ? 'child' : xiaoyunMode;
  if (xyMode !== 'child' && xyMode !== 'full') {
    throw new Error('E_BAD_XIAOYUN_MODE: xiaoyunMode 只接受 child / full，收到 ' + JSON.stringify(xiaoyunMode));
  }
  if (!jieqi || !jieqi.prev || !jieqi.next) throw new Error('E_BAD_JIEQI: 需要 {prev,next}');
  const birthAt = requireMoment(birth, 'birth');

  // 1) 四柱（兼容 {pos,gz} 与纯字符串，按 pos 归位）
  const byPos = {};
  pillars.forEach((p, i) => {
    const gz = typeof p === 'string' ? checkGz(p) : checkGz(p && typeof p.gz === 'string' ? p.gz : (p.gan || '') + (p.zhi || ''));
    const pos = (p && p.pos) || POS[i];
    byPos[pos] = gz;
  });
  const four = POS.map((p) => byPos[p]);
  if (four.some((g) => !g)) throw new Error('E_BAD_PILLARS: 缺年/月/日/时柱');
  const [yearGz, monthGz, dayGz, hourGz] = four;
  const dayGan = dayGz[0];

  // 2) 顺逆：阳年男、阴年女顺排
  const yearGan = yearGz[0];
  const yangYear = GAN.indexOf(yearGan) % 2 === 0;
  const forward = (yangYear && sex === 'male') || (!yangYear && sex === 'female');
  const direction = forward ? 'forward' : 'backward';

  // 3) 归一节气到「节」
  const prevJie = toJie(jieqi.prev, 'prev');
  const nextJie = toJie(jieqi.next, 'next');
  // Observed WZ boundary policy: the active jie remains the forward anchor
  // throughout its whole civil minute, on either side of the raw second.
  // WZ-PUBLIC-012 and WZ-EDGE-PUBLIC-016/018/034/036 freeze the transition.
  const sameMinuteJie = Math.floor(epochSec(prevJie.at) / 60) === Math.floor(epochSec(birthAt) / 60);
  const anchor = forward && sameMinuteJie ? prevJie : (forward ? nextJie : prevJie);
  const gapDays = Math.abs(daysBetween(birthAt, anchor.at));

  // 4) 起运：三天折一年；1 日 ≈ 120 日龄（一天四月 / 一时辰十天）
  // 保留小数天：舍入到整数天会把交运日推后 0~1 天（1985 例即因此差 1 天）
  const ageDays = gapDays * 120;
  const qy = Math.floor(ageDays / 360);
  const qm = Math.floor((ageDays - qy * 360) / 30);
  const qdFloat = ageDays - qy * 360 - qm * 30;
  const qd = Math.floor(qdFloat);
  // Keep the remaining fractional day until seconds: flooring to an hour caused
  // five reference 交运 results to lose a day near the jieqi boundary.
  const remainderSeconds = Math.round((qdFloat - qd) * DAY_SEC);
  const startAt = fromEpochSec(epochSec(addYMD(birthAt, qy, qm, qd)) + remainderSeconds);
  const start = {
    y: startAt.y, m: startAt.m, d: startAt.d, h: startAt.h, mi: startAt.mi, s: startAt.s,
    basis: '三天一年',
    age: { y: qy, m: qm, d: qd },
    jieqi: { name: anchor.name, at: anchor.at },
    daysToJie: Math.round(gapDays * 100) / 100,
  };

  // 5) 大运：自月柱起，顺逆各 12 步
  const monthIdx = gzIndex(monthGz);
  const dayun = [];
  for (let k = 0; k < 12; k++) {
    const gi = monthIdx + (forward ? k + 1 : -(k + 1));
    const gz = gzOfIndex(gi);
    const startAge = qy + k * 10;
    dayun.push({
      startAge,
      endAge: startAge + 10,
      gz,
      ss: shiShen(dayGan, gz[0]),
      ssZhi: shiShen(dayGan, benQiOf(gz[1])),
      startAt: addYMD(startAt, k * 10),
    });
  }

  // 6) 小运：自时柱起，顺逆一年一柱（首柱对应出生年）。
  //    child（默认，HB-13）：童限未交大运时逐年用，排到「交第一步大运的那一年（含）」；
  //      条数 = max(1, dayun[0].startAt.y − 出生年 + 1)。样例盘 A：1992 生、1994 交运 → 3 条。
  //    full：旧行为，110 柱（birthY → birthY+109），留给需要的人。
  const hourIdx = gzIndex(hourGz);
  const childCount = Math.max(1, startAt.y - birthAt.y + 1);
  const xyCount = xyMode === 'child' ? childCount : 110;
  const xiaoyun = [];
  for (let i = 0; i < xyCount; i++) {
    const gz = gzOfIndex(hourIdx + (forward ? i + 1 : -(i + 1)));
    xiaoyun.push({ year: birthAt.y + i, gz });
  }

  // 7) 交运文本：逢X、Y年 节气名后N天 交大运
  const jyYear = startAt.y;
  let jyGanYear = jyYear;
  try { if (!isAfterLichun(startAt, source)) jyGanYear = jyYear - 1; } catch (e) { /* 超出节气表范围时退化为公历年 */ }
  const jyGan = yearGanOf(jyGanYear);
  const jyGanIdx = GAN.indexOf(jyGan);
  const partner = GAN[(jyGanIdx + 5) % 10]; // 天干五合对宫（甲己/乙庚/丙辛/丁壬/戊癸）
  // 用真实节气表定位交运时刻之前的那个「节」（不再用平均间距外推）
  const startMom = { y: startAt.y, m: startAt.m, d: startAt.d, h: startAt.h || 0, mi: startAt.mi || 0, s: startAt.s || 0 };
  let jieTerm = termAt(startMom, source).prev;
  for (let guard = 0; guard < 4 && !JIE_NAMES.includes(jieTerm.name); guard++) {
    jieTerm = termAt(fromEpochSec(epochSec(jieTerm.at) - 60), source).prev;
  }
  const jieName = jieTerm.name;
  const nd = Math.max(0, Math.floor(daysBetween(startAt, jieTerm.at)));   // 问真取整数天（向下取整）
  const jiaoYun = `逢${jyGan}、${partner}年 ${jieName}后${nd}天 交大运`;

  // 8) caveats（首条为契约/口径要求的原文）
  const caveats = [
    '起运按三天折一年，折算保留到秒；跨年份与站点秒级口径仍需扩大样本复核',
    '大运岁数按起运年数取整给整岁区间，不同流派虚岁/周岁口径可能相差 1 岁',
    '交运文本「逢X、Y年」中的 Y 取 X 之天干五合对宫干（站点口径不可见，仅作检索提示），精确交脱时刻以 start 为准',
    '交运「节气后N天」由交运起始时刻查真实节气表并向下取整，跨节气源仍需复核',
  ];
  if (forward && sameMinuteJie) caveats.push('D1同分钟交节：四柱按分钟已切换，顺行起运在整分钟内仍取当前节并按绝对秒差折算；公开边界参考观察口径');
  if (prevJie.approx || nextJie.approx) {
    caveats.push('入参 jieqi 含中气（' + [prevJie, nextJie].filter((x) => x.approx).map((x) => x.from).join('、') + '），已按平均节气间距折算到最近的「节」');
  }
  if (qy === 0) caveats.push('起运不足 1 年（交节当日/次日出生），起运岁数记为 0');

  return {
    direction,
    start,
    jiaoYun,
    dayun,
    xiaoyun,
    caveats,
    prov: {
      direction: prov(direction, RULES.direction),
      start: prov(start.basis, {
        ...RULES.qiyun,
        basis: `${RULES.qiyun.basis}；${forward ? '顺排数至' : '逆排数自'}${anchor.name} ${start.daysToJie} 天 → 折 ${qy}年${qm}月${qd}天`,
      }),
      jiaoYun: prov(jiaoYun, { ...RULES.jiaoYun, basis: `${RULES.jiaoYun.basis}；交运年 ${jyYear} 年干 ${jyGan}、五合 ${partner}，距${jieName} ${nd} 天` }),
      dayun: prov('自 ' + monthGz + ' 起 ' + (forward ? '顺' : '逆') + '排 12 步', RULES.dayun),
      xiaoyun: prov(
        '自 ' + hourGz + ' 起 ' + (forward ? '顺' : '逆') + '排 ' + xiaoyun.length + ' 步'
          + (xyMode === 'child' ? '（童限，至交首运年止）' : '（full）'),
        {
          ...RULES.xiaoyun,
          basis: `${RULES.xiaoyun.basis}；本盘 ${xiaoyun[0].year}–${xiaoyun[xiaoyun.length - 1].year} 共 ${xiaoyun.length} 步`,
        },
      ),
    },
    meta: {
      source: source || 'lunar-js',
      sex,
      pillarGz: { year: yearGz, month: monthGz, day: dayGz, hour: hourGz },
      birthAt,
    },
  };
}

export { shiShen, benQiOf, TERMS };
export default buildYun;
