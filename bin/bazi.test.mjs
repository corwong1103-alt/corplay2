// bin/bazi.test.mjs —— CLI 自测（node bin/bazi.test.mjs）
// 覆盖：参数解析（含边界/错误）、三种输出、--explain 台账、--compare 两口径并列。
// 不 spawn 子进程（保持零依赖、可 node 直跑）；CLI 的端到端跑法见 docs/CHANGELOG。
import {
  USAGE, parseDateArg, parseArgv, explainRows, run,
  compareCharts, renderCompareText, renderCompareHtml, appendHtmlExplain,
} from './bazi.js';
import { assert, eq, done } from '../src/util/assert.js';

// ── 1. --date 解析 ─────────────────────────────────────────────────────
eq(parseDateArg('1990-01-01 00:00'), { mode: 'solar', y: 1990, m: 1, d: 1, h: 0, mi: 0, s: 0, isLeap: false }, '公历日期+时间');
let missingTimeError = '';
try { parseDateArg('1990-01-01'); } catch (e) { missingTimeError = e.message; }
assert(missingTimeError.includes('E_UNKNOWN_TIME'), '省略时间必须拒绝，不能默认零点');
eq(parseDateArg('2023-03-16 23:28:07').s, 7, '秒可给');
eq(parseDateArg('lunar:2023-02-25:leap 16:28'), { mode: 'lunar', y: 2023, m: 2, d: 25, h: 16, mi: 28, s: 0, isLeap: true }, '农历闰月写法');
eq(parseDateArg('2023-02-25 16:28', 'lunar').mode, 'lunar', '--mode lunar 时无前缀也按农历');
let err = null;
try { parseDateArg('2023/02/25 16:28'); } catch (e) { err = e.message; }
assert(err && err.includes('YYYY-MM-DD'), '非法日期格式报错');
err = null;
try { parseDateArg('2023-02-25 16:28:07:9'); } catch (e) { err = e.message; }
assert(err !== null, '时间格式非法报错');

// ── 2. parseArgv：默认值 ──────────────────────────────────────────────
// 性别自 2026-11-11 起必填（自审 P1-1：它决定大运顺逆，不能默认）
let sexErr = null;
try { parseArgv(['--date', '1990-01-01 00:00']); } catch (e) { sexErr = e.message; }
assert(sexErr !== null && sexErr.includes('--sex 必填'), '缺 --sex 必须报错');
const d1 = parseArgv(['--date', '1990-01-01 00:00', '--sex', 'male']);
eq(d1.out, 'text', '--out 默认 text');
eq(d1.explain, false, '--explain 默认关');
eq(d1.compare, false, '--compare 默认关');
eq(d1.input.sex, 'male', '--sex 显式传 male');
eq(d1.input.lng, 120.0, '--lng 默认 120.0');
eq(d1.input.tzOffsetMin, 480, '--tz 默认 480');
eq(d1.input.truesolar, false, '--truesolar 默认 off（自审 P1-2，防时柱翻转）');
eq(d1.input.lateZi, false, '--late-zi 默认 off');
eq(d1.input.jieqiSource, 'lunar-js', '--jieqi-source 默认 lunar-js');
eq(d1.input.rysl, 'zipingzhenquan', '--rysl 默认 zipingzhenquan');
eq(d1.input.refYear, 2026, '--ref-year 默认引擎冻结年');
eq(d1.input.solar, { y: 1990, m: 1, d: 1, h: 0, mi: 0, s: 0 }, 'input.solar 组装正确');
eq(d1.input.lunar, null, 'solar 模式 lunar 为 null');

// ── 3. parseArgv：显式参数与别名 ──────────────────────────────────────
const d2 = parseArgv([
  '--date', 'lunar:2023-02-25:leap 16:28', '--sex', 'female', '--lng', '103.85',
  '--tz', '+08:00', '--truesolar', 'off', '--late-zi', 'on', '--jieqi-source', 'wz',
  '--rysl', 'sanmingtonghui', '--out', 'json', '--explain', '--ref-year', '2030',
]);
eq(d2.input.mode, 'lunar', '农历模式');
eq(d2.input.lunar, { y: 2023, m: 2, d: 25, isLeap: true, h: 16, mi: 28, s: 0 }, 'input.lunar 组装正确');
eq(d2.input.sex, 'female', '--sex female');
eq(d2.input.lng, 103.85, '--lng 103.85');
eq(d2.input.tzOffsetMin, 480, '--tz +08:00 → 480');
eq(d2.input.truesolar, false, '--truesolar off');
eq(d2.input.lateZi, true, '--late-zi on');
eq(d2.input.jieqiSource, 'wz', '--jieqi-source wz');
eq(d2.input.rysl, 'sanmingtonghui', '--rysl 三命通会');
eq(d2.out, 'json', '--out json');
eq(d2.explain, true, '--explain on');
eq(d2.input.refYear, 2030, '--ref-year 2030');
eq(parseArgv(['--date', '1990-01-01 00:00', '--sex', 'male', '--tz', '-05:30']).input.tzOffsetMin, -330, '--tz 负偏移');
eq(parseArgv(['--date', '1990-01-01 00:00', '--sex', '女']).input.sex, 'female', '--sex 中文别名');
eq(parseArgv(['--date=1990-01-01 00:00', '--sex=male', '--out=html']).out, 'html', '--key=value 写法');
eq(parseArgv(['--date', '1990-01-01 00:00', '--sex', 'male', '--lateZi', 'on']).input.lateZi, true, '--lateZi 驼峰别名');
eq(parseArgv(['--help']).help, true, '--help 单独可用');

// ── 4. parseArgv：错误 ────────────────────────────────────────────────
const bad = (argv) => { try { parseArgv(argv); return null; } catch (e) { return e.message; } };
assert((bad([]) || '').includes('--date'), '缺 --date 报错');
assert((bad(['--date', '1990-01-01 00:00', '--sex', 'male', '--out', 'pdf']) || '').includes('--out'), '--out 非法报错');
assert((bad(['--date', '1990-01-01 00:00', '--mode', 'pillars']) || '').includes('anticipate'), '--mode pillars 说明模块未交付');
assert((bad(['--date', '1990-01-01 00:00', '--sex', 'other']) || '').includes('--sex'), '--sex 非法报错');
assert((bad(['--date', '1990-01-01 00:00', '--sex', 'male', '--truesolar', 'maybe']) || '').includes('on/off'), '--truesolar 非 on/off 报错');
assert((bad(['--date', '1990-01-01 00:00', '--nope', '1']) || '').includes('未知参数'), '未知参数报错');
assert((bad(['--date']) || '').includes('缺少取值'), '--date 缺值报错');
assert((bad(['--date', '1990-01-01 00:00', '--sex', 'male', '--ref-year', '1800']) || '').includes('--ref-year'), '--ref-year 越界报错');

// ── 5. run：三种输出 ─────────────────────────────────────────────────
const opts = (patch) => ({ input: d1.input, out: 'text', explain: false, compare: false, ...patch });

const textOut = run(opts({}));
assert(textOut.includes('八字排盘') && textOut.includes('己巳 丙子 丙寅 戊子'), 'text 输出含抬头与四柱');
assert(textOut.endsWith('\n'), 'text 输出以换行结尾');

const jsonOut = run(opts({ out: 'json' }));
let doc = null;
try { doc = JSON.parse(jsonOut); } catch (e) { doc = null; }
assert(doc !== null, 'json 输出可解析');
eq(doc.pillars.map((p) => p.gz).join('/'), '己巳/丙子/丙寅/戊子', 'json 四柱');
eq(doc.meta.engine, 'bazi-offline', 'json meta.engine');
assert(!('explain' in doc), '未加 --explain 时 json 无 explain 字段');

const htmlOut = run(opts({ out: 'html' }));
assert(htmlOut.startsWith('<!DOCTYPE html>') && htmlOut.includes('</html>'), 'html 是完整文档');
assert(!/https?:\/\//.test(htmlOut), 'html 无外链 URL');
assert(!/<link|<script|src=/i.test(htmlOut), 'html 无 link/script/src');
assert(htmlOut.includes('<style>'), 'html 内联 style');

// ── 6. --explain：台账 ────────────────────────────────────────────────
const chart = { ...doc };
const rows = explainRows(chart);
assert(rows.length > 20, `explain 台账条目 >20（实际 ${rows.length}）`);
assert(rows.every((r) => typeof r.rule === 'string' && r.rule.length > 0 && typeof r.source === 'string' && r.source.length > 0), '每条台账都有 rule/source');
assert(rows.some((r) => r.path === 'prov.year' && String(r.value) === '己巳'), '台账含年柱来源');
assert(rows.some((r) => r.path.startsWith('reading.notes[')), '台账含断语来源');
assert(rows.some((r) => r.path === 'reading.geju' && String(r.value) === '正官格'), '台账含格局来源');

const textExplain = run(opts({ explain: true }));
assert(textExplain.includes('依据（--explain）') && textExplain.includes('共 '), 'text + explain 追加台账');
assert(textExplain.indexOf('依据（--explain）') > textExplain.indexOf('关键出处'), '台账在报告之后');

const jsonExplain = JSON.parse(run(opts({ out: 'json', explain: true })));
assert(Array.isArray(jsonExplain.explain) && jsonExplain.explain.length > 20, 'json + explain 有 explain 数组');
eq(jsonExplain.pillars.map((p) => p.gz).join('/'), '己巳/丙子/丙寅/戊子', 'json + explain 不改变盘');

const htmlExplain = run(opts({ out: 'html', explain: true }));
assert(htmlExplain.includes('依据（--explain）'), 'html + explain 有台账段');
assert(htmlExplain.trimEnd().endsWith('</html>'), 'html + explain 仍是完整文档');
assert(!/https?:\/\//.test(htmlExplain) && !/<link|<script|src=/i.test(htmlExplain), 'html + explain 无外链');
eq(appendHtmlExplain('<html><body></body></html>', []).indexOf('explain') > 0, true, 'appendHtmlExplain 插在 </body> 前');

// ── 7. --compare：两口径并列 ─────────────────────────────────────────
const cin = parseArgv(['--date', '2024-02-04 16:26', '--sex', 'male']).input;
const cmp = compareCharts(cin);
eq(cmp.lunarJs.pillars.map((p) => p.gz).join('/'), '癸卯/乙丑/戊戌/庚申', 'compare lunar-js 侧四柱');
eq(cmp.wz.pillars.map((p) => p.gz).join('/'), '甲辰/丙寅/戊戌/庚申', 'compare wz 侧四柱');
assert(cmp.diffs.length > 0, `有差异（${cmp.diffs.length} 项）`);
assert(cmp.diffs.some((d) => d.field === '四柱'), '差异含四柱');
assert(cmp.diffs.every((d) => d.field && d.note), '每条差异都有字段名与说明');
assert(cmp.diffs.some((d) => d.note.includes('D3')), '差异说明引用 D3');

const cmpText = renderCompareText(cmp);
assert(cmpText.includes('口径对比') && cmpText.includes('差异'), 'compare text 有抬头与差异段');
assert(cmpText.includes('lunar-js') && cmpText.includes('wz'), 'compare text 两列都在');
const dw = (s) => {
  let w = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    const wide = (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0xa4cf)
      || (cp >= 0xac00 && cp <= 0xd7a3) || (cp >= 0xf900 && cp <= 0xfaff)
      || (cp >= 0xfe30 && cp <= 0xfe4f) || (cp >= 0xff00 && cp <= 0xff60);
    w += wide ? 2 : 1;
  }
  return w;
};
const wideLines = cmpText.split('\n').filter((l) => dw(l) > 78);
assert(wideLines.length === 0, `compare text 每行显示宽度 ≤78（超宽 ${wideLines.length} 行：${JSON.stringify(wideLines[0] || '')}）`);

const cmpHtml = renderCompareHtml(cmp);
assert(cmpHtml.startsWith('<!DOCTYPE html>') && cmpHtml.includes('</html>'), 'compare html 完整文档');
assert(!/https?:\/\//.test(cmpHtml) && !/<link|<script|src=/i.test(cmpHtml), 'compare html 无外链');
assert(cmpHtml.includes('<style>'), 'compare html 内联样式');

// 无差异场景（wz 未覆盖 1990 年节气）
const cmpSame = compareCharts(parseArgv(['--date', '1990-01-01 00:00', '--sex', 'male']).input);
eq(cmpSame.diffs, [], '两口径一致的例子无差异项');
assert(renderCompareText(cmpSame).includes('无差异'), 'compare text 明说无差异');

// compare + json / html / explain
const cmpJson = JSON.parse(run({ input: cin, out: 'json', explain: false, compare: true }));
eq(Object.keys(cmpJson).join(','), 'input,lunarJs,wz,diffs', 'compare json 顶层字段');
assert(cmpJson.diffs.length > 0, 'compare json 带差异');
const cmpJsonEx = JSON.parse(run({ input: cin, out: 'json', explain: true, compare: true }));
assert(cmpJsonEx.explain && Array.isArray(cmpJsonEx.explain.lunarJs), 'compare json + explain 两侧台账');
const cmpHtml2 = run({ input: cin, out: 'html', explain: true, compare: true });
assert(cmpHtml2.includes('依据 · lunar-js') && cmpHtml2.includes('依据 · wz'), 'compare html + explain 两侧台账');
assert(!/https?:\/\//.test(cmpHtml2), 'compare html + explain 无外链');
const cmpText2 = run({ input: cin, out: 'text', explain: true, compare: true });
assert(cmpText2.includes('依据 · lunar-js（--explain）'), 'compare text + explain');

// ── 8. 帮助文本 ───────────────────────────────────────────────────────
for (const k of ['--date', '--mode', '--sex', '--lng', '--tz', '--truesolar', '--late-zi',
  '--jieqi-source', '--rysl', '--out', '--explain', '--compare', '--help']) {
  assert(USAGE.includes(k), `用法含 ${k}`);
}

done('bin/bazi');
