// 六亲：十神 × 性别两套亲属表 + 一套社会关系表，并落到四柱宫位
// 宫位口径（CONTRACT §3.14）：年＝祖辈父母，月＝事业兄弟，日＝自己夫妻，时＝子女
// 说明：站点未公开六亲表（data/rules/08 只有十神心性/取象），本表按子平法通例推导：
//   男命：正财为妻、偏财为父、七杀为子、正官为女、正印为母、偏印为祖父（兼继母）、比劫为兄弟姐妹；
//         祖母＝父之母、孙女＝子之女、外母＝妻之母，三者同落「伤官」位（甲日为例皆为丁火）。
//   女命：正官为夫、七杀为偏夫、食伤为子女（食神＝子、伤官＝女）、正印为母、偏财为父、
//         婆婆＝夫之母（落偏财）、公公＝夫之父（落劫财）。
// 出处：docs/DECISIONS.md D10（prov 强制）——每条六亲都带 rule/source/basis。
import { readJson } from '../util/data.js';
import { prov } from '../util/prov.js';

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const ZHI_PY = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];

const WX_GAN = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YANG = { 甲: 1, 乙: 0, 丙: 1, 丁: 0, 戊: 1, 己: 0, 庚: 1, 辛: 0, 壬: 1, 癸: 0 };
const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

const POS = ['year', 'month', 'day', 'hour'];
const GONG = { year: '年·祖辈父母', month: '月·事业兄弟', day: '日·自己夫妻', hour: '时·子女' };

const SRC_MALE = '子平法·六亲取象·男命（财为妻父、官杀为子女、印为母、比劫为兄弟姐妹）';
const SRC_FEMALE = '子平法·六亲取象·女命（官为夫、食伤为子女、印为母、财为父）';
const SRC_SOCIAL = '子平法·十神社会取象（同辈/上司/下属/客户等）';

// 男命：十神 → 亲属
const KIN_MALE = {
  比肩: ['兄弟', '同辈'],
  劫财: ['姐妹'],
  食神: ['孙子', '外孙女'],
  伤官: ['奶奶', '孙女', '外母'],
  偏财: ['父亲', '情人'],
  正财: ['妻子'],
  偏印: ['祖父', '继母'],
  正印: ['母亲'],
  正官: ['女儿'],
  七杀: ['儿子'],
};
// 女命：十神 → 亲属
const KIN_FEMALE = {
  比肩: ['姐妹', '同辈'],
  劫财: ['兄弟', '公公'],
  食神: ['儿子'],
  伤官: ['女儿', '祖母'],
  偏财: ['父亲', '婆婆'],
  正财: ['嫂子', '弟媳'],
  偏印: ['祖父', '继母', '女婿'],
  正印: ['母亲'],
  正官: ['丈夫'],
  七杀: ['情人', '偏夫'],
};
// 社会关系（男女同表）
const SOCIAL = {
  比肩: ['同辈', '朋友', '合伙人'],
  劫财: ['竞争者', '合伙人'],
  食神: ['晚辈', '学生', '客户'],
  伤官: ['下属', '晚辈', '技术合作者'],
  正财: ['雇主', '稳定客户'],
  偏财: ['客户', '合作伙伴'],
  正官: ['上司', '官方机构'],
  七杀: ['竞争对手', '压力来源', '执法机构'],
  正印: ['师长', '贵人', '靠山'],
  偏印: ['专业贵人', '玄学/宗教人士'],
};

/** 十神：以 dayGan 为日主判断 otherGan */
export function shiShen(dayGan, otherGan) {
  const dw = WX_GAN[dayGan];
  const ow = WX_GAN[otherGan];
  if (!dw || !ow) throw new Error('E_INVALID_GAN: ' + dayGan + '/' + otherGan);
  const same = YANG[dayGan] === YANG[otherGan];
  if (dw === ow) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七杀' : '正官';
  return same ? '偏印' : '正印';
}

/** 四柱归一化（本模块自包含，不依赖他人模块） */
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

function normSex(sex) {
  if (sex == null || sex === '') return 'male'; // 契约 ChartInput.sex 必有，此处仅兜底
  if (sex === 'male' || sex === '男' || sex === 'm') return 'male';
  if (sex === 'female' || sex === '女' || sex === 'f') return 'female';
  throw new Error('E_SEX: ' + sex);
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
 * 六亲落宫。
 * @param {Array|Object} pillars 四柱
 * @param {'male'|'female'} sex 性别
 * @returns {{kind:'亲属'|'社会', gong:string, shishen:string, kin:string[],
 *            pos:string, from:'干'|'藏干', zhi:string, prov:object}[]}
 */
export function sixKin(pillars, sex) {
  const ps = normalizePillars(pillars);
  const s = normSex(sex);
  const dayGan = ps[2].gan;
  const kinTable = s === 'male' ? KIN_MALE : KIN_FEMALE;
  const srcKin = s === 'male' ? SRC_MALE : SRC_FEMALE;
  const cang = cangTable();
  const out = [];

  const push = (pos, from, zhi, gan) => {
    const ss = shiShen(dayGan, gan);
    const gong = GONG[pos];
    const kin = kinTable[ss];
    if (!kin || !kin.length) throw new Error('E_DATA: 六亲表缺 ' + ss);
    const pKin = prov(kin, { rule: 'SK-亲属-' + ss, source: srcKin, basis: `宫位${gong}·日主${dayGan}见${gan}为${ss}` });
    out.push({ kind: '亲属', gong, shishen: ss, kin: pKin.value, pos, from, zhi, prov: pKin });
    const soc = SOCIAL[ss];
    if (!soc || !soc.length) throw new Error('E_DATA: 社会关系表缺 ' + ss);
    const pSoc = prov(soc, { rule: 'SK-社会-' + ss, source: SRC_SOCIAL, basis: `宫位${gong}·十神${ss}的社会取象` });
    out.push({ kind: '社会', gong, shishen: ss, kin: pSoc.value, pos, from, zhi, prov: pSoc });
  };

  for (let i = 0; i < 4; i++) {
    const p = ps[i];
    if (i !== 2) push(POS[i], '干', p.zhi, p.gan); // 日干即日主，不作十神
    for (const g of cang[p.zhi]) push(POS[i], '藏干', p.zhi, g);
  }
  return out;
}

export default sixKin;
