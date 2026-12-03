// 自测：src/read/tiaohou.js（node src/read/tiaohou.test.mjs）
import { assert, eq, done } from '../util/assert.js';
import { tiaohou } from './tiaohou.js';

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

console.log('[tiaohou] 调候用神表');

// ── 正常值：题目给定的三例 ──
eq(tiaohou('丙', '子').yongshen, ['壬', '戊', '己'], '丙加子 → 壬 戊 己');
eq(tiaohou('甲', '寅').yongshen, ['丙', '癸'], '甲加寅 → 丙 癸');
eq(tiaohou('癸', '丑').yongshen, ['丙', '丁'], '癸加丑 → 丙 丁');

// ── 出处 ──
eq(tiaohou('丙', '子').source, '穷通宝鉴·论丙生子月', 'source 为 穷通宝鉴·论X生Y月 格式');

// ── 边界：120 条表全量可查、无空表 ──
let covered = 0;
for (const g of GAN) {
  for (const z of ZHI) {
    const r = tiaohou(g, z);
    if (r.yongshen.length >= 1) covered++;
    if (!/^穷通宝鉴·论[甲乙丙丁戊己庚辛壬癸]生[子丑寅卯辰巳午未申酉戌亥]月$/.test(r.source)) {
      throw new Error('source 格式不符: ' + r.source);
    }
  }
}
eq(covered, 120, '十天干 × 十二月支 = 120 条全部可查');

// ── tou / cang：不传四柱时为空数组（契约签名两参即可用） ──
const noPillar = tiaohou('丙', '子');
assert(Array.isArray(noPillar.tou) && noPillar.tou.length === 0, '不传四柱 tou 为 []');
assert(Array.isArray(noPillar.cang) && noPillar.cang.length === 0, '不传四柱 cang 为 []');

// ── tou / cang：传四柱后落位（己巳/丙子/丙寅/戊子） ──
const withP = tiaohou('丙', '子', ['己巳', '丙子', '丙寅', '戊子']);
eq(withP.tou, ['戊', '己'], '戊、己在天干 → 透');
eq(withP.cang, [], '壬不在四支藏干 → 不透不藏，不列入');

const withCang = tiaohou('丙', '子', ['己巳', '丙子', '丙申', '戊子']);
eq(withCang.cang, ['壬'], '壬藏于申 → 藏');
eq(withCang.tou, ['戊', '己'], '同盘天干仍为戊、己');

// ── prov：D10 强制出处 ──
const p = tiaohou('丙', '子').prov;
assert(p && p.rule === 'TH-调候用神' && p.source === '穷通宝鉴·论丙生子月' && !!p.basis, 'prov 带 rule/source/basis');
eq(p.value, ['壬', '戊', '己'], 'prov.value 即用神序列');

// ── 确定性 ──
eq(JSON.stringify(tiaohou('丙', '子')), JSON.stringify(tiaohou('丙', '子')), '同参两次调用结果一致');

// ── 异常 ──
let e1 = null;
try { tiaohou('X', '子'); } catch (e) { e1 = e.message; }
assert(/E_INVALID_GAN/.test(e1 || ''), '非法日干抛 E_INVALID_GAN');
let e2 = null;
try { tiaohou('丙', 'X'); } catch (e) { e2 = e.message; }
assert(/E_INVALID_ZHI/.test(e2 || ''), '非法月支抛 E_INVALID_ZHI');
let e3 = null;
try { tiaohou('丙', '子', ['己巳', '丙子', '丙寅']); } catch (e) { e3 = e.message; }
assert(/E_PILLARS/.test(e3 || ''), '四柱不足四柱时抛 E_PILLARS');

done('tiaohou');
