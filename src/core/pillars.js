// src/core/pillars.js —— 四柱定盘（第一个闸门）：年柱 / 月柱 / 日柱 / 时柱 + 节气上下文 + 日界说明
//
// 口径：docs/CONTRACT.md §3.6；docs/DECISIONS.md
//   D1 节气判定按**分钟粒度**（与节气表分钟相等即算入节后）
//   D2 节气比较的「框」＝**真太阳时墙钟**（拿修正后的地方时去和节气墙钟比，非绝对时刻）
//   D3 节气源双轨 lunar-js（默认）/ wz（站点实测覆盖），口径差必须写进 caveats
//   D4 日界与早晚子时：lateZi=false 时 23:00 起日柱进次日；lateZi=true 时 23:00–24:00 用当日日柱（时柱仍为子）
//
// 铁律：零运行时依赖（只 import 本仓 util/cal/input 模块）；纯函数；不打印；不写文件；
//       不用 Date.now / 无参 new Date() / Math.random / toLocaleString。时间一律 Moment {y,m,d,h,mi,s}。
//
// 入参（契约 §3.6）：
//   { civil, trueSolar, sex, lateZi, jieqiSource, tzOffsetMin }
//   civil     —— 民用墙钟（北京时），必填
//   trueSolar —— 已由 src/input/truesolar.js 修正的真太阳时墙钟；缺省时按 lng 自算，再缺则回落 civil 并写 caveat
//   sex       —— 契约占位（四柱本身不依赖性别，取运/神煞才用），给错值会抛 E_INVALID_SEX
//   另接受可选的 lng / truesolar（trueSolar 缺省时用于自算）与 hourStemFrom（时干口径开关），不改变契约签名
//
// 时干口径（本模块唯一主动做选择的地方，已写进 caveats）：
//   契约 §3.6 / D4 只说「lateZi=true 时 23:00–24:00 用当日日柱，时柱仍为子」，只约束时**支**；
//   时**干**按站点实测走「子初换日」：夜子时的时干取**次日日干**起五鼠遁。
//   依据：黄金集 T0021（2023-03-16 23:28 夜子时 = 癸酉日 + 甲子时；若按当日癸日则应为壬子）。
//   注意 T0020（lateZi=false）同为甲子，因此两档 lateZi 在站点里的时干一致，只差日柱。
//   需要「时干按日柱之干」的字面读法时传 hourStemFrom:'dayPillar'（此时 1990-01-01 23:00 夜子时 = 丙寅日戊子时）。
//
// 返回（契约 §3.6）+ 附加字段：
//   { pillars:[{pos,gz,gan,zhi}]×4, jieqi:{prev,next}, dayBoundary:{lateZi,applied,note}, caveats:[],
//     prov:{year,month,day,hour,jieqi,dayBoundary},   // D10 出处台账，不挤进 pillars，保持契约形状干净
//     meta:{civil,trueSolar,offsetSec,jieqiSource,lateZi,sex,hourZhi,dayEpochDay} }
import { prov } from '../util/prov.js';
import { parse as parseMoment, fmt, fmtMin, epochDay, epochSec } from '../util/moment.js';
import {
  GAN, ZHI, RULES,
  yearGZ, monthGZ, dayGZ, hourGZ,
} from '../cal/gz.js';
import { termAt, monthZhi, isAfterLichun, JIE } from '../cal/jieqi.js';
import { toTrueSolar, stdLngOf } from '../input/truesolar.js';

const SEX = ['male', 'female'];
const DEF_TZ = 480;          // UTC+8 = 480
const DEF_JIEQI = 'lunar-js';

// 与 render-json/render-text/render-html 共用的 D3 说明（逐字，避免各模块各写一版）
export const CAVEAT_D3_LUNAR_JS =
  'D3：lunar-js 口径下 2024 立春为 16:27:07，与站点 App 记录的 16:26:53 相差约 14 秒；需要逐例对齐时改用 jieqiSource=wz。';
export const CAVEAT_D3_WZ =
  'D3：wz 口径仅覆盖已实测到时刻的节气（data/jieqi/overrides-wz.json），未覆盖项回落 lunar-js，可能与站点仍有差异。';

// ——— 基础工具 ———

function daysInMonth(y, m) {
  if (m === 2) return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28;
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

// 入参归一成严格 Moment（字符串也接受），非法日期抛 E_INVALID_DATE。
// 不做 IO、不取当前时间：所有字段必须显式给出。
function asMoment(value, tag) {
  const src = typeof value === 'string' ? parseMoment(value) : value;
  if (!src || typeof src !== 'object') {
    throw new Error(`E_INVALID_MOMENT: ${tag} 需要 {y,m,d,h,mi,s} 或 "YYYY-MM-DD HH:mm[:ss]"`);
  }
  const t = {
    y: src.y,
    m: src.m,
    d: src.d,
    h: src.h == null ? 0 : src.h,
    mi: src.mi == null ? 0 : src.mi,
    s: src.s == null ? 0 : src.s,
  };
  for (const k of ['y', 'm', 'd', 'h', 'mi', 's']) {
    if (!Number.isInteger(t[k])) throw new Error(`E_INVALID_DATE: ${tag}.${k}=${t[k]} 必须是整数`);
  }
  if (t.m < 1 || t.m > 12) throw new Error(`E_INVALID_DATE: ${tag}.m=${t.m} 必须是 1..12`);
  if (t.d < 1 || t.d > daysInMonth(t.y, t.m)) throw new Error(`E_INVALID_DATE: ${tag} ${t.y}-${t.m} 月无 ${t.d} 日`);
  if (t.h < 0 || t.h > 23 || t.mi < 0 || t.mi > 59 || t.s < 0 || t.s > 59) {
    throw new Error(`E_INVALID_DATE: ${tag} 时刻越界 ${t.h}:${t.mi}:${t.s}`);
  }
  return t;
}

/**
 * 时支：23:00–00:59 子、01:00–02:59 丑 … 21:00–22:59 亥。
 * 依据「子时起于 23:00」的通行口径（与 D4 的晚子时同源），故用 (h+1)/2 向下取整。
 */
export function hourZhiOf(moment) {
  const t = asMoment(moment, 'moment');
  return ZHI[Math.floor((t.h + 1) / 2) % 12];
}

/** 0..11 地支序号：0 子 … 11 亥（对 zhiIndex 的薄封装，便于上层直接用） */
export function hourZhiIndexOf(moment) {
  return ZHI.indexOf(hourZhiOf(moment));
}

// ——— 主入口 ———

/**
 * 四柱定盘。
 * @param {{civil:object|string, trueSolar?:object|string, sex?:'male'|'female',
 *          lateZi?:boolean, jieqiSource?:'lunar-js'|'wz', tzOffsetMin?:number,
 *          lng?:number, truesolar?:boolean}} args
 * @returns {{pillars:Array, jieqi:{prev,next}, dayBoundary:{lateZi,applied,note},
 *            caveats:string[], prov:object, meta:object}}
 */
export function buildPillars(args = {}) {
  const a = args || {};
  if (a.civil == null) throw new Error('E_INVALID_MOMENT: 缺少 civil（民用墙钟 {y,m,d,h,mi,s}）');

  const civilAt = asMoment(a.civil, 'civil');

  // —— 可选参数校验（早报错，避免算到一半才炸）——
  if (a.sex != null && !SEX.includes(a.sex)) {
    throw new Error(`E_INVALID_SEX: sex=${a.sex} 只能是 ${SEX.join(' / ')}（四柱本身不依赖性别，此处仅校验）`);
  }
  const lateZi = a.lateZi == null ? false : a.lateZi;
  if (typeof lateZi !== 'boolean') throw new Error(`E_INVALID_INPUT: lateZi 必须是布尔值，收到 ${typeof lateZi}`);
  const jieqiSource = a.jieqiSource == null ? DEF_JIEQI : a.jieqiSource;
  const tzOffsetMin = a.tzOffsetMin == null ? DEF_TZ : Number(a.tzOffsetMin);
  if (!Number.isFinite(tzOffsetMin)) throw new Error(`E_INVALID_TZ: tzOffsetMin=${a.tzOffsetMin} 不是数字`);

  // —— 1) 确定「节气比较的框」＝真太阳时墙钟（D2）——
  let trueSolarAt;
  let offsetSec = 0;
  let frameFrom;                     // 'caller' | 'computed' | 'fallback'
  let steps = [];
  if (a.trueSolar != null) {
    trueSolarAt = asMoment(a.trueSolar, 'trueSolar');
    offsetSec = epochSec(trueSolarAt) - epochSec(civilAt);
    frameFrom = 'caller';
  } else if (a.lng != null || a.truesolar === false) {
    // 未给 trueSolar 但有 lng / 显式关闭真太阳时：自己调上游 truesolar 模块算一次
    const tk = toTrueSolar(civilAt, {
      lng: a.lng == null ? stdLngOf(tzOffsetMin) : a.lng,
      tzOffsetMin,
      truesolar: a.truesolar,
    });
    trueSolarAt = asMoment(tk.trueSolar, 'trueSolar');
    offsetSec = tk.offsetSec;
    steps = tk.steps;
    frameFrom = 'computed';
  } else {
    // 既无 trueSolar 也无 lng：不臆造修正量，直接以 civil 当框，并写 caveat
    trueSolarAt = { ...civilAt };
    offsetSec = 0;
    frameFrom = 'fallback';
  }

  // —— 2) 年柱：立春换年（分钟粒度，D1）——
  const afterLichun = isAfterLichun(trueSolarAt, jieqiSource);
  const yGz = yearGZ(trueSolarAt.y, afterLichun);

  // —— 3) 月柱：以节定月支，五虎遁定月干（年干取自第 2 步换年后的年柱）——
  const mZhi = monthZhi(trueSolarAt, jieqiSource);
  const mGz = monthGZ(yGz[0], mZhi);
  // 定该月建的「节」名（寅=立春、卯=惊蛰 … 子=大雪、丑=小寒），与 termAt 的 prev（可能是中气）区分开
  const mJieName = JIE[(ZHI.indexOf(mZhi) - 2 + 12) % 12];

  // —— 4) 日柱：epochDay(真太阳时) 查 dayGZ；lateZi=false 且 23:00 后进次日（D4）——
  const lateNight = trueSolarAt.h >= 23;
  const advance = lateNight && lateZi === false;
  const civilEpochDay = epochDay(trueSolarAt);
  const dayEpochDay = civilEpochDay + (advance ? 1 : 0);
  const dGz = dayGZ(dayEpochDay);

  // —— 5) 时柱：时支按小时定（23 到 1 为子），五鼠遁定时干 ——
  // 时干起算的日干有两种口径，默认取站点实测口径（见文件头「时干口径」说明）：
  //   site      —— 23:00 起「子初换日」：夜子时的时干按**次日**日干起五鼠遁（日柱仍由 lateZi 裁决）。
  //                依据：黄金集 T0021（2023-03-16 23:28 夜子时 = 癸酉日 甲子时；若按当日癸日则为壬子）。
  //   dayPillar —— 时干一律按**日柱之干**起五鼠遁（DECISIONS D4「时柱仍为子」的字面读法），
  //                保留为开关，供需要严格照搬契约字面的调用方使用。
  const hourStemBase = a.hourStemFrom == null ? 'site' : a.hourStemFrom;
  if (hourStemBase !== 'site' && hourStemBase !== 'dayPillar') {
    throw new Error(`E_INVALID_INPUT: hourStemFrom=${hourStemBase} 只能是 site / dayPillar`);
  }
  const hZhi = hourZhiOf(trueSolarAt);
  const nextDayGz = dayGZ(civilEpochDay + 1);
  const hourDayGz = lateNight && hourStemBase === 'site' ? nextDayGz : dGz;
  const hGz = hourGZ(hourDayGz[0], hZhi);

  const pillars = [
    { pos: 'year', gz: yGz, gan: yGz[0], zhi: yGz[1] },
    { pos: 'month', gz: mGz, gan: mGz[0], zhi: mGz[1] },
    { pos: 'day', gz: dGz, gan: dGz[0], zhi: dGz[1] },
    { pos: 'hour', gz: hGz, gan: hGz[0], zhi: hGz[1] },
  ];

  // —— 6) 节气上下文（前后最近的节气，含中气）——
  // 表尾之后（2100-12-22 之后）/ 表头之前没有相邻节气，属节气表边界；
  // 此时不阻断四柱，返回 null 并在 caveats 里说明（不臆造时刻）。
  let term = null;
  let termErr = null;
  try {
    term = termAt(trueSolarAt, jieqiSource);
  } catch (e) {
    if (!/E_OUT_OF_RANGE/.test(String(e && e.message))) throw e;
    termErr = String(e.message);
  }
  const prevTerm = term ? term.prev : null;
  const nextTerm = term ? term.next : null;
  const prevName = prevTerm ? prevTerm.name : '（无）';
  const nextName = nextTerm ? nextTerm.name : '（无）';

  // —— 7) 日界说明 ——
  const hourStemNote = !lateNight || hourStemBase === 'dayPillar'
    ? ''
    : `；时干按站点口径取次日日干起五鼠遁（日柱仍为 ${dGz}）`;
  const dayBoundary = {
    lateZi,
    // applied＝「23:00–24:00 子时特区」是否命中（命中就必须由 lateZi 裁决日柱）
    applied: lateNight,
    note: !lateNight
      ? `真太阳时 ${fmt(trueSolarAt)} 不在 23:00–24:00，日柱按当日 ${fmtMin(trueSolarAt).slice(0, 10)} 计（lateZi 不参与）`
      : lateZi === true
        ? `23:00–24:00 作当日夜子时（lateZi=true）：日柱不前进，取当日 ${dGz}，时柱为子时 ${hGz}（D4）${hourStemNote}`
        : `23:00 起日柱进次日（lateZi=false）：日柱由 ${fmtMin(trueSolarAt).slice(0, 10)} 进为次日，得 ${dGz}，时柱为子时 ${hGz}（D4）`,
  };

  // —— 8) caveats（口径必须写在明面上，不允许悄悄改）——
  const caveats = [];
  caveats.push('D1：节气判定按分钟粒度（minuteKey，与节气分钟相等即算入节后），秒不参与比较');
  caveats.push('D1 局限（问真兼容口径）：起运与年月柱边界按分钟粒度判定；出生与节气同分钟时，方向与交运时刻可能与逐秒天文口径相差数年（2024 立春两侧同分钟例实测约 9.8–9.9 年）。逐秒口径未采用，本盘不宣称逐秒等价');
  caveats.push(`D2：节气比较的框＝真太阳时墙钟 ${fmt(trueSolarAt)}（与 ${jieqiSource} 节气表墙钟比较），不是绝对时刻`);

  if (frameFrom === 'computed') {
    const skipped = (steps || []).find((s) => s && s.skipped);
    if (skipped && skipped.skipped === 'lng==std') {
      caveats.push(`经度 ${a.lng}° 等于标准子午线 ${stdLngOf(tzOffsetMin)}°：按站点 getSunTime 特判整段跳过真太阳时修正（D9），属产品约定而非天文规则`);
    } else if (skipped && skipped.skipped === 'truesolar=false') {
      caveats.push('真太阳时已关闭（truesolar=false）：民用墙钟直接作为与节气比较的框');
    } else {
      caveats.push(`真太阳时修正 ${offsetSec >= 0 ? '+' : ''}${offsetSec}s：民用 ${fmt(civilAt)} → 真太阳 ${fmt(trueSolarAt)}`);
    }
  } else if (frameFrom === 'caller') {
    const lngGiven = a.lng == null ? null : Number(a.lng);
    if (lngGiven != null && lngGiven === stdLngOf(tzOffsetMin) && offsetSec === 0) {
      caveats.push(`经度 ${lngGiven}° 等于标准子午线 ${stdLngOf(tzOffsetMin)}°：调用方已按站点 getSunTime 特判跳过真太阳时修正（D9），故 trueSolar 与 civil 相同`);
    } else {
      caveats.push(offsetSec === 0
        ? `调用方传入的 trueSolar 与 civil 相同（${fmt(civilAt)}）：本次未做真太阳时修正`
        : `调用方传入的 trueSolar ${fmt(trueSolarAt)}，相对民用墙钟 ${offsetSec >= 0 ? '+' : ''}${offsetSec}s`);
    }
  } else {
    caveats.push('未提供 trueSolar 也未提供 lng：直接以 civil 与节气表比较，与站点「真太阳时墙钟」口径可能不一致（D2）');
  }

  caveats.push(dayBoundary.note);
  if (lateNight && hourStemBase === 'site') {
    caveats.push('时干口径：黄金集 T0021 实测「癸酉日 23:28 夜子时 = 甲子时」，故 23:00–24:00 的时干按「子初换日」的次日日干起五鼠遁；契约 §3.6「时柱仍为子」只约束时支。需按日柱干起五鼠遁时传 hourStemFrom=\'dayPillar\'');
  } else if (lateNight && hourStemBase === 'dayPillar') {
    caveats.push('时干口径：hourStemFrom=dayPillar，23:00–24:00 的时干按日柱之干起五鼠遁（契约字面读法）；与黄金集 T0021（甲子）不同，非默认');
  }
  caveats.push(`年柱以立春为界：真太阳时 ${fmtMin(trueSolarAt)} ${afterLichun ? '已过' : '未过'} ${trueSolarAt.y} 年立春（分钟粒度）→ ${yGz}；月柱由「${mJieName}」定月支 ${mZhi}、五虎遁自年干 ${yGz[0]} → ${mGz}`);
  caveats.push(jieqiSource === 'wz' ? CAVEAT_D3_WZ : CAVEAT_D3_LUNAR_JS);
  if (termErr) caveats.push(`节气表边界：${termErr}；四柱仍按已过的节推得，但前后节气返回 null`);

  // —— 9) 出处台账（D10）——
  const provOut = {
    year: prov(yGz, {
      ...RULES.year,
      basis: `${RULES.year.basis}；真太阳时 ${fmt(trueSolarAt)} ${afterLichun ? '已过' : '未过'} ${trueSolarAt.y} 年立春（分钟粒度，D1）→ ${yGz}`,
    }),
    month: prov(mGz, {
      ...RULES.month,
      basis: `${RULES.month.basis}；「${mJieName}」定月支 ${mZhi}，五虎遁自年干 ${yGz[0]} → ${mGz}`,
    }),
    day: prov(dGz, {
      ...RULES.day,
      basis: `真太阳时 ${fmt(trueSolarAt)} 的 epochDay=${civilEpochDay}${advance ? '，lateZi=false 且 23:00 后故 +1 进次日' : ''} → ${dGz}`,
    }),
    hour: prov(hGz, {
      ...RULES.hour,
      basis: `${RULES.hour.basis}；真太阳时 ${trueSolarAt.h}:${String(trueSolarAt.mi).padStart(2, '0')} → 时支 ${hZhi}，五鼠遁自${hourDayGz === dGz ? '日柱之干 ' + dGz[0] : '次日之干 ' + hourDayGz[0] + '（子初换日口径，T0021）'} → ${hGz}`,
    }),
    jieqi: prov(`${prevName} → ${nextName}`, {
      rule: 'JQ-节气定位',
      source: `节气表 data/jieqi/jieqi-1900-2100.json（${jieqiSource}${jieqiSource === 'wz' ? '·叠加站点实测覆盖' : ''}）`,
      basis: 'termAt 二分定位：分钟键 ≤ 出生真太阳时的最后一个节气为 prev，其后一个为 next（D1）',
    }),
    dayBoundary: prov(advance, {
      rule: 'DB-日界',
      source: '本站口径（docs/DECISIONS.md D4，黄金集 T0002/T0004/T0020/T0021 夹逼）',
      basis: lateZi
        ? 'lateZi=true：23:00–24:00 作当日夜子时，日柱不变，时支仍为子（时干口径见 caveats / hourStemFrom）'
        : 'lateZi=false：23:00 起日柱进次日，时干随进后的日干起五鼠遁',
    }),
  };

  return {
    pillars,
    jieqi: { prev: prevTerm, next: nextTerm },
    dayBoundary,
    caveats,
    prov: provOut,
    meta: {
      civil: civilAt,
      trueSolar: trueSolarAt,
      offsetSec,
      frameFrom,
      jieqiSource,
      lateZi,
      sex: a.sex == null ? null : a.sex,
      hourZhi: hZhi,
      dayEpochDay,
      lichunPassed: afterLichun,
    },
  };
}

export { GAN, ZHI };
export default buildPillars;
