// src/out/banned.test.mjs —— 解读包的防回退测试（R2 D-01/HB-05/09/11 + R3 HB-29/HB-06 + ADR-0005）
//
// node src/out/banned.test.mjs
//
// 每条都先有一个「改前会失败」的例子（不是改测试去迁就实现）：
//   D-01   包内 75 词、真源/验收端 85 词 → 第 1 组：包内必须与 banned.js 同一份
//   HB-29  三处（本命/大运/流年）索引口径不一：R2 本命列 616 条未入选、大运没有索引、
//          流年列 82 条全量匹配，包被撑到 253KB → 第 2 组三行头统一，
//          但**本命保留全量匹配索引**（见下 ADR-0005），大运/流年只列入选未展示
//   HB-11  尾行只报本命缺口 → 第 3 组：逐范围明细 + 合计
//   HB-09  覆盖段只说「缺口：无」→ 第 4 组：披露未归入任何方面的条数
//   HB-06  每条候选最多给 N 行判据，被截掉的行数看不见 → 第 5 组：hiddenLines 披露
//
// 断言随口径调整的历史（不是静默改）：
//   - R2：索引 == 全量匹配 − 展示（三处都列全量，包 253KB）。
//   - R3 初版：三处都改成只列入选未展示 → 本命 616 条被砍，② 把既有的
//     「匹配但未入选」引用判成「key 不在包里」而门禁红（假阴性）。
//   - ADR-0005（现行）：
//       本命 index == M − K（含未入选的 key + 标题）——② 溯源的前提；
//       大运/流年 index == S − K（只列入选未展示），未入选只给计数——R2 的膨胀在这两处。
//     三行头（匹配/入选/展示、未入选计数、索引头）在三处恒在；本命的未入选计数
//     措辞是「仅列于下方索引（不展开原文）」，步/年是「不列出」。
import fs from 'node:fs';
import { cast } from '../index.js';
import { renderBrief, BANNED } from './render-brief.js';
import { BANNED as BANNED_SRC } from './banned.js';
import { assert, eq, done } from '../util/assert.js';

const base = {
  mode: 'solar', solar: '1993-05-12 02:00', lunar: null, pillars: null,
  sex: 'male', lng: 120, tzOffsetMin: 480, truesolar: false, lateZi: false,
  jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026, caliber: 'zhuqiao',
};
const chart = cast(base);
const brief = chart.reading.brief;
const md = renderBrief(chart, brief, { compact: true });
const mdFull = renderBrief(chart, brief);
const lines = md.split('\n');

// ── 1. D-01：包内禁词表与唯一真源同源 ──────────────────────────────
assert(BANNED === BANNED_SRC, '包内 BANNED 与 src/out/banned.js 是同一份（同一数组引用）');
eq(BANNED.length, BANNED_SRC.length, '包内词数 == 真源词数');
assert(BANNED.length >= 85, `真源词表不少于 85 条（实际 ${BANNED.length}）`);

const briefSrc = fs.readFileSync(new URL('./render-brief.js', import.meta.url), 'utf8');
assert(/import\s*\{\s*BANNED\s*\}\s*from\s*'\.\/banned\.js'/.test(briefSrc),
  'render-brief.js 从 banned.js import BANNED（不本地维护）');
assert(!/const\s+BANNED\s*=\s*\[/.test(briefSrc),
  'render-brief.js 内没有本地 BANNED 数组');

const srcIdx = lines.findIndex((l) => l.includes('（词表来源：'));
assert(srcIdx > 0, '输出约束里标注了词表来源');
if (srcIdx > 0) {
  assert(lines[srcIdx].includes('src/out/banned.js'), '来源写明 src/out/banned.js');
  const listed = lines[srcIdx - 1].trim().split('、');
  eq(listed.length, BANNED.length, '包内禁词表条数 == 真源词数');
  eq(listed, BANNED, '包内禁词表逐词与真源一致（含顺序）');
}

// 验收端：要么已经 import 真源，要么本地清单必须覆盖真源全部词
const viSrc = fs.readFileSync(new URL('../../tools/verify-interpretation.js', import.meta.url), 'utf8');
if (/\bfrom\s+['"][^'"]*banned\.js['"]/.test(viSrc)) {
  assert(true, '验收端已从 banned.js 取词表（同源）');
} else {
  const m = viSrc.match(/const BANNED = \[([\s\S]*?)\n\];/);
  assert(!!m, '验收端能定位 BANNED 数组（否则本测试无法核对）');
  const words = m ? [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]) : [];
  const missing = BANNED.filter((w) => !words.includes(w));
  assert(missing.length === 0,
    `验收端禁词表覆盖真源全部 ${BANNED.length} 词（缺 ${missing.length}：${missing.join('、') || '无'}）`);
}

// ── 2. ADR-0005：本命全量索引；大运/流年只列「入选但未展示」 ────────
// 三种口径（本命 M−K / 大运 S−K / 流年 S−K）都要有三行头：匹配/入选/展示、未入选计数、索引头。
const NATAL_INDEX_HEAD = '### 附：未展示但同样匹配的判据';
const STEP_INDEX_HEAD = '### 附：入选但未展示的判据';
const NATAL_INDEX_RE = /### 附：未展示但同样匹配的判据（(\d+) 条/;
const STEP_INDEX_RE = /### 附：入选但未展示的判据（(\d+) 条/;

function splitSections(text) {
  const startN = text.indexOf('## 三、本命候选');
  const startD = text.indexOf('## 四、大运');
  const startL = text.indexOf('## 五、流年');
  const endL = text.indexOf('## 六、输出约束');
  assert(startN >= 0 && startD > startN && startL > startD && endL > startL, '能定位三、四、五、六段');
  return {
    natal: text.slice(startN, startD),
    dayun: text.slice(startD, startL).split(/^### (?=\d)/m).slice(1),
    liunian: text.slice(startL, endL).split(/^### (?=\d{4}\u3000)/m).slice(1),
  };
}

function indexKeysFrom(chunk, head) {
  const i = chunk.indexOf(head);
  if (i < 0) return [];
  return chunk.slice(i).split('\n')
    .filter((l) => /^- [A-Z][A-Z0-9-]*\u3000/.test(l))
    .map((l) => l.slice(2).split('\u3000')[0]);
}

/** 本命：全量匹配索引（M−K，含未入选），② 溯源靠它认 key */
function checkNatal(chunk, scope, shownCount, label) {
  const M = scope.matched;
  const S = scope.selected;
  const K = shownCount;

  assert(chunk.includes(`- 匹配 ${M} 条，入选 ${S} 条，本节展示 ${K} 条`),
    `${label}：三数头行（${M}/${S}/${K}）`);
  assert(chunk.includes(`- 未入选（引擎未选入本节）${M - S} 条，仅列于下方索引（不展开原文）`),
    `${label}：本命未入选改为「仅列于下方索引」（不是「不列出」）`);

  const display = chunk.split('\n').filter((l) => /^- \[/.test(l));
  eq(display.length, K, `${label}：正文展示条数 == K`);
  eq(K, S, `${label}：本命展示数 == 入选数`);

  const m = chunk.match(NATAL_INDEX_RE);
  assert(!!m, `${label}：有本命全量索引头行`);
  const n = m ? Number(m[1]) : -1;
  eq(n, M - K, `${label}：本命索引条数 == M−K（含未入选）`);

  const keys = indexKeysFrom(chunk, NATAL_INDEX_HEAD);
  eq(keys.length, n, `${label}：索引行数 == 声明条数`);
  eq([...new Set(keys)].length, keys.length, `${label}：索引 key 不重复`);

  const shown = new Set(scope.candidates.slice(0, K).map((c) => c.key));
  const expectKeys = scope.allKeys.filter((x) => !shown.has(x.key)).map((x) => x.key);
  eq(keys.slice().sort(), expectKeys.slice().sort(), `${label}：本命索引 == 全量匹配 − 展示`);

  // 回归守卫（本轮门禁红的根因）：未入选的 key 必须能在包内找到，否则 ② 判假阴性
  const sel = new Set(scope.candidates.map((c) => c.key));
  const unsel = scope.allKeys.map((x) => x.key).filter((k) => !sel.has(k));
  assert(unsel.length > 0, `${label}：本实例确有「匹配但未入选」（否则守卫是空转）`);
  const missing = unsel.filter((k) => !chunk.includes(`- ${k}\u3000`) && !chunk.includes(`[${k}]`));
  eq(missing.length, 0, `${label}：未入选的 ${unsel.length} 条 key 全在包内（② 可找到）`);

  eq(K + n, M, `${label}：展示 + 全量索引 == 匹配数`);
}

/** 大运/流年：只列「入选但未展示」（S−K），未入选只计数 */
function checkStep(chunk, scope, shownCount, label) {
  const M = scope.matched;
  const S = scope.selected;
  const K = shownCount;

  assert(chunk.includes(`- 匹配 ${M} 条，入选 ${S} 条，本节展示 ${K} 条`),
    `${label}：三数头行（${M}/${S}/${K}）`);
  assert(chunk.includes(`- 未入选（引擎未选入本节）${M - S} 条，不列出`),
    `${label}：未入选只计数（M−S=${M - S}）`);

  const display = chunk.split('\n').filter((l) => /^- \[/.test(l));
  eq(display.length, K, `${label}：正文展示条数 == K`);

  const m = chunk.match(STEP_INDEX_RE);
  assert(!!m, `${label}：有「附：入选但未展示」头行（0 条也要有）`);
  const n = m ? Number(m[1]) : -1;
  eq(n, S - K, `${label}：索引声明条数 == S−K`);

  const keys = indexKeysFrom(chunk, STEP_INDEX_HEAD);
  eq(keys.length, n, `${label}：索引行数 == 声明条数`);
  eq([...new Set(keys)].length, keys.length, `${label}：索引 key 不重复`);
  const expectKeys = scope.candidates.slice(K).map((c) => c.key);
  eq(keys.slice().sort(), expectKeys.slice().sort(), `${label}：索引 key == 入选 − 展示`);

  // 口径收紧：未入选的 key 不得出现在本范围的任何可引用位置
  if (Array.isArray(scope.allKeys)) {
    const sel = new Set(scope.candidates.map((c) => c.key));
    const unsel = scope.allKeys.map((x) => x.key).filter((k) => !sel.has(k));
    const used = new Set(display.map((l) => (l.match(/^- \[([^\]]+)\]/) || [])[1]).concat(keys));
    const leaked = unsel.filter((k) => used.has(k));
    assert(leaked.length === 0,
      `${label}：未入选的 ${unsel.length} 条 key 不在本范围出现（泄漏 ${leaked.length}）`);
  }

  eq(K + n + (M - S), M, `${label}：展示 + 索引 + 未入选 == 匹配数`);
  eq(K + n, S, `${label}：展示 + 索引 == 入选数`);
}

function checkAll(text, b, expectShow, label) {
  const sec = splitSections(text);
  eq(sec.dayun.length, b.dayun.length, `${label}：大运区块数 == 步数`);
  eq(sec.liunian.length, b.liunian.length, `${label}：流年区块数 == 步数`);

  checkNatal(sec.natal, b.natal, b.natal.candidates.length, `${label} 本命`);

  b.dayun.forEach((d, i) => {
    assert((sec.dayun[i] || '').startsWith(String(d.step.range)), `${label}：大运区块顺序与 brief 一致`);
    checkStep(sec.dayun[i] || '', d, d.candidates.length, `${label} 大运 ${d.step.range}`);
  });

  b.liunian.forEach((d, i) => {
    assert((sec.liunian[i] || '').startsWith(String(d.step.year)), `${label}：流年区块顺序与 brief 一致`);
    const shown = Math.min(d.candidates.length, expectShow);
    checkStep(sec.liunian[i] || '', d, shown, `${label} 流年 ${d.step.year}`);
  });
}

checkAll(md, brief, 4, '男命精简');
checkAll(mdFull, brief, 6, '男命完整');

// 女命：与成品验收同一张盘（1995-09-08 04:00 = 乙亥甲申壬寅壬寅）
const female = cast({ ...base, solar: '1995-09-08 04:00', sex: 'female' });
assert(female.pillars.map((x) => x.gz).join(' ') === '乙亥 甲申 壬寅 壬寅',
  '女命样盘四柱 == 乙亥 甲申 壬寅 壬寅（与 out/reading 同一人）');
const briefF = female.reading.brief;
const mdF = renderBrief(female, briefF, { compact: true });
checkAll(mdF, briefF, 4, '女命精简');

// 手造坏例子：某年只留 1 条候选 → 索引 0 条，但未入选计数仍要对（M−S）
const b3 = JSON.parse(JSON.stringify(brief));
b3.liunian[0].candidates = b3.liunian[0].candidates.slice(0, 1);
b3.liunian[0].selected = 1;
const md3 = renderBrief(chart, b3, { compact: true });
const chunk3 = splitSections(md3).liunian[0] || '';
const d3 = b3.liunian[0];
assert(chunk3.includes(`- 匹配 ${d3.matched} 条，入选 1 条，本节展示 1 条`), '坏例子：1 条候选时三数头行仍对');
assert(chunk3.includes(`- 未入选（引擎未选入本节）${d3.matched - 1} 条，不列出`), '坏例子：未入选计数 == M−1');
assert(chunk3.includes('### 附：入选但未展示的判据（0 条）'), '坏例子：索引 0 条（但仍给头行）');
eq(indexKeysFrom(chunk3, STEP_INDEX_HEAD).length, 0, '坏例子：索引实际列出 0 条');
eq(1 + 0 + (d3.matched - 1), d3.matched, '坏例子：三个数仍闭环到匹配数');
// 本命坏例子：候选只留 1 条 → 索引 = M−1（全量匹配一个不少）
const b3n = JSON.parse(JSON.stringify(brief));
b3n.natal.candidates = b3n.natal.candidates.slice(0, 1);
b3n.natal.selected = 1;
const natal3 = splitSections(renderBrief(chart, b3n, { compact: true })).natal;
eq(indexKeysFrom(natal3, NATAL_INDEX_HEAD).length, b3n.natal.matched - 1,
  '坏例子：本命只展示 1 条时，索引 == M−1（未入选也列）');
assert(natal3.includes(`- 未入选（引擎未选入本节）${b3n.natal.matched - 1} 条，仅列于下方索引（不展开原文）`),
  '坏例子：本命未入选计数仍对');

// ── 3. HB-11：缺口汇总覆盖本命 + 各大运 + 各流年 ────────────────────
function hasGap(cov) {
  return !!(cov && ((cov.missing && cov.missing.length) || (cov.thin && cov.thin.length)));
}
function gapText(cov) {
  const parts = [];
  if (cov.missing && cov.missing.length) parts.push(`缺 ${cov.missing.join('、')}`);
  if (cov.thin && cov.thin.length) parts.push(`单薄 ${cov.thin.join('、')}`);
  return parts.join('；') || '无缺口';
}
function tailOf(text) {
  const ls = text.split('\n');
  const i = ls.findIndex((l) => l.startsWith('> 统计：'));
  assert(i > 0, '尾行有「> 统计：」段');
  return ls.slice(i).join('\n');
}

const dayunScopes = brief.dayun.map((d) => ({ label: `大运 ${d.step.range} ${d.step.gz}`, cov: d.coverage }));
const liunianScopes = brief.liunian.map((d) => ({ label: `流年 ${d.step.year} ${d.step.gz}`, cov: d.coverage }));
const allScopes = [{ label: '本命', cov: brief.natal.coverage }, ...dayunScopes, ...liunianScopes];

const tail = tailOf(md);
assert(tail.includes(`> 统计：本命候选 ${brief.natal.candidates.length} 条；大运 ${brief.dayun.length} 步；流年 ${brief.liunian.length} 年`),
  '统计行仍报本命 / 大运 / 流年三个总数');
assert(tail.includes(`缺口汇总（本命 1 + 大运 ${brief.dayun.length} 步 + 流年 ${brief.liunian.length} 年 = ${allScopes.length} 个范围）`),
  '缺口汇总写明覆盖了多少个范围（本命 + 每步大运 + 每年流年）');
assert(tail.includes(`> - 本命：${gapText(brief.natal.coverage)}`), '汇总里有本命缺口行');

for (const x of dayunScopes.filter((s) => hasGap(s.cov))) {
  assert(tail.includes(`> - ${x.label}：${gapText(x.cov)}`), `汇总含 ${x.label} 的缺口`);
}
for (const x of liunianScopes.filter((s) => hasGap(s.cov))) {
  assert(tail.includes(`> - ${x.label}：${gapText(x.cov)}`), `汇总含 ${x.label} 的缺口`);
}

const missCount = allScopes.filter((x) => x.cov.missing && x.cov.missing.length).length;
const thinCount = allScopes.filter((x) => x.cov.thin && x.cov.thin.length).length;
const gapScopes = allScopes.filter((x) => hasGap(x.cov));
const gapDomains = [...new Set(gapScopes.flatMap((x) => (x.cov.missing || []).concat(x.cov.thin || [])))];
const thinN = brief.natal.coverage.thinThreshold ?? 3;
assert(tail.includes(`> - 合计：缺 ${missCount} 个范围、单薄（不足 ${thinN} 条依据）${thinCount} 个范围（两类可重叠），涉及方面：${gapDomains.join('、') || '无'}；其余 ${allScopes.length - gapScopes.length} 个范围无缺口`),
  '合计数字与逐范围明细自洽');

// 本样盘就是「改前会失败」的例子：本命无缺口，大运/流年有缺口 —— 旧尾行只会说「本命缺口：无」
assert(brief.natal.coverage.missing.length === 0 && (!brief.natal.coverage.thin || brief.natal.coverage.thin.length === 0),
  '本样盘本命无缺口（旧尾行因此只会写「本命缺口：无」）');
assert(brief.dayun.some((d) => hasGap(d.coverage)) || brief.liunian.some((d) => hasGap(d.coverage)),
  '本样盘大运/流年里确有缺口（旧尾行完全漏报）');

// 人造样本：本命与其它步全无缺口，只有第一步大运缺「兄弟」→ 尾行必须点名它
const b4 = JSON.parse(JSON.stringify(brief));
b4.natal.coverage.missing = [];
b4.natal.coverage.thin = [];
for (const d of b4.dayun) { d.coverage.missing = []; d.coverage.thin = []; }
for (const d of b4.liunian) { d.coverage.missing = []; d.coverage.thin = []; }
b4.dayun[0].coverage.missing = ['兄弟'];
const tail4 = tailOf(renderBrief(chart, b4, { compact: true }));
assert(tail4.includes(`> - 大运 ${b4.dayun[0].step.range} ${b4.dayun[0].step.gz}：缺 兄弟`),
  '人造：本命无缺口、大运有缺口时，尾行必须报大运那条缺口');
assert(tail4.includes('缺 1 个范围'), '人造：合计缺 1 个范围（不是只报本命「无」）');

// ── 4. HB-09：覆盖段披露「未归入任何方面」的条数 ────────────────────
if (Number.isFinite(brief.natal.coverage.unclassified)) {
  assert(md.includes(`- 未归入任何方面：${brief.natal.coverage.unclassified} 条`),
    `本命覆盖段披露未归类条数（${brief.natal.coverage.unclassified} 条）`);
  const d1 = brief.dayun[0].coverage;
  if (Number.isFinite(d1.unclassified)) {
    assert(md.includes(`- 未归入任何方面：${d1.unclassified} 条`),
      `大运 ${brief.dayun[0].step.range} 覆盖段也披露未归类条数`);
  }
} else {
  assert(!md.includes('- 未归入任何方面：'), '旧数据无 unclassified 字段时不打这一行');
}
// 人造：字段缺失（老 brief）→ 不打这一行（向后兼容）
const b5 = JSON.parse(JSON.stringify(brief));
delete b5.natal.coverage.unclassified;
b5.dayun.forEach((d) => delete d.coverage.unclassified);
b5.liunian.forEach((d) => delete d.coverage.unclassified);
assert(!renderBrief(chart, b5, { compact: true }).includes('- 未归入任何方面：'),
  '人造：coverage 无 unclassified 字段时不打「未归入」行（向后兼容）');
// 人造：0 条也要打（0 ≠ 不披露）
const b6 = JSON.parse(JSON.stringify(brief));
b6.natal.coverage.unclassified = 0;
b6.dayun.forEach((d) => { d.coverage.unclassified = 0; });
b6.liunian.forEach((d) => { d.coverage.unclassified = 0; });
assert(renderBrief(chart, b6, { compact: true }).includes('- 未归入任何方面：0 条'),
  '人造：未归类为 0 条时仍要打（0 也是信息）');

// ── 5. HB-06：每条候选被 lineCap 截掉的行数必须披露 ──────────────────
const HIDDEN_RE = /（另有 (\d+) 行同类判据未展示）/g;
const countHidden = (text) => [...text.matchAll(HIDDEN_RE)].length;
const hasHidden = (c) => Number.isFinite(c.hiddenLines) && c.hiddenLines > 0;

// 活数据：D 加了 hiddenLines 后，展示到的候选有几条带截断，包里就要有几条披露
function expectedHidden(b, expectShow) {
  const lists = [
    b.natal.candidates,
    ...b.dayun.map((d) => d.candidates),
    ...b.liunian.map((d) => d.candidates.slice(0, expectShow)),
  ];
  return lists.flat().filter(hasHidden).length;
}
eq(countHidden(md), expectedHidden(brief, 4), `活数据精简：截断披露条数 == 展示候选里带 hiddenLines 的条数`);
eq(countHidden(mdFull), expectedHidden(brief, 6), `活数据完整：截断披露条数 == 展示候选里带 hiddenLines 的条数`);
eq(countHidden(mdF), expectedHidden(briefF, 4), '活数据女命：截断披露条数一致');

// 人造：hiddenLines=3 → 精简/完整都在该候选的判据行之后补一行
const b8 = JSON.parse(JSON.stringify(brief));
b8.natal.candidates[0].hiddenLines = 3;
const key8 = b8.natal.candidates[0].key;
const md8 = renderBrief(chart, b8, { compact: true });
const md8Full = renderBrief(chart, b8);
const blockOf = (text, key) => {
  const s = text.indexOf(`- [${key}]`);
  const e = text.indexOf('\n- [', s + 1);
  return text.slice(s, e < 0 ? undefined : e);
};
const block8 = blockOf(md8, key8);
assert(block8.includes('  · …（另有 3 行同类判据未展示）'), 'HB-06 精简：补「另有 3 行同类判据未展示」');
assert(block8.indexOf('（另有') > block8.lastIndexOf(`[${key8}#`), 'HB-06 精简：披露行在该候选的判据行之后');
const block9 = blockOf(md8Full, key8);
assert(block9.includes('  - …（另有 3 行同类判据未展示）'), 'HB-06 完整：补同样的披露行');
assert(block9.indexOf('（另有') > block9.lastIndexOf(`[${key8}#`), 'HB-06 完整：披露行在判据行之后');
if (b8.natal.candidates[0].quote) {
  assert(block9.indexOf('（另有') < block9.indexOf('原文：'), 'HB-06 完整：披露行在原文之前');
}

// 人造：hiddenLines=0 或缺失 → 不打（向后兼容）
const b9 = JSON.parse(JSON.stringify(brief));
b9.natal.candidates[0].hiddenLines = 0;
assert(!renderBrief(chart, b9, { compact: true }).includes('另有 0 行同类判据未展示'),
  'HB-06：hiddenLines=0 时不打');
const b10 = JSON.parse(JSON.stringify(brief));
delete b10.natal.candidates[0].hiddenLines;
assert(!blockOf(renderBrief(chart, b10, { compact: true }), b10.natal.candidates[0].key).includes('另有'),
  'HB-06：hiddenLines 缺失时不打（向后兼容）');

// ── 6. HB-29 瘦身：体积必须明显下降，本命不再列未入选的 616 条 ──────
const compactBytes = Buffer.byteLength(md, 'utf8');
const fullBytes = Buffer.byteLength(mdFull, 'utf8');
// 实测值（ADR-0005 口径）：compact 214,699 B、full 366,339 B；守卫留 5% 余量。
assert(compactBytes < 226_000,
  `compact 体积在 ADR-0005 口径内（${(compactBytes / 1024).toFixed(1)}KB；实测 209.7KB，R2 253.4KB）`);
assert(fullBytes < 385_000,
  `full 体积在 ADR-0005 口径内（${(fullBytes / 1024).toFixed(1)}KB；实测 357.8KB，R2 401.4KB）`);
eq(indexKeysFrom(splitSections(md).natal, NATAL_INDEX_HEAD).length, brief.natal.matched - brief.natal.candidates.length,
  '本命全量索引恢复：条数 == M − K（616）');

done('banned');
