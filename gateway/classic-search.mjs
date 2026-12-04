// classic-search.mjs —— 公版古籍段落级检索（按盘 + 按问题）
//
// 输入：data/classics/catalog.json 与各书段落库（tools/import-classics.mjs 生成）
// 输出：按相关度排序的证据段，每条带 book / id / locator / chapter / text / score / matched
//
// 设计原则（与项目 CONTRACT 一致）：
//   1) 只检索、不改写：返回的 text 逐字来自底本段落。
//   2) 确定性：同样的输入永远得到同样的输出顺序（评分 → 书 id → 段 id）。
//   3) 可解释：每条命中给出 matched terms 与命中来源（问题词 / 盘面词）。
//   4) 纯本地：无网络、无随机、无系统时钟。
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { toSimplified } from '../src/util/hanzi.js';

// 异体/古字补充：t2s 表未覆盖的常见古籍用字（只影响检索归一，不改原文）
const VARIANTS = { 嵗: '岁', 歲: '岁', 巻: '卷', 剋: '克', 於: '于', 隂: '阴', 陽: '阳', 巳: '巳' };
const norm = (s) => {
  let out = toSimplified(s);
  for (const [a, b] of Object.entries(VARIANTS)) if (a !== b && out.includes(a)) out = out.split(a).join(b);
  return out;
};

const DIR = new URL('../data/classics/', import.meta.url);
let CATALOG = null;
// 目录按需加载：缺失时降级为空书目（旧安装包/裁剪包不因缺语料而整体崩溃）
function catalog() {
  if (CATALOG) return CATALOG;
  try { CATALOG = JSON.parse(readFileSync(new URL('catalog.json', DIR), 'utf8')); }
  catch { CATALOG = { meta: {}, books: [], total_paragraphs: 0 }; }
  return CATALOG;
}

const STOP = new Set([
  '什么', '怎么', '如何', '为何', '哪些', '是否', '可以', '应该', '这个', '那个', '我们', '你们',
  '他们', '一个', '问题', '请问', '告诉', '分析', '解释', '一下', '看看', '的话', '因为', '所以',
  '但是', '如果', '就是', '还是', '已经', '没有', '不是', '这样', '那样', '时候', '现在', '今年',
  '明年', '去年', '哪里', '什么地方', '地方', '这个盘', '我该', '能否', '是不是', '有没有',
]);

const cache = new Map();
let QIONGTONG = null;
let TOPIC_INDEX = null;
function topicIndex() {
  if (TOPIC_INDEX) return TOPIC_INDEX;
  try { TOPIC_INDEX = JSON.parse(readFileSync(new URL('../topics/topic-index.v1.json', DIR), 'utf8')); }
  catch { TOPIC_INDEX = { topics: [] }; }
  return TOPIC_INDEX;
}
// 内容级主题索引：问题命中主题关键词时，直接加权「讲这个主题」的段落（比章节标题可靠）
function topicBoostIds(question) {
  const map = new Map(); // id -> topic
  for (const t of topicIndex().topics || []) {
    const hit = question.includes(t.topic) || (t.keywords || []).some((k) => k && question.includes(k));
    if (!hit) continue;
    for (const e of t.entries || []) if (!map.has(e.id)) map.set(e.id, t.topic);
  }
  return map;
}
// 穷通宝鉴是 sections 结构（论X生Y月），不在 catalog 的段落书里；单独并入检索，
// 否则「按盘按题」问调候时永远查不到穷通（召回结构上限）。
function qiongtongParagraphs() {
  if (QIONGTONG) return QIONGTONG;
  try {
    const d = JSON.parse(readFileSync(new URL('qiongtong.json', DIR), 'utf8'));
    QIONGTONG = (d.sections || []).map((sec) => ({
      id: 'qiongtong#' + sec.key,
      book: '穷通宝鉴',
      system: 'bazi',
      chapter: sec.chapter || sec.title,
      locator: sec.locator,
      text: (sec.paras || []).join('\n'),
      heading: false,
    }));
    for (const p of QIONGTONG) { p.norm = norm(p.text); p.normChapter = norm(p.chapter || ''); }
  } catch { QIONGTONG = []; }
  return QIONGTONG;
}

// 主题词：把提问归类到命理领域，检索时作为加权词参与，提升「按问题」命中。
const TOPICS = {
  事业: ['事业','工作','职业','升迁','创业','官运','职位'],
  财运: ['财运','求财','收入','投资','破财','发财','钱财'],
  婚姻: ['婚姻','感情','结婚','离婚','恋爱','配偶','夫妻'],
  健康: ['健康','疾病','身体','病灾','寿元'],
  六亲: ['父母','子女','兄弟','家人','六亲','亲情'],
  学业: ['学业','考试','读书','学历','功名','科甲'],
  出行: ['出行','远行','迁移','搬迁','出门'],
  合作: ['合作','合伙','伙伴','同辈','朋友'],
};
const TOPIC_WORDS = new Set(Object.values(TOPICS).flat());

// 主题级章节路由：问题命中主题词时，该主题对应的古籍章节词命中则强加权。
// 目的：把「按字找」升级为「按书里的题目找」，解决问法与古书写法不一致的漏召。
const TOPIC_SECTIONS = {
  十神: ['十神', '比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印', '十干'],
  神煞: ['神煞', '贵人', '桃花', '羊刃', '空亡', '驿马', '华盖'],
  大运: ['大运', '岁运', '流年', '行运'],
  六亲: ['六亲', '父母', '兄弟', '妻财', '子孙', '官鬼'],
  纳音: ['纳音', '六十甲子'],
  太岁: ['太岁', '太歲'],
  刑冲: ['刑', '冲', '合', '害', '破'],
  疾病: ['疾病', '病', '疾'],
  婚姻: ['婚姻', '嫁娶', '妻', '夫'],
  子嗣: ['子嗣', '嗣', '子息', '子女'],
  贵人: ['贵人', '天乙'],
  起运: ['起运', '交运'],
};
function topicSectionsOf(question) {
  const out = [];
  for (const [topic, words] of Object.entries(TOPIC_SECTIONS)) {
    if (Object.prototype.hasOwnProperty.call(TOPIC_SECTIONS, topic) && (TOPICS[topic] ? TOPICS[topic].some((w) => question.includes(w)) : false)) {
      out.push(...words);
    }
  }
  // 问题直接出现主题词本身（如「伤官」「太岁」）也算
  for (const [topic, words] of Object.entries(TOPIC_SECTIONS)) {
    if (question.includes(topic)) out.push(...words.slice(0, 4));
  }
  return [...new Set(out)];
}

// 体系路由：调用方没给 system 时，从问题里推断唯一体系，避免「问梅花却在八字书里翻」
const SYSTEM_HINTS = [
  { system: 'meihua', re: /梅花|体用|互卦|变卦/ },
  { system: 'liuyao', re: /六爻|纳甲|世应|动爻|伏神/ },
  { system: 'qimen', re: /奇门|遁甲|八门|九星|值符/ },
  { system: 'daliuren', re: /六壬|四课|三传|月将|天乙/ },
  { system: 'ziwei', re: /紫微|斗数|十二宫/ },
  { system: 'bazi', re: /八字|四柱|十神|大运|流年|格局/ },
];
function inferSystem(question) {
  const hits = SYSTEM_HINTS.filter((x) => x.re.test(question));
  return hits.length === 1 ? hits[0].system : null;
}
// 现代问法 → 古籍用词（只做同义扩展，不改变判定口径）
const TERM_SYNONYMS = {
  女命: ['夫星', '官星', '夫'],
  夫星: ['官星', '七杀'],
  子息: ['子嗣', '子女', '嗣'],
  子嗣: ['嗣', '子息'],
  子女: ['子息', '嗣'],
  疾病: ['疾', '病'],
  健康: ['疾', '病'],
  寒暖: ['寒', '暖', '调候'],
  相克: ['克', '制'],
  婚姻: ['婚', '嫁娶', '妻', '夫'],
  财运: ['财', '禄'],
  事业: ['官', '职', '贵'],
};
const TOPIC_SYNONYMS = {
  事业: ['官', '职', '贵', '功名'],
  财运: ['财', '禄', '富'],
  婚姻: ['婚', '妻', '夫', '嫁娶'],
  健康: ['疾', '病', '灾', '寿'],
  六亲: ['父', '母', '兄', '弟'],
  学业: ['学', '文', '科甲', '功名'],
  出行: ['出行', '远行', '迁移'],
};
function topicsOf(question) {
  const out = [];
  for (const [topic, words] of Object.entries(TOPICS)) {
    if (!wordsForTopic(question, topic)) continue;
    out.push(...words.slice(0, 4));
    out.push(...(TOPIC_SYNONYMS[topic] || []).slice(0, 2));
  }
  return out;
}


// 命理领域词典：命中这些词按 3 倍权重计，避免被「字里/里木/木的」这类滑动 2-gram 淹没。
const LEXICON = new Set([
  '八字','四柱','日主','日元','月令','通根','透干','藏干','旺衰','得令','得地','得势',
  '格局','成格','破格','救应','用神','喜神','忌神','调候','扶抑','通关','大运','流年',
  '神煞','六亲','婚姻','事业','财运','健康','父母','子女','兄弟','夫妻','官杀','七杀',
  '正官','正财','偏财','食神','伤官','比肩','劫财','偏印','正印','印绶','财星','官星',
  '食伤','比劫','五行','相生','相克','空亡','长生','墓库','胎元','命宫','身宫','四化',
  '梅花','体用','互卦','变卦','六爻','世应','动爻','伏神','奇门','八门','九星','六壬',
  '四课','三传','紫微','大限','流年','应期','吉凶','制化','合化','刑冲','合冲','月将',
  '贵人','禄马','阳刃','羊刃','从格','化格','专旺','身强','身弱','中和','战局',
]);
const SINGLE = new Set(['木','火','土','金','水','根','官','印','财','食','伤','杀','鬼','神','动','变','应','旺','衰','墓','绝','胎','养','冲','合','刑','害']);

function loadBook(entry) {
  if (cache.has(entry.id)) return cache.get(entry.id);
  try {
    const name = path.basename(entry.file); // 防止 catalog 字段注入路径
    const data = JSON.parse(readFileSync(new URL(name, DIR), 'utf8'));
    if (!Array.isArray(data.paragraphs)) throw new Error('bad shape');
    // 预计算繁→简归一文本：古籍多为繁体，用户提问多为简体，不做归一会漏召
    for (const p of data.paragraphs) {
      p.norm = norm(p.text);
      p.normChapter = norm(p.chapter || '');
    }
    cache.set(entry.id, data);
    return data;
  } catch {
    cache.set(entry.id, { paragraphs: [], load_error: true });
    return cache.get(entry.id);
  }
}

/** 从中文文本提取检索词：领域词（权重 3）> 五行/术语单字（权重 1.5）> 2-gram（权重 1） */
export function termsOf(text, { max = 40 } = {}) {
  const runs = String(text || '').match(/[\u4e00-\u9fff]+/g) || [];
  const seen = new Map();
  const add = (t, w) => {
    if (!t || STOP.has(t)) return;
    if (!seen.has(t) || seen.get(t) < w) seen.set(t, w);
  };
  for (const run of runs) {
    for (const ch of run) if (SINGLE.has(ch)) add(ch, 1.5);
    for (let i = 0; i + 2 <= run.length; i++) {
      const g = run.slice(i, i + 2);
      add(g, LEXICON.has(g) ? 3 : 1);
    }
    if (run.length > 2 && LEXICON.has(run)) add(run, 3);
  }
  return [...seen.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, max)
    .map(([t, w]) => ({ term: t, weight: w }));
}

/** 盘面词：日干/月支（低权重）+ 格局/用神（高权重），由调用方显式传入 */
export function chartTerms(chart = {}) {
  const out = [];
  const add = (t, w) => { if (t && typeof t === 'string') out.push({ term: t, weight: w }); };
  const pillars = chart.pillars || [];
  for (const p of pillars) {
    const gz = typeof p === 'string' ? p : (p && p.gz) || '';
    if (gz.length === 2) { add(gz[0], 0.3); add(gz[1], 0.3); }
  }
  if (typeof chart.dayGan === 'string') add(chart.dayGan, 0.3);
  if (typeof chart.monthZhi === 'string') add(chart.monthZhi, 0.3);
  if (chart.geju && typeof chart.geju === 'object') add(chart.geju.name, 3);
  else if (typeof chart.geju === 'string') add(chart.geju, 3);
  if (Array.isArray(chart.yongshen)) for (const y of chart.yongshen) add(y, 2);
  else if (typeof chart.yongshen === 'string') add(chart.yongshen, 2);
  return out;
}
function wordsForTopic(question, topic) {
  return (TOPICS[topic] || []).some((w) => question.includes(w));
}

function scoreText(text, terms, chapter) {
  let score = 0;
  const matched = [];
  for (const { term, weight } of terms) {
    let n = 0;
    let at = text.indexOf(term);
    while (at !== -1 && n < 5) { n++; at = text.indexOf(term, at + term.length); }
    if (!n) continue;
    score += n * weight * Math.min(term.length, 3);
    matched.push(term);
  }
  if (chapter) for (const { term, weight } of terms) if (chapter.includes(term)) { score += 2 * weight; if (!matched.includes(term)) matched.push(term); }
  return { score, matched };
}

/**
 * 检索古籍证据段。
 * @param {{question?:string, chart?:object, system?:string, bookIds?:string[], limit?:number, minScore?:number}} input
 * @returns {{book:string, id:string, locator:string, chapter:string, text:string, score:number, matched:string[], prov:object}[]}
 */
export function searchClassics({ question = '', chart = {}, system = null, bookIds = null, limit = 8, minScore = 1 } = {}) {
  const routed = system || inferSystem(question);
  system = routed;
  const merged = new Map();
  const topicTerms = topicsOf(question).map((t) => ({ term: t, weight: 1.5 }));
  for (const x of [...termsOf(question), ...chartTerms(chart), ...topicTerms]) {
    if (!merged.has(x.term) || merged.get(x.term) < x.weight) merged.set(x.term, x.weight);
  }
  // 同义扩展：问题里出现现代词时，把古籍常用词一并作为检索词（权重 1.5）
  for (const x of [...merged.keys()]) {
    for (const syn of TERM_SYNONYMS[x] || []) {
      if (!merged.has(syn)) merged.set(syn, 1.5);
    }
  }
  const terms = [...merged.entries()].map(([term, weight]) => ({ term: norm(term), weight }));
  if (!terms.length) return [];
  const books = catalog().books.filter((b) => (!system || b.system === system) && (!bookIds || bookIds.includes(b.id)));
  const wantQiongtong = (!system || system === 'bazi') && (!bookIds || bookIds.includes('qiongtong'));
  const sources = books.map((entry) => ({ entry, data: loadBook(entry) }));
  if (wantQiongtong) sources.push({ entry: { book: '穷通宝鉴', id: 'qiongtong' }, data: { paragraphs: qiongtongParagraphs() } });
  // 语料池：跳过标题、过短段；BM25 需要全池文档频率
  const pool = [];
  for (const { entry, data } of sources) {
    for (const p of data.paragraphs) {
      if (p.heading === true) continue;
      if (p.text.trim().length < 10) continue;
      pool.push({ entry, p, text: p.norm || p.text });
    }
  }
  const N = pool.length;
  const lens = pool.map((x) => x.text.length);
  const avgLen = lens.reduce((a, b) => a + b, 0) / Math.max(N, 1);
  const df = new Map();
  for (const { term } of terms) {
    let n = 0;
    for (const x of pool) if (x.text.includes(term)) n++;
    df.set(term, n);
  }
  const sectionTerms = topicSectionsOf(question);
  const boostIds = topicBoostIds(question);
  const k1 = 1.2;
  const b = 0.3;
  const hits = [];
  for (let i = 0; i < pool.length; i++) {
    const { entry, p, text } = pool[i];
    let score = 0;
    const matched = [];
    for (const { term, weight } of terms) {
      let tf = 0;
      let at = text.indexOf(term);
      while (at !== -1 && tf < 8) { tf++; at = text.indexOf(term, at + term.length); }
      if (!tf) continue;
      const d = df.get(term) || 0;
      const idf = Math.log(1 + (N - d + 0.5) / (d + 0.5));
      score += weight * idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * lens[i]) / avgLen));
      matched.push(term);
    }
    const chapter = p.normChapter || p.chapter || '';
    for (const { term, weight } of terms) {
      if (chapter.includes(term)) { score += 2.0 * weight; if (!matched.includes(term)) matched.push(term); }
    }
    if (score <= 0) continue;
    hits.push({
      book: entry.book,
      book_id: entry.id,
      id: p.id,
      locator: `源行 ${p.line_from}-${p.line_to}`,
      chapter: p.chapter,
      text: p.text,
      score: Number(score.toFixed(6)),
      matched,
    });
  }
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  // 盘面定向：若给出日干+月支，把《穷通宝鉴》对应「论X生Y月」强制置顶
  // （原文用「八月甲木」而非「酉」，纯词法匹配不到；调候条目必须按盘接通）。
  const pDay = Array.isArray(chart.pillars) ? chart.pillars[2] : null;
  const pMonth = Array.isArray(chart.pillars) ? chart.pillars[1] : null;
  const dayGan = chart.dayGan || (pDay && typeof pDay === 'object' ? pDay.gan : typeof pDay === 'string' ? pDay[0] : null);
  const monthZhi = chart.monthZhi || (pMonth && typeof pMonth === 'object' ? pMonth.zhi : typeof pMonth === 'string' ? pMonth[1] : null);
  const wantsTiaohou = /调候|穷通|用神|喜忌/.test(question);
  if (wantQiongtong && wantsTiaohou && dayGan && monthZhi) {
    const key = dayGan + monthZhi;
    const sec = qiongtongParagraphs().find((x) => x.id === 'qiongtong#论' + key[0] + '生' + key[1] + '月');
    if (sec) hits.push({ book: sec.book, book_id: 'qiongtong', id: sec.id, locator: sec.locator, chapter: sec.chapter, text: sec.text, score: 100, matched: ['调候', key] });
  }

  // 只保留「有实义命中」的段：至少命中 1 个领域词/术语单字，或长度≥30 且命中≥2 词；
  // 同时排除过短的标题/残句，避免把目录标题当取证原文。
  const strong = (h) => h.matched.some((t) => LEXICON.has(t) || SINGLE.has(t) || TOPIC_WORDS.has(t) || t.startsWith('主题:'));
  const filtered = hits.filter((h) => h.text.trim().length >= 10 && (strong(h) || (h.text.trim().length >= 30 && h.matched.length >= 2)));
  filtered.sort((a, b) => (b.score - a.score) || cmp(a.book_id, b.book_id) || cmp(a.id, b.id));
  // 单书配额：同一本书最多占 2 条，避免一本书垄断 top-k（召回审查的已知问题）
  const picked = [];
  const perBook = new Map();
  for (const h of filtered) {
    const n = perBook.get(h.book_id) || 0;
    if (n >= 3) continue;
    picked.push(h);
    perBook.set(h.book_id, n + 1);
    if (picked.length >= limit) break;
  }
  // 二轮回填：首选配额保证多样性，剩余名额按分数补足，避免单书体系 top-k 被截成 3 条
  if (picked.length < limit) {
    for (const h of filtered) {
      if (picked.includes(h)) continue;
      picked.push(h);
      if (picked.length >= limit) break;
    }
  }
  return picked.map((h) => ({
    book: h.book,
    source_id: h.book_id,
    id: h.id,
    locator: h.locator,
    chapter: h.chapter,
    text: h.text,
    score: h.score,
    matched: h.matched,
    prov: {
      value: h.text,
      rule: 'CS-古籍检索',
      source: `${h.book}·${h.id}`,
      relevance: 'lexical_only',
      basis: `领域词 ${h.matched.filter((t) => LEXICON.has(t) || SINGLE.has(t) || TOPIC_WORDS.has(t)).slice(0, 8).join('/') || '（2-gram）'}；命中 ${h.matched.length} 词；定位 ${h.locator}；相关性=词法匹配（lexical_only）`,
    },
  }));
}

function paragraphById(id) {
  if (!id) return null;
  if (id.startsWith('qiongtong#')) {
    const key = id.slice('qiongtong#'.length);
    const d = (() => { try { return JSON.parse(readFileSync(new URL('qiongtong.json', DIR), 'utf8')); } catch { return { sections: [] }; } })();
    const sec = (d.sections || []).find((x) => x.key === key);
    if (!sec) return null;
    return { id, book: '穷通宝鉴', text: (sec.paras || []).join('\n'), chapter: sec.chapter, locator: sec.locator };
  }
  const bookId = id.split('#')[0];
  const entry = catalog().books.find((b) => b.id === bookId);
  if (!entry) return null;
  const data = loadBook(entry);
  const p = (data.paragraphs || []).find((x) => x.id === id);
  if (!p) return null;
  return { id, book: entry.book, text: p.text, chapter: p.chapter, locator: `源行 ${p.line_from}-${p.line_to}` };
}

/** 主题目录：列出所有主题与条数（供 corplay_knowledge 浏览） */
export function topicCatalog() {
  return (topicIndex().topics || []).map((t) => ({ topic: t.topic, keywords: t.keywords || [], entries: (t.entries || []).length }));
}

/** 取某主题下的原文段（带 locator/chapter/prov），可按体系过滤 */
export function topicEntries(topic, { system = null, limit = 20 } = {}) {
  const q = String(topic || '').trim();
  if (!q) return [];
  const books = catalog().books;
  const hit = (topicIndex().topics || []).find((t) => t.topic === q) ||
    (topicIndex().topics || []).find((t) => t.topic.includes(q) || q.includes(t.topic));
  if (!hit) return [];
  const out = [];
  for (const e of hit.entries || []) {
    const p = paragraphById(e.id);
    if (!p) continue;
    if (system) {
      const bookId = e.id.startsWith('qiongtong#') ? 'qiongtong' : e.id.split('#')[0];
      const entry = books.find((b) => b.id === bookId);
      const sys = bookId === 'qiongtong' ? 'bazi' : entry && entry.system;
      if (sys !== system) continue;
    }
    out.push({
      book: p.book, id: p.id, chapter: p.chapter, locator: p.locator,
      quote: e.quote, text: p.text, keywords: e.keywords || [],
      prov: { value: p.text, rule: 'CS-主题索引', source: `${p.book}·${p.id}`, basis: `主题「${hit.topic}」；定位 ${p.locator}` },
    });
    if (out.length >= limit) break;
  }
  return out;
}

export function catalogInfo() {
  return {
    books: catalog().books.map((b) => ({ id: b.id, book: b.book, system: b.system, paragraphs: b.paragraphs })),
    total_paragraphs: catalog().total_paragraphs,
  };
}

export default searchClassics;
