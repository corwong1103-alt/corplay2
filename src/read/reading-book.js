// src/read/reading-book.js —— 书本断语分组呈现
//
// 目的：把 explain-zq 检索到的**书本判据**按生活领域分组，直接呈现在报告里。
// 与 analysis.js / life.js 的分工：
//   reading-book.js  说「书上怎么讲」（有出处、可回溯，展示时不带页码）
//   analysis.js      补充「书上没讲到、但结构上能推的」
//   life.js          补充「神煞与生活化说法」
//
// 铁律：只做分组与转写，不改原意；同一条不重复出现；按领域内相关度排序。

const DOMAINS = [
  { key: '性格', pats: [/個性|个性|為人|为人|心性|性格|脾氣|脾气|正派|心地/] },
  { key: '父母', pats: [/父母|六親.*父母|母緣|父緣|家貧|出身/] },
  { key: '兄弟', pats: [/兄弟|姐妹|手足|比劫.*六親|六親.*比劫/] },
  { key: '感情婚姻', pats: [/妻|夫|婚|合日主|妒合|爭合|争合|暗合|戀|恋|三角|姘居|色狼|桃花/] },
  { key: '子女', pats: [/子女|兒|儿|添丁/] },
  { key: '事业', pats: [/事業|事业|工作|官|功名|考試|考试/] },
  { key: '财运', pats: [/財|财|錢|钱|富|貧|贫/] },
  { key: '健康', pats: [/健康|病|疾|傷|伤|體弱|体弱|壽|寿/] },
];

/** 判断一条断语是否真的适用于本盘（防止「标签命中但结构不符」的假阳性） */
function structurallyApplies(rec, ctx) {
  const t = `${rec.title || ''} ${rec.text || ''}`;
  // 小儿命条目：只对 12 岁以下使用
  if (/小兒|小儿/.test(rec.title || '') && !(ctx.age != null && ctx.age < 12)) return false;
  // ① 性别：女命条目不进男盘，男命条目不进女盘
  if (!ctx.male && /女命|婦|妇/.test(rec.title || '')) return true;      // 女命条目 → 女盘可用
  if (ctx.male && /女命/.test(rec.title || '')) return false;
  if (!ctx.male && /^男命|男命專論/.test(rec.title || '')) return false;
  // ② 兩頭殺：需官殺同時緊貼日主兩端
  if (/兩頭殺|两头杀/.test(t) && !ctx.liangtouSha) return false;
  // ③ 官印相生：需官星生印星供日主
  if (/官印相生/.test(t) && !ctx.guanYinXiangSheng) return false;
  // ④ 從格 / 專旺：需確為該格
  if (/從格|从格|專旺|专旺/.test(rec.title || '') && !/從|专旺|專旺/.test(ctx.geju || '')) return false;
  // ⑤ 建祿 / 羊刃：需格名含有
  if (/建祿|建禄/.test(rec.title || '') && !/建祿|建禄/.test(ctx.geju || '')) return false;
  if (/羊刃/.test(rec.title || '') && !/羊刃/.test(ctx.geju || '')) return false;
  // ⑥ 財重 / 財輕：需与盘面一致
  if (/命局財重|財星太重/.test(rec.title || '') && !ctx.caiZhong) return false;
  if (/命局財輕|財輕/.test(rec.title || '') && !ctx.caiQing) return false;
  return true;
}

/** 逐行过滤：只保留与本盘状态相符的句子 */
function keepLine(line, ctx) {
  const L = String(line);
  if (!L.trim()) return false;
  // 旺弱互斥
  if (ctx.state === '身弱' && /若\s*身旺|身旺[，,则]/.test(L) && !/身弱/.test(L)) return false;
  if (ctx.state === '身旺' && /若\s*身弱|身弱[，,则]/.test(L) && !/身旺/.test(L)) return false;
  // 性别
  if (ctx.male && /女命/.test(L)) return false;
  if (!ctx.male && /男命/.test(L)) return false;
  // 女命盘里不谈「妻」（那是男命视角）；谈夫/丈夫的保留
  if (!ctx.male && /妻|怕婦|怕妇/.test(L) && !/夫|女命/.test(L)) return false;
  // 小儿（除非年龄很小）
  if (/小兒|小儿/.test(L) && !(ctx.age != null && ctx.age < 12)) return false;
  // 结构条件
  if (/兩頭殺|两头杀/.test(L) && !ctx.liangtouSha) return false;
  if (/官印相生/.test(L) && !ctx.guanYinXiangSheng) return false;
  return true;
}

/** 把一条判据的正文转成可读句子（explain-zq 的 items 用 text 字段） */
function toText(rec, ctx = {}) {
  const raw = rec.text != null ? rec.text : (rec.logic || []);
  const arr = Array.isArray(raw) ? raw : String(raw).split(/\n+/);
  const lines = arr
    .map((x) => String(x).trim()).filter(Boolean)
    .filter((x) => keepLine(x, ctx));
  if (!lines.length) return '';
  return lines.slice(0, 2)
    .map((x) => x
      .replace(/^if\s+/i, '若 ')
      .replace(/\s+and\s+/g, '且')
      .replace(/\s+then\s+/g, '→')
      .replace(/\s*→\s*/g, '，则 ')
      .replace(/\s*=\s*/g, '：')
      .replace(/\*\*/g, '')
      .replace(/，则\s*则\s*/g, '，则 ')
      .trim())
    .join('　')
    .replace(/\s+/g, ' ')
    .slice(0, 260);
}

/**
 * 按生活领域分组书本断语。
 * @param {Array} items explain-zq 的完整 items（不要截断）
 * @param {number} perDomain 每领域最多几条
 */
export function groupByDomain(items, perDomain = 5, ctx = {}) {
  const all = Array.isArray(items) ? items : [];
  const used = new Set();
  const out = [];
  for (const d of DOMAINS) {
    const picked = [];
    for (const it of all) {
      if (used.has(it.key)) continue;
      const hay = `${it.title || ''} ${(it.exceptions || []).join(' ')}`;
      if (!d.pats.some((p) => p.test(hay))) continue;
      if (!structurallyApplies(it, ctx)) continue;
      const txt = toText(it, ctx);
      if (!txt) continue;
      // 只收「有断语价值」的：含因果或判断，不是纯定义
      picked.push({ key: it.key, title: it.title, text: txt, confidence: it.confidence,
                    specificity: it.specificity, book: it.book, book_page: it.book_page });
      used.add(it.key);
      if (picked.length >= perDomain) break;
    }
    if (picked.length) out.push({ title: d.key, items: picked });
  }
  return out;
}

/**
 * 生成「书上怎么说」的完整分组。
 * @param {object} zqExplain explainZQ() 的完整结果（需未被 limit 截断）
 */
export function bookReading(zqExplain, perDomain = 5, ctx = {}) {
  if (!zqExplain || !zqExplain.ok) return null;
  const domains = groupByDomain(zqExplain.allItems || zqExplain.items, perDomain, ctx);
  return { domains };
}

export default bookReading;
