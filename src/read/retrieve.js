// src/read/retrieve.js —— 逐步检索：本命 + 每步大运 + 每个流年
//
// 设计参考（子平术数 / 徐子平）：
//   代码只做确定性的事（干支关系、旺弱、十神落位），古籍只提供**候选依据**，
//   最终判断交给人/模型。本模块负责「把候选摆到台面上，并如实记录缺口」。
//
// 三条硬要求：
//   ① 每一步（本命/大运/流年）都单独检索，不共用一份候选
//   ② 去重：同一条判据在一步内只出现一次
//   ③ **覆盖记录**：哪些方面查到了依据、哪些方面是空白 —— 空白必须显式暴露

import { readJson } from '../util/data.js';

const ZI_DANG = new Set(['比肩', '劫财', '正印', '偏印']);
// HB-08（第三轮）：原「十神→五行组」映射只为 factsOf 的 xi 服务，xi 删除后一并删除。

// 解读必须覆盖的方面（缺哪个要在 coverage 里标出来）
export const DOMAINS = ['性格', '父母', '兄弟', '感情', '子女', '事业', '财运', '健康'];
const DOMAIN_PAT = {
  性格: /個性|个性|為人|为人|心性|性格|脾氣|脾气|正派|心地|膽|胆/,
  父母: /父母|母緣|父緣|家貧|出身/,
  兄弟: /兄弟|姐妹|手足/,
  感情: /妻|夫|婚|合日主|妒合|爭合|争合|暗合|戀|恋|三角|桃花/,
  子女: /子女|兒|儿|添丁/,
  事业: /事業|事业|工作|功名|考試|考试/,
  财运: /財|财|錢|钱|富|貧|贫/,
  健康: /健康|病|疾|傷|伤|體弱|体弱|壽|寿/,
};

let _db = null;
function db() {
  if (_db) return _db;
  const raw = readJson('rules/09-朱鹊桥-解释判据.json');
  _db = Array.isArray(raw.records) ? raw.records : [];
  return _db;
}

/**
 * 命盘事实（供检索）。
 * HB-08（第三轮）：不再产出 `xi`（喜用折成五行组后无消费方）；「十神→五行组」映射随之删除。
 * 注意本函数**不产出 age**：年龄是「每一步」的属性，由 retrieveAll 逐 scope 注入
 * （本命 null / 大运起运年龄 / 流年年份−出生年），见 retrieveAll。
 */
export function factsOf(chart, strength) {
  const p = chart.pillars || [];
  if (p.length < 4) return null;
  const dayGan = p[2].gan;
  const tou = [], cang = [];
  for (const x of p) {
    if (x.ss && x.ss !== '元男' && x.ss !== '元女') tou.push(x.ss);
    for (const s of x.cgss || []) cang.push(s);
  }
  const cnt = {};
  for (const [g, list] of Object.entries({ 比劫:['比肩','劫财'], 印卩:['正印','偏印'],
    食伤:['食神','伤官'], 财才:['正财','偏财'], 官杀:['正官','七杀'] })) {
    cnt[g] = [...tou, ...cang].filter((x) => list.includes(x)).length;
    cnt[g + '_tou'] = tou.some((x) => list.includes(x));
  }
  const state = strength && strength.ok ? (String(strength.verdict).startsWith('身旺') ? '身旺' : '身弱') : null;
  return {
    dayGan, monthZhi: p[1].zhi, dayZhi: p[2].zhi,
    state, male: (chart.input && chart.input.sex) === 'male',
    geju: (chart.reading && chart.reading.geju && chart.reading.geju.name) || '',
    cnt, tou: [...new Set(tou)], cang: [...new Set(cang)],
    shensha: p.flatMap((x) => x.shensha || []),
  };
}

/** 一条判据是否适用于本盘（标签 + 结构 + 性别 + 行内状态） */
// 引擎（问真口径）实际会产出的格局名。不在此列的（特殊格局）不作硬过滤。
const CATCHABLE_GEJU = new Set(['正官', '七杀', '正财', '偏财', '正印', '偏印', '食神', '伤官', '建禄', '羊刃', '专旺', '从财', '从杀', '从儿']);

function applies(rec, f) {
  const tags = (rec.match && rec.match.tags) || [];
  if (tags.some((t) => t.startsWith('multibranch:') || t.startsWith('unsplittable:'))) return false;
  for (const t of tags) {
    const [g, v] = t.split(':');
    if (g === 'reference' || g === 'branch' || g === 'universal' || g === 'title-bound') continue;
    if (g === '旺弱') { if (!f.state || f.state !== v) return false; }
    else if (g === '日主') { if (f.dayGan !== v) return false; }
    else if (g === '月支') { if (f.monthZhi !== v) return false; }
    else if (['印','財','官殺','食傷','比劫'].includes(g)) {
      const key = { 印:'印卩', 財:'财才', 官殺:'官杀', 食傷:'食伤', 比劫:'比劫' }[g];
      const want = v.startsWith('有');
      if (want !== (f.cnt[key] > 0)) return false;
    } else if (g === '性别') {
      // 性别维度：男命/女命 条目不得串用（自审后新增）
      const want = v.includes('女') ? false : true;
      if (f.male !== want) return false;
    } else if (g === '格') {
      // 只有「引擎能算出来的格局名」才作为过滤条件；
      // 特殊格局（岁德扶杀、飞天禄马等）引擎不会产出该名字，若当作硬条件会让条目永不命中。
      if (CATCHABLE_GEJU.has(v)) { if (!String(f.geju).includes(v)) return false; }
      // 不可捕获的格局名：不过滤，交由模型结合包内上下文判断
    }
  }
  // 性别
  const title = rec.title || '';
  if (f.male && /女命/.test(title)) return false;
  if (!f.male && /^男命/.test(title)) return false;
  return true;
}

/**
 * 取一条判据里与本盘状态相符的句子（逐行过滤）。
 * 返回 `{ lines, total }`：
 *   lines = [{ n, text }]，n 是**该行在原始 logic 数组里的 1-based 下标**——
 *           引用要落到行（[ZQ-XXX-NN#3]），所以过滤后不能把行号丢掉。
 *   total = 过滤后**适用**的行数（未截断）。`total - lines.length` 就是 callers
 *           要披露的 hiddenLines（HB-06：被 lineCap 丢掉的行必须看得见）。
 *
 * HB-06（第三轮已修）：`lineCap` 默认 2、可由 opts.lineCap 配置；不再有隐形的
 *         `.slice(0, 2)`——每条候选带 `hiddenLines`，包里能知道「还有几行没展示」。
 * HB-07（第三轮已修）：`f.age` 由 retrieveAll 按 scope 注入（本命 null / 大运起运年龄 /
 *        流年年份−出生年），所以「小兒/小儿」行只在 age < 12 时保留，不再恒被丢弃。
 */
export function pickLines(rec, f, lineCap = 2) {
  const cap = Number.isInteger(lineCap) && lineCap >= 1 ? lineCap : 2;
  const arr = Array.isArray(rec.logic) ? rec.logic : String(rec.logic || '').split(/\n+/);
  const applicable = arr.map((x, i) => ({ n: i + 1, text: String(x).trim() }))
    .filter((o) => o.text).filter(({ text: L }) => {
    if (f.state === '身弱' && /若\s*身旺|身旺[，,则]/.test(L) && !/身弱/.test(L)) return false;
    if (f.state === '身旺' && /若\s*身弱|身弱[，,则]/.test(L) && !/身旺/.test(L)) return false;
    if (f.male && /女命/.test(L)) return false;
    if (!f.male && /妻|怕婦|怕妇/.test(L) && !/夫|女命/.test(L)) return false;
    // HB-07：age 是「这一步」的属性（retrieveAll 注入）；本命 age=null 时保持既有行为（小兒行被过滤）
    if (/小兒|小儿/.test(L) && !(f.age != null && f.age < 12)) return false;
    return true;
  });
  return { lines: applicable.slice(0, cap), total: applicable.length };
}

/** 十神 → 所在组 */
const GROUP_OF = { 比肩:'比劫', 劫财:'比劫', 正印:'印卩', 偏印:'印卩',
  食神:'食伤', 伤官:'食伤', 正财:'财才', 偏财:'财才', 正官:'官杀', 七杀:'官杀' };
const GROUP_WORDS = {
  比劫: /比肩|劫财|比星|劫星|劫比/,
  印卩: /正印|偏印|印卩|印星/,
  食伤: /食神|伤官|食傷|傷官/,
  财才: /正财|偏财|財才|正財|偏財/,
  官杀: /正官|七杀|官殺|七殺|官星/,
};

/**
 * 单步检索（本命 / 某步大运 / 某年）
 * 本命：按标签筛，按特异性取前 natalCap 条
 * 大运/流年：额外按「这一步的干支十神」打分，只留相关的
 */
function retrieveFor(f, extra, caps) {
  const natalCap = (caps && caps.natal) || 80;
  const stepCap = (caps && caps.step) || 25;
  // HB-06（第三轮）：每判据最多展示几行由调用方决定，默认 2（保持原输出习惯）
  const lineCap = (caps && Number.isInteger(caps.lineCap) && caps.lineCap >= 1) ? caps.lineCap : 2;
  const isStep = extra.kind === 'dayun' || extra.kind === 'liunian';
  // 这一步引动的十神组
  const stepGroups = new Set();
  for (const t of [extra.shiGan, extra.shiZhi]) {
    const g = GROUP_OF[t];
    if (g) stepGroups.add(g);
  }
  const scored = [];
  const used = new Set();
  for (const rec of db()) {
    if (!applies(rec, f)) continue;
    const pickedLines = pickLines(rec, f, lineCap);
    const lines = pickedLines.lines;
    if (!lines.length) continue;
    if (used.has(rec.key)) continue;
    used.add(rec.key);
    // HB-06：被 lineCap 丢掉的适用行数必须可披露（0 = 没丢）
    const hiddenLines = pickedLines.total - lines.length;
    const body = `${rec.title || ''} ${lines.map((x) => x.text).join(' ')}`;
    let score = 0;
    // 特异性：标签越多越具体
    score += Math.min((rec.match && rec.match.tags || []).length, 4);
    // 置信
    if (rec.confidence === 'page_verified') score += 2;
    // 步骤相关：这一步的十神组有被提到
    if (isStep) {
      for (const g of stepGroups) {
        if (GROUP_WORDS[g].test(rec.title || '')) score += 6;   // 标题直接讲这组
        else if (GROUP_WORDS[g].test(body)) score += 2;          // 正文提到
      }
      // HB-07（修透）：童限范围（0 < age < 12）里，「小兒/小儿」或标题「童限/幼年」
      // 类判据本身与这一步相关——加分必须**在** `score < 4` 淘汰之前，否则加了也没用。
      const childLimitHit = f.age != null && f.age < 12
        && (/小兒|小儿/.test(body) || /童限|幼年/.test(rec.title || ''));
      if (childLimitHit) score += 6;            // 与「标题直接讲这组十神」同级
      if (score < 4 && !childLimitHit) continue; // 与这步无关的，直接不要
    }
    scored.push({ rec, lines, hiddenLines, score });
  }
  scored.sort((a, b) => b.score - a.score);
  // 领域保底：每个方面先各取 3 条最相关的，再按分数补满
  const cap = isStep ? stepCap : natalCap;
  const picked = [];
  const pickedKeys = new Set();
  const take = (x) => { if (!pickedKeys.has(x.rec.key) && picked.length < cap) { picked.push(x); pickedKeys.add(x.rec.key); } };
  for (const dom of DOMAINS) {
    const pat = DOMAIN_PAT[dom];
    let n = 0;
    for (const x of scored) {
      if (n >= 3) break;
      if (pat.test(`${x.rec.title || ''} ${x.lines.map((l) => l.text).join(' ')}`)) { take(x); n++; }
    }
  }
  for (const x of scored) { if (picked.length >= cap) break; take(x); }
  const out = picked.map(({ rec, lines, hiddenLines }) => ({
    key: rec.key, title: rec.title, topic: rec.topic, book: rec.book,
    book_page: rec.book_page, pdf_page: rec.pdf_page,
    anchor: rec.anchor || null,
    quote: rec.quote || '',
    says: lines.map((x) => x.text),
    saysIdx: lines.map((x) => x.n),   // 与 says 一一对应：原始 logic 行号
    hiddenLines,                      // HB-06：适用但被 lineCap 截掉、未展示的行数
    confidence: rec.confidence,
  }));
  // ── 覆盖记录：基于**完整匹配集**（scored），不受截断影响 ──────────
  // 这是关键修正：之前用截断后的 out 计算，导致「缺口：无」可能是假的。
  //
  // R2 HB-09 / HB-10 修复后的字段口径（render-brief.js 的覆盖段应据此渲染）：
  //   covered / missing  八个方面里有依据 / 一条都没有
  //   thin               「单薄」= 有依据但不足 thinThreshold 条（默认 3；旧口径是 n===1）
  //   thinThreshold      本次实际采用的单薄阈值（便于文案跟着数据走）
  //   classified         至少命中一个方面的**记录**数（同一条记录只算一次）
  //   unclassified       matched − classified：命中了、却不属于任何人生方面的判据条数
  //   domainHits         covered 各 n 之和。一条记录可能同时命中多个方面，所以
  //                      domainHits ≥ classified，且可能**大于 matched**
  //                      （样例盘 A 的 31-41岁 步：matched 64、domainHits 94）。
  //                      正因如此，「未归类」不能按 matched − Σn 写（那会算出负数），
  //                      必须按「记录」去重后统计。
  const thinThreshold = (caps && Number.isInteger(caps.thinThreshold) && caps.thinThreshold > 0)
    ? caps.thinThreshold : 3;
  const matchedAll = scored.map((x) => `${x.rec.title || ''} ${x.lines.map((l) => l.text).join(' ')}`);
  const counts = Object.fromEntries(DOMAINS.map((d) => [d, 0]));
  let classified = 0;
  for (const t of matchedAll) {
    let hit = false;
    for (const dom of DOMAINS) {
      if (DOMAIN_PAT[dom].test(t)) { counts[dom]++; hit = true; }
    }
    if (hit) classified++;
  }
  const covered = [], missing = [], thin = [];
  for (const dom of DOMAINS) {
    const n = counts[dom];
    if (n > 0) covered.push({ domain: dom, n });
    else missing.push(dom);
    // HB-10：有依据但不足阈值就标「单薄」；一条都没有的进 missing，不重复进 thin
    if (n > 0 && n < thinThreshold) thin.push(dom);
  }
  const domainHits = covered.reduce((s, x) => s + x.n, 0);
  return {
    step: extra,
    candidates: out,
    truncated: scored.length > out.length,   // 是否发生截断
    matched: scored.length,                  // 完整匹配数
    selected: out.length,                    // 实际入选数
    allKeys: scored.map((x) => ({
      key: x.rec.key,
      title: x.rec.title,
      sel: pickedKeys.has(x.rec.key),   // HB-29：true = 进了入选 80/25；false = 命中但未入选
    })),  // 全量索引
    coverage: {
      covered, missing, thin,
      thinThreshold,
      classified,
      unclassified: scored.length - classified,   // HB-09：未归入任何方面的条数
      domainHits,                                  // = covered 各 n 之和（可 > matched，见上）
    },
  };
}

/**
 * 大运起运年龄。
 * `fortune.dayun` 目前只有 `range`（如 "1-11岁"）与 `startYear`，没有 `startAge`；
 * 这里按优先级取：d.startAge（上游将来若补）→ 解析 range → chart.yun.dayun[i].startAge。
 */
function dayunStartAge(d, chart, i) {
  if (d && Number.isFinite(d.startAge)) return d.startAge;
  const m = /^\s*(\d+)\s*[-–~]\s*\d+\s*岁/.exec(String((d && d.range) || ''));
  if (m) return Number(m[1]);
  const y = chart && chart.yun && Array.isArray(chart.yun.dayun) ? chart.yun.dayun[i] : null;
  return y && Number.isFinite(y.startAge) ? y.startAge : null;
}

/**
 * 生成完整检索结果：本命 + 每步大运 + 每年。
 * @param {object} chart  cast() 产物
 * @param {object} strength
 * @param {object} fortune fortuneList() 结果
 * @param {object} opts { natalCap, stepCap, lineCap, thinThreshold }
 *
 * HB-07：`factsOf()` 不产出 age（年龄是「每一步」的属性）。本函数逐 scope 注入：
 *   本命 age = null（童限规则不作用于「本命」这一层）；
 *   大运 age = 该步起运年龄（dayunStartAge）；
 *   流年 age = 流年年份 − 出生年（chart.resolved.civil.y，缺则 null）。
 *   age 同时写进 `step`（scope 对象），供包内与文档核对。
 *
 * HB-07 童限加分：scope.age < 12 时，标题/正文命中「小兒/小儿」或标题含「童限/幼年」
 *   的判据 +6，并跳过 `score < 4` 淘汰（与「标题直接讲这组十神」同级），让童限判据
 *   真正进入候选；age 为 null 或 ≥12 时不加也不跳，非童限范围的 matched/入选保持不变。
 *
 * HB-08：这里只列实现真正读取的 opts。`liunianFrom / liunianCount` 从未被读取
 *   （流年区间来自 fortune.liunian），不再在 JSDoc 里假装支持；口径以文档为准。
 */
export function retrieveAll(chart, strength, fortune, opts = {}) {
  const f = factsOf(chart, strength);
  if (!f) return { ok: false, reason: '缺四柱或旺弱' };

  const caps = {
    natal: (opts && opts.natalCap) || 80,
    step: (opts && opts.stepCap) || 25,
    lineCap: (opts && Number.isInteger(opts.lineCap) && opts.lineCap >= 1) ? opts.lineCap : 2,
    thinThreshold: (opts && opts.thinThreshold) || 3,
  };
  const birthY = chart && chart.resolved && chart.resolved.civil
    && Number.isInteger(chart.resolved.civil.y) ? chart.resolved.civil.y : null;

  // 本命：age = null（保持「童限判据不进本命」的既有口径）
  const natal = retrieveFor(f, { kind: 'natal', age: null }, caps);

  const dayun = [];
  if (fortune && fortune.ok) {
    fortune.dayun.forEach((d, i) => {
      const age = dayunStartAge(d, chart, i);
      const fx = { ...f, dayunGz: d.gz, dayunLevel: d.level, age };
      dayun.push(retrieveFor(fx, { kind: 'dayun', range: d.range, gz: d.gz, level: d.level, age,
        shiGan: d.干十神, shiZhi: d.支十神 }, caps));
    });
  }

  const liunian = [];
  if (fortune && fortune.ok) {
    for (const l of fortune.liunian) {
      const age = (birthY != null && Number.isFinite(l.year)) ? l.year - birthY : null;
      const fx = { ...f, liunianYear: l.year, age };
      liunian.push(retrieveFor(fx, { kind: 'liunian', year: l.year, gz: l.gz, level: l.level, age,
        shiGan: l.干十神, shiZhi: l.支十神 }, caps));
    }
  }

  // 汇总缺口：哪些方面在本命就没依据
  const gap = natal.coverage.missing;
  return { ok: true, facts: f, natal, dayun, liunian, gap };
}

export default retrieveAll;
