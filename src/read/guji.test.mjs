// 自测：src/read/guji.js（node src/read/guji.test.mjs）
import { assert, eq, done } from '../util/assert.js';
import { matchGuji } from './guji.js';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const P = (s) => s.split('/');
const terms = (hits) => hits.map((h) => h.term);
const byTerm = (hits, t) => hits.find((h) => h.term === t);

console.log('[guji] 穷通宝鉴索引');

// ── 主用例：己巳/丙子/丙寅/戊子 → 命中「论丙生子月」 ──
const r = matchGuji({ pillars: P('己巳/丙子/丙寅/戊子'), geju: { name: '正官格' } });
eq(r.length, 1, '命中 1 条条文');
eq(r[0].section, '论丙生子月', '索引键 论{日干}生{月支}月 → 论丙生子月');
eq(r[0].book, '穷通宝鉴', 'book 为穷通宝鉴');
assert(r[0].text.includes('冬至一阳生'), 'text 为公版原文段落');

// ── hits：调候用神逐个查透/藏 ──
eq(byTerm(r[0].hits, '己'), { term: '己', inChart: '透' }, '己在年干 → 透');
eq(byTerm(r[0].hits, '戊'), { term: '戊', inChart: '透' }, '戊在时干 → 透');
eq(byTerm(r[0].hits, '壬'), undefined, '壬在原局天干藏干皆无 → 不列入');
eq(r[0].hits.length, 2, '仅两条命中的用神入 hits');
assert(r[0].hits.every((h) => h.inChart === '透' || h.inChart === '藏'), 'inChart 仅取 透/藏');

// ── 藏：壬藏于申 ──
const r2 = matchGuji({ pillars: P('己巳/丙子/丙申/戊子') });
eq(byTerm(r2[0].hits, '壬'), { term: '壬', inChart: '藏' }, '壬藏于申 → 藏');
eq(r2[0].hits.length, 3, '藏也用神列入 → 戊、己、壬三条');

// ── 120 组合全量检索：每个「日干 × 月支」都必须命中本组合条文 ──
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
let covered = 0;
for (const gan of GAN) {
  for (const zhi of ZHI) {
    const hit = matchGuji({ pillars: [gan + '子', '甲' + zhi, gan + '子', '甲子'] });
    assert(Array.isArray(hit) && hit.length === 1, `${gan}${zhi} 必须命中 1 条`);
    eq(hit[0].section, `论${gan}生${zhi}月`, `${gan}${zhi} 索引键`);
    assert(hit[0].text.trim().length > 0, `${gan}${zhi} 条文不得为空`);
    covered++;
  }
}
eq(covered, 120, '120 组合全部可检索');

// ── 不伪造：每条条文必须是底本原文的逐字子串 ──
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const flat = readFileSync(path.join(ROOT, 'data/sources/qiongtong-base.txt'), 'utf8').replace(/\s+/g, '');
for (const s of JSON.parse(readFileSync(path.join(ROOT, 'data/classics/qiongtong.json'), 'utf8')).sections) {
  let cursor = 0;
  for (const para of s.paras) {
    const piece = para.replace(/\s+/g, '');
    const at = flat.indexOf(piece, cursor);
    assert(at >= cursor, `${s.key} 的条文必须是底本逐字子串且保持原文顺序`);
    cursor = at + piece.length;
  }
}

// ── hits.term 必须来自调候用神表（防伪造） ──
const allowed = new Set(['壬', '戊', '己']); // 穷通宝鉴·论丙生子月 的用神
assert(r[0].hits.every((h) => allowed.has(h.term)), 'hits 只含表中用神（壬/戊/己）');

// ── 对象四柱入口 ──
const r3 = matchGuji({ pillars: { year: '己巳', month: '丙子', day: '丙寅', hour: '戊子' } });
eq(r3[0].section, '论丙生子月', '支持 {year,month,day,hour} 四柱对象');

// ── prov：出处指向古籍章节 ──
const p = r[0].prov;
assert(p && p.rule === 'GJ-古籍索引' && p.source.includes('论丙生子月') && p.basis.includes('调候用神'), 'prov 带 rule/source/basis');
eq(p.value, r[0].text, 'prov.value 即条文原文');

// ── 确定性 ──
const sig = (xs) => xs.map((x) => x.section + '|' + x.hits.map((h) => h.term + h.inChart).join(',')).join(';');
eq(sig(matchGuji({ pillars: P('己巳/丙子/丙寅/戊子'), geju: { name: '正官格' } })), sig(r), '同参两次调用结果一致');

// ── 异常 ──
let e1 = null;
try { matchGuji({ pillars: P('己巳/丙子/丙寅') }); } catch (e) { e1 = e.message; }
assert(/E_PILLARS/.test(e1 || ''), '三柱抛 E_PILLARS');
let e2 = null;
try { matchGuji({}); } catch (e) { e2 = e.message; }
assert(/E_PILLARS/.test(e2 || ''), '缺四柱抛 E_PILLARS');

done('guji');
