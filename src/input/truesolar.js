// 真太阳时修正：北京时（民用墙钟）→ 真太阳时墙钟
// 口径来源：docs/CONTRACT.md §3.4、docs/DECISIONS.md D2/D9
//
//   真太阳时 = 北京时
//            + 4分钟/度 × (lng − tzOffsetMin/4)      ← 经度时差（平太阳时）
//            + 均时差(按「已加经度修正后」的月-日查表)
//
// 站点特判（D9）：lng 严格等于 tzOffsetMin/4（UTC+8 即 120.0）时整段跳过修正。
// 纯函数、零依赖：只读 data/eqtime.json；不联网、不取当前时间、不用随机数。
import { readJson } from '../util/data.js';
import { addSec } from '../util/moment.js';
import { prov } from '../util/prov.js';

const DEF_LNG = 120.0;   // 东经为正；未给 lng 时按站点默认「未知地」
const DEF_TZ = 480;      // 分钟；UTC+8

// 标准子午线经度：tzOffsetMin/4（UTC+8 → 120）
export function stdLngOf(tzOffsetMin) { return Number(tzOffsetMin) / 4; }

// 均时差查表：data/eqtime.json 的 days{"M-D":{sec,sign,raw}}，修正秒数 = sec × sign
// 返回 {key, sec, sign, signedSec, raw}；key 缺失抛 E_EQTIME_MISSING（不猜、不外推）
export function eqTime(moment) {
  const days = readJson('eqtime.json').days;
  const key = moment.m + '-' + moment.d;
  const row = days[key];
  if (!row) throw new Error('E_EQTIME_MISSING: ' + key);
  return { key, sec: row.sec, sign: row.sign, signedSec: row.sec * row.sign, raw: row.raw };
}

// 仅取带符号秒数（便于调用方直接相加）
export function eqTimeSec(moment) { return eqTime(moment).signedSec; }

// 跳过修正时的说明步（仍然显式记录，避免「空数组看起来像漏算」）
function skippedStep(reason) {
  const spec = reason === 'lng==std'
    ? {
      source: '本站 getSunTime 特判（docs/DECISIONS.md D9）',
      basis: 'lng 严格等于 tzOffsetMin/4 时整段跳过修正——产品约定，不是天文规则',
    }
    : {
      source: '入参 truesolar=false（docs/CONTRACT.md §2）',
      basis: '用户关闭真太阳时：原样返回民用墙钟，不做经度/均时差修正',
    };
  return {
    name: 'skipped',
    deltaSec: 0,
    note: reason,
    skipped: reason,
    prov: prov(0, { rule: 'TS-跳过修正', source: spec.source, basis: spec.basis }),
  };
}

/**
 * 民用墙钟 → 真太阳时墙钟。
 * @param {{y,m,d,h,mi,s}} civil 民用墙钟（北京时）
 * @param {{lng:number, tzOffsetMin:number, truesolar:boolean}} opts
 * @returns {{civil, trueSolar, offsetSec, steps:Array}}
 */
export function toTrueSolar(civil, opts = {}) {
  if (!civil || typeof civil.y !== 'number' || typeof civil.m !== 'number' || typeof civil.d !== 'number') {
    throw new Error('E_INVALID_MOMENT: ' + JSON.stringify(civil));
  }
  const lng = opts.lng == null ? DEF_LNG : Number(opts.lng);
  const tzOffsetMin = opts.tzOffsetMin == null ? DEF_TZ : Number(opts.tzOffsetMin);
  if (!Number.isFinite(lng)) throw new Error('E_INVALID_LNG: ' + opts.lng);
  if (!Number.isFinite(tzOffsetMin)) throw new Error('E_INVALID_TZ: ' + opts.tzOffsetMin);

  // 1) 关闭真太阳时：恒等返回（trueSolar 与 civil 同一引用，offsetSec=0）
  if (opts.truesolar === false) {
    return { civil, trueSolar: civil, offsetSec: 0, steps: [skippedStep('truesolar=false')] };
  }

  // 2) 站点特判：经度恰为标准子午线 → 整段跳过
  const stdLng = stdLngOf(tzOffsetMin);
  if (lng === stdLng) {
    return { civil, trueSolar: civil, offsetSec: 0, steps: [skippedStep('lng==std')] };
  }

  // 墙钟补全（h/mi/s 缺省按 0，仅用于计算，不回头改动入参）
  const base = { y: civil.y, m: civil.m, d: civil.d, h: civil.h ?? 0, mi: civil.mi ?? 0, s: civil.s ?? 0 };

  // 3) 经度时差：4 分钟 × 经度差 → 秒。秒四舍五入到整秒后再相加（见 notes 的取整说明）
  const deltaMin = 4 * (lng - stdLng);
  const deltaSecRaw = deltaMin * 60;
  const lonSec = Math.round(deltaSecRaw);
  const afterLon = addSec(base, lonSec);

  // 4) 均时差：日期取「已加经度修正」的墙钟（与站点一致，可能已跨日/跨月）
  const eq = eqTime(afterLon);
  const trueSolar = addSec(afterLon, eq.signedSec);

  return {
    civil,
    trueSolar,
    offsetSec: lonSec + eq.signedSec,
    steps: [
      {
        name: 'longitude',
        deltaSec: lonSec,
        note: `经度时差 4min×(lng−stdLng) = 4×(${lng}−${stdLng}) = ${deltaMin.toFixed(4)}min = ${deltaSecRaw.toFixed(2)}s → 四舍五入 ${lonSec}s`,
        prov: prov(lonSec, {
          rule: 'TS-经度时差',
          source: '本站 getSunTime 口径（docs/CONTRACT.md §3.4 / DECISIONS D9）',
          basis: '平太阳时 = 北京时 + 4分钟/经度 × (lng − tzOffsetMin/4)',
        }),
      },
      {
        name: 'eqtime',
        deltaSec: eq.signedSec,
        note: `均时差：按经度修正后日期 ${afterLon.m}-${afterLon.d} 查 data/eqtime.json = ${eq.sec}s × ${eq.sign} = ${eq.signedSec}s（raw ${eq.raw}）`,
        prov: prov(eq.signedSec, {
          rule: 'TS-均时差',
          source: 'data/eqtime.json（问真八字 ShiChaXiuZheng 均时差表）',
          basis: '修正秒数 = sec × sign；查表日期取「先加经度修正」后的月-日（与站点一致）',
        }),
      },
    ],
  };
}
