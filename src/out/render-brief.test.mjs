// src/out/render-brief.test.mjs —— 解读包自测（node src/out/render-brief.test.mjs）
//
// 核心：候选块里的判据必须带行号，而且行号必须真的是 data/rules 里 logic 数组的序号。
// 引用从「记录级 [key]」升级到「行级 [key#n]」以后，这是整条溯源链的第一个扣：
// 引擎给错行号，模型就会把依据挂到别的行上，验收第 ⑦ 项也就失去意义。
import { cast } from '../index.js';
import { renderBrief } from './render-brief.js';
import { readJson } from '../util/data.js';
import { assert, eq, done } from '../util/assert.js';

const base = {
  mode: 'solar', solar: '1993-05-12 02:00', lunar: null, pillars: null,
  sex: 'male', lng: 120, tzOffsetMin: 480, truesolar: false, lateZi: false,
  jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026, caliber: 'zhuqiao',
};
const chart = cast(base);
const md = renderBrief(chart, chart.reading.brief);
const compact = renderBrief(chart, chart.reading.brief, { compact: true });

const rules = new Map(readJson('rules/09-朱鹊桥-解释判据.json').records.map((r) => [r.key, r]));

// ── 1. 每条判据都带 [key#n] ────────────────────────────────────
const fullRefs = [...md.matchAll(/判据 \[([^\[\]#]+)#(\d+)\]：(.+)$/gm)]
  .map((m) => ({ key: m[1], n: Number(m[2]), text: m[3].trim() }));
assert(fullRefs.length > 20, `完整模式逐行列出行号（实际 ${fullRefs.length} 行）`);

const compactRefs = [...compact.matchAll(/· \[([^\[\]#]+)#(\d+)\] (.+)$/gm)]
  .map((m) => ({ key: m[1], n: Number(m[2]), text: m[3].trim() }));
assert(compactRefs.length > 20, `精简模式逐行列出行号（实际 ${compactRefs.length} 行）`);
assert(compactRefs.length > 0 && compactRefs.length <= fullRefs.length,
  `精简模式行数不超过完整模式（${compactRefs.length} ≤ ${fullRefs.length}）`);

// ── 2. 行号必须落在真实 logic 范围内，且原文逐字对得上 ──────────
let checked = 0;
for (const r of fullRefs) {
  const rec = rules.get(r.key);
  assert(!!rec, `判据存在：${r.key}`);
  if (!rec) continue;
  const logic = Array.isArray(rec.logic) ? rec.logic : [];
  assert(r.n >= 1 && r.n <= logic.length, `${r.key}#${r.n} 行号在 1..${logic.length}`);
  eq(r.text, String(logic[r.n - 1]).trim(), `${r.key}#${r.n} 原文一致`);
  checked++;
}
assert(checked > 20, '逐行核对完成');

// ── 3. 包内不许再出现「无行号的记录级引用」 ─────────────────────
assert(!/判据 \[[A-Z][A-Z0-9-]*-\d+\]：/.test(md), '不再输出旧式 [key]（缺行号）');
assert(!/· \[[A-Z][A-Z0-9-]*-\d+\] /.test(compact), '精简模式也不输出旧式 [key]');

// ── 4. 输出约束里写明了引用语法 ─────────────────────────────────
assert(md.includes('#行号') || md.includes('#n'), '输出约束里交代了行号语法');
assert(md.includes('[key#行号]') || md.includes('`[key#') , '示例以 key#行号 给出');

done('render-brief');
