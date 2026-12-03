// tools/verify-interpretation.test.mjs —— 验收脚本自己的防回退测试
//
// 动机：这个脚本的失效方式是「说 PASS 但其实没查」。下面每条用例都是一个**坏输入**，
// 断言它必须被判失败；另有一条全过样本，断言好输入仍然 PASS（不把门关死）。
//
// 全部用临时目录里的自造判据库 / 解读包 / 成品，不依赖 out/ 下的命例数据，
// 因此 render-brief.js 与真实解读包怎么改都不会影响这里。
//
// 用法：node tools/verify-interpretation.test.mjs
// 建议接进 tools/ci.sh 第 ① 组（那一组只扫 src/ bin/，扫不到本文件）。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assert, eq, done } from '../src/util/assert.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const TOOL = path.join(HERE, 'verify-interpretation.js');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bz-verify-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));

// ── 自造数据：一条干净判据（不含禁词、不含句末标点）+ 一份最小解读包 ──
const KEY = 'ZQ-T-01';
const LOGIC = '年柱看立春换年，月柱按五虎遁推得，日柱连续纪日，时柱按五鼠遁推出';
const PILLARS = '甲子 乙丑 丙寅 丁卯';
const SECTIONS = ['性格', '父母', '兄弟', '感情', '子女', '事业', '财运', '健康',
  '一生走势', '这几年', '给你的建议', '命局概述'];
const TEMP_RULES = path.join(TMP, 'rules.json');
const TEMP_BRIEFS = path.join(TMP, 'briefs');

fs.writeFileSync(TEMP_RULES, JSON.stringify({
  records: [{ key: KEY, title: '身旺印卩與個性', book: '测试书', book_page: 1, logic: [LOGIC], quote: '测试判据', anchor: { pdf_page: 1 } }],
}));
fs.mkdirSync(TEMP_BRIEFS, { recursive: true });
fs.writeFileSync(path.join(TEMP_BRIEFS, '甲子乙丑丙寅丁卯_男_brief.md'),
  `# 解读包 · 甲子 乙丑 丙寅 丁卯\n\n- **四柱**：甲子 乙丑 丙寅 丁卯\n- **性别**：男\n\n- [${KEY}#1] ${LOGIC}\n`);

const HEAD = '# 合成盘 · 男 解读报告\n\n'
  + `**四柱**：${PILLARS}　**性别**：男　**出生（公历）**：1993 年 5 月 12 日 02:00\n\n`;
const BASIS = '### 【本报告依据】';
function baseDoc() {
  const blocks = SECTIONS.map((t) => `【${t}】\n钱上（${t}）：${LOGIC} [${KEY}#1]。\n`).join('\n');
  return HEAD + blocks + `\n${BASIS}\n- ${KEY}#1 测试判据\n`;
}
function variantDoc() {
  const blocks = SECTIONS.map((t) => `【${t}】\n`
    + `钱上的第一句没有key但长度超过十二个字的结论｡第二句也没有key但超过十二个字的结论｡${LOGIC} [${KEY}#1]｡\n`).join('\n');
  return HEAD + blocks + `\n${BASIS}\n- ${KEY}#1 测试判据\n`;
}
const doc = (name, text) => { const p = path.join(TMP, name); fs.writeFileSync(p, text); return p; };
const BASE = doc('base.md', baseDoc());

function run(args) {
  const r = spawnSync('node', [TOOL, ...args], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
}
const has = (out, re) => re.test(out);
const briefArgs = ['--briefs', TEMP_BRIEFS, '--rules', TEMP_RULES];
const runFull = (file, extra = []) => run([file, ...(extra.length ? extra : briefArgs)]);

// ── 0. 好样本必须全过（否则下面都在测一个本来就不通的门）────────────────
{
  const r = runFull(BASE);
  eq(r.code, 0, '全过样本：退出码 0');
  assert(has(r.out, /结论：PASS/), '全过样本：结论 PASS');
  assert(has(r.out, /\[② 溯源\]\s+PASS/), '全过样本：② PASS（必须在包里）');
  assert(has(r.out, /\[⑦ 行级\]\s+PASS/), '全过样本：⑦ PASS');
}

// ── ① 禁词：拆词 / 零宽 / 行内代码 ───────────────────────────────────
{
  const p = doc('banned-split.md', baseDoc().replace('【性格】', '【性格 格 局】'));
  assert(has(runFull(p).out, /\[① 禁词\]\s+FAIL/), '① 拆词「格 局」判 FAIL');
  const z = doc('banned-zw.md', baseDoc().replace('【性格】', '【性格 格\u200b局】'));
  assert(has(runFull(z).out, /\[① 禁词\]\s+FAIL/), '① 零宽「格​局」判 FAIL');
  const c = doc('banned-code.md', baseDoc().replace('【性格】', '【性格 `格局`】'));
  assert(has(runFull(c).out, /\[① 禁词\]\s+FAIL/), '① 行内代码里的「格局」判 FAIL');
}

// ── ② 溯源：没有包 / 前缀假 key / 小写假 key（HB-27 + HB-18 后续）────
{
  const r = run([BASE]);   // 不给 --briefs
  eq(r.code, 1, '② 未给 --briefs：退出码 1');
  assert(has(r.out, /\[② 溯源\]\s+FAIL\s+未提供 --briefs/), '② 未给 --briefs：FAIL 并说明无法核验');
  assert(has(r.out, /--briefs out\/briefs/), '② 未给 --briefs：给出用法提示');

  const prefix = doc('key-prefix.md', baseDoc().replace(BASIS, `${BASIS}\n- ZQ-T-0#1 假判据（前缀）`));
  assert(has(runFull(prefix).out, /\[② 溯源\]\s+FAIL/), '② 假 key 是真 key 的前缀：判 FAIL（不能靠 includes 蒙混）');

  const lower = doc('key-lower.md', baseDoc().replace(BASIS, `${BASIS}\n- zq-t-zz#1 假判据（小写）`));
  assert(has(runFull(lower).out, /\[② 溯源\]\s+FAIL/), '② 假 key 写成小写：也要抓到（不能静默忽略）');
}

// ── ③ 雷同：空格改写 / 空文档 / 同名 ─────────────────────────────────
{
  const spaced = doc('spaced.md', baseDoc().replaceAll('钱上：', '钱上： '));
  const r = run([BASE, spaced, ...briefArgs]);
  assert(has(r.out, /\[③ 雷同\]\s+FAIL.*100\.0%/), '③ 只插空格不算「不雷同」：判 FAIL');

  const tiny = doc('tiny.md', '# 只有标题\n\n短\n');
  assert(has(run([BASE, tiny, ...briefArgs]).out, /\[③ 雷同\]\s+FAIL.*无法比对/), '③ 一侧 0 句：判 FAIL（不报 0% 不雷同）');

  const dupDir = path.join(TMP, 'dup');
  fs.mkdirSync(dupDir, { recursive: true });
  const dup = path.join(dupDir, path.basename(BASE));
  fs.copyFileSync(BASE, dup);
  assert(has(run([BASE, dup, ...briefArgs]).out, /\[③ 雷同\]\s+FAIL\s+两份成品同名/), '③ 两份同名文件：直接判 FAIL');
}

// ── ④ 自证：四柱只在依据段 / 在 HTML 注释里 / 拆字性别 ───────────────
{
  const inBasis = baseDoc()
    .replace(`# 合成盘 · 男 解读报告`, '# 解读报告')
    .replace(`**四柱**：${PILLARS}　`, '')
    .replace(BASIS, `${BASIS}\n四柱：${PILLARS}`);
  assert(has(runFull(doc('proof-basis.md', inBasis)).out, /\[④ 自证\]\s+FAIL/), '④ 四柱只在依据段：判 FAIL（自证必须给读者看）');

  const inComment = baseDoc()
    .replace(`# 合成盘 · 男 解读报告`, '# 解读报告')
    .replace(`**四柱**：${PILLARS}　`, `<!-- ${PILLARS} --> `);
  assert(has(runFull(doc('proof-comment.md', inComment)).out, /\[④ 自证\]\s+FAIL/), '④ 四柱在 HTML 注释里：判 FAIL（注释读者看不见）');

  const spaced = doc('proof-sex.md', baseDoc().replace('**性别**：男', '**性 别**：男'));
  assert(has(runFull(spaced).out, /\[④ 自证\]\s+PASS/), '④「性 别」拆字仍认（不误伤合法写法）');
}

// ── ⑤ 点名：空板块 ──────────────────────────────────────────────────
{
  const empty = ['【命局概述】', '【一生走势】', '【这几年】'].reduce(
    (s, t) => s.replace(new RegExp(t + '[\\s\\S]*?(?=【)'), t + '\n\n'), baseDoc());
  assert(has(runFull(doc('empty-blocks.md', empty)).out, /\[⑤ 点名\]\s+FAIL\s+空板块/), '⑤ 12 板块里 3 个空板块：判 FAIL');
}

// ── ⑥ 逐句：变体标点把多句并成一句 ───────────────────────────────────
{
  assert(has(runFull(doc('variant.md', variantDoc())).out, /\[⑥ 逐句\]\s+FAIL/),
    '⑥ 用 ｡ 代替 。：仍要拆句（不能一 key 管一串）');
}

// ── ⑦ 行级：坏行号不能静默丢掉 ──────────────────────────────────────
{
  const bad = (extra) => {
    let n = 0;
    return baseDoc().split('\n').map((l) => {
      if (n < 10 && l.includes(`[${KEY}#`)) { n++; return l.replace('。', ` [${KEY}#${extra}]。`); }
      return l;
    }).join('\n');
  };
  assert(has(runFull(doc('badline-fullwidth.md', bad('９９'))).out, /\[⑦ 行级\]\s+FAIL/),
    '⑦ 行号写成全角 #９９：算一条坏引用（不能静默漏检）');
  assert(has(runFull(doc('badline-abc.md', bad('abc'))).out, /\[⑦ 行级\]\s+FAIL/),
    '⑦ 行号写成 #abc：判不成立');
}

// ── 8. 输入路径写错：要一句人话，不要 node:fs 的栈 ───────────────────
{
  const r = run([path.join(TMP, 'does-not-exist.md'), ...briefArgs]);
  eq(r.code, 2, '成品路径不存在：退出码 2（参数错误）');
  assert(has(r.out, /找不到成品文件/), '成品路径不存在：给一句可读的错误');
  assert(!has(r.out, /node:fs/), '成品路径不存在：不把内部栈抛给用户');
}

// ── 9. H1：全角 ＃ / 全角字母不能让引用整条消失 ─────────────────────
{
  const fullHash = doc('h1-fullhash.md', baseDoc().replace(`[${KEY}#1]`, `[${KEY}＃1]`));
  const r = runFull(fullHash);
  assert(has(r.out, /\[⑦ 行级\]\s+PASS\s+引用 12 处/), 'H1 全角 ＃ 归一后仍算引用（12 处，不再少一条还报 PASS）');
  assert(has(r.out, /结论：PASS/), 'H1 全角 ＃ 的引用正常核过');

  const badHash = doc('h1-badhash.md', baseDoc().replace(`[${KEY}#1]`, `[${KEY}＃1x]`));
  const rb = runFull(badHash);
  assert(has(rb.out, /\[⑦ 行级\]\s+FAIL/), 'H1 引用格式不合规（＃1x）→ ⑦ 硬失败');
  assert(has(rb.out, /格式不合规/), 'H1 引用格式不合规 → 输出里点名');

  const fullKey = doc('h1-fullkey.md', baseDoc().replace(`[${KEY}#1]`, `[ＺＱ-T-01#1]`));
  assert(has(runFull(fullKey).out, /\[⑦ 行级\]\s+PASS\s+引用 12 处/), 'H1 全角 key 归一后仍算引用');
}

// ── 10. H2：① 三种绕过（格式字符 / 跨行 / 引文行尾追加）─────────────
{
  const lrm = doc('h2-lrm.md', baseDoc().replace('【性格】', '【性格 格\u200e局】'));
  assert(has(runFull(lrm).out, /\[① 禁词\]\s+FAIL/), 'H2 格式字符（LRM）拆词判 FAIL');

  const crossLine = doc('h2-crossline.md', baseDoc().replace(BASIS, `格\n局\n\n${BASIS}`));
  assert(has(runFull(crossLine).out, /\[① 禁词\]\s+FAIL/), 'H2 「格」换行「局」判 FAIL');

  // 引文行只该豁免「引文本身」：标题里的 身旺/印卩 可豁免，行尾追加的「格局」不行
  const legit = doc('h2-cite-legit.md', baseDoc().replace(`- ${KEY}#1 测试判据`, `- ${KEY}#1 身旺印卩與個性 测试书 P1`));
  assert(has(runFull(legit).out, /\[① 禁词\]\s+PASS/), 'H2 引文行里的判据标题词（身旺/印卩）仍豁免');
  const appended = doc('h2-cite-appended.md', baseDoc().replace(`- ${KEY}#1 测试判据`, `- ${KEY}#1 身旺印卩與個性 测试书 P1 格局`));
  const ra = runFull(appended);
  assert(has(ra.out, /\[① 禁词\]\s+FAIL/), 'H2 引文行尾追加「格局」→ ① FAIL（不再整行豁免）');
  assert(has(ra.out, /格局/), 'H2 引文行尾追加 → 输出点到「格局」');
}

// ── 11. M1：⑤ 不能被「日子」的「子」蒙混 ────────────────────────────
{
  const body = SECTIONS.map((t) => `【${t}】\n日子过得还行，慢慢来 [推断]。\n`).join('\n');
  const m1 = doc('m1-days.md', HEAD + body + `\n${BASIS}\n- ${KEY}#1 测试判据\n`);
  const r = runFull(m1);
  assert(has(r.out, /\[⑤ 点名\]\s+FAIL/), 'M1 正文全写「日子过得还行」→ ⑤ FAIL（单字 子 不再算对象）');
  assert(has(r.out, /未点名：/), 'M1 输出点名未命中的板块');
}

// ── 12. M2：⑥ 三处真空 ──────────────────────────────────────────────
{
  const beforeFirst = doc('m2-beforemark.md', baseDoc().replace('\n【命局概述】',
    '\n钱上这件事要慢慢来别急着下手。\n钱上还有一件事要慢慢来别急着下手。\n\n【命局概述】'));
  assert(has(runFull(beforeFirst).out, /\[⑥ 逐句\]\s+FAIL/), 'M2a 第一个【】之前的无 key 结论要查');

  const longHeading = doc('m2-longheading.md', baseDoc().replace(BASIS,
    `### 钱上这件事要慢慢来，别急着下手。\n### 钱上还有一件事要慢慢来，别急着下手。\n\n${BASIS}`));
  assert(has(runFull(longHeading).out, /\[⑥ 逐句\]\s+FAIL/), 'M2b 长 ### 标题（无 key）要查');

  const colon = doc('m2-colon.md', baseDoc().replace(BASIS,
    `钱上这件事要慢慢来别急着下手：\n钱上还有一件事要慢慢来别急着下手：\n\n${BASIS}`));
  assert(has(runFull(colon).out, /\[⑥ 逐句\]\s+FAIL/), 'M2c 冒号结尾、后面不是列表 → 要查');
}

// ── 13. M3：⑥⑦ 不能被 HTML 注释满足 ────────────────────────────────
{
  const hide = (n) => {
    let k = 0;
    return baseDoc().split('\n').map((l) => {
      if (k < n && l.includes(`[${KEY}#1]`)) { k++; return l.replace(`[${KEY}#1]`, `<!-- [${KEY}#1] -->`); }
      return l;
    }).join('\n');
  };
  assert(has(runFull(doc('m3-two.md', hide(2))).out, /\[⑥ 逐句\]\s+FAIL/), 'M3 注释里的 key 不算归属（⑥ FAIL）');
  const all = runFull(doc('m3-all.md', hide(SECTIONS.length)));
  assert(has(all.out, /\[⑦ 行级\]\s+FAIL/), 'M3 引用全藏进注释 → ⑦ FAIL');
  assert(has(all.out, /没有任何 \[key#行号\] 引用/), 'M3 引用全藏进注释 → ⑦ 报「没有任何引用」');
}

// ── 14. M4：② 不能接受「首行没有四柱」的包 ──────────────────────────
{
  const noHead = path.join(TMP, 'briefs-nohead');
  fs.mkdirSync(noHead, { recursive: true });
  const src = fs.readFileSync(path.join(TEMP_BRIEFS, '甲子乙丑丙寅丁卯_男_brief.md'), 'utf8');
  fs.writeFileSync(path.join(noHead, '甲子乙丑丙寅丁卯_男_brief.md'),
    src.replace(/^# 解读包[^\n]*\n/, '# 随便一个包名，没有四柱\n'));
  const r = run([BASE, '--briefs', noHead, '--rules', TEMP_RULES]);
  assert(has(r.out, /\[② 溯源\]\s+FAIL/), 'M4 包首行没有四柱 → ② FAIL');
  assert(has(r.out, /首行没有四柱/), 'M4 输出说明「首行没有四柱」');
}

// ── 9. --briefs / --rules 指错类型：给人话，不抛栈 ────────────────────
{
  const r1 = run([BASE, '--briefs', BASE, '--rules', TEMP_RULES]);
  eq(r1.code, 2, '--briefs 指到文件：退出码 2');
  assert(has(r1.out, /--briefs 需要目录/), '--briefs 指到文件：给一句可读的错误');
  assert(!has(r1.out, /ENOTDIR/), '--briefs 指到文件：不抛 ENOTDIR 栈');

  const r2 = run([BASE, '--briefs', TEMP_BRIEFS, '--rules', path.dirname(TEMP_RULES)]);
  eq(r2.code, 2, '--rules 指到目录：退出码 2');
  assert(has(r2.out, /--rules 需要文件/), '--rules 指到目录：给一句可读的错误');
}

done('verify-interpretation');
