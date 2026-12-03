// 格局取法：以月令藏干为核心，纯「序判据」（透 > 藏；本气 > 中气 > 余气），
// 不引入任何能量百分比 / 五行力量数值（docs/DECISIONS.md D6）。
// 规则源：data/rules/06-格局取法规则.json
// 三合 / 三会表：data/rules/04-干支关系-87条.json（只读；解析失败时退回内置表）
// 取格优先级（本实现口径，作者按 06.data2 与 specialList 落地）：
//   三合局 > 三会局 > 禄/刃（子午卯酉·寅申巳亥月比劫当令） > 墓库透出（辰戌丑未月） > 月令透干四条规则
// 契约：docs/CONTRACT.md §3.12（basis 固定 'order-based'）
import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const ZHI_PY = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];

const WX_GAN = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YANG = { 甲: 1, 乙: 0, 丙: 1, 丁: 0, 戊: 1, 己: 0, 庚: 1, 辛: 0, 壬: 1, 癸: 0 };
const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }; // 我生
const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }; // 我克

// 十神名 → 格名（比劫另由禄/刃规则处理）
const GE_NAME = {
  正官: '正官格', 七杀: '七杀格', 正财: '正财格', 偏财: '偏财格',
  正印: '正印格', 偏印: '偏印格', 食神: '食神格', 伤官: '伤官格',
};
// 禄 = 十二长生临官位；刃 = 帝旺位（阳干顺一位、阴干逆一位，故乙刃寅、丁刃巳、辛刃申、癸刃亥）
const LU = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const REN = { 甲: '卯', 乙: '寅', 丙: '午', 丁: '巳', 戊: '午', 己: '巳', 庚: '酉', 辛: '申', 壬: '子', 癸: '亥' };
const MU = new Set(['辰', '戌', '丑', '未']); // 墓库月
const ZW_NAME = { 木: '曲直格', 火: '炎上格', 土: '稼穑格', 金: '从革格', 水: '润下格' };

const RULE_SRC = {
  'GJ-LU': '格局取法规则·specialList[0]（子午卯酉、寅申巳亥月比劫取建禄格）',
  'GJ-REN': '格局取法规则·specialList[0]（子午卯酉、寅申巳亥月比劫取羊刃格）',
  'GJ-MUKU': '格局取法规则·specialList[1]（辰戌丑未月取格，比劫不能取格）',
  'GJ-SANHE': '格局取法规则·三合局优先于月令取格',
  'GJ-SANHUI': '格局取法规则·三会局优先于月令取格',
};
const CONF = {
  'GJ-1': 0.9, 'GJ-2': 0.75, 'GJ-3': 0.7, 'GJ-4': 0.6,
  'GJ-LU': 0.95, 'GJ-REN': 0.95, 'GJ-MUKU': 0.8, 'GJ-SANHE': 0.7, 'GJ-SANHUI': 0.68,
};

// ── 数据 ───────────────────────────────────────────────────────────────
let _cg = null;
function cangTable() {
  if (_cg) return _cg;
  const rows = readJson('rules/07-地支藏干默认.json');
  const byPy = {};
  for (const r of rows) byPy[String(r.id).replace(/^CG_/, '')] = String(r.value).trim().split(/\s+/).filter(Boolean);
  _cg = {};
  ZHI.forEach((z, i) => {
    const v = byPy[ZHI_PY[i]];
    if (!v || !v.length) throw new Error('E_DATA: 地支藏干缺 ' + z);
    _cg[z] = v; // 顺序即 本气 / 中气 / 余气
  });
  return _cg;
}

const TRIO_BACKUP = {
  sanhe: [
    { zhi: ['申', '子', '辰'], wx: '水' }, { zhi: ['寅', '午', '戌'], wx: '火' },
    { zhi: ['巳', '酉', '丑'], wx: '金' }, { zhi: ['亥', '卯', '未'], wx: '木' },
  ],
  sanhui: [
    { zhi: ['寅', '卯', '辰'], wx: '木' }, { zhi: ['巳', '午', '未'], wx: '火' },
    { zhi: ['申', '酉', '戌'], wx: '金' }, { zhi: ['亥', '子', '丑'], wx: '水' },
  ],
};
let _trio = null;
function trioTable() {
  if (_trio) return _trio;
  let out = null;
  try {
    const rel = readJson('rules/04-干支关系-87条.json');
    const dz = rel && Array.isArray(rel.dz) ? rel.dz : [];
    const grab = (groupName) => {
      const g = dz.find((x) => x && x.name === groupName);
      const lists = g && (g.lists || []);
      const first = lists.find((l) => l && /地支会(三合|三会)局|地支三会局/.test(String(l.title || ''))) || lists[0];
      const arr = (first && first.list) || [];
      const parsed = [];
      for (const it of arr) {
        const m = /^(\S)_(\S)_(\S)三([合会])([木火土金水])局$/.exec(String(it.name || ''));
        if (m) parsed.push({ zhi: [m[1], m[2], m[3]], wx: m[5] });
      }
      return parsed;
    };
    const sanhe = grab('地支三合');
    const sanhui = grab('地支三会');
    if (sanhe.length >= 4 && sanhui.length >= 4) out = { sanhe, sanhui };
  } catch (e) {
    out = null; // 数据缺失时退回内置表（表本身是通用干支关系，非流派选择）
  }
  _trio = out || TRIO_BACKUP;
  return _trio;
}

// ── 基础运算 ───────────────────────────────────────────────────────────
/** 十神：以 dayGan 为日主，判断 otherGan 的十神名 */
export function shiShen(dayGan, otherGan) {
  const dw = WX_GAN[dayGan];
  const ow = WX_GAN[otherGan];
  if (!dw || !ow) throw new Error('E_INVALID_GAN: ' + dayGan + '/' + otherGan);
  const same = YANG[dayGan] === YANG[otherGan];
  if (dw === ow) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七杀' : '正官';
  return same ? '偏印' : '正印'; // SHENG[ow] === dw
}

/** 四柱归一化：['己巳',...] / {year,month,day,hour} / [{pos,gz,gan,zhi}] */
export function normalizePillars(pillars) {
  if (!pillars) throw new Error('E_PILLARS: 缺少四柱');
  const arr = Array.isArray(pillars) ? pillars : ['year', 'month', 'day', 'hour'].map((k) => pillars[k]);
  if (!Array.isArray(arr) || arr.length !== 4) throw new Error('E_PILLARS: 需要四柱');
  return arr.map((p, i) => {
    if (typeof p === 'string') {
      const gz = p.trim();
      if (gz.length !== 2 || !GAN.includes(gz[0]) || !ZHI.includes(gz[1])) {
        throw new Error('E_PILLARS: 第' + (i + 1) + '柱非法 ' + p);
      }
      return { pos: ['year', 'month', 'day', 'hour'][i], gz, gan: gz[0], zhi: gz[1] };
    }
    if (p && typeof p === 'object') {
      const gz = typeof p.gz === 'string' ? p.gz.trim() : '';
      const gan = p.gan || (gz.length === 2 ? gz[0] : '');
      const zhi = p.zhi || (gz.length === 2 ? gz[1] : '');
      if (!GAN.includes(gan) || !ZHI.includes(zhi)) throw new Error('E_PILLARS: 第' + (i + 1) + '柱非法');
      return { pos: p.pos || ['year', 'month', 'day', 'hour'][i], gz: gan + zhi, gan, zhi };
    }
    throw new Error('E_PILLARS: 第' + (i + 1) + '柱非法');
  });
}

const isBiJie = (ss) => ss === '比肩' || ss === '劫财';

// ── 主函数 ─────────────────────────────────────────────────────────────
/**
 * 取格局。
 * @param {{pillars:Array|Object, rysl?:string|object, opts?:{extraGz?:string[]}}} input
 * @returns {{name:string, path:string[], basis:'order-based', rule:string, source:string,
 *            confidence:number, prov:object}}
 */
export function pickGeju({ pillars, rysl, opts } = {}) {
  const ps = normalizePillars(pillars);
  const dayGan = ps[2].gan;
  const monthZhi = ps[1].zhi;
  const stems = ps.map((p) => p.gan);
  const branches = ps.map((p) => p.zhi);
  const extraZhi = [];
  for (const gz of (opts && opts.extraGz) || []) {
    const s = String(gz).trim();
    const zhi = s.length === 2 ? s[1] : s;
    if (ZHI.includes(zhi)) extraZhi.push(zhi);
  }
  const allZhi = branches.concat(extraZhi);
  // 「透」看年/月/时三干；日干是日主本身，不算透出
  const touStems = [stems[0], stems[1], stems[3]];

  const rules = readJson('rules/06-格局取法规则.json');
  const yl = (rules.ylData && rules.ylData.datas) || [];
  const title = (i, fallback) => {
    const d = yl[i];
    if (!d) return fallback;
    const t = Array.isArray(d.titles) ? d.titles[0] : d.title;
    return t || fallback;
  };
  const SRC = {
    'GJ-1': '格局取法规则·' + title(0, '（一）月令的主气透出天干'),
    'GJ-2': '格局取法规则·' + title(1, '（二）月令的主气不透，只有一个中气或余气透出'),
    'GJ-3': '格局取法规则·' + title(2, '（三）月令的主气不透，同时透出中气和余气两藏干'),
    'GJ-4': '格局取法规则·' + title(3, '（四）月令的藏干都不透'),
  };
  const data2 = (rules && rules.data2) || [];
  if (data2[0] && data2[0].text) RULE_SRC['GJ-SANHE'] = data2[0].text;
  if (data2[1] && data2[1].text) RULE_SRC['GJ-SANHUI'] = data2[1].text;

  const path = [`日主${dayGan}，月令${monthZhi}`];
  const finish = (name, rule, source, confidence) => {
    const p = prov(name, { rule, source, basis: 'order-based' });
    return { name: p.value, path, basis: 'order-based', rule: p.rule, source: p.source, confidence, prov: p };
  };

  const cang = cangTable()[monthZhi];
  const ssOf = cang.map((g) => shiShen(dayGan, g));
  path.push(`月令${monthZhi}藏干${cang.join('')}（本气${cang[0]}）`);

  // ① 三合局 / 三会局 优先于月令取格（06.data2）
  const trio = trioTable();
  const trioCands = [];
  const hs = trio.sanhe.find((t) => t.zhi.includes(monthZhi) && t.zhi.every((z) => allZhi.includes(z)));
  if (hs) trioCands.push({ t: hs, rule: 'GJ-SANHE' });
  const hh = trio.sanhui.find((t) => t.zhi.includes(monthZhi) && t.zhi.every((z) => allZhi.includes(z)));
  if (hh) trioCands.push({ t: hh, rule: 'GJ-SANHUI' });
  for (const tc of trioCands) {
    const t = tc.t;
    const kind = tc.rule === 'GJ-SANHE' ? '三合' : '三会';
    const center = t.zhi[1]; // 局中旺神（子午卯酉）
    path.push(`月支${monthZhi}与${t.zhi.join('')}成${kind}${t.wx}局，局气优先于月令`);
    if (t.wx === WX_GAN[dayGan]) {
      const zw = zwName(t.wx, rules);
      if (zw) {
        path.push(`局气与日主同气（${t.wx}），按专旺格初判，需全盘复核`);
        path.push(`定${zw}`);
        return finish(zw, tc.rule, RULE_SRC[tc.rule] || '格局取法规则', 0.5);
      }
    }
    const cg = cangTable()[center][0];
    const ss = shiShen(dayGan, cg);
    const name = GE_NAME[ss];
    path.push(`取局中旺神${center}本气${cg}`, `${cg}为日主${dayGan}之${ss}`);
    if (name) {
      path.push(`定${name}`);
      return finish(name, tc.rule, RULE_SRC[tc.rule] || '格局取法规则', CONF[tc.rule]);
    }
    path.push('旺神为比劫，局气不成格，回落月令取格');
  }

  // ② 禄 / 刃：子午卯酉、寅申巳亥月，比劫当令
  if (LU[dayGan] === monthZhi) {
    path.push(`月支${monthZhi}为日主${dayGan}之禄（临官）`, '比劫当令，取建禄格');
    return finish('建禄格', 'GJ-LU', RULE_SRC['GJ-LU'], CONF['GJ-LU']);
  }
  if (REN[dayGan] === monthZhi) {
    path.push(`月支${monthZhi}为日主${dayGan}之刃（帝旺）`, '比劫当令，取羊刃格');
    return finish('羊刃格', 'GJ-REN', RULE_SRC['GJ-REN'], CONF['GJ-REN']);
  }

  // 比劫藏干不作取格之物：八个月「中余气为比劫等同于不透」；墓库月「比劫不能取格」
  const cand = cang.map((g, i) => ({ g, i, ss: ssOf[i] })).filter((x) => !isBiJie(x.ss));
  const excluded = cang.filter((g, i) => isBiJie(ssOf[i]));
  if (excluded.length) {
    const why = MU.has(monthZhi) ? '辰戌丑未月比劫不能取格' : '子午卯酉/寅申巳亥月中余气为比劫等同于不透';
    path.push(`藏干${excluded.join('')}为比劫（${why}），不作取格之物`);
  }

  // ③ 辰戌丑未月：墓库透出优先墓库
  if (MU.has(monthZhi)) {
    const touMu = cand.filter((x) => touStems.includes(x.g));
    if (touMu.length) {
      const chosen = touMu[0];
      const name = GE_NAME[chosen.ss];
      path.push(`月支${monthZhi}为墓库，藏干${chosen.g}透出，墓库优先取格`);
      path.push(`${chosen.g}为日主${dayGan}之${chosen.ss}`);
      path.push(`定${name}`);
      return finish(name, 'GJ-MUKU', RULE_SRC['GJ-MUKU'], CONF['GJ-MUKU']);
    }
    path.push('墓库藏干未透，回落月令透干取格');
  }

  // ④ 月令透干四条规则（序判据）
  if (!cand.length) {
    path.push('月令藏干皆为比劫，且不属禄刃位，不能取格');
    return finish('无格', 'GJ-4', SRC['GJ-4'], 0.2);
  }
  const tou = cand.filter((x) => touStems.includes(x.g));
  if (tou.length) {
    const chosen = tou[0]; // 本气 > 中气 > 余气
    let rule;
    if (chosen.i === 0) rule = 'GJ-1';
    else if (tou.length === 1) rule = 'GJ-2';
    else rule = 'GJ-3'; // 中余双透，取中气（tou 已按藏干序排序）
    path.push(`${chosen.g}透于天干`);
    if (rule === 'GJ-3') path.push('中气与余气双透，取中气');
    const name = GE_NAME[chosen.ss];
    path.push(`${chosen.g}为日主${dayGan}之${chosen.ss}`);
    path.push(`定${name}`);
    return finish(name, rule, SRC[rule], CONF[rule]);
  }
  // 全不透 → 取主气（若主气为比劫被排除，则取余下最高位藏干，path 已注明）
  const chosen = cand[0];
  const name = GE_NAME[chosen.ss];
  path.push(`月令藏干皆不透，取${chosen.i === 0 ? '主气' : '藏干'}${chosen.g}`);
  path.push(`${chosen.g}为日主${dayGan}之${chosen.ss}`);
  path.push(`定${name}`);
  return finish(name, 'GJ-4', SRC['GJ-4'], CONF['GJ-4']);
}

function zwName(wx, rules) {
  const list = (rules && rules.data3) || [];
  const row = list.find((d) => d && d.title === '专旺格');
  const names = row && typeof row.text === 'string' ? row.text.split(/[、,，\s]+/).filter(Boolean) : [];
  const nm = ZW_NAME[wx];
  return names.includes(nm) ? nm : (names.length ? null : nm);
}

export default pickGeju;
