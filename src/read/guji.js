// 古籍：穷通宝鉴条文索引与「调候用神」落位核对
// 索引键：论{日干}生{月支}月（如「论丙生子月」），源 data/classics/qiongtong.json
// 命中后逐个检查调候用神：在天干为「透」，只在四支藏干为「藏」，两处皆无则不列入 hits。
// 无命中一律返回 []，绝不拼接/伪造条文（CONTRACT §3.15）。
import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';
import { tiaohou } from './tiaohou.js';

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const ZHI_PY = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
const POS = ['year', 'month', 'day', 'hour'];

// 四柱归一化（本模块自包含）
function normPillars(pillars) {
  if (!pillars) throw new Error('E_PILLARS: 缺少四柱');
  const arr = Array.isArray(pillars) ? pillars : ['year', 'month', 'day', 'hour'].map((k) => pillars[k]);
  if (!Array.isArray(arr) || arr.length !== 4) throw new Error('E_PILLARS: 需要四柱');
  return arr.map((p, i) => {
    if (typeof p === 'string') {
      const gz = p.trim();
      if (gz.length !== 2 || !GAN.includes(gz[0]) || !ZHI.includes(gz[1])) {
        throw new Error('E_PILLARS: 第' + (i + 1) + '柱非法 ' + p);
      }
      return { pos: POS[i], gz, gan: gz[0], zhi: gz[1] };
    }
    if (p && typeof p === 'object') {
      const gz = typeof p.gz === 'string' ? p.gz.trim() : '';
      const gan = p.gan || (gz.length === 2 ? gz[0] : '');
      const zhi = p.zhi || (gz.length === 2 ? gz[1] : '');
      if (!GAN.includes(gan) || !ZHI.includes(zhi)) throw new Error('E_PILLARS: 第' + (i + 1) + '柱非法');
      return { pos: p.pos || POS[i], gz: gan + zhi, gan, zhi };
    }
    throw new Error('E_PILLARS: 第' + (i + 1) + '柱非法');
  });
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

/**
 * 匹配古籍条文。
 * @param {{pillars:Array|Object, geju?:{name?:string}}} input
 * @returns {{book:string, section:string, title:string, text:string,
 *            hits:{term:string, inChart:'透'|'藏'}[], prov:object}[]}
 */
export function matchGuji({ pillars, geju } = {}) {
  const ps = normPillars(pillars);
  const dayGan = ps[2].gan;
  const monthZhi = ps[1].zhi;
  const key = `论${dayGan}生${monthZhi}月`;

  const data = readJson('classics/qiongtong.json');
  const book = data.book || (data.meta && data.meta.book) || '穷通宝鉴';
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const hitsSections = sections.filter(
    (s) => s && (s.key === key || (s.gan === dayGan && s.monthZhi === monthZhi))
  );
  if (!hitsSections.length) return []; // 无条文即空，不伪造

  const yongshen = tiaohou(dayGan, monthZhi).yongshen; // 只用表，不落柱
  const stems = ps.map((p) => p.gan);
  const hidden = [];
  for (const p of ps) hidden.push(...(cangTable()[p.zhi] || []));

  const gejuName = geju && typeof geju === 'object' ? geju.name : geju;
  const out = [];
  for (const s of hitsSections) {
    const hits = [];
    for (const term of yongshen) {
      if (stems.includes(term)) hits.push({ term, inChart: '透' });
      else if (hidden.includes(term)) hits.push({ term, inChart: '藏' });
    }
    const text = Array.isArray(s.paras) ? s.paras.join('\n') : String(s.text || '');
    const p = prov(text, {
      rule: 'GJ-古籍索引',
      source: `${book}·${s.key}`,
      basis: `索引键 ${key}；调候用神 ${yongshen.join('')} 逐个查天干（透）/ 四支藏干（藏）` +
        (gejuName ? `；参考格局 ${gejuName}` : ''),
    });
    out.push({ book, section: s.key, title: s.title || s.key, text: p.value, hits, prov: p });
  }
  return out;
}

export default matchGuji;
