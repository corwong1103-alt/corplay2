#!/usr/bin/env node
// tools/eval-classic-recall.mjs —— 古籍「按盘按题」检索召回评测器（只读数据、只调用现成检索）
//
// 评测对象：gateway/classic-search.mjs 的 searchClassics（当前实现已把《穷通宝鉴》并入词法索引，
//           并按日干+月支把「论X生Y月」置顶，故 40 条全部走同一函数，不再需要第二入口）。
//
// 指标（口径随 data/eval/classic-recall-gold.v1.json 的版本冻结）：
//   R_topic@k  top-k 内存在段：id ∈ gold_ids，或段文本（去空白）含 expected_topic 拆分后的任一主题词
//              —— 不限书，但受 system 过滤；这是主指标 / 发布门禁。
//   R_book@k   同上，但要求该段来自 expected_books（或直接命中 gold id）—— 诊断：专章/专书可达性。
//   R_para@k   段 id ∈ gold_ids —— 诊断：精确取证能力。
//   一条查询只计 1 分，分母固定为金标条数（v1 = 40）。
//
// 退出码：0 = R_topic@k(主口径) ≥ 阈值；1 = 未达阈值；2 = 金标/参数/语料无效（不是引擎失败）。
//
// 金标性质：单一标注者完成、无第二人盲审（labeling=single_labeler_no_blind_review）。
// 因此本工具的数字只能作基线，不能当终值，也不能作为「召回 ≥95%」的发布证据。
//
// 约束：不联网、不读系统时钟做判分、不引入随机；同一输入必须给出同一输出。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { searchClassics } from '../gateway/classic-search.mjs';
import { pickGeju } from '../src/read/geju.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_GOLD = path.join(ROOT, 'data/eval/classic-recall-gold.v1.json');
export const EXIT_PASS = 0;
export const EXIT_GATE_FAILED = 1;
export const EXIT_INVALID = 2;
export const DEFAULT_THRESHOLD = 0.95;
export const DEFAULT_KS = [10, 6];
export const GOLD_QUERY_KEYS = ['id', 'question', 'pillars', 'expected_books', 'expected_topic', 'gold_ids', 'reason'];
export const EXPECTED_LABELING = 'single_labeler_no_blind_review';
export const FROZEN_N = 40;

const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, '');

/** 金标条目里「·」分隔的主题词（原文用语；比较时去空白、逐字 includes） */
export function topicTokens(query) {
  return String(query.expected_topic || '')
    .split('·')
    .map(norm)
    .filter(Boolean);
}

/** 载入语料索引：段落 id → { text, book, system, heading }；书名 → 书目元数据 */
export function loadCorpus(root = ROOT) {
  const catalogPath = path.join(root, 'data/classics/catalog.json');
  const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
  const books = (catalog.books || []).map((b) => ({ id: b.id, book: b.book, system: b.system, file: b.file }));
  const texts = new Map();
  for (const b of books) {
    const file = path.join(root, 'data/classics', path.basename(b.file));
    const data = JSON.parse(readFileSync(file, 'utf8'));
    for (const p of data.paragraphs || []) {
      texts.set(p.id, { text: p.text || '', book: b.book, system: b.system, heading: p.heading === true });
    }
  }
  const bookByName = new Map(books.map((b) => [b.book, b]));
  let qiongtongSections = 0;
  try {
    const qiong = JSON.parse(readFileSync(path.join(root, 'data/classics/qiongtong.json'), 'utf8'));
    for (const s of qiong.sections || []) {
      qiongtongSections += 1;
      texts.set('qiongtong#' + s.key, {
        text: (s.paras || []).join('\n'),
        book: '穷通宝鉴',
        system: 'bazi',
        heading: false,
      });
    }
  } catch { /* 语料裁剪包：穷通缺失时由 validateGold 报「金标不可解析」 */ }
  bookByName.set('穷通宝鉴', { id: 'qiongtong', book: '穷通宝鉴', system: 'bazi', file: 'data/classics/qiongtong.json' });
  return {
    catalog,
    texts,
    bookByName,
    total_paragraphs: catalog.total_paragraphs,
    qiongtong_sections: qiongtongSections,
  };
}

/** 金标结构 + 可解析性自检。任何一条不过都不许跑检索（否则就是「金标不可达」冒充引擎失败）。 */
export function validateGold(gold, corpus) {
  const errors = [];
  if (!gold || typeof gold !== 'object') return ['金标不是 JSON 对象'];
  const meta = gold.meta || {};
  if (typeof meta.version !== 'string' || !meta.version) errors.push('meta.version 缺失');
  if (typeof meta.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) errors.push('meta.date 缺失或格式非 YYYY-MM-DD');
  if (typeof meta.note !== 'string' || !meta.note) errors.push('meta.note 缺失');
  if (meta.labeling !== EXPECTED_LABELING) {
    errors.push(`meta.labeling 必须是 "${EXPECTED_LABELING}"（本集为单标注者、无盲审；不得冒充已盲审）`);
  }
  const queries = gold.queries;
  if (!Array.isArray(queries)) return [...errors, 'queries 不是数组'];
  // 默认金标冻结 40 条；带 meta.frozen_n 的独立 holdout 按其自身分母校验（不混用、不改默认）
  const expectedN = Number.isInteger(gold.meta?.frozen_n) ? gold.meta.frozen_n : FROZEN_N;
  if (queries.length !== expectedN) errors.push(`queries 条数应为 ${expectedN}（实际 ${queries.length}）；分母冻结，改条数即升级版本`);

  const seen = new Set();
  queries.forEach((q, i) => {
    const at = `queries[${i}]${q && q.id ? `(${q.id})` : ''}`;
    if (!q || typeof q !== 'object') { errors.push(`${at} 不是对象`); return; }
    for (const k of GOLD_QUERY_KEYS) if (!(k in q)) errors.push(`${at} 缺字段 ${k}`);
    if (typeof q.id !== 'string' || !/^Q\d{2}$/.test(q.id)) errors.push(`${at} id 形态应为 Q01..Q40`);
    else if (seen.has(q.id)) errors.push(`${at} id 重复`);
    else seen.add(q.id);
    if (typeof q.question !== 'string' || !norm(q.question)) errors.push(`${at} question 为空`);
    if (!Array.isArray(q.pillars) || q.pillars.length !== 4 || q.pillars.some((p) => typeof p !== 'string' || p.length !== 2)) {
      errors.push(`${at} pillars 必须是 4 个两字干支`);
    }
    if (!Array.isArray(q.expected_books) || !q.expected_books.length || q.expected_books.some((b) => typeof b !== 'string')) {
      errors.push(`${at} expected_books 必须是非空书名数组`);
    } else {
      const systems = new Set();
      for (const b of q.expected_books) {
        const meta2 = corpus.bookByName.get(b);
        if (!meta2) errors.push(`${at} expected_books 含未知书名「${b}」`);
        else systems.add(meta2.system);
      }
      if (systems.size > 1) errors.push(`${at} expected_books 跨体系（${[...systems].join('/')}）；system 过滤口径不允许`);
    }
    if (!Array.isArray(q.gold_ids) || !q.gold_ids.length || q.gold_ids.some((g) => typeof g !== 'string')) {
      errors.push(`${at} gold_ids 必须是非空字符串数组`);
    } else {
      const systems = new Set();
      for (const gid of q.gold_ids) {
        const rec = corpus.texts.get(gid);
        if (!rec) { errors.push(`${at} gold id「${gid}」不在当前语料（不可解析）`); continue; }
        systems.add(rec.system);
      }
      if (systems.size > 1) errors.push(`${at} gold_ids 跨体系`);
      if (Array.isArray(q.expected_books) && q.expected_books.length) {
        const want = new Set(q.expected_books.map((b) => corpus.bookByName.get(b)).filter(Boolean).map((b) => b.system));
        for (const s of systems) if (!want.has(s)) errors.push(`${at} gold id 体系 ${s} 与 expected_books 体系不符`);
      }
      // 机器底线：主题词必须逐字出现在至少一个金标段里（否则标注本身不成立）
      const tokens = topicTokens(q);
      if (!tokens.length) errors.push(`${at} expected_topic 为空`);
      else {
        const hit = q.gold_ids.some((gid) => {
          const rec = corpus.texts.get(gid);
          return rec && tokens.some((t) => norm(rec.text).includes(t));
        });
        if (!hit) errors.push(`${at} expected_topic「${q.expected_topic}」逐字不在任何金标段中（标注与原文不符）`);
      }
    }
    if (typeof q.reason !== 'string' || !norm(q.reason)) errors.push(`${at} reason 为空（盲审需要理由）`);
  });
  return errors;
}

/** 单条判定：跑一次 searchClassics，返回逐条命中与三层指标的首中排名（0-based） */
export function judgeQuery(query, corpus, k) {
  const bookMetas = query.expected_books.map((b) => corpus.bookByName.get(b));
  const systems = [...new Set(bookMetas.map((b) => b && b.system).filter(Boolean))];
  if (systems.length !== 1) throw new Error(`E_GOLD_SYSTEM: ${query.id} 无法确定唯一体系`);
  const system = systems[0];
  const chart = { pillars: query.pillars.slice() };
  if (system === 'bazi') {
    try { chart.geju = pickGeju({ pillars: query.pillars }).name; } catch { chart.geju = null; }
  }
  const hits = searchClassics({ question: query.question, chart, system, limit: k });
  const tokens = topicTokens(query);
  const rank = { topic: null, book: null, para: null };
  const top = hits.map((h, i) => {
    const text = norm(h.text);
    const idHit = query.gold_ids.includes(h.id);
    const kwHits = tokens.filter((t) => text.includes(t));
    const kwHit = kwHits.length > 0;
    const bookExpected = query.expected_books.includes(h.book);
    const topicHit = idHit || kwHit;
    const bookHit = idHit || (bookExpected && kwHit);
    if (rank.topic === null && topicHit) rank.topic = i;
    if (rank.book === null && bookHit) rank.book = i;
    if (rank.para === null && idHit) rank.para = i;
    const rec = corpus.texts.get(h.id);
    return {
      rank: i,
      id: h.id,
      book: h.book,
      score: h.score,
      chars: text.length,
      heading: Boolean(rec && rec.heading),
      id_hit: idHit,
      book_expected: bookExpected,
      keyword_hits: kwHits,
    };
  });
  return {
    id: query.id,
    system,
    question: query.question,
    expected_books: query.expected_books,
    expected_topic: query.expected_topic,
    gold_ids: query.gold_ids,
    rank_topic: rank.topic,
    rank_book: rank.book,
    rank_para: rank.para,
    hit_topic: rank.topic !== null,
    hit_book: rank.book !== null,
    hit_para: rank.para !== null,
    top,
  };
}

function rate(hits, n) {
  return { hits, n, rate: n ? Number((hits / n).toFixed(4)) : 0 };
}

function summarize(k, rows) {
  const n = rows.length;
  return {
    k,
    n,
    R_topic: rate(rows.filter((r) => r.hit_topic).length, n),
    R_book: rate(rows.filter((r) => r.hit_book).length, n),
    R_para: rate(rows.filter((r) => r.hit_para).length, n),
    miss_topic: rows.filter((r) => !r.hit_topic).map((r) => r.id),
  };
}

function diagnostics(k, rows) {
  const slots = rows.reduce((a, r) => a + r.top.length, 0);
  const bookMix = {};
  let headingSlots = 0;
  let shortSlots = 0;
  for (const r of rows) {
    for (const h of r.top) {
      bookMix[h.book] = (bookMix[h.book] || 0) + 1;
      if (h.heading) headingSlots += 1;
      if (h.chars < 30) shortSlots += 1;
    }
  }
  return { k, slots, heading_slots: headingSlots, short_slots: shortSlots, book_mix: bookMix };
}

export function runEval({ gold, corpus, ks = DEFAULT_KS, threshold = DEFAULT_THRESHOLD, goldPath = null }) {
  const results = {};
  for (const k of ks) {
    const rows = gold.queries.map((q) => judgeQuery(q, corpus, k));
    results[String(k)] = { summary: summarize(k, rows), rows, diagnostics: diagnostics(k, rows) };
  }
  const primaryK = ks[0];
  const primary = results[String(primaryK)].summary;
  const pass = primary.R_topic.rate >= threshold;
  return {
    meta: {
      version: gold.meta.version,
      date: gold.meta.date,
      gold: goldPath ? path.basename(goldPath) : null,
      labeling: gold.meta.labeling,
      primary_k: primaryK,
      threshold,
      ks,
      judge_rule: 'R_topic=命中gold段 或 top-k段逐字含主题词(不限书,受system过滤); R_book=再要求expected_books; R_para=id∈gold_ids; 一条1分/分母40',
      limits: {
        single_labeler: true,
        blind_review: false,
        note: '单标注者、无盲审：结果只能作基线，不能当终值，也不能据此宣称总体召回≥95%',
      },
      corpus: {
        total_paragraphs: corpus.total_paragraphs,
        books: corpus.catalog.books.length,
        qiongtong_sections: corpus.qiongtong_sections,
      },
    },
    summary: { n: primary.n, primary_k: primaryK, gate: { metric: `R_topic@${primaryK}`, threshold, pass }, by_k: results },
    rows: results[String(primaryK)].rows,
  };
}

function sha256(file) {
  return crypto.createHash('sha256').update(readFileSync(file)).digest('hex');
}

export function parseArgs(argv) {
  const opts = { gold: DEFAULT_GOLD, ks: DEFAULT_KS.slice(), threshold: DEFAULT_THRESHOLD, out: null, help: false };
  const errors = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => {
      const v = argv[i + 1];
      if (v === undefined) { errors.push(`${a} 缺参数值`); return null; }
      i += 1;
      return v;
    };
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--gold') { const v = next(); if (v) opts.gold = path.resolve(process.cwd(), v); }
    else if (a === '--out' || a === '-o') { const v = next(); if (v) opts.out = path.resolve(process.cwd(), v); }
    else if (a === '--k') {
      const v = next();
      if (v) {
        const ks = v.split(',').map((x) => x.trim()).filter(Boolean).map(Number);
        if (!ks.length || ks.some((k) => !Number.isInteger(k) || k <= 0)) errors.push(`--k 必须是正整数列表（收到「${v}」）`);
        else opts.ks = ks;
      }
    } else if (a === '--threshold' || a === '-t') {
      const v = next();
      if (v !== null) {
        const t = Number(v);
        if (!Number.isFinite(t) || t < 0 || t > 1) errors.push(`--threshold 必须在 [0,1]（收到「${v}」）`);
        else opts.threshold = t;
      }
    } else errors.push(`未知参数 ${a}`);
  }
  return { opts, errors };
}

function main(argv = process.argv.slice(2)) {
  const { opts, errors: argErrors } = parseArgs(argv);
  if (opts.help) {
    process.stdout.write(
      'usage: node tools/eval-classic-recall.mjs [--gold <path>] [--k 10,6] [--threshold 0.95] [--out <path>]\n' +
      '  退出码：0 达阈值；1 未达；2 金标/参数/语料无效\n',
    );
    return EXIT_PASS;
  }
  if (argErrors.length) {
    process.stderr.write(argErrors.map((e) => `✗ ${e}`).join('\n') + '\n');
    return EXIT_INVALID;
  }
  let gold;
  try {
    gold = JSON.parse(readFileSync(opts.gold, 'utf8'));
  } catch (e) {
    process.stderr.write(`✗ 金标不可读：${opts.gold}（${e.message}）\n`);
    return EXIT_INVALID;
  }
  let corpus;
  try {
    corpus = loadCorpus();
  } catch (e) {
    process.stderr.write(`✗ 语料不可读（${e.message}）\n`);
    return EXIT_INVALID;
  }
  const goldShaBefore = sha256(opts.gold);
  const errors = validateGold(gold, corpus);
  if (errors.length) {
    process.stderr.write(errors.map((e) => `✗ ${e}`).join('\n') + '\n');
    return EXIT_INVALID;
  }
  const report = runEval({ gold, corpus, ks: opts.ks, threshold: opts.threshold, goldPath: opts.gold });
  const goldShaAfter = sha256(opts.gold);
  if (goldShaAfter !== goldShaBefore) {
    process.stderr.write('✗ 金标在评测过程中被改动（前后 sha256 不一致）：冻结集必须只读，本次结果作废\n');
    return EXIT_INVALID;
  }
  report.meta.gold_sha256 = goldShaAfter;
  const text = JSON.stringify(report, null, 2) + '\n';
  process.stdout.write(text);
  if (opts.out) {
    mkdirSync(path.dirname(opts.out), { recursive: true });
    writeFileSync(opts.out, text, 'utf8');
  }
  const g = report.summary.gate;
  const byK = report.summary.by_k;
  const line = Object.keys(byK)
    .map((k) => `@${k}: R_topic ${byK[k].summary.R_topic.hits}/${byK[k].summary.R_topic.n}=${(byK[k].summary.R_topic.rate * 100).toFixed(1)}% R_book ${byK[k].summary.R_book.hits} R_para ${byK[k].summary.R_para.hits} miss ${byK[k].summary.miss_topic.join(',') || '-'}`)
    .join(' | ');
  process.stderr.write(`[classic-recall] v=${report.meta.version} ${line} → ${g.metric} ${(byK[String(report.meta.primary_k)].summary.R_topic.rate * 100).toFixed(1)}% ${g.threshold * 100}% ${g.pass ? 'PASS' : 'FAIL'}\n`);
  return g.pass ? EXIT_PASS : EXIT_GATE_FAILED;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}

export { main };
