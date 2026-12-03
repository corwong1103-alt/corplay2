// 干支模块：六十甲子、年/月/日/时柱、旬空、生肖。
// 纯函数；不读文件、不打印、不用 Date.now / Math.random / new Date()（无参）。
// 口径：docs/CONTRACT.md §3.3；日柱锚点见下方 DAY_ANCHOR 注释。
import { prov } from '../util/prov.js';
import { epochDay as toEpochDay } from '../util/moment.js';

export const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
export const SX = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

// 由规则/古籍得出的结论所对应的 rule/source/basis（供上层 prov 包装复用）
export const RULES = Object.freeze({
  year: {
    rule: 'GZ-年柱·立春换年',
    source: '干支纪年（以节气立春为界）',
    basis: '立春时刻（分钟粒度）之前属上一年，之后属本年',
  },
  month: {
    rule: 'GZ-月柱·五虎遁',
    source: '渊海子平·五虎遁月法',
    basis: '甲己之年丙作首，乙庚之岁戊为头，丙辛必定寻庚起，丁壬壬位顺行流，戊癸之年何处觅，甲寅之上好追求',
  },
  day: {
    rule: 'GZ-日柱·连续纪日',
    source: '干支纪日（锚点 1990-01-01=丙寅，实测 T0007）',
    basis: '以实测日柱为锚点，按公历连续天数推算，六十甲子循环',
  },
  hour: {
    rule: 'GZ-时柱·五鼠遁',
    source: '渊海子平·五鼠遁时法',
    basis: '甲己还加甲，乙庚丙作初，丙辛从戊起，丁壬庚子居，戊癸何方发，壬子是真途',
  },
  kongWang: {
    rule: 'GZ-旬空',
    source: '渊海子平·旬空（空亡）',
    basis: '由所在旬首（甲子、甲戌…甲寅）推出该旬所缺二支',
  },
});

// 序号：0 起。zhiIndex/ganIndex 对数字原样返回（便于上层直接把 index 传回），
// 对不认识的输入返回 -1（与 Array#indexOf 一致），由调用方决定是否抛错。
export function ganIndex(g) {
  if (typeof g === 'number') return Number.isInteger(g) && g >= 0 && g < 10 ? g : -1;
  return GAN.indexOf(g);
}

export function zhiIndex(z) {
  if (typeof z === 'number') return Number.isInteger(z) && z >= 0 && z < 12 ? z : -1;
  return ZHI.indexOf(z);
}

// 六十甲子序号 0..59（甲子=0，乙丑=1 … 癸亥=59）。
// 干支必须阴阳同配；「甲丑」这类不存在的组合抛 E_BAD_GZ。
export function gzIndex(gz) {
  const s = String(gz);
  if (s.length !== 2) throw new Error('E_BAD_GZ: ' + s);
  const g = ganIndex(s[0]);
  const z = zhiIndex(s[1]);
  if (g < 0 || z < 0) throw new Error('E_BAD_GZ: ' + s);
  for (let i = 0; i < 60; i++) {
    if (i % 10 === g && i % 12 === z) return i;
  }
  throw new Error('E_BAD_GZ: 阴阳不配 ' + s);
}

// 序号 → 干支，负数与超过 60 的自动按 60 取模（便于日期连续推算）
export function gzOfIndex(i) {
  if (!Number.isInteger(i)) throw new Error('E_BAD_INDEX: ' + i);
  const j = ((i % 60) + 60) % 60;
  return GAN[j % 10] + ZHI[j % 12];
}

// 年柱：公元 4 年为甲子年；isAfterLichun=false 时按上一年计（默认 true）。
export function yearGZ(year, isAfterLichun = true) {
  if (!Number.isInteger(year)) throw new Error('E_BAD_YEAR: ' + year);
  const y = isAfterLichun ? year : year - 1;
  const g = ((y - 4) % 10 + 10) % 10;
  const z = ((y - 4) % 12 + 12) % 12;
  return GAN[g] + ZHI[z];
}

// 月柱（五虎遁）。
// yearGan：年干字（'甲'）或 0..9 序号。
// monthZhi：月支字（'子'）或 0..11 的**地支序号**（子=0，亥=11，与 zhiIndex 一致）。
// 内部换算为「寅=0」的月序再推天干，故传 zhiIndex(monthZhi(...)) 或直接传字都对。
export function monthGZ(yearGan, monthZhi) {
  const g = ganIndex(yearGan);
  if (g < 0) throw new Error('E_BAD_GAN: ' + yearGan);
  const zi = zhiIndex(monthZhi);
  if (zi < 0) throw new Error('E_BAD_ZHI: ' + monthZhi);
  const rel = (zi - 2 + 12) % 12;          // 寅 = 0
  const startGan = ((g % 5) * 2 + 2) % 10; // 五虎遁：寅月天干
  return GAN[(startGan + rel) % 10] + ZHI[(2 + rel) % 12];
}

// 时柱（五鼠遁）。
// dayGan：日干字或 0..9 序号；hourZhi：时支字或 0..11 地支序号（子=0）。
export function hourGZ(dayGan, hourZhi) {
  const g = ganIndex(dayGan);
  if (g < 0) throw new Error('E_BAD_GAN: ' + dayGan);
  const zi = zhiIndex(hourZhi);
  if (zi < 0) throw new Error('E_BAD_ZHI: ' + hourZhi);
  const startGan = ((g % 5) * 2) % 10; // 五鼠遁：子时天干
  return GAN[(startGan + zi) % 10] + ZHI[zi];
}

// 日柱锚点（由实测反推，不是凭空选的常数）：
//   黄金集 T0007 观测 1990-01-01 日柱为 丙寅，而 丙寅在六十甲子中序号 = 2；
//   epochDay(1990-01-01) = 7305（1970-01-01 为 0，UTC 日数，见 src/util/moment.js）。
//   故 dayGZ(d) = gzOfIndex((d - 7305 + 2) mod 60)。
// 独立验算：公认 1949-10-01 = 甲子日，epochDay(1949-10-01) = 7305 - 14702 = -7397，
//   (-7397 - 7305 + 2) mod 60 = -14700 mod 60 = 0 → 甲子，自洽。
export const DAY_ANCHOR = Object.freeze({
  epochDay: 7305,
  gz: '丙寅',
  gzIndex: 2,
  note: '实测锚点：1990-01-01 日柱丙寅（黄金集 T0007）；epochDay 以 1970-01-01 为 0',
});

// epochDay 为整数天序号（1970-01-01 = 0）；也接受 Moment {y,m,d} 便于直接调用。
export function dayGZ(epochDays) {
  const d = epochDays && typeof epochDays === 'object' ? toEpochDay(epochDays) : epochDays;
  if (typeof d !== 'number' || !Number.isFinite(d)) throw new Error('E_BAD_EPOCHDAY: ' + epochDays);
  const i = Math.floor(d);
  return gzOfIndex(i - DAY_ANCHOR.epochDay + DAY_ANCHOR.gzIndex);
}

// 旬空（空亡）：由六十甲子序号所在旬推所缺二支。
// 甲子旬(0..9)→戌亥，甲戌旬(10..19)→申酉，甲申(20..29)→午未，甲午(30..39)→辰巳，
// 甲辰(40..49)→寅卯，甲寅(50..59)→子丑。
export function kongWang(gz) {
  const i = gzIndex(gz);
  const start = 10 - 2 * Math.floor(i / 10);
  return ZHI[start] + ZHI[start + 1];
}

// —— 带出处的包装版本（D10：规则性结论必须能说清 rule/source/basis）——
// 契约里的原函数保持返回裸字符串/数字（签名不得改），上层需要出处时用 *Prov。
export function yearGZProv(year, isAfterLichun = true) {
  return prov(yearGZ(year, isAfterLichun), RULES.year);
}
export function monthGZProv(yearGan, monthZhi) {
  return prov(monthGZ(yearGan, monthZhi), RULES.month);
}
export function dayGZProv(epochDays) {
  return prov(dayGZ(epochDays), RULES.day);
}
export function hourGZProv(dayGan, hourZhi) {
  return prov(hourGZ(dayGan, hourZhi), RULES.hour);
}
export function kongWangProv(gz) {
  return prov(kongWang(gz), RULES.kongWang);
}
