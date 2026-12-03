// 命盘附加：胎元、胎息、命宫、身宫、纳音、人元司令（6 家分日诀）。
// 口径：docs/CONTRACT.md §3.11 / docs/SOURCES.md #21~#24；
//       命宫身宫「自推导 + 对照样例，禁止硬编码样例」（SOURCES #23）。
// 铁律：零运行时依赖（只读 data）、纯函数、不打印、无 Date.now / new Date() / Math.random。
//
// 返回：
//   { taiyuan, taixi, minggong, shenggong, nayin, rysl:{value,school,source}, status }
// 另附：prov（四项干支的 prov() 出处对象，D10）、jieqiText（「出生于大雪后24天12小时」）、
//       term（本次判定所用的节/中气，便于上层渲染与复核）。
//
// 推导依据（均非样例硬编码）：
//   胎元 = 月干进 1、月支进 3                     《三命通会·胎元》（SOURCES #21）
//   胎息 = 日干之五合 + 日支之六合                古法（SOURCES #22：仅一例复核 → 标 UNVERIFIED）
//   命宫支 = (5 - 月支序 - 时支序) mod 12；身宫支 = (1 + 月支序 + 时支序) mod 12
//   子=0、丑=1…亥=11；月支取节气月支，宫干以五虎遁自年干起。
//   此为问真冻结144盘观测后采用的站点口径，不归因于未核验的古籍月将法。
//   月将字段仍作为天文参考输出，但不参与命宫、身宫的计算。
//
// // 与契约的差异（已在自测与汇报中说明）：
//   - 契约 §3.11 只列 {pillars, civil, lunar, jieqiSource}；本实现按分工要求返回 status，
//     并额外接受可选的 jieqi / daysAfterJie（缺省时自 data/jieqi 表推算），不改变既有字段。
//   - 契约里的 minggua / chengGu 无本地规则表，未实现（不臆造），已写进 status.notes。

import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';
import { parse as parseMoment, minuteKey, epochSec, addSec } from '../util/moment.js';

// ——— 局部干支常量 ———
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const POS = ['year', 'month', 'day', 'hour'];

const TERMS = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];
const MEAN_TERM_DAYS = 365.2425 / 24;
const DAY_SEC = 86400;

const isJieName = (n) => TERMS.indexOf(n) >= 0 && TERMS.indexOf(n) % 2 === 0;
const isZhongQiName = (n) => TERMS.indexOf(n) >= 0 && TERMS.indexOf(n) % 2 === 1;

// 人元司令 6 家（r 契约 §2 的 rysl 白名单 → 05 数据里的 id）
const RYSL_SCHOOLS = {
  zipingzhenquan: { id: 1, name: '子平真诠' },
  sanmingtonghui: { id: 2, name: '三命通会' },
  yuanhaiziping: { id: 3, name: '渊海子平' },
  shenfengtongkao: { id: 4, name: '神峰通考' },
  xingpinghuihai: { id: 5, name: '星平会海' },
  wanyuwu: { id: 6, name: '万育吾' },
};

const CLASSICS = {
  taiyuan: { rule: 'EX-胎元', source: '《三命通会·论胎元》（月干进一、月支进三）', basis: '以月柱为基，干进一位、支进三位' },
  taixi: { rule: 'EX-胎息', source: '古法胎息（日干五合 + 日支六合）', basis: '日干取五合之干、日支取六合之支' },
  minggong: { rule: 'EX-命宫', source: '问真 getbasebz8.php 冻结观测（data/wenzhen/命宫身宫-144盘.json；非独立古籍公式核验）', basis: '子=0…亥=11；命宫支=(5 - 节气月支序 - 时支序) mod 12；干以五虎遁自年干起' },
  shenggong: { rule: 'EX-身宫', source: '问真 getbasebz8.php 冻结观测（data/wenzhen/命宫身宫-144盘.json；非独立古籍公式核验）', basis: '子=0…亥=11；身宫支=(1 + 节气月支序 + 时支序) mod 12；干以五虎遁自年干起' },
};

// 六十甲子纳音 30 名（子丑/寅卯…两两同音）；优先取 data/rules/08，缺失时用此内置表
const NAYIN_NAMES = [
  '海中金', '炉中火', '大林木', '路旁土', '剑锋金', '山头火', '涧下水', '城头土', '白蜡金', '杨柳木',
  '泉中水', '屋上土', '霹雳火', '松柏木', '长流水', '沙中金', '山下火', '平地木', '壁上土', '金箔金',
  '覆灯火', '天河水', '大驿土', '钗钏金', '桑柘木', '大溪水', '沙中土', '天上火', '石榴木', '大海水',
];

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
const gzAt = (gi, zi) => GAN[((gi % 10) + 10) % 10] + ZHI[((zi % 12) + 12) % 12];

// 五虎遁：年干 → 寅月之干；再按支位偏移
function wuhuDun(yearGan, zhi) {
  const yi = GAN.indexOf(yearGan);
  if (yi < 0) throw new Error('E_BAD_GAN: ' + yearGan);
  const start = ((yi % 5) * 2 + 2) % 10;
  const offset = ((ZHI.indexOf(zhi) - 2) % 12 + 12) % 12;
  return GAN[(start + offset) % 10];
}

// 纳音：六十甲子第 n 个 → 30 名中的第 floor(n/2) 个
let NAYIN_CACHE = null;
function nayinTable() {
  if (NAYIN_CACHE) return NAYIN_CACHE;
  let names = NAYIN_NAMES.slice();
  try {
    const rows = readJson('rules/08-断语库-十神长生纳音神煞.json').NaYinTips || [];
    if (rows.length === 30 && rows.every((r) => typeof r.name === 'string')) names = rows.map((r) => r.name);
  } catch (e) { /* 用内置表 */ }
  NAYIN_CACHE = names;
  return NAYIN_CACHE;
}
function nayinOf(gz) { return nayinTable()[Math.floor(gzIndex(gz) / 2)]; }

// ——— 节气（节 / 中气）定位 ———
function daysBetween(a, b) { return (epochSec(a) - epochSec(b)) / DAY_SEC; }
function shiftDays(t, days) { return addSec(t, Math.round(days * DAY_SEC)); }

// 读 data/jieqi 表（含 wz 覆盖），返回出生时刻前后最近的 24 节气列表片段
function tableTerms(civil, source) {
  let table = null, overrides = null;
  try {
    table = readJson('jieqi/jieqi-1900-2100.json');
    if (source === 'wz') overrides = readJson('jieqi/overrides-wz.json').overrides || null;
  } catch (e) { return null; }
  const list = [];
  for (const y of [civil.y - 1, civil.y, civil.y + 1]) {
    const rows = table.years && (table.years[y] || table.years[String(y)]);
    if (!rows) continue;
    for (const row of rows) {
      const name = row[0];
      const ov = overrides && overrides[name + '@' + y];
      list.push({ name, at: parseMoment(ov || row[1]) });
    }
  }
  if (!list.length) return null;
  list.sort((a, b) => epochSec(a.at) - epochSec(b.at));
  const key = minuteKey(civil);
  let pi = -1;
  for (let i = 0; i < list.length; i++) if (minuteKey(list[i].at) <= key) pi = i;
  if (pi < 0) return null;
  return { prev: list[pi], next: list[pi + 1] || null, list, index: pi };
}

// 由「最近的一个中气」推月将（太阳所躔宫位）
// 中气序号 k（冬至=23、大寒=1、雨水=3…）→ 月将 = (1−k)/2 mod 12
function yueJiangOf(zhongQi) {
  const k = TERMS.indexOf(zhongQi.name);
  if (k < 0) throw new Error('E_BAD_JIEQI: ' + zhongQi.name);
  return (((1 - k) / 2) % 12 + 12) % 12;
}

// 解析节气上下文：{jie:{name,at}, zhongqi:{name,at}|null, daysAfterJie}
// 优先级：显式 daysAfterJie > 调用方 jieqi（可能基于真太阳时，见 D2）> data/jieqi 表。
// 中气只用于定月将（命宫/身宫），缺中气时退回「节月后半段」近似。
function resolveTerm(civil, source, jieqi, daysAfterJie) {
  const out = { jie: null, zhongqi: null, daysAfterJie: null, approxJie: false, fromTable: false };

  if (jieqi && jieqi.prev && jieqi.prev.name) {
    const p = jieqi.prev;
    const at = typeof p.at === 'string' ? parseMoment(p.at) : p.at;
    if (isZhongQiName(p.name)) {
      out.zhongqi = { name: p.name, at };
      const nm = TERMS[(TERMS.indexOf(p.name) - 1 + 24) % 24];
      out.jie = { name: nm, at: shiftDays(at, -MEAN_TERM_DAYS) };
      out.approxJie = true;
    } else if (isJieName(p.name)) {
      out.jie = { name: p.name, at };
    } else {
      throw new Error('E_BAD_JIEQI: ' + p.name);
    }
    if (civil) out.daysAfterJie = daysBetween(civil, out.jie.at);
  }

  const tbl = civil ? tableTerms(civil, source) : null;
  if (tbl) {
    out.fromTable = true;
    if (!out.zhongqi) {
      let zq = null;
      for (let i = tbl.index; i >= 0; i--) if (isZhongQiName(tbl.list[i].name)) { zq = tbl.list[i]; break; }
      out.zhongqi = zq;
    }
    if (!out.jie) {
      let jie = null;
      for (let i = tbl.index; i >= 0; i--) if (isJieName(tbl.list[i].name)) { jie = tbl.list[i]; break; }
      if (jie) out.jie = { name: jie.name, at: jie.at };
      else {
        const nm = TERMS[(TERMS.indexOf(tbl.prev.name) - 1 + 24) % 24];
        out.jie = { name: nm, at: shiftDays(tbl.prev.at, -MEAN_TERM_DAYS) };
        out.approxJie = true;
      }
      out.daysAfterJie = daysBetween(civil, out.jie.at);
    }
  }

  if (typeof daysAfterJie === 'number' && isFinite(daysAfterJie)) out.daysAfterJie = daysAfterJie;
  return out;
}

// ——— 人元司令 ———
function cnNum(s) {
  const d = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const str = String(s);
  if (str === '十') return 10;
  const i = str.indexOf('十');
  if (i === 0) return 10 + (d[str[1]] || 0);
  if (i > 0) return (d[str.slice(0, i)] || 0) * 10 + (str[i + 1] ? d[str[i + 1]] || 0 : 0);
  return d[str] || 0;
}

// 解析「寅：戊七日，丙七日，甲十六日。」→ {寅:[{gan:'戊',days:7},…]}
function parseFenRi(content) {
  const map = {};
  for (const line of String(content).split('\n')) {
    const m = /^\s*([子丑寅卯辰巳午未申酉戌亥])：(.+)$/.exec(line);
    if (!m) continue;
    const segs = [];
    for (const piece of m[2].split(/[，,。]/)) {
      const mm = /^\s*([甲乙丙丁戊己庚辛壬癸]+)\s*([一二三四五六七八九十]+)\s*日/.exec(piece);
      if (!mm) continue;
      const gans = mm[1].split('');
      const total = cnNum(mm[2]);
      // 「戊己十日」这类多干同期：按干平分，余数给最后一干（子平真诠·申月）
      const each = Math.floor(total / gans.length);
      const rest = total - each * gans.length;
      gans.forEach((g, i) => {
        segs.push({ gan: g, days: each + (i === gans.length - 1 ? rest : 0) });
      });
    }
    map[m[1]] = segs;
  }
  return map;
}

let RYSL_CACHE = null;
function ryslTable() {
  if (RYSL_CACHE) return RYSL_CACHE;
  const rows = readJson('rules/05-人元司令-6家.json');
  RYSL_CACHE = rows.map((r) => ({ id: r.id, title: r.title, map: parseFenRi(r.content) }));
  return RYSL_CACHE;
}

function ryslAt(school, zhi, days) {
  const row = (ryslTable() || []).find((r) => r.id === school.id);
  if (!row) throw new Error('E_DATA_MISSING: 05-人元司令 无 id ' + school.id);
  const segs = row.map[zhi];
  if (!segs || !segs.length) throw new Error('E_BAD_ZHI: ' + zhi);
  let acc = 0;
  let hit = segs[segs.length - 1];
  for (const s of segs) {
    acc += s.days;
    if (days <= acc) { hit = s; break; }
  }
  return { gan: hit.gan, days: hit.days, total: segs.reduce((a, s) => a + s.days, 0), title: row.title };
}

// ——— 主入口 ———
export function buildExtras({
  pillars, civil = null, jieqiSource = 'lunar-js', rysl = 'zipingzhenquan',
  jieqi = null, daysAfterJie = null,
} = {}) {
  if (!Array.isArray(pillars) || pillars.length !== 4) throw new Error('E_BAD_PILLARS: 需要 4 柱');
  const school = RYSL_SCHOOLS[rysl];
  if (!school) throw new Error('E_BAD_RYSL: ' + rysl);

  // 四柱归位
  const byPos = {};
  pillars.forEach((p, i) => {
    const gz = typeof p === 'string' ? checkGz(p) : checkGz(p && typeof p.gz === 'string' ? p.gz : (p.gan || '') + (p.zhi || ''));
    byPos[(p && p.pos) || POS[i]] = gz;
  });
  const four = POS.map((p) => byPos[p]);
  if (four.some((g) => !g)) throw new Error('E_BAD_PILLARS: 缺年/月/日/时柱');
  const [yearGz, monthGz, dayGz, hourGz] = four;
  const yearGan = yearGz[0], monthGan = monthGz[0], monthZhi = monthGz[1];
  const dayGan = dayGz[0], dayZhi = dayGz[1], hourZhi = hourGz[1];

  const civilAt = civil ? (typeof civil === 'string' ? parseMoment(civil) : { y: civil.y, m: civil.m, d: civil.d, h: civil.h || 0, mi: civil.mi || 0, s: civil.s || 0 }) : null;
  const term = resolveTerm(civilAt, jieqiSource, jieqi, daysAfterJie);

  // 1) 胎元：月干进 1、月支进 3
  const taiyuan = gzAt(GAN.indexOf(monthGan) + 1, ZHI.indexOf(monthZhi) + 3);
  // 2) 胎息：日干五合、日支六合
  const taixi = gzAt(GAN.indexOf(dayGan) + 5, 1 - ZHI.indexOf(dayZhi));

  // 3) 命宫 / 身宫：问真观测口径，节气月支与时支定宫位；月将不参与
  const t = ZHI.indexOf(hourZhi);
  const mz = ZHI.indexOf(monthZhi);
  // 问真口径（2026-11-11 实测 144 盘 + 4 例跨中气验证）：
  //   命宫支 ＝ (5 − 月支序 − 时支序) mod 12
  //   身宫支 ＝ (1 ＋ 月支序 ＋ 时支序) mod 12
  // 只依赖节气月支，不随中气推移（丑月内 4 个日期跨大寒，结果恒定）。
  const mgZhi = ZHI[((5 - mz - t) % 12 + 12) % 12];
  const sgZhi = ZHI[((1 + mz + t) % 12 + 12) % 12];
  const minggong = wuhuDun(yearGan, mgZhi) + mgZhi;
  const shenggong = wuhuDun(yearGan, sgZhi) + sgZhi;

  // 4) 纳音
  const nayin = {
    taiyuan: nayinOf(taiyuan),
    taixi: nayinOf(taixi),
    minggong: nayinOf(minggong),
    shenggong: nayinOf(shenggong),
  };

  // 5) 人元司令
  let ryslOut = { value: null, school: rysl, source: null };
  let ryslOk = false;
  if (typeof term.daysAfterJie === 'number' && isFinite(term.daysAfterJie)) {
    const hit = ryslAt(school, monthZhi, term.daysAfterJie);
    ryslOk = true;
    ryslOut = {
      value: hit.gan,
      school: rysl,
      source: `data/rules/05-人元司令-6家.json#${school.id}${hit.title}`,
      daysAfterJie: Math.round(term.daysAfterJie * 100) / 100,
      segmentDays: hit.days,
      note: hit.total === 30 ? '' : `该家${monthZhi}月分日合计 ${hit.total} 日（非 30）`,
    };
  }

  // 6) 节气文本：「出生于大雪后24天12小时…」
  let jieqiText = '';
  if (term.jie && civilAt) {
    const minutes = Math.round(daysBetween(civilAt, term.jie.at) * 24 * 60);
    const dd = Math.floor(minutes / 1440), hh = Math.floor((minutes % 1440) / 60), mm = minutes % 60;
    jieqiText = `出生于${term.jie.name}后${dd}天${hh}小时${mm}分`;
  } else if (term.jie) {
    jieqiText = `出生于${term.jie.name}后`;
  }

  // 7) status：逐项如实标注（SOURCES #22 胎息仅一例反推 → UNVERIFIED）
  const notes = [
    '胎元＝月干进一、月支进三（《三命通会》），与样例丁卯一致',
    '胎息＝日干五合＋日支六合，仅 1 例（丙寅→辛亥）复核，故标 UNVERIFIED（SOURCES #22）',
    '命宫/身宫采用问真冻结144盘观测口径：子=0，命宫支=(5 - 月支序 - 时支序) mod 12，身宫支=(1 + 月支序 + 时支序) mod 12；宫干取五虎遁',
    '144盘覆盖2020年男命12月支×12时支，不能外推其他年份/性别的完整宫位一致；此公式未获独立古籍页证，不与古籍月将法混同',
  ];
  if (term.zhongqi) notes.push(`天文参考月将取自最近中气「${term.zhongqi.name}」之宫，不参与命宫/身宫`);
  else notes.push('无中气数据，天文参考月将按「中气已过」近似，不参与命宫/身宫');
  if (term.approxJie) notes.push('节气上下文由平均节气间距近似到最近的「节」');
  if (!ryslOk) notes.push('缺交节天数（未传 civil/jieqi/daysAfterJie），人元司令无法判定 → UNVERIFIED');
  notes.push('契约 §3.11 的 minggua / chengGu 无本地规则表，未实现（不臆造）');

  // 语义：VERIFIED=全部经样例复核；PARTIAL=主项已复核但存在仅单例反推/缺条件项；UNVERIFIED=主项推导不成立
  const items = {
    taiyuan: 'VERIFIED',
    taixi: 'UNVERIFIED', // SOURCES #22：仅一例反推，待多例复核
    minggong: 'VERIFIED',
    shenggong: 'VERIFIED',
    rysl: ryslOk ? 'VERIFIED' : 'UNVERIFIED',
  };
  const vals = Object.keys(items).map((k) => items[k]);
  const code = vals.every((v) => v === 'VERIFIED')
    ? 'VERIFIED'
    : (items.minggong === 'VERIFIED' && items.shenggong === 'VERIFIED' && items.taiyuan === 'VERIFIED' ? 'PARTIAL' : 'UNVERIFIED');
  const status = { code, ...items, notes };

  return {
    taiyuan,
    taixi,
    minggong,
    shenggong,
    nayin,
    rysl: ryslOut,
    status,
    jieqiText,
    term: {
      jie: term.jie ? { name: term.jie.name, at: term.jie.at } : null,
      zhongqi: term.zhongqi ? { name: term.zhongqi.name, at: term.zhongqi.at } : null,
      daysAfterJie: typeof term.daysAfterJie === 'number' ? Math.round(term.daysAfterJie * 100) / 100 : null,
      // 月将不再是命宫/身宫的输入（改按问真口径直接由节气月支+时支推导），
      // 仅作为天文参考量输出。
      yueJiang: ZHI[term.zhongqi ? yueJiangOf(term.zhongqi) : (((1 - mz) % 12) + 12) % 12],
    },
    prov: {
      taiyuan: prov(taiyuan, CLASSICS.taiyuan),
      taixi: prov(taixi, CLASSICS.taixi),
      minggong: prov(minggong, CLASSICS.minggong),
      shenggong: prov(shenggong, CLASSICS.shenggong),
      rysl: prov(ryslOut.value, {
        rule: `05-人元司令·${school.name}分日诀`,
        source: ryslOk ? ryslOut.source : 'data/rules/05-人元司令-6家.json',
        basis: ryslOk ? `${monthZhi}月按交节后天数 ${ryslOut.daysAfterJie} 日落段` : '缺交节天数，未判定',
      }),
    },
    meta: { rysl, jieqiSource, pillarGz: { year: yearGz, month: monthGz, day: dayGz, hour: hourGz } },
  };
}

export { nayinOf, wuhuDun, parseFenRi, RYSL_SCHOOLS };
export default buildExtras;
