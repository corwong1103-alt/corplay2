// 调候用神：穷通宝鉴 · 十天干 × 十二月支 = 120 条表
// 数据源：data/rules/01-调候用神-穷通宝鉴-120.json（键 = 日干 + 月支，如「丙子」）
// 契约：docs/CONTRACT.md §3.13；出处强制：docs/DECISIONS.md D10
// 说明：tiaohou(dayGan, monthZhi) 只需两参即可得用神序列；第三参 pillars 为**可选**扩展，
//       用于把用神落到「透（天干）/ 藏（地支藏干）」两个位置。不传时 tou/cang 均为 []。
import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
// data/rules/07-地支藏干默认.json 的 id 后缀顺序（子丑寅卯辰巳午未申酉戌亥）
const ZHI_PY = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
const RULE = 'TH-调候用神';

let _table = null;
function table() {
  if (!_table) _table = readJson('rules/01-调候用神-穷通宝鉴-120.json');
  return _table;
}

let _cang = null;
function cangTable() {
  if (_cang) return _cang;
  const rows = readJson('rules/07-地支藏干默认.json');
  const byPy = {};
  for (const r of rows) byPy[String(r.id).replace(/^CG_/, '')] = String(r.value).trim().split(/\s+/).filter(Boolean);
  _cang = {};
  ZHI.forEach((z, i) => {
    const v = byPy[ZHI_PY[i]];
    if (!v || !v.length) throw new Error('E_DATA: 地支藏干缺 ' + z);
    _cang[z] = v;
  });
  return _cang;
}

// 四柱归一化：支持 ['己巳',...] / ['己巳/丙子/...']? 不支持斜杠串；支持 {year,month,day,hour} 与 [{gz},{gan,zhi}]
// 本表只用到「四干 + 四支」，故对象柱只需 gan/zhi 或 gz。
function normPillars(pillars) {
  if (!pillars) throw new Error('E_PILLARS: 缺少四柱');
  const arr = Array.isArray(pillars)
    ? pillars
    : ['year', 'month', 'day', 'hour'].map((k) => pillars[k]);
  if (!Array.isArray(arr) || arr.length !== 4) throw new Error('E_PILLARS: 需要四柱');
  return arr.map((p, i) => {
    if (typeof p === 'string') {
      const gz = p.trim();
      if (gz.length !== 2 || !GAN.includes(gz[0]) || !ZHI.includes(gz[1])) {
        throw new Error('E_PILLARS: 第' + (i + 1) + '柱非法 ' + p);
      }
      return { gz, gan: gz[0], zhi: gz[1] };
    }
    if (p && typeof p === 'object') {
      const gz = typeof p.gz === 'string' ? p.gz.trim() : '';
      const gan = p.gan || (gz.length === 2 ? gz[0] : '');
      const zhi = p.zhi || (gz.length === 2 ? gz[1] : '');
      if (!GAN.includes(gan) || !ZHI.includes(zhi)) throw new Error('E_PILLARS: 第' + (i + 1) + '柱非法');
      return { gz: gan + zhi, gan, zhi };
    }
    throw new Error('E_PILLARS: 第' + (i + 1) + '柱非法');
  });
}

/**
 * 取调候用神。
 * @param {string} dayGan 日干（甲乙丙丁戊己庚辛壬癸）
 * @param {string} monthZhi 月支（子丑寅卯辰巳午未申酉戌亥）
 * @param {Array|Object} [pillars] 可选四柱；给出时计算 tou/cang
 * @returns {{yongshen:string[], source:string, tou:string[], cang:string[], prov:object}}
 */
export function tiaohou(dayGan, monthZhi, pillars) {
  if (!GAN.includes(dayGan)) throw new Error('E_INVALID_GAN: ' + dayGan);
  if (!ZHI.includes(monthZhi)) throw new Error('E_INVALID_ZHI: ' + monthZhi);
  const key = dayGan + monthZhi;
  const raw = table()[key];
  if (!raw) throw new Error('E_TIAOHOU_MISSING: ' + key);
  const yongshen = String(raw).trim().split(/\s+/).filter(Boolean);
  const source = `穷通宝鉴·论${dayGan}生${monthZhi}月`;

  const tou = [];
  const cang = [];
  if (pillars != null) {
    const ps = normPillars(pillars);
    const stems = ps.map((p) => p.gan);
    const hidden = [];
    for (const p of ps) hidden.push(...(cangTable()[p.zhi] || []));
    for (const t of yongshen) {
      if (stems.includes(t)) tou.push(t);
      else if (hidden.includes(t)) cang.push(t);
    }
  }

  const p = prov(yongshen, {
    rule: RULE,
    source,
    basis: pillars == null
      ? `以日干${dayGan}加月支${monthZhi}查穷通宝鉴调候用神表（表键 ${key}）`
      : `以日干${dayGan}加月支${monthZhi}查调候表；用神在天干为透、在四支藏干为藏`,
  });
  return { yongshen: p.value, source: p.source, tou, cang, prov: p };
}

export default tiaohou;
