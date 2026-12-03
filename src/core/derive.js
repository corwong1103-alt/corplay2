// src/core/derive.js —— 派生盘：十神（主星/副星）/ 藏干 / 十二长生（星运·自坐）/ 旬空 / 纳音 / 五行统计
//
// 规则台账（docs/SOURCES.md）：
//   #10 十神：同我异我、生我我生（子平十神法）
//   #11 藏干：data/rules/07-地支藏干默认.json（本气/中气/余气压序）
//   #12 十二长生：《三命通会》十二长生，甲亥乙午丙寅丁酉戊寅己酉庚巳辛子壬申癸卯起长生，阳顺阴逆
//   #13 旬空：六十甲子旬空（日柱法 / 年柱法各算）
//   #14 纳音：六十甲子纳音表，《三命通会》
//
// 铁律：纯函数；不读当前时刻、不用随机数；除 src/util/* 外无任何依赖。
// 契约字段（docs/CONTRACT.md §3.7）原样输出；另附 prov 台账块，记录每类派生值的 rule/source/basis。
import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';

// ── 基础常量 ────────────────────────────────────────────────────────────────

export const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
// 五行按相生序，counts.wx 的键序即此序（契约示例 {木:0,...}）
export const WX = ['木', '火', '土', '金', '水'];

// 十神名（顺序无算法意义，仅列全供外部校验）
export const SHI_SHEN = ['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'];

// 十二长生序（《三命通会》）
export const CHANG_SHENG = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];

const GAN_WX = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
// 阳=true；天干/地支均以「偶数位为阳」排布
const GAN_YANG = { 甲: true, 乙: false, 丙: true, 丁: false, 戊: true, 己: false, 庚: true, 辛: false, 壬: true, 癸: false };
const ZHI_YANG = { 子: true, 丑: false, 寅: true, 卯: false, 辰: true, 巳: false, 午: true, 未: false, 申: true, 酉: false, 戌: true, 亥: false };

// 五行生克（子平）
const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

// 十二长生起位（《三命通会》）
const CS_START = { 甲: '亥', 乙: '午', 丙: '寅', 丁: '酉', 戊: '寅', 己: '酉', 庚: '巳', 辛: '子', 壬: '申', 癸: '卯' };

// 六十甲子（i%10 天干、i%12 地支同步推进，天然得到 60 组）
export const GZ60 = (() => {
  const list = [];
  for (let i = 0; i < 60; i++) list.push(GAN[i % 10] + ZHI[i % 12]);
  return list;
})();

// 六十甲子纳音（每两柱共一名，30 名；《三命通会》卷首「六十甲子纳音」）
export const NAYIN_NAMES = [
  '海中金', '炉中火', '大林木', '路旁土', '剑锋金', '山头火', '涧下水', '城头土', '白蜡金', '杨柳木',
  '泉中水', '屋上土', '霹雳火', '松柏木', '长流水', '沙中金', '山下火', '平地木', '壁上土', '金箔金',
  '覆灯火', '天河水', '大驿土', '钗钏金', '桑柘木', '大溪水', '沙中土', '天上火', '石榴木', '大海水',
];

// 柱位与标签
const POS_ORDER = ['year', 'month', 'day', 'hour'];
const GZ_RE = /^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/;

// ── 输入规范化 ──────────────────────────────────────────────────────────────

/**
 * 规范化四柱：接受 [{pos,gz,gan,zhi}]，容忍只给 gz 或只给 gan+zhi。
 * 给出四个合法 pos 时会按 年/月/日/时 重排，保证下游取位稳定。
 */
export function normalizePillars(pillars) {
  if (!Array.isArray(pillars) || pillars.length !== 4) {
    throw new Error('E_PILLARS: 需要 4 柱（年月日时）');
  }
  const out = pillars.map((p, i) => {
    const obj = p || {};
    const gz = String(obj.gz || (obj.gan && obj.zhi ? obj.gan + obj.zhi : '') || '');
    if (!GZ_RE.test(gz)) throw new Error('E_PILLARS: 第' + (i + 1) + '柱干支非法 → ' + gz);
    // 干支必须同阴阳（六十甲子无「甲丑」这类错配柱）
    if (GAN.indexOf(gz[0]) % 2 !== ZHI.indexOf(gz[1]) % 2) {
      throw new Error('E_PILLARS: 干支配阴阳不成立 → ' + gz);
    }
    if (obj.gan && obj.gan !== gz[0]) throw new Error('E_PILLARS: gan 与 gz 不一致 → ' + gz);
    if (obj.zhi && obj.zhi !== gz[1]) throw new Error('E_PILLARS: zhi 与 gz 不一致 → ' + gz);
    return { pos: obj.pos || POS_ORDER[i], gz, gan: gz[0], zhi: gz[1] };
  });
  const poses = out.map((p) => p.pos);
  const unique = new Set(poses);
  if (unique.size === 4 && POS_ORDER.every((q) => unique.has(q))) {
    out.sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos));
  }
  return out;
}

// ── 六十甲子工具 ────────────────────────────────────────────────────────────

/** 干支 → 0..59 序号 */
export function gzIndex(gz) {
  const i = GZ60.indexOf(String(gz));
  if (i < 0) throw new Error('E_GZ: 非法干支 → ' + gz);
  return i;
}
/** 0..59 序号 → 干支（自动取模） */
export function gzOfIndex(i) {
  return GZ60[((Math.trunc(Number(i)) % 60) + 60) % 60];
}

/**
 * 旬空（空亡）两字。同一旬的十柱共用一对空亡：
 * 甲子旬空戌亥、甲戌旬空申酉、甲申旬空午未、甲午旬空辰巳、甲辰旬空寅卯、甲寅旬空子丑。
 */
export function kongWang(gz) {
  const i = gzIndex(gz);
  const xunStart = i - (i % 10); // 本旬旬首序号
  return ZHI[(xunStart + 10) % 12] + ZHI[(xunStart + 11) % 12];
}

/**
 * 纳音名。第 i 柱与第 i^1 柱同纳音，故按 序号/2 取表（向下取整）。
 * 例：己巳 → 大林木；丙子 → 涧下水。
 */
export function nayinOf(gz) {
  return NAYIN_NAMES[Math.floor(gzIndex(gz) / 2)];
}

/** 纳音五行（纳音名末字：金木水火土） */
export function nayinElement(gz) {
  return nayinOf(gz).slice(-1);
}

// ── 十神 ────────────────────────────────────────────────────────────────────

/**
 * 十神：以 dayGan 为我，求 otherGan 与我的关系。
 * 同我=比劫；我生=食伤；我克=财；克我=官杀；生我=印绶。同阴阳取「偏」组，异阴阳取「正」组。
 */
export function shiShen(dayGan, otherGan) {
  const dw = GAN_WX[dayGan];
  const ow = GAN_WX[otherGan];
  if (!dw || !ow) throw new Error('E_SHISHEN: 非法天干 → ' + dayGan + '/' + otherGan);
  const same = GAN_YANG[dayGan] === GAN_YANG[otherGan];
  if (dw === ow) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七杀' : '正官';
  if (SHENG[ow] === dw) return same ? '偏印' : '正印';
  throw new Error('E_SHISHEN: 关系无法判定 → ' + dayGan + '/' + otherGan);
}

/** 地支五行（本气） */
export function zhiWx(zhi) {
  const w = ZHI_WX[zhi];
  if (!w) throw new Error('E_ZHI: 非法地支 → ' + zhi);
  return w;
}
/** 天干五行 */
export function ganWx(gan) {
  const w = GAN_WX[gan];
  if (!w) throw new Error('E_GAN: 非法天干 → ' + gan);
  return w;
}

// ── 藏干（data/rules/07-地支藏干默认.json） ─────────────────────────────────

// 数据里的 id 用拼音，此处映射回地支
const CG_ID_ZHI = {
  CG_zi: '子', CG_chou: '丑', CG_yin: '寅', CG_mao: '卯', CG_chen: '辰', CG_si: '巳',
  CG_wu: '午', CG_wei: '未', CG_shen: '申', CG_you: '酉', CG_xu: '戌', CG_hai: '亥',
};
let CANG = null;

function cangTable() {
  if (CANG) return CANG;
  const rows = readJson('rules/07-地支藏干默认.json');
  const map = {};
  for (const r of rows) {
    const zhi = CG_ID_ZHI[r.id];
    if (!zhi) throw new Error('E_DATA: 藏干 id 未知 → ' + r.id);
    map[zhi] = String(r.value).trim().split(/[\s、,，]+/).filter(Boolean);
  }
  for (const z of ZHI) {
    if (!map[z] || !map[z].length) throw new Error('E_DATA: 地支藏干缺失 → ' + z);
  }
  CANG = map;
  return CANG;
}

/** 地支藏干，本气在前（如 巳 → ['丙','庚','戊']） */
export function cangGanOf(zhi) {
  const t = cangTable()[zhi];
  if (!t) throw new Error('E_ZHI: 非法地支 → ' + zhi);
  return t.slice();
}

// ── 十二长生 ────────────────────────────────────────────────────────────────

/**
 * 十二长生：dayGan 对 zhi 的星运。
 * 甲亥 乙午 丙寅 丁酉 戊寅 己酉 庚巳 辛子 壬申 癸卯 起长生；阳干顺行、阴干逆行。
 */
export function changSheng(dayGan, zhi) {
  const start = CS_START[dayGan];
  if (!start) throw new Error('E_GAN: 非法天干 → ' + dayGan);
  const si = ZHI.indexOf(zhi);
  if (si < 0) throw new Error('E_ZHI: 非法地支 → ' + zhi);
  const step = (si - ZHI.indexOf(start) + 12) % 12;
  const idx = GAN_YANG[dayGan] ? step : (12 - step) % 12;
  return CHANG_SHENG[idx];
}

// ── 主函数 ──────────────────────────────────────────────────────────────────

/**
 * derive(pillars, opts) → 派生盘
 * @param {Array} pillars 四柱 [{pos,gz,gan,zhi}]（年月日时）
 * @param {{sex?:'male'|'female'}} [opts]
 * @returns {{
 *   ss: string[4], cg: string[][], cgss: string[][],
 *   changSheng: string[4], ziZuo: string[4],
 *   kongWang: {byYear:string, byDay:string},
 *   nayin: string[4],
 *   counts: {wx:object, yy:object, wxCang:object, yyCang:object},
 *   dayGan: string, prov: object
 * }}
 */
export function derive(pillars, opts = {}) {
  const ps = normalizePillars(pillars);
  const dayGan = ps[2].gan;
  const sex = opts && (opts.sex === 'male' || opts.sex === 'female') ? opts.sex : null;

  // 主星：日柱输出 日主 / 元男 / 元女；其余以日干为我
  const ss = ps.map((p, i) => {
    if (i === 2) return sex === 'male' ? '元男' : sex === 'female' ? '元女' : '日主';
    return shiShen(dayGan, p.gan);
  });

  // 藏干 / 副星
  const cg = ps.map((p) => cangGanOf(p.zhi));
  const cgss = cg.map((list) => list.map((g) => shiShen(dayGan, g)));

  // 星运（日干 × 各柱地支）/ 自坐（本柱天干 × 本柱地支）
  const changShengArr = ps.map((p) => changSheng(dayGan, p.zhi));
  const ziZuo = ps.map((p) => changSheng(p.gan, p.zhi));

  // 旬空：日柱法与年柱法都算
  const kongWangOut = { byYear: kongWang(ps[0].gz), byDay: kongWang(ps[2].gz) };

  // 纳音
  const nayin = ps.map((p) => nayinOf(p.gz));

  // 五行/阴阳统计：wx/yy = 天干 + 地支本气；wxCang/yyCang = 天干 + 全部藏干
  const wx = {}, yy = { 阳: 0, 阴: 0 }, wxCang = {}, yyCang = { 阳: 0, 阴: 0 };
  for (const w of WX) { wx[w] = 0; wxCang[w] = 0; }
  const count = (gan, simple) => {
    const w = GAN_WX[gan];
    if (!w) throw new Error('E_GAN: 非法天干 → ' + gan);
    const y = GAN_YANG[gan] ? '阳' : '阴';
    wxCang[w] += 1; yyCang[y] += 1;
    if (simple) { wx[w] += 1; yy[y] += 1; }
  };
  for (const p of ps) {
    count(p.gan, true);                  // 天干：本气版与含藏干版都算
    const hidden = cangGanOf(p.zhi);
    count(hidden[0], true);              // 地支本气：也计入本气版
    for (let k = 1; k < hidden.length; k++) count(hidden[k], false); // 中气/余气：只计入含藏干版
  }
  const counts = { wx, yy, wxCang, yyCang };

  // 出处台账（D10：每条结论带 rule/source/basis）
  const provBlock = {
    ss: prov('十神取法（以日干为我）', {
      rule: 'SS-十神',
      source: '子平十神法（docs/SOURCES.md #10）',
      basis: '同我=比劫、我生=食伤、我克=财、克我=官杀、生我=印绶；同阴阳取偏、异阴阳取正；日柱为日主/元男/元女',
    }),
    cg: prov('地支藏干表', {
      rule: 'CG-地支藏干',
      source: 'data/rules/07-地支藏干默认.json（子平通说，docs/SOURCES.md #11）',
      basis: '本气/中气/余气按数据给定顺序',
    }),
    cgss: prov('副星（藏干十神）', {
      rule: 'SS-副星',
      source: '子平十神法（docs/SOURCES.md #10）',
      basis: '各藏干对日干取十神，顺序同藏干',
    }),
    changSheng: prov('十二长生（星运）', {
      rule: 'CS-十二长生',
      source: '《三命通会》十二长生（docs/SOURCES.md #12）',
      basis: '甲亥乙午丙寅丁酉戊寅己酉庚巳辛子壬申癸卯起长生，阳顺阴逆；以日干查四支',
    }),
    ziZuo: prov('自坐', {
      rule: 'CS-自坐',
      source: '《三命通会》十二长生（docs/SOURCES.md #12）',
      basis: '本柱天干对本柱地支取长生位',
    }),
    kongWang: prov('旬空', {
      rule: 'KW-旬空',
      source: '六十甲子旬空（docs/SOURCES.md #13）',
      basis: '甲子旬空戌亥、甲戌旬空申酉、甲申旬空午未、甲午旬空辰巳、甲辰旬空寅卯、甲寅旬空子丑；年柱法 byYear、日柱法 byDay 各算',
    }),
    nayin: prov('六十甲子纳音', {
      rule: 'NY-纳音',
      source: '《三命通会》纳音（docs/SOURCES.md #14）',
      basis: '六十甲子每两柱共一纳音，按序号除以二取表',
    }),
    counts: prov('五行/阴阳个数', {
      rule: 'CT-计数',
      source: '本站口径（docs/CONTRACT.md §3.7 counts）',
      basis: 'wx/yy 计天干与地支本气；wxCang/yyCang 计天干与全部藏干',
    }),
  };

  return {
    ss,
    cg,
    cgss,
    changSheng: changShengArr,
    ziZuo,
    kongWang: kongWangOut,
    nayin,
    counts,
    dayGan,
    prov: provBlock,
  };
}
