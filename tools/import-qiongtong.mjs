#!/usr/bin/env node
// import-qiongtong.mjs —— 把公版《穷通宝鉴》正文导入为 120 组合可检索结构
//
// 输入：data/sources/qiongtong-base.txt（清·余春台《穷通宝鉴》，一名《栏江网》）
// 输出：data/classics/qiongtong.json（120 个「论X生Y月」section）
//
// 设计原则：
//   1) 只搬原文，不改写、不补断语；某月原文缺失时，用典籍自身的季节总论/五行总论回退，
//      并把 granularity 记为 month / grouped / season / element，绝不伪造原文。
//   2) 每条 section 带 locator（源行号 + 原书章节）与 shared_with（共享同一段原文的组合）。
//   3) 幂等：同输入重复执行得到逐字节相同输出。
//
// 用法：node tools/import-qiongtong.mjs [--source <path>] [--out <path>]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const SRC = path.resolve(ROOT, arg('source', 'data/sources/qiongtong-base.txt'));
const OUT = path.resolve(ROOT, arg('out', 'data/classics/qiongtong.json'));

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ELEM = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const MONTH_ZHI = { 1: '寅', 2: '卯', 3: '辰', 4: '巳', 5: '午', 6: '未', 7: '申', 8: '酉', 9: '戌', 10: '亥', 11: '子', 12: '丑' };
const MONTH_NO = { 正: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 };
const SEASON_OF = (m) => (m <= 3 ? '春' : m <= 6 ? '夏' : m <= 9 ? '秋' : '冬');

const raw = fs.readFileSync(SRC, 'utf8');
const rawLines = raw.split(/\r?\n/);
const L = [];
for (let i = 0; i < rawLines.length; i++) {
  const t = rawLines[i].trim();
  if (t) L.push({ no: i + 1, text: t });
}

// ── 行分类 ────────────────────────────────────────────────────────────
const RE_ELEMENT = /^论([木火土金水])[：:]?$/;
const RE_SEASON = /^三(春|夏|秋|冬)([甲乙丙丁戊己庚辛壬癸])([木火土金水])(总论)?[：:]?$/;
// 组合月份必须排在单月前面（十一二月 > 十一月）
const RE_GROUP = /^(十一二月|十十一月|正二月|二三月|三四月|四五月|五六月|六七月|七八月|八九月|九十月)([甲乙丙丁戊己庚辛壬癸])?([木火土金水])?([：:，,])?(.*)$/;
const RE_EXACT = /^(正|二|三|四|五|六|七|八|九|十一|十二|十)月([甲乙丙丁戊己庚辛壬癸])([木火土金水])?([：:，,])?(.*)$/;
const GROUP_MONTHS = {
  十一二月: [11, 12], 十十一月: [10, 11], 正二月: [1, 2], 二三月: [2, 3], 三四月: [3, 4],
  四五月: [4, 5], 五六月: [5, 6], 六七月: [6, 7], 七八月: [7, 8], 八九月: [8, 9], 九十月: [9, 10],
};

function classify(text) {
  let m;
  if ((m = RE_ELEMENT.exec(text))) return { kind: 'element', element: m[1] };
  if ((m = RE_SEASON.exec(text))) return { kind: 'season', season: m[1], stem: m[2], label: text.replace(/[：:]$/, '') };
  if ((m = RE_GROUP.exec(text))) {
    const months = GROUP_MONTHS[m[1]];
    return { kind: 'month', months, stem: m[2] || null, cursor: m[5] || '', label: m[1] };
  }
  if ((m = RE_EXACT.exec(text))) {
    const month = MONTH_NO[m[1]];
    if (month) return { kind: 'month', months: [month], stem: m[2] || null, cursor: m[5] || '', label: m[1] + '月' };
  }
  return { kind: 'text' };
}

// ── 分块 ──────────────────────────────────────────────────────────────
let curElement = null;
let curStem = null;
let curSeason = null;
let curSeasonLabel = null;
const monthBlocks = [];
const seasonBlocks = [];
const seasonSummaries = new Map(); // `${stem}|${season}` -> [paras]
const RE_SEASON_SUMMARY = /^三(春|夏|秋|冬)([甲乙丙丁戊己庚辛壬癸])([木火土金水])[，,：:]/;
const elementBlocks = [];
let open = null;

function startBlock(type, ref, head, no, firstPara) {
  const b = { type, ref, head, start: no, end: null, paras: [] };
  if (firstPara) b.paras.push(firstPara);
  if (type === 'month') { b.chapter = [curSeasonLabel, head].filter(Boolean).join('·'); monthBlocks.push(b); }
  if (type === 'season') seasonBlocks.push(b);
  if (type === 'element') elementBlocks.push(b);
  open = b;
}
function closeAt(no) {
  if (open && open.end == null) open.end = Math.max(open.start, no);
  if (open) open = null;
}

for (const { no, text } of L) {
  const c = classify(text);
  if (c.kind === 'element') {
    closeAt(no - 1);
    curElement = c.element;
    startBlock('element', { element: curElement }, text, no);
    continue;
  }
  if (c.kind === 'season') {
    closeAt(no - 1);
    curSeason = c.season;
    curStem = c.stem;
    curSeasonLabel = c.label;
    startBlock('season', { stem: curStem, season: curSeason }, c.label, no);
    continue;
  }
  if (c.kind === 'month') {
    const stem = c.stem || curStem;
    if (!stem) { if (open) open.paras.push(text); continue; }
    // 同一小节重复出现的同题句（如「五六月甲木」两次）并入当前块，不另开块
    if (open && open.type === 'month' && open.ref.stem === stem &&
        JSON.stringify(open.ref.months) === JSON.stringify(c.months) && open.head === c.label) {
      open.paras.push(text);
      continue;
    }
    closeAt(no - 1);
    curStem = stem;
    startBlock('month', { stem, months: c.months }, c.label, no, c.cursor || null);
    continue;
  }
  const sm = RE_SEASON_SUMMARY.exec(text);
  if (sm) {
    const k = `${sm[2]}|${sm[1]}`;
    if (!seasonSummaries.has(k)) seasonSummaries.set(k, []);
    seasonSummaries.get(k).push(text);
  }
  if (open) open.paras.push(text);
}
closeAt(L.length ? L[L.length - 1].no : 0);

function locatorOf(b) {
  const range = `源行 ${b.start}-${b.end ?? b.start}`;
  return { locator: range, chapter: b.chapter || b.head };
}

// ── 120 组合解析 ──────────────────────────────────────────────────────
// 同一月令可能同时有「正月X」与「正二月X」两条；按源行顺序合并，先精确后组合。
function pick(gan, month) {
  const season = SEASON_OF(month);
  const blocks = monthBlocks
    .filter((x) => x.ref.stem === gan && x.ref.months.includes(month) && x.paras.length)
    .sort((a, b) => a.start - b.start);
  if (blocks.length) {
    const granularity = blocks.some((b) => b.ref.months.length === 1) ? 'month' : 'grouped';
    return { blocks, granularity };
  }
  const sb = seasonBlocks.find((x) => x.ref.stem === gan && x.ref.season === season);
  const summary = seasonSummaries.get(`${gan}|${season}`) || [];
  if ((sb && sb.paras.length) || summary.length) {
    return { blocks: sb ? [sb] : [], extra: summary, granularity: 'season' };
  }
  const eb = elementBlocks.find((x) => x.ref.element === ELEM[gan] && x.paras.length);
  if (eb) return { blocks: [eb], granularity: 'element' };
  return null;
}

const sections = [];
const stats = { month: 0, grouped: 0, season: 0, element: 0, missing: 0 };
for (const gan of GAN) {
  for (let m = 1; m <= 12; m++) {
    const zhi = MONTH_ZHI[m];
    const p = pick(gan, m);
    if (!p) { stats.missing++; continue; }
    stats[p.granularity]++;
    const first = p.blocks[0];
    const chapter = p.blocks.map((b) => b.chapter || b.head).filter(Boolean).join(' / ') || `三${SEASON_OF(m)}${gan}${ELEM[gan]}`;
    const range = `源行 ${first.start}-${first.end ?? first.start}` +
      (p.blocks.length > 1 ? ` 等 ${p.blocks.length} 段` : '');
    const paras = [];
    for (const b of p.blocks) for (const x of b.paras) if (!paras.includes(x)) paras.push(x);
    for (const x of p.extra || []) if (!paras.includes(x)) paras.push(x);
    const shared = p.blocks.flatMap((b) => (b.ref.months || []).filter((x) => x !== m).map((x) => `论${gan}生${MONTH_ZHI[x]}月`));
    sections.push({
      key: `论${gan}生${zhi}月`,
      gan,
      monthZhi: zhi,
      month: m,
      title: `穷通宝鉴·论${gan}生${zhi}月`,
      chapter,
      locator: range,
      granularity: p.granularity,
      shared_with: [...new Set(shared)],
      paras,
    });
  }
}

// ── 定位校正：按段落原文顺序回查源行，locator 取实际最小/最大行号 ──────
// 注意：命例表头/干支行在原文中重复出现，必须按「段落顺序 + 游标前进」匹配，
// 不能用全局首次出现（否则会定位到几百行外的同名表头）。
for (const sec of sections) {
  let cursor = 0;
  const lines = [];
  for (const para of sec.paras) {
    const flat = para.replace(/\s+/g, '');
    let found = null;
    for (let i = cursor; i < L.length; i++) {
      if (L[i].text.replace(/\s+/g, '').includes(flat)) { found = L[i].no; cursor = i + 1; break; }
    }
    if (found != null) lines.push(found);
  }
  if (lines.length) {
    const lo = Math.min(...lines);
    const hi = Math.max(...lines);
    sec.locator = lines.length === sec.paras.length
      ? `源行 ${lo}-${hi}`
      : `源行 ${lo}-${hi}（${sec.paras.length - lines.length} 段未回查到源行）`;
  }
}
// shared_with 按段落内容一致重算（原实现按合并块，语义不一致）
for (let i = 0; i < sections.length; i++) {
  const a = sections[i];
  const shared = [];
  for (let j = 0; j < sections.length; j++) {
    if (i === j) continue;
    const b = sections[j];
    if (a.paras.length === b.paras.length && a.paras.every((x, k) => x === b.paras[k])) shared.push(b.key);
  }
  a.shared_with = shared;
}

const out = {
  meta: {
    book: '穷通宝鉴',
    edition: '清·余春台《穷通宝鉴》（一名《栏江网》）公版正文',
    source: 'GitHub garychowcmu/daizhigev20 · 易藏/术数/穷通宝鉴.txt',
    source_url: 'https://github.com/garychowcmu/daizhigev20/blob/master/易藏/术数/穷通宝鉴.txt',
    source_commit: 'c61030e1fd08c296cb56560e730b1ca1da1d0919',
    source_sha256: crypto.createHash('sha256').update(raw).digest('hex'),
    license: 'public-domain（清代原著；仅收录原文，不含现代评注）',
    generated_by: 'tools/import-qiongtong.mjs',
    granularity_note:
      '原书按「季节总论 + 月令条文」编排；部分日主（如己土）原书只给季节总论，' +
      '对应月令回退到季节/五行总论，granularity 如实标注，不补写原文。',
    coverage: { total: sections.length, ...stats },
  },
  book: '穷通宝鉴',
  sections,
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log(JSON.stringify({ out: path.relative(ROOT, OUT), sections: sections.length, stats }, null, 2));
