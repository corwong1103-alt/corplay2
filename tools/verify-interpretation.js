#!/usr/bin/env node
// tools/verify-interpretation.js —— 解读成品验收
//
// 把「用户的要求」变成机器能判的检查。跑不过就不许交付。
//
// 用法：
//   node tools/verify-interpretation.js out/reading/*.md
//   node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs
//
// 七项检查：
//   ① 禁词    —— 成品里不许出现内部术语。**查全文**，`【本报告依据】` 之后也查；
//                唯一的豁免是依据段里逐条列出的「判据引文行」（`- KEY#n <标题>…`）：
//                那是 data/rules 里判据标题的逐字转录（身旺/印卩/官殺…），不是成品作者写的字。
//                豁免只按「行首是判据 key」识别，依据段里的其它文字照样查。
//                拆词绕过（`格 局`、`格​局` 零宽、全角空格）按「去空白+去零宽+NFKC」归一后再比一次。
//                禁词表来自 src/out/banned.js（与解读包同源，D-01/D-03）。
//   ② 溯源    —— 成品列出的判据 key 必须真实存在于**这个人的**解读包里。
//                包按成品里的「四柱 + 性别」精确匹配文件名（`四柱_性别_brief.md`，HB-18）；
//                匹配不上即 FAIL，不按「key 命中数最多」猜包。
//                key 按「从包里抽出的 key 集合」逐字比（不再用 includes，防前缀蒙混），
//                大小写/全角先归一（HB-27：**未给 --briefs 也一律 FAIL**，没有包就是无法核验）。
//   ③ 雷同    —— 两份不同命盘的成品，整句重复率须 < 10%。
//                句先做「去空白/去零宽/去标点」归一（加个空格不算不雷同）；
//                以输入路径为身份；两份同名文件直接 FAIL（不能拿自己跟自己比，HB-21）；
//                一侧没有可比句子（空文档）也判 FAIL，不报「0% 不雷同」。
//   ④ 自证    —— 必须含**真实**四柱（年、月、日、时四个干支，不是单个「天干+地支」）、
//                真相别标记（`性别：男/女` 或 `男命/女命`，出现「子女」不算）、
//                真实出生日期（`出生/公历` 同行的年月日，只写「公历」两字不算）。
//                只看自证区：依据段与 HTML 注释里的字不算（注释读者看不见）。
//   ⑤ 点名    —— 解读板块不少于 12 个，且每个命中 SECTIONS 的板块必须点到具体对象
//                （爸妈兄弟伴侣孩子钱工作身体朋友）。板块数不足 12、12 个板块里
//                没有一个命中 SECTIONS（等于一个都没检查）、或存在空板块（只有标题），
//                都判 FAIL（HB-19）。
//   ⑥ 逐句    —— 每个实质句必须挂 key 或标 [推断]，无归属率 ≤ 10%；**0 句即 FAIL**（HB-20）。
//                句末标点认全角/半角/变体（。！？｡．﹒!?），markdown 标题行不算实质句。
//   ⑦ 行级    —— 每条引用必须带行号、行号在判据 logic 范围内、
//                且该行原文与引用所在句子的汉字 2-gram 重叠 ≥ 25%；
//                「引用不成立」占比 > 10% 判失败。
//                **前置条件：引用数必须 > 0**——零引用直接 FAIL（旧文件头漏写了这条，D-03）。
//                `#` 后写成 `#２`（全角）/`#abc` 也算一条引用去核，不再静默漏检。
//
// 退出码：0 全过；1 有失败
//
// 不在本文件范围：门禁第 3 组「空目录跳过」（HB-24）在 tools/ci.sh，由 Lead 改。

import fs, { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lineCoverage } from '../src/util/hanzi.js';
import { BANNED } from '../src/out/banned.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DEFAULT_RULES = path.join(ROOT, 'data', 'rules', '09-朱鹊桥-解释判据.json');

// 禁词表不再本地维护：src/out/banned.js 是唯一真源（包内清单与验收端同源，85 条）。
// 仍导出，便于 spec 003 S3-22 之类的「两边同源」断言直接 import。
export { BANNED };

// 拆词绕过：`格 局`（空格/全角空格）、`格<零宽/格式字符>局`、`格` 换行 `局` 都要按同一个词算。
// 只对纯中文词做「去空白/去格式字符/NFKC 归一」比对；含 ASCII 空格的词（'if '、'then '）
// 保持原样，否则 'if' 会误伤英文单词。
const FLAT_BANNED = BANNED.filter((w) => /^[\u4e00-\u9fff]+$/.test(w));
// Cf = Unicode「格式字符」：零宽 200B-200F、LRM/RLM、180E、2060-2064、FEFF 全在内（不逐个列）
const FORMAT_RE = /\p{Cf}/gu;
const SPACE_RE = /[\s\u00a0\u3000]/g;

/** 归一化后比对用（NFKC 处理全角/兼容字形，去格式字符与空白） */
function flatten(s) {
  return String(s || '').normalize('NFKC').replace(FORMAT_RE, '').replace(SPACE_RE, '');
}

// ── ⑤ 具体对象 ─────────────────────────────────────────────────────
// 只收「不容易被无关词蹭到」的对象词：单字 子/女/婚/病 全删——
// 否则「日子/子女宫/婚姻宫/毛病」这类字面就会把任意板块算成「点到对象」。
const OBJECTS = ['爸', '妈', '娘', '父', '母', '兄弟', '姐', '妹', '哥', '弟',
  '伴侣', '对象', '老公', '老婆', '丈夫', '妻子', '婚姻', '结婚', '成婚',
  '孩子', '子女', '女儿', '儿子', '孩',
  '钱', '財', '财', '收入', '工资', '工作', '事业', '职业', '身体', '健康',
  '疾病', '生病', '病痛', '肝', '脾', '肺', '肾', '胃', '五脏', '六腑',
  '朋友', '同辈', '同事'];

// 解读板块（这些板块内部必须点到对象）
const SECTIONS = ['性格', '父母', '兄弟', '感情', '子女', '事业', '财运', '健康',
  '大运走势', '近年', '给你的建议'];

// 一份合格成品的板块下限（真实成品 12 个正文板块）。低于此数 = 无法判「都点名了」。
const MIN_SECTIONS = 12;

// ── ④/② 用：四柱、性别、出生日期的「真」判定 ─────────────────────
// 四柱 = 年、月、日、时四个干支。必须是**连着四组**「天干+地支」，
// 单个「甲子」只说明「文里有天干地支」，不算四柱（HB-22）。
// 写法容忍：`乙亥 甲申 壬寅 壬寅` / `癸酉-乙丑-丙寅-丁卯` / `癸酉年乙丑月庚申日戊寅时`。
const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const PILLAR_PAIR = `[${STEMS}][${BRANCHES}]`;
const PILLAR_GAP = `[\\s　·、,，\\-/|]{0,3}(?:年|月|日|时|時)?[\\s　·、,，\\-/|]{0,3}`;
const PILLARS_SRC = `${PILLAR_PAIR}(?:${PILLAR_GAP}${PILLAR_PAIR}){3}`;
// 出生日期：真实的年月日（1995 年 9 月 8 日 / 1993-05-12 / 1993.5.12）。
const DATE_RE = /(?:19|20)\d{2}\s*[-/.年]\s*\d{1,2}\s*[-/.月]\s*\d{1,2}\s*日?/;
// 日期必须和「出生/公历/生日/生于」同行，才算这张盘的出生日期（不是流年里的随便一个日期）。
const BIRTH_CONTEXT_RE = /出生|公历|公曆|生日|生于|生於/;
// 包文件名：`<年月日时四柱 8 个干支>_<男|女>_<brief|compact>.md`（见 out/briefs/*.md）
const BRIEF_FILE_RE = /^([甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]{8})_([男女])_(brief|compact)\.md$/;

const BASIS_HEAD = '【本报告依据】';
// 依据段里的「判据引文行」：行首（可带列表符号）就是判据 key。
// 判据 key 的「宽」形式：大小写、全角先归一化再查，避免写成 zq-… / ＺＱ-… 就被静默漏检。
const KEY_TOKEN_RE = /(?:ZQ|JP)-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/gi;

function readFile(f) { return fs.readFileSync(f, 'utf8'); }

/** 四柱归一成 8 个干支字（只留天干地支，去掉空格/分隔符/年月日时标签） */
function normalizePillars(s) {
  return [...String(s || '').normalize('NFKC')]
    .filter((ch) => STEMS.includes(ch) || BRANCHES.includes(ch)).join('');
}
function formatPillars(s) { return normalizePillars(s).replace(/(.{2})/g, '$1 ').trim(); }

/** 取文里所有「四柱」串（四个连续干支），返回归一后的 8 字串 */
function extractPillars(text) {
  const re = new RegExp(PILLARS_SRC, 'g');
  return (text.match(re) || []).map(normalizePillars);
}

/** 自证区 = 依据段之前的正文。HTML 注释读者看不见，不能拿来「自证」，先剔掉。 */
function selfProofText(text) {
  return bodyOf(text).replace(/<!--[\s\S]*?-->/g, ' ');
}

/** 性别标记只认自证区（前 12 行），避免正文里的「这类女命」被当成这张盘的性别。
 *  `性 别：女` 这类拆字写法同样认（去掉空白后再匹配）。 */
function sexMarker(text) {
  const head = text.split('\n').slice(0, 12).map((line) => line.replace(FORMAT_RE, '').replace(SPACE_RE, ''));
  for (const line of head) {
    const m = line.match(/性别\*{0,2}[:：]\*{0,2}([男女])/);
    if (m) return m[1];
  }
  for (const line of head) {
    const m = line.match(/(?<!子)([男女])命/);
    if (m) return m[1];
  }
  return null;
}

/** 成品自称的身份：四柱 + 性别（只看自证区，依据段不算） */
function chartIdentity(text) {
  const body = selfProofText(text);
  return { pillars: extractPillars(body)[0] || null, sex: sexMarker(body) };
}

/** 按行切句（中文句子） */
function sentences(text) {
  return text
    .split(/[\n。！？；]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8);
}

/** 判据 key 归一化提取：全角→半角、大小写统一，按包内写法去重 */
function extractKeys(text) {
  const norm = String(text || '').normalize('NFKC');
  const out = [];
  const seen = new Set();
  for (const raw of norm.match(KEY_TOKEN_RE) || []) {
    const canon = raw.toUpperCase();
    if (seen.has(canon)) continue;
    seen.add(canon);
    out.push(canon);
  }
  return out;
}

// ── 检查实现 ────────────────────────────────────────────────────────
/** 正文 = 【本报告依据】之前的部分（依据段是内部审计，不算成品正文） */
function bodyOf(text) {
  const i = text.indexOf(BASIS_HEAD);
  return i >= 0 ? text.slice(0, i) : text;
}

// ① 查全文（HB-23）：依据段也查，不再在第一个【本报告依据】处截断。
//
// 依据段的「判据引文行」为什么不能整行豁免（H2）：引文行 = `- KEY#n 判据标题 书名 P页`，
// 标题确实是从 data/rules 逐字转录、本身含身旺/印卩/官殺…，但整行 return 会把
// 「`- KEY#n 标题 …格局和调候，还有官杀`」这种**追加**在行尾的术语一起放过。
// 现在改为「只豁免引文本身」：对每个命中词，查它是否出现在被引记录（key 对应的
// title / book / 该行 logic / 页码）里，是则豁免、否则算命中。
//
// 拆词绕过（H2）：`格 局`、`格<LRM/零宽 等格式字符>局`、`格` 换行 `局`——
// 一律用「整篇文本去空白 + 去 \p{Cf} + NFKC」的归一形查，再用索引映射回原行号。
function checkBanned(text, rules) {
  const lines = text.split('\n');
  let basisLine = -1;
  const at = text.indexOf(BASIS_HEAD);
  if (at >= 0) basisLine = text.slice(0, at).split('\n').length - 1;
  const inBasis = (lineIdx) => basisLine >= 0 && lineIdx >= basisLine;
  const citeAllow = (line) => citationAllowance(line, rules);   // null = 不是引文行
  const hits = [];
  const seen = new Set();
  let exempt = 0;
  const add = (word, how, lineIdx, sample) => {
    const k = `${lineIdx}:${word}`;
    if (seen.has(k)) return;
    seen.add(k);
    hits.push({ word, how, line: lineIdx + 1, sample: String(sample || '').trim().slice(0, 60), inBasis: inBasis(lineIdx) });
  };
  const exemptKey = new Set();
  const addExempt = (word, lineIdx) => { exemptKey.add(`${lineIdx}:${word}`); };

  // 第一遍：逐行原样扫（ASCII 词如 'if '、'then ' 用这一遍；中文词也被这一遍抓同行的）
  lines.forEach((line, i) => {
    const allow = inBasis(i) ? citeAllow(line) : null;
    for (const w of BANNED) {
      if (!line.includes(w)) continue;
      if (allow && allow.includes(w)) { addExempt(w, i); continue; }
      add(w, '原样', i, line);
    }
  });

  // 第二遍：整篇归一形扫（拆词 / 零宽 / 换行），命中映射回原行
  const { flat, lineOf } = flatWithLineMap(text);
  for (const w of FLAT_BANNED) {
    let from = 0;
    for (;;) {
      const idx = flat.indexOf(w, from);
      if (idx < 0) break;
      from = idx + 1;
      const startLine = lineOf[idx];
      const endLine = lineOf[idx + w.length - 1];
      if (seen.has(`${startLine}:${w}`)) continue;
      // 命中完整落在同一行、且该行是依据段引文行 → 只豁免引文本身
      if (startLine === endLine && inBasis(startLine)) {
        const allow = citeAllow(lines[startLine]);
        if (allow && allow.includes(w)) { addExempt(w, startLine); continue; }
      }
      add(w, startLine === endLine ? '拆词/零宽' : '跨行拆词', startLine, lines[startLine]);
    }
  }
  return { pass: hits.length === 0, hits, exempt: exemptKey.size, basisLine: basisLine + 1 };
}

/**
 * 依据段引文行的「可豁免文字」：该 key 对应记录的标题 / 书名 / 页码 / 被引那一行 logic。
 * 返回 null 表示这一行不是引文行；返回空串表示是引文行但查不到记录（此时不豁免任何词）。
 */
function citationAllowance(line, rules) {
  const m = String(line).match(/^\s*[-*]?\s*((?:ZQ|JP)-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)(?:#(\d+))?/i);
  if (!m) return null;
  const key = m[1].toUpperCase();
  const parts = [m[1]];
  const rec = rules ? rules.get(key) : null;
  if (rec) {
    if (rec.title) parts.push(String(rec.title));
    if (rec.book) parts.push(String(rec.book));
    if (rec.book_page != null) parts.push(`P${rec.book_page}`);
    const logic = Array.isArray(rec.logic) ? rec.logic : [];
    const n = m[2] ? Number(m[2]) : null;
    if (n != null && logic[n - 1] != null) parts.push(String(logic[n - 1]));
  }
  return flatten(parts.join(''));
}

/** 整篇归一形 + 每个字符对应的原行号（0-based）；换行/空白/格式字符不进入结果 */
function flatWithLineMap(text) {
  const chars = [];
  const lineOf = [];
  let line = 0;
  for (const ch of String(text)) {
    if (ch === '\n') { line++; continue; }
    if (/[\s\u00a0\u3000]/.test(ch)) continue;
    if (/\p{Cf}/u.test(ch)) continue;
    for (const c of ch.normalize('NFKC')) { chars.push(c); lineOf.push(line); }
  }
  return { flat: chars.join(''), lineOf };
}

// ④ 自证（HB-22 / D-04）：三条都必须是真实信息，不是「蹭」到的字样。
// 只看自证区（依据段 + 不可见 HTML 注释都不算）：注释里的四柱读者看不见，不能用来自证。
function checkSelfProof(text) {
  const body = selfProofText(text);
  const pillars = extractPillars(body)[0] || null;
  const sex = sexMarker(body);
  const dateLine = body.split('\n').find((l) => BIRTH_CONTEXT_RE.test(l) && DATE_RE.test(l)) || null;
  const miss = [];
  if (!pillars) miss.push('四柱（年、月、日、时四个干支，如「乙亥 甲申 壬寅 壬寅」）');
  if (!sex) miss.push('性别（须 `性别：男/女` 或 `男命/女命`；只有「子女」不算）');
  if (!dateLine) miss.push('出生日期（须「出生/公历」同行的真实年月日；只有「公历」两字不算）');
  return { pass: miss.length === 0, missing: miss, pillars, sex, dateLine };
}

function checkObjects(text) {
  text = bodyOf(text);
  // 找到各板块内容
  const blocks = [];
  const re = /【([^】]+)】/g;
  let m;
  const marks = [];
  while ((m = re.exec(text))) marks.push({ title: m[1].trim(), start: m.index });
  for (let i = 0; i < marks.length; i++) {
    const end = i + 1 < marks.length ? marks[i + 1].start : text.length;
    // body 去掉标题本身，否则「父母」「子女」这类标题会误判为已点名对象
    const raw = text.slice(marks[i].start, end);
    const body = raw.replace(/【[^】]+】/, '');
    blocks.push({ title: marks[i].title, body });
  }
  const bad = [];
  const empty = [];   // 只有标题、没有正文的空板块（无论标题是什么）
  const matched = new Set();   // 命中的对象词（打印出来便于核对，别再靠单字蒙混）
  let checked = 0;   // 真正被检查点名的板块数（标题命中 SECTIONS 的那些）
  for (const b of blocks) {
    // 「正文」= 去掉 markdown 记号与引用后还剩不剩字；`---`、`[KEY#1]` 不算正文
    const prose = b.body.replace(/\[[^\]]*\]/g, '').replace(/[\s#*>\-—…|·]/g, '');
    if (!prose) empty.push(b.title || '（空标题）');
    const key = SECTIONS.find((s) => b.title.includes(s));
    if (!key) continue;
    checked++;
    const found = OBJECTS.filter((o) => b.body.includes(o));
    if (!found.length) bad.push(b.title);
    else found.forEach((o) => matched.add(o));
  }
  // 板块数不足 12：不能因为「循环没进来」就判 PASS（HB-19）。
  // 12 个板块但一个都没命中 SECTIONS 同样是真空通过（checked=0），一并判失败。
  const enough = blocks.length >= MIN_SECTIONS;
  return { pass: enough && checked > 0 && bad.length === 0 && empty.length === 0,
           sections: blocks.length, checked, noObject: bad, empty, enough, min: MIN_SECTIONS,
           objects: [...matched] };
}

function checkTrace(text, briefText) {
  // 从【本报告依据】取出判据 key
  const m = text.match(/【本报告依据】([\s\S]*)$/);
  if (!m) return { pass: false, reason: '缺少【本报告依据】章节', used: 0, missing: [] };
  const body = m[1];
  const keys = extractKeys(body);
  if (!keys.length) return { pass: false, reason: '【本报告依据】未列出任何判据 key', used: 0, missing: [] };
  // key 必须**逐字**出现在包里：旧实现用 briefText.includes(k)，`ZQ-X-1` 会被
  // 包里更长的 `ZQ-X-10` 蒙混过关；这里改成「从包里抽出 key 集合，再按集合比」。
  const briefKeys = briefText ? new Set(extractKeys(briefText)) : null;
  const missing = briefKeys ? keys.filter((k) => !briefKeys.has(k)) : [];
  return { pass: missing.length === 0, used: keys.length, missing };
}

// ── ⑥ 逐句溯源 ─────────────────────────────────────────────────────
// 每句实质性结论必须挂 key（旧式 [ZQ-XXX-NN] 或行级 [ZQ-XXX-NN#n]）或显式标注 [推断]。
// 阈值：无归属句占比 > 10% 判失败；**0 句也判失败**（HB-20，空文档不能真空通过）。
function checkPerSentence(text) {
  // 注释里的字读者看不见：⑥ 先剥掉（与 ④ 一致；① 仍扫全文，注释里的禁词照样算）。
  // NFKC：全角 ＃／数字／字母先归一，避免 `[KEY＃2]` 这种「挂了 key 却认不出」。
  const body = bodyOf(text).replace(/<!--[\s\S]*?-->|<!--[\s\S]*$/g, ' ').normalize('NFKC');
  const lines = body.split('\n');
  // 元信息豁免只限「第一个板块之前」的头部：正文里以「出生/读法」开头的结论句照查
  const firstMark = body.search(/【[^】]+】/);
  const firstMarkLine = firstMark >= 0 ? body.slice(0, firstMark).split('\n').length - 1 : Infinity;
  const sents = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (/^\s*-{3,}\s*$/.test(line)) continue;            // 分隔线
    if (isMetaLine(line, i, firstMarkLine)) continue;    // 头部：四柱/性别/出生/口径/报告标题
    let clean = line.trim();
    // markdown 标题：纯短标题跳过；长标题 / 带句读的标题要参与（结论不许藏在 ### 里）
    if (/^#{1,6}\s/.test(clean)) {
      const t = clean.replace(/^#{1,6}\s+/, '').replace(/\s*#*\s*$/, '').trim();
      const pure = /^【[^】]+】$/.test(t) || (!/[。！？；：，、]/.test(t) && t.length < 16);
      if (t.length < 12 || pure) continue;
      clean = t;
    }
    clean = clean.replace(/^\s*[-*>]+\s*/, '').trim();
    if (!clean) continue;
    // 纯小标题行跳过（加粗小标题整行；以冒号结尾的只在后面紧跟列表时才跳过）
    if (/^\*\*[^*]+\*\*[:：]?$/.test(clean)) continue;
    if (/\*\*\s*$/.test(clean) && clean.replace(/\*/g, '').length < 40
        && !/[。！？；]/.test(clean)) continue;          // 加粗小标题；带句读的加粗结论不豁免
    if (/:\s*$/.test(clean)) {
      const next = lines.slice(i + 1).find((l) => l.trim());
      if (next && /^\s*(?:[-*+]\s|\d+[.、]\s|\|)/.test(next)) continue;   // 冒号 + 列表 = 小标题
    }
    // 行首的加粗小标题剥掉（同一行里带正文的情况）
    clean = clean.replace(/^\*\*[^*]+\*\*[:：]?\s*/, '').trim();
    if (!clean) continue;
    // 句末标点：全角。！？之外，再认半角 ! ? 与「。．｡﹒」等变体——
    // 只认 3 个全角符号时，把 。换成 ｡ 就能把整段并成一个「句」，白送一处 key。
    for (const s of clean.split(/[。！？｡．﹒!?]/)) {
      const t = s.trim();
      if (t.length >= 12) sents.push(t);   // 太短的（如"先说爸"）不算实质结论
    }
  }
  return sentenceVerdict(sents);
}

/**
 * ⑥ 的判据（抽出来便于自测）：每句必须挂 key 或标 [推断]，无归属 ≤10%；0 句也 FAIL。
 * 行级引用 [key#n] 与旧式记录级引用 [key] 都算「挂了 key」；行号对不对由 ⑦ 管。
 * key 家族不止 ZQ-（还有子平精粹的 JP-）。
 */
function sentenceVerdict(sents) {
  const hasKey = (s) => /\[(?:ZQ|JP)-[A-Z0-9]+-[A-Za-z0-9-]+(?:#\d+)?\]/i.test(s);
  const isInfer = (s) => /\[推断\]|按结构说|结构推断|古籍只给到|没有针对本盘/.test(s);
  const withKey = sents.filter(hasKey).length;
  const withInfer = sents.filter((s) => !hasKey(s) && isInfer(s)).length;
  const bare = sents.filter((s) => !hasKey(s) && !isInfer(s));
  const ratio = sents.length ? bare.length / sents.length : 1;
  return { pass: sents.length > 0 && ratio <= 0.10, total: sents.length, withKey, withInfer,
           bare: bare.length, ratio, samples: bare.slice(0, 5) };
}

/**
 * 头部元信息行（不算结论）：四柱/性别/出生/口径/说明/读法/报告标题。
 * 只在「第一个【板块】之前」生效——正文里以「出生那天…」「读法是…」开头的结论句照查（M2a）。
 */
function isMetaLine(line, lineIdx, firstMarkLine) {
  const t = String(line).trim();
  if (!t) return true;
  if (/^#/.test(t) && /解读报告/.test(t)) return true;          // 报告标题永远不算结论
  if (lineIdx >= firstMarkLine) return false;                   // 进了正文区，一律按结论处理
  if (/^\*{0,2}(四柱|性别|性別|出生|公历|公曆|口径|读法|说明|经度|节气源|人元司令|真太阳时)/.test(t)) return true;
  if (/[男女]命/.test(t) && /(公历|公曆)/.test(t) && /\d{4}/.test(t)) return true;   // 夹具的一行式元信息
  return false;
}

// ── ⑦ 行级引用 ─────────────────────────────────────────────────────
// 记录级引用 [ZQ-XXX-NN] 只说明「用了这条判据」，说不清「这句话是不是这条判据支持的」。
// 行级引用 [ZQ-XXX-NN#3] 把范围收窄到判据 logic 数组的第 3 行，于是可以：
//   a) key 必须在解读包里出现（模型只能引用包里给过的判据）；
//   b) n 必须在 1..len(logic) 内（用 data/rules 里的真实数据核，不信模型自报）；
//   c) 取该行原文，与引用所在句子做汉字 2-gram 比对，重叠 ≥ 25% 才算这句真有支撑。
// 三项任一不过 = 一条「引用不成立」；不成立占比 > 10% 判失败；一条引用都没有也判失败。
const MIN_LINE_OVERLAP = 0.25;
const MAX_BAD_CITE = 0.10;

/** 取 idx 所在的句子（按。！？；和换行切） */
function sentenceAt(text, idx) {
  let start = idx;
  while (start > 0 && !'。！？；\n'.includes(text[start - 1])) start--;
  let end = idx + 1;
  while (end < text.length && !'。！？；\n'.includes(text[end])) end++;
  return text.slice(start, end).trim();
}

function loadRules(file) {
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const map = new Map();
  for (const r of raw.records || []) map.set(r.key, r);
  return map;
}

function checkLineRefs(text, briefText, rules) {
  // 注释里的引用不算（M3，与 ④ 一致）；NFKC 先把全角 ＃／数字／字母归一（H1）——
  // `[KEY＃2]` 归一后就是 `[KEY#2]`；其它「以 [ZQ-/JP- 开头但整条不合格式」的，
  // 一律记为「引用格式不合规」并计入不成立，绝不当作普通文字放过（H1）。
  const body = bodyOf(text).replace(/<!--[\s\S]*?-->|<!--[\s\S]*$/g, ' ').normalize('NFKC');
  const cites = [];
  const candidate = /\[((?:ZQ|JP)-[^\]]*)\]/gi;
  let m;
  while ((m = candidate.exec(body))) {
    const inner = m[1];
    const hash = inner.indexOf('#');
    const keyPart = hash >= 0 ? inner.slice(0, hash) : inner;
    const nRaw = hash >= 0 ? inner.slice(hash + 1) : null;
    const sentence = sentenceAt(body, m.index);
    // 「以 [ZQ-/JP- 开头但整条不是 [KEY#n]」= 引用格式不合规：硬失败，
    // 不能因为它没被正则匹配就当成普通文字放过（H1）。
    if (!/^(?:ZQ|JP)-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/i.test(keyPart)) {
      cites.push({ malformed: true, raw: m[0], sentence,
        why: [`引用格式不合规（应形如 [KEY#n]，实际「${m[0]}」）`] });
      continue;
    }
    if (nRaw != null && !/^\d+$/.test(String(nRaw).normalize('NFKC'))) {
      cites.push({ malformed: true, raw: m[0], sentence,
        why: [`引用格式不合规（行号「#${nRaw}」不是数字，实际「${m[0]}」）`] });
      continue;
    }
    cites.push({ key: keyPart.toUpperCase(), nRaw, raw: m[0], sentence });
  }
  const briefKeys = briefText ? new Set(extractKeys(briefText)) : null;
  const bad = [];
  for (const c of cites) {
    if (c.malformed) { bad.push(c); continue; }
    const why = [];
    // b0) 行号写法必须是数字（NFKC 已把全角数字变半角；`#abc`/`#1.2` 直接判不成立）
    let n = null;
    if (c.nRaw == null) {
      why.push('引用缺行号（旧格式，未落到行）');
    } else {
      const nAscii = String(c.nRaw).normalize('NFKC');
      if (!/^\d+$/.test(nAscii)) why.push(`行号「#${c.nRaw}」不是数字`);
      else n = Number(nAscii);
    }
    // a) key 在包里（逐字：不能靠包里更长的 key 蒙混）
    if (!briefKeys) why.push('没有解读包，无法核 key');
    else if (!briefKeys.has(c.key)) why.push('key 不在解读包里');
    // b) 行号在真实 logic 范围内
    const rec = rules.get(c.key);
    if (!rec) why.push('key 不在判据库');
    else if (n != null) {
      const logic = Array.isArray(rec.logic) ? rec.logic : [];
      if (!Number.isInteger(n) || n < 1 || n > logic.length) {
        why.push(`行号 #${n} 不在 1..${logic.length}`);
      } else {
        // c) 该行原文与句子 2-gram 重叠 ≥ 25%
        const r = lineCoverage(String(logic[n - 1]), c.sentence);
        if (r.ratio < MIN_LINE_OVERLAP) {
          why.push(`行文 2-gram 重叠 ${(r.ratio * 100).toFixed(0)}% < 25%`);
        }
      }
    }
    if (why.length) bad.push({ ...c, n, why });
  }
  const ratio = cites.length ? bad.length / cites.length : 1;
  const malformedCount = cites.filter((c) => c.malformed).length;
  return {
    // 格式不合规是硬失败：一条就红，不受 10% 比例容忍（H1）
    pass: cites.length > 0 && ratio <= MAX_BAD_CITE && malformedCount === 0,
    total: cites.length, bad: bad.length, ratio, malformed: malformedCount,
    samples: bad.slice(0, 8), noCite: cites.length === 0,
  };
}

// ③ 两两比对：整句重复率 = 重复句 / 较小那份的句数。
// 句子先做「去空白/去零宽/去标点」归一——只加一个空格或换个标点就能让逐字比对归零，
// 那不是「不雷同」。任一份没有可比句子（空文档）时不算「0% 不雷同」，返回 insufficient 判失败。
function overlapRatio(a, b) {
  const norm = (s) => flatten(s).replace(/[，,、;；:：!！?？.。…—"'「」『』（）()\[\]【】]/g, '');
  const sa = new Set(sentences(a).map(norm));
  const sb = new Set(sentences(b).map(norm));
  if (!sa.size || !sb.size) return { ratio: 1, same: [], insufficient: true, sa: sa.size, sb: sb.size };
  const same = [...sa].filter((x) => sb.has(x));
  return { ratio: same.length / Math.min(sa.size, sb.size), same, insufficient: false };
}

// ── ② 解读包匹配（HB-18）──────────────────────────────────────────
// 旧实现从成品里抽 key，再挑「包含最多这些 key」的包——两张盘判据重叠时可能选中别人的包，
// ②⑦ 就对着别人的包判通过。现在只按身份匹配：成品里的「四柱 + 性别」
// 必须与包文件名 `四柱_性别_brief.md`（首行 `# 解读包 · <四柱>`）逐字一致；
// 匹配不上即 FAIL 并列出目录里有哪些包，**不猜**。
function findBrief(text, briefDir) {
  if (!briefDir) return { brief: null, name: null, skipped: true };
  if (!fs.existsSync(briefDir)) return { error: `--briefs 目录不存在：${briefDir}` };
  const id = chartIdentity(text);
  if (!id.pillars || !id.sex) {
    return { error: `成品里取不到「四柱 + 性别」（四柱=${id.pillars ? formatPillars(id.pillars) : '无'}、性别=${id.sex || '无'}），无法匹配解读包，不许猜` };
  }
  const files = fs.readdirSync(briefDir).filter((x) => x.endsWith('.md')).sort();
  const cands = [];
  const seen = [];
  for (const f of files) {
    const m = f.match(BRIEF_FILE_RE);
    const filePillars = m ? m[1] : null;
    const fileSex = m ? m[2] : null;
    const raw = readFileSync(path.join(briefDir, f), 'utf8');
    // 「首行」= 第一行非空内容（包模板可能以空行开头，但首行必须是标题/命盘行）
    const head = (raw.split('\n').find((l) => l.trim()) || '').replace(/\r$/, '');
    const headPillars = normalizePillars((head.match(new RegExp(PILLARS_SRC)) || [''])[0]);
    // 文件名四柱与包首行四柱必须一致；改过名/放错目录的包不能拿来判
    // 包首行**必须**有四柱，且与文件名一致（M4）：首行写「# 随便一个包名，没有四柱」的包
    // 无法证明它是谁的包，不能拿来判 ②⑦。
    const nameOk = !!filePillars && !!headPillars && headPillars === filePillars;
    const whyBad = !filePillars ? '文件名不合「四柱_性别_brief.md」'
      : !headPillars ? '首行没有四柱' : headPillars !== filePillars ? '首行四柱与文件名不一致' : '';
    seen.push(`${f}${filePillars ? `（${formatPillars(filePillars)}${fileSex ? '·' + fileSex : ''}）` : '（文件名不合「四柱_性别_brief.md」）'}${whyBad ? `［${whyBad}］` : ''}`);
    if (!nameOk) continue;
    if (filePillars === id.pillars && fileSex === id.sex) cands.push({ f, compact: /compact/.test(f), raw });
  }
  if (!cands.length) {
    return {
      error: `--briefs 里没有与「${formatPillars(id.pillars)}·${id.sex}」精确匹配的解读包（按文件名「四柱_性别」匹配，不按 key 命中数猜）；现有：${seen.join('、') || '（空目录）'}`,
    };
  }
  // 同一身份同时有完整包与精简包：优先完整包（判据更全，②⑦ 核得更严）
  cands.sort((a, b) => (a.compact ? 1 : 0) - (b.compact ? 1 : 0) || a.f.localeCompare(b.f));
  return { brief: cands[0].raw, name: cands[0].f };
}

// ── 主流程 ──────────────────────────────────────────────────────────
function main() {
  const argv = process.argv.slice(2);
  const files = [];
  let briefDir = null;
  let rulesFile = DEFAULT_RULES;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--briefs') { briefDir = argv[++i]; continue; }
    if (argv[i] === '--rules') { rulesFile = argv[++i]; continue; }
    files.push(argv[i]);
  }
  if (!files.length) {
    console.error('用法: node tools/verify-interpretation.js <成品.md...> [--briefs <解读包目录>] [--rules <判据库.json>]');
    process.exit(2);
  }
  // --briefs 指向一个文件（而不是目录）时，readdir 会抛 ENOTDIR 栈；给一句人话（HB-42 同类）。
  if (briefDir && fs.existsSync(briefDir) && !fs.statSync(briefDir).isDirectory()) {
    console.error(`错误：--briefs 需要目录，收到的是文件：${briefDir}`);
    process.exit(2);
  }
  if (rulesFile && fs.existsSync(rulesFile) && !fs.statSync(rulesFile).isFile()) {
    console.error(`错误：--rules 需要文件，收到的是目录：${rulesFile}`);
    process.exit(2);
  }
  let rules = new Map();
  let rulesErr = null;
  try { rules = loadRules(rulesFile); } catch (e) { rulesErr = `${rulesFile}: ${e.message}`; }
  if (rulesErr) console.log(`  ⚠ 判据库读不到，第 ⑦ 项将判失败：${rulesErr}`);

  let failed = 0;
  const docs = [];   // ③ 以「输入路径」为身份，不再用 basename 做键（HB-21）
  console.log('');
  console.log('解读成品验收');
  console.log('─'.repeat(72));

  for (const f of files) {
    const name = path.basename(f);
    // 成品路径写错时报一句人话，不要抛出 node:fs 的栈（用户看到栈只会以为工具坏了）。
    if (!fs.existsSync(f)) {
      console.error(`错误：找不到成品文件 ${f}`);
      process.exit(2);
    }
    const text = readFile(f);
    docs.push({ file: f, shown: name, text });
    console.log(`\n▌ ${name}`);
    console.log(`  字数：${text.length}`);

    // ① 禁词（全文，含依据段；判据引文行豁免并计数）
    const banned = checkBanned(text, rules);
    if (banned.pass) {
      console.log('  [① 禁词]   PASS  未出现内部术语');
      if (banned.exempt) console.log(`             全文（含依据段）已查；依据段 ${banned.exempt} 个命中词因出现在被引记录的标题/原文里而豁免`);
    } else {
      failed++;
      console.log(`  [① 禁词]   FAIL  ${banned.hits.length} 处（全文查过，含【本报告依据】之后）`);
      for (const h of banned.hits.slice(0, 8)) {
        console.log(`             L${h.line}${h.inBasis ? '（依据段）' : ''}${h.how === '原样' ? '' : '［' + h.how + '］'} 「${h.word}」 → ${h.sample}`);
      }
    }

    // ④ 自证（真实四柱 / 真实性别 / 真实出生日期）
    const proof = checkSelfProof(text);
    if (proof.pass) {
      console.log(`  [④ 自证]   PASS  含四柱/性别/出生日期（${formatPillars(proof.pillars)}·${proof.sex}）`);
    } else { failed++; console.log(`  [④ 自证]   FAIL  缺：${proof.missing.join('、')}`); }

    // ⑤ 点名（板块数 ≥12 且都点到对象）
    const obj = checkObjects(text);
    if (obj.pass) console.log(`  [⑤ 点名]   PASS  ${obj.sections} 个板块（其中 ${obj.checked} 个点名板块）均点到具体对象：${obj.objects.join('、')}`);
    else {
      failed++;
      if (!obj.enough) {
        console.log(`  [⑤ 点名]   FAIL  只有 ${obj.sections} 个【】板块，少于 ${obj.min} 个下限（板块不够，不能判「都点名了」）${obj.noObject.length ? `；已有板块未点名：${obj.noObject.join('、')}` : ''}`);
      } else if (obj.checked === 0) {
        console.log(`  [⑤ 点名]   FAIL  有 ${obj.sections} 个板块，但没有一个标题命中 SECTIONS（性格/父母/兄弟/感情/子女/事业/财运/健康/…），实际检查 0 个板块，不能算过`);
      } else if (obj.empty.length) {
        console.log(`  [⑤ 点名]   FAIL  空板块（只有标题、没有正文）：${obj.empty.join('、')}${obj.noObject.length ? `；未点名：${obj.noObject.join('、')}` : ''}`);
      } else {
        console.log(`  [⑤ 点名]   FAIL  未点名：${obj.noObject.join('、')}`);
      }
    }

    // ⑥ 逐句溯源（0 句即 FAIL）
    const ps2 = checkPerSentence(text);
    if (ps2.pass) {
      console.log(`  [⑥ 逐句]   PASS  ${ps2.total} 句：挂key ${ps2.withKey} / 标推断 ${ps2.withInfer} / 无归属 ${ps2.bare}（${(ps2.ratio*100).toFixed(0)}%）`);
    } else {
      failed++;
      if (ps2.total === 0) {
        console.log('  [⑥ 逐句]   FAIL  0 句：正文没切出任何 ≥12 字的实质句，无法判定逐句溯源（0 句不再真空通过）');
      } else {
        console.log(`  [⑥ 逐句]   FAIL  ${ps2.total} 句：挂key ${ps2.withKey} / 标推断 ${ps2.withInfer} / 无归属 ${ps2.bare}（${(ps2.ratio*100).toFixed(0)}%，须 ≤10%）`);
        for (const x of ps2.samples) console.log(`             无归属：${x.slice(0, 46)}`);
      }
    }

    // 选解读包：按成品里的「四柱 + 性别」精确匹配包文件名（HB-18）
    const briefPick = findBrief(text, briefDir);
    const briefText = briefPick.brief || null;

    // ⑦ 行级引用
    const lr = rulesErr
      ? { pass: false, total: 0, bad: 0, ratio: 1, samples: [], noCite: true }
      : checkLineRefs(text, briefText, rules);
    if (lr.pass) {
      console.log(`  [⑦ 行级]   PASS  引用 ${lr.total} 处：成立 ${lr.total - lr.bad} / 不成立 ${lr.bad}（${(lr.ratio * 100).toFixed(0)}%，须 ≤10%）`);
    } else {
      failed++;
      if (lr.noCite) console.log('  [⑦ 行级]   FAIL  正文没有任何 [key#行号] 引用（旧式 [key] 也算缺行号）');
      else console.log(`  [⑦ 行级]   FAIL  引用 ${lr.total} 处：成立 ${lr.total - lr.bad} / 不成立 ${lr.bad}（${(lr.ratio * 100).toFixed(0)}%，须 ≤10%）${lr.malformed ? `；其中 ${lr.malformed} 条引用格式不合规` : ''}`);
      for (const x of lr.samples) {
        console.log(`             ${x.raw}  ${x.why.join('；')}`);
        if (x.sentence) console.log(`               句：${x.sentence.slice(0, 52)}`);
      }
    }

    // ② 溯源（包必须是这个人的；没有包 = 无法核验，一律 FAIL）
    const tr = checkTrace(text, briefText);
    if (tr.pass && !briefPick.error && !briefPick.skipped) {
      console.log(`  [② 溯源]   PASS  引用 ${tr.used} 条判据，均可在「${briefPick.name}」包内找到`);
    } else {
      failed++;
      // 成品自身的毛病（缺依据段 / 没列 key）先报，其次才是「包没匹配上」
      if (tr.reason) console.log(`  [② 溯源]   FAIL  ${tr.reason}`);
      else if (briefPick.skipped) {
        console.log('  [② 溯源]   FAIL  未提供 --briefs，无法核验这些判据是否真在解读包里（只比 key 字面 = 什么都没核）');
        console.log('             用法：node tools/verify-interpretation.js <成品.md...> --briefs out/briefs');
      } else if (briefPick.error) console.log(`  [② 溯源]   FAIL  ${briefPick.error}`);
      else console.log(`  [② 溯源]   FAIL  有 ${tr.missing.length} 条 key 在包内找不到：${tr.missing.slice(0,5).join('、')}`);
    }
  }

  // ③ 雷同（两两比对）：以输入路径为身份；同名即 FAIL（HB-21）
  const byName = new Map();
  for (const d of docs) {
    if (!byName.has(d.shown)) byName.set(d.shown, []);
    byName.get(d.shown).push(d.file);
  }
  const dupNames = [...byName.entries()].filter(([, list]) => list.length > 1);
  if (docs.length >= 2) {
    console.log('\n▌ ③ 雷同检查（两两比对）');
    for (const [name, list] of dupNames) {
      failed++;
      console.log(`  [③ 雷同]   FAIL  两份成品同名「${name}」：${list.join(' ↔ ')}`);
      console.log('             同名不能拿自己跟自己比（内部已改为按输入路径/数组比对；请换文件名或分次验）');
    }
    for (let i = 0; i < docs.length; i++) {
      for (let j = i + 1; j < docs.length; j++) {
        const label = (d) => (byName.get(d.shown).length > 1 ? d.file : d.shown);
        const a = label(docs[i]);
        const b = label(docs[j]);
        const o = overlapRatio(docs[i].text, docs[j].text);
        const pct = (o.ratio * 100).toFixed(1);
        if (o.insufficient) {
          failed++;
          console.log(`  [③ 雷同]   FAIL  ${a} ↔ ${b}：无法比对（一份 ${o.sa} 句 / 一份 ${o.sb} 句，至少一侧没有 ≥8 字的句子）`);
          continue;
        }
        const ok = o.ratio < 0.10;
        if (ok) console.log(`  [③ 雷同]   PASS  ${a} ↔ ${b}：${pct}%`);
        else {
          failed++;
          console.log(`  [③ 雷同]   FAIL  ${a} ↔ ${b}：${pct}%（须 <10%）`);
          for (const s of o.same.slice(0, 6)) console.log(`             重复句：${s.slice(0, 50)}`);
        }
      }
    }
  }

  console.log('\n' + '─'.repeat(72));
  console.log(failed === 0 ? '结论：PASS（全部检查通过）' : `结论：FAIL（${failed} 项未过）`);
  process.exit(failed === 0 ? 0 : 1);
}

// 直接跑才执行；被 import（例如核对 BANNED 是否同源）时只导出常量，不跑验收。
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
