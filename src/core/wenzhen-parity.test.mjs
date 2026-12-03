// src/core/wenzhen-parity.test.mjs —— 与问真前端源码逐项对拍
// 依据：问真网页版 sourcemap 反解（research/wenzhen-gold-vip/14-源码级全面扫描报告.md）
//   src/utils/ssUtils.js            → MingJuRiGan（十神）
//   src/views/paipan-result/utils.js → getNayin / get12ChangSheng / getDiZhiCG / getZhuKongWang
//   src/views/paipan-result/static.js→ changSheng12
// fixture: data/wenzhen/wenzhen-*.json（问真源码导出）
// 跑法：node src/core/wenzhen-parity.test.mjs
import { assert, eq, done } from '../util/assert.js';
import { readJson } from '../util/data.js';
import { shiShen, nayinOf, kongWang, cangGanOf, GZ60, CHANG_SHENG } from './derive.js';

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const CS_START = { 甲:'亥', 乙:'午', 丙:'寅', 丁:'酉', 戊:'寅', 己:'酉', 庚:'巳', 辛:'子', 壬:'申', 癸:'卯' };

// 1) 十神：10×10 = 100 项
const wzSS = readJson('wenzhen/十神-日干对照.json');
let n1 = 0;
for (const d of GAN) for (const o of GAN) {
  eq(shiShen(d, o), wzSS[d][o], `十神 ${d}→${o}`);
  n1++;
}
assert(n1 === 100, '十神应为 100 项');

// 2) 纳音：60 项
const wzNY = readJson('wenzhen/纳音-六十甲子.json');
let n2 = 0;
for (const gz of GZ60) {
  eq(nayinOf(gz), wzNY[gz], `纳音 ${gz}`);
  n2++;
}
assert(n2 === 60, '纳音应为 60 项');

// 3) 十二长生：10×12 = 120 项
const wzCS = readJson('wenzhen/十二长生.json');
let n3 = 0;
for (const g of GAN) {
  const start = ZHI.indexOf(CS_START[g]);
  const yang = '甲丙戊庚壬'.includes(g);
  for (let k = 0; k < 12; k++) {
    const idx = (yang ? start + k : start - k + 24) % 12;
    eq(ZHI[idx], wzCS[g][CHANG_SHENG[k]], `长生 ${g}${CHANG_SHENG[k]}`);
    n3++;
  }
}
assert(n3 === 120, '长生应为 120 项');

// 4) 藏干：12 支
const wzCG = readJson('wenzhen/地支藏干.json');
let n4 = 0;
for (const z of ZHI) {
  eq(cangGanOf(z).join(''), wzCG[z].join(''), `藏干 ${z}`);
  n4++;
}
assert(n4 === 12, '藏干应为 12 项');

// 5) 空亡：60 项（问真用公式，此处用旬空定义交叉验证）
let n5 = 0;
for (const gz of GZ60) {
  const i = GZ60.indexOf(gz);
  const xun = i - (i % 10);
  eq(kongWang(gz), ZHI[(xun + 10) % 12] + ZHI[(xun + 11) % 12], `空亡 ${gz}`);
  n5++;
}
assert(n5 === 60, '空亡应为 60 项');

console.log(`问真对拍：十神 ${n1} / 纳音 ${n2} / 长生 ${n3} / 藏干 ${n4} / 空亡 ${n5} = ${n1+n2+n3+n4+n5} 项全过`);
done('wenzhen-parity');
