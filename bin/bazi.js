#!/usr/bin/env node
// bin/bazi.js —— 命令行入口（契约 §3.19 / docs/CLI.md）
//
//   node bin/bazi.js --date "1990-01-01 00:00" [选项]
//
// 参数（docs/CLI.md）：--date --mode --sex --lng --tz --truesolar --late-zi
//                      --jieqi-source --rysl --out --explain --compare --help
// 扩展（本文件新增，已写进 docs/CHANGELOG.md）：
//   --ref-year <年>   流年参考年（默认取引擎冻结年 2026；绝不使用系统时间）
//
// 铁律：零运行时依赖（node:path / node:url + 本仓模块）；不联网；不读系统时间；
//       输出确定（同一入参逐字节一致）。
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cast, ENGINE, DEFAULT_REF_YEAR } from '../src/index.js';
import { RYSL } from '../src/input/normalize.js';
import { render as renderJson } from '../src/out/render-json.js';
import { render as renderText } from '../src/out/render-text.js';
import { render as renderHtml } from '../src/out/render-html.js';
import { renderReport } from '../src/out/render-report.js';
import { renderBrief } from '../src/out/render-brief.js';
import { renderFinal, assertSamePerson } from '../src/out/render-final.js';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fmtMin } from '../src/util/moment.js';

const POS = ['年柱', '月柱', '日柱', '时柱'];
const SEX_ALIAS = { male: 'male', female: 'female', m: 'male', f: 'female', 男: 'male', 女: 'female' };

export const USAGE = `离线八字引擎 ${ENGINE.version} —— 命令行

用法：
  node bin/bazi.js --date "1990-01-01 00:00" [选项]

必填：
  --date <值>            公历 "YYYY-MM-DD HH:mm[:ss]"
                         或农历 "lunar:YYYY-MM-DD[:leap] HH:mm"

选项：
  --mode <solar|lunar>   录入口径（默认 solar；--date 带 lunar: 前缀时自动为 lunar）
  --sex <male|female>    性别（**必填**，决定大运顺逆）
  --lng <度数>           东经经度（默认 120.0；负数为西经）
  --tz <480|+08:00>      时区偏移（默认 480 分钟）
  --truesolar <on|off>   真太阳时修正（默认 off，见自审 P1-2；需要时显式开 on）
  --late-zi <on|off>     早晚子时（默认 off；on=23:00–24:00 作当日夜子时）
  --jieqi-source <源>    lunar-js | wz（默认 lunar-js）
  --caliber <口径>       wenzhen | zhuqiao
                         wenzhen＝问真口径（排盘默认恒开，写出来只是显式声明）；
                         zhuqiao＝在上面那套排盘之上再启用朱鹊桥旺弱＋解释层。
                         只接受这两个值；其余拼写直接报错（HB-01）
  --xiaoyun <child|full> 小运口径（默认 child）。依据《三命通会·论小运》：
                         「大运司十年之休咎，小运掌一岁之灾祥…童限未交大运，专用此法」。
                         child＝童限：从出生年排到交第一步大运那年（含）；
                         full＝排 110 柱（旧行为，供需要者）
  --rysl <流派>          zipingzhenquan | sanmingtonghui | yuanhaiziping |
                         shenfengtongkao | xingpinghuihai | wanyuwu
                         （默认 zipingzhenquan）
  --out <json|text|html|report|brief|final> 输出格式
                         brief＝解读包（给模型读）；final＝成品（需配 --reading）
                         report=LEGACY（手写解读，已被 final 取代，勿用于新报告）
  --reading <文件>      配合 --out final：模型写好的人话解读（Markdown）
  --compact             配合 --out brief：精简模式（去锚点原文，供模型读）
  --explain              追加每条结论的依据（rule / source / basis）
  --compare              同一输入并列 lunar-js 与 wz 两种口径的盘与差异
  --ref-year <年>        流年参考年（默认 ${DEFAULT_REF_YEAR}）
  --help                 本帮助

示例：
  node bin/bazi.js --date "1990-01-01 00:00" --out text
  node bin/bazi.js --date "2023-03-16 23:28" --jieqi-source wz --sex female --out json
  node bin/bazi.js --date "lunar:2023-02-25:leap 16:28" --lng 103.85 --compare
`;

// ── 文本宽度（中文按双宽；仅用于 CLI 自身的对比/依据排版）────────────────
function isWide(cp) {
  return (cp >= 0x1100 && cp <= 0x115f)
    || (cp >= 0x2e80 && cp <= 0xa4cf)
    || (cp >= 0xac00 && cp <= 0xd7a3)
    || (cp >= 0xf900 && cp <= 0xfaff)
    || (cp >= 0xfe30 && cp <= 0xfe4f)
    || (cp >= 0xff00 && cp <= 0xff60)
    || (cp >= 0xffe0 && cp <= 0xffe6);
}
function width(s) {
  let w = 0;
  for (const ch of String(s)) w += isWide(ch.codePointAt(0)) ? 2 : 1;
  return w;
}
function padTo(s, w) {
  const str = String(s);
  return str + ' '.repeat(Math.max(0, w - width(str)));
}
function ellipsis(s, w) {
  const str = String(s);
  if (width(str) <= w) return str;
  let out = '';
  let used = 0;
  for (const ch of str) {
    const cw = isWide(ch.codePointAt(0)) ? 2 : 1;
    if (used + cw > w - 1) break;
    out += ch;
    used += cw;
  }
  return out + '…';
}
function wrap(s, w) {
  const out = [];
  let line = '';
  let used = 0;
  for (const ch of String(s).replace(/\r\n?/g, '\n')) {
    if (ch === '\n') { out.push(line); line = ''; used = 0; continue; }
    const cw = isWide(ch.codePointAt(0)) ? 2 : 1;
    if (used + cw > w && line !== '') { out.push(line); line = ''; used = 0; }
    line += ch;
    used += cw;
  }
  out.push(line);
  return out;
}
const RULE = '─'.repeat(74);

// ── 参数解析 ────────────────────────────────────────────────────────────
const KNOWN = new Set(['date', 'mode', 'sex', 'lng', 'tz', 'truesolar', 'late-zi', 'jieqi-source', 'rysl', 'caliber', 'out', 'ref-year', 'reading', 'compact', 'xiaoyun']);

function parseBool(v, name) {
  const s = String(v).trim().toLowerCase();
  if (['on', 'true', '1', 'yes', 'y'].includes(s)) return true;
  if (['off', 'false', '0', 'no', 'n'].includes(s)) return false;
  throw new Error(`--${name} 只接受 on/off，收到 "${v}"`);
}

function parseTz(v) {
  const s = String(v).trim();
  let m = /^([+-])(\d{1,2}):(\d{2})$/.exec(s);
  if (m) {
    const sign = m[1] === '-' ? -1 : 1;
    return sign * (Number(m[2]) * 60 + Number(m[3]));
  }
  m = /^([+-])(\d{1,2})$/.exec(s);
  if (m) return (m[1] === '-' ? -1 : 1) * Number(m[2]) * 60;
  if (/^[+-]?\d+$/.test(s)) return Number(s);
  throw new Error(`--tz 需为分钟数或 ±HH:MM，收到 "${v}"`);
}

/**
 * 解析 --date：公历 "YYYY-MM-DD HH:mm[:ss]"，农历 "lunar:YYYY-MM-DD[:leap] HH:mm"。
 * 返回 {mode, y,m,d,h,mi,s,isLeap}；月/日越界交给 normalize 报 E_INVALID_DATE。
 */
export function parseDateArg(raw, modeHint) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) throw new Error('--date 不能为空');
  const parts = s.split(/\s+/);
  if (parts.length > 2) throw new Error(`--date 里空格太多：${s}`);
  let dateStr = parts[0];
  const timeStr = parts[1];

  let mode = modeHint || 'solar';
  if (/^lunar:/i.test(dateStr)) {
    mode = 'lunar';
    dateStr = dateStr.replace(/^lunar:/i, '');
  }
  let isLeap = false;
  if (/:leap$/i.test(dateStr)) {
    isLeap = true;
    dateStr = dateStr.replace(/:leap$/i, '');
  }
  const dm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateStr);
  if (!dm) throw new Error(`--date 日期部分需为 YYYY-MM-DD（农历可加 :leap），收到 "${parts[0]}"`);
  if (!timeStr) throw new Error('E_UNKNOWN_TIME: --date 必须明确提供出生时分，未知时辰不能补零');
  const tm = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(timeStr);
  if (!tm) throw new Error(`--date 时间部分需为 HH:mm[:ss]，收到 "${timeStr}"`);

  return {
    mode: mode === 'lunar' ? 'lunar' : 'solar',
    y: Number(dm[1]),
    m: Number(dm[2]),
    d: Number(dm[3]),
    h: Number(tm[1]),
    mi: Number(tm[2]),
    s: Number(tm[3] || 0),
    isLeap,
  };
}

/**
 * argv → {help, input, out, explain, compare}
 * @param {string[]} argv 不含 node 与脚本名
 */
export function parseArgv(argv) {
  const raw = {};
  const flags = new Set();
  for (let i = 0; i < argv.length; i++) {
    const a = String(argv[i]);
    if (!a.startsWith('--')) throw new Error(`无法识别的参数 "${a}"（选项都以 -- 开头）`);
    let key = a.slice(2);
    let val = null;
    const eq = key.indexOf('=');
    if (eq > -1) {
      val = key.slice(eq + 1);
      key = key.slice(0, eq);
    }
    if (key === 'help' || key === 'h') { flags.add('help'); continue; }
    if (key === 'explain' || key === 'compare' || key === 'compact') {
      // 布尔开关也认显式取值：--compact=false 不该反而打开（审计 L1，2026-11-11）。
      // 只接受 on/off/true/false/1/0；其它取值当场报错，不猜。
      if (val != null) {
        const v = String(val).trim().toLowerCase();
        const map = { on: true, '1': true, true: true, off: false, '0': false, false: false };
        if (!(v in map)) throw new Error(`--${key} 只接受 on/off（或 true/false），收到 "${val}"`);
        if (map[v]) flags.add(key);
      } else {
        flags.add(key);
      }
      continue;
    }
    if (key === 'lateZi') key = 'late-zi';
    if (key === 'jieqiSource') key = 'jieqi-source';
    if (key === 'refYear') key = 'ref-year';
    if (!KNOWN.has(key)) throw new Error(`未知参数 --${key}（--help 看用法）`);
    if (val == null) {
      val = argv[i + 1];
      if (val == null || String(val).startsWith('--')) throw new Error(`--${key} 缺少取值`);
      i++;
    }
    raw[key] = String(val);
  }

  if (flags.has('help') && raw.date == null) {
    return { help: true, input: null, out: 'text', explain: false, compare: false };
  }
  if (raw.date == null) throw new Error('缺少 --date（--help 看用法）');

  const modeRaw = raw.mode == null ? null : String(raw.mode);
  if (modeRaw != null && !['solar', 'lunar'].includes(modeRaw)) {
    throw new Error(`--mode 只支持 solar / lunar（mode=pillars 的反查模块 src/read/anticipate.js 未交付，见 docs/CHANGELOG.md）`);
  }
  const date = parseDateArg(raw.date, modeRaw);

  // 性别必填：它决定大运顺逆，猜错会让整条大运序列反过来（自审 P1-1）
  if (raw.sex == null) throw new Error('--sex 必填（male / female）。性别决定大运顺逆，不能默认。');
  const sexRaw = String(raw.sex).trim().toLowerCase();
  const sex = SEX_ALIAS[sexRaw];
  if (!sex) throw new Error(`--sex 只接受 male / female，收到 "${raw.sex}"`);

  const out = raw.out == null ? 'text' : String(raw.out).toLowerCase();
  if (!['json', 'text', 'html', 'report', 'brief', 'final'].includes(out)) throw new Error(`--out 只支持 json / text / html / report(LEGACY) / brief / final，收到 "${raw.out}"`);

  // --caliber 只接受已知值（HB-01）：拼错不能静默降级。
  //   wenzhen = 问真口径；引擎的排盘/格局本来就恒用这套，写出来只是**显式声明**，
  //             不会额外启用任何层（所以它和省略 --caliber 得到的盘相同）。
  //   zhuqiao = 在上面那套排盘之上再启用朱鹊桥旺弱 + 解释层（真正会改变输出的只有它）。
  //   其余取值（"foo"、"zhuoqiao"…）会让解读层静默为空，故直接报错退出非零。
  // --jieqi-source / --rysl 以前落在 normalize 里报 E_INVALID_INPUT（退出码 1）；
  // 其余枚举参数都在 CLI 层报「参数错误」退出码 2。这里补齐，保持同一类错误同一种出口。
  const JIEQI_SOURCES = ['lunar-js', 'wz'];
  if (raw['jieqi-source'] != null && !JIEQI_SOURCES.includes(String(raw['jieqi-source']).trim())) {
    throw new Error(`--jieqi-source 只接受 ${JIEQI_SOURCES.join(' / ')}，收到 "${raw['jieqi-source']}"`);
  }
  if (raw.rysl != null && !RYSL.includes(String(raw.rysl).trim())) {
    throw new Error(`--rysl 只接受 ${RYSL.join(' / ')}，收到 "${raw.rysl}"`);
  }

  const CALIBERS = ['wenzhen', 'zhuqiao'];
  let caliber = null;
  if (raw.caliber != null) {
    const c = String(raw.caliber).trim().toLowerCase();
    if (!CALIBERS.includes(c)) {
      throw new Error(`--caliber 只接受 ${CALIBERS.join(' / ')}，收到 "${raw.caliber}"（拼错会静默关闭解读层，所以不放行）`);
    }
    caliber = c;
  }

  // 小运口径（HB-13）：child=童限（默认）；full=旧 110 柱。非法值直接报错，不静默降级。
  const XIAOYUN_MODES = ['child', 'full'];
  const xiaoyunMode = raw.xiaoyun == null ? 'child' : String(raw.xiaoyun).trim().toLowerCase();
  if (!XIAOYUN_MODES.includes(xiaoyunMode)) {
    throw new Error(`--xiaoyun 只接受 ${XIAOYUN_MODES.join(' / ')}，收到 "${raw.xiaoyun}"（童限口径是默认，别写错）`);
  }

  const lng = raw.lng == null ? 120.0 : Number(raw.lng);
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw new Error(`--lng 必须是 -180..180 的数字，收到 "${raw.lng}"`);

  const tzOffsetMin = raw.tz == null ? 480 : parseTz(raw.tz);
  if (!Number.isInteger(tzOffsetMin) || Math.abs(tzOffsetMin) > 1440) throw new Error(`--tz 超出范围：${raw.tz}`);

  const refYear = raw['ref-year'] == null ? DEFAULT_REF_YEAR : Number(raw['ref-year']);
  if (!Number.isInteger(refYear) || refYear < 1900 || refYear > 2100) {
    throw new Error(`--ref-year 必须是 1900..2100 的整数，收到 "${raw['ref-year']}"`);
  }

  // 不许静默忽略：这些写法不报错，但要让调用方在 stderr 看见（不改变输出）。
  const notes = [];
  if (raw.reading != null && out !== 'final') notes.push('警告：--reading 只有配合 --out final 才生效，本次已忽略');
  if (flags.has('compact') && out !== 'brief') notes.push('警告：--compact 只有配合 --out brief 才生效，本次已忽略');
  if (flags.has('explain') && !['json', 'text', 'html'].includes(out)) {
    notes.push('警告：--explain 只对 json / text / html 生效，本次已忽略');
  }
  if (!/\s+\d{1,2}:\d{1,2}/.test(String(raw.date == null ? '' : raw.date))) {
    notes.push('警告：--date 未给时刻，按 00:00 计算（时柱由该时刻定；时辰已知请补 HH:mm）');
  }

  const input = {
    mode: date.mode,
    solar: date.mode === 'solar' ? { y: date.y, m: date.m, d: date.d, h: date.h, mi: date.mi, s: date.s } : null,
    lunar: date.mode === 'lunar'
      ? { y: date.y, m: date.m, d: date.d, isLeap: date.isLeap, h: date.h, mi: date.mi, s: date.s }
      : null,
    pillars: null,
    sex,
    lng,
    tzOffsetMin,
    // 默认关（D11）：经度误差会让时柱整根翻转，见自审 P1-2
    truesolar: raw.truesolar == null ? false : parseBool(raw.truesolar, 'truesolar'),
    lateZi: raw['late-zi'] == null ? false : parseBool(raw['late-zi'], 'late-zi'),
    jieqiSource: raw['jieqi-source'] == null ? 'lunar-js' : String(raw['jieqi-source']),
    caliber,
    xiaoyunMode,
    rysl: raw.rysl == null ? 'zipingzhenquan' : String(raw.rysl),
    refYear,
  };

  return {
    help: flags.has('help'),
    input,
    out,
    explain: flags.has('explain'),
    compare: flags.has('compare'),
    reading: raw.reading == null ? null : String(raw.reading),
    compact: flags.has('compact'),
    notes,
  };
}

// ── --explain：把 chart 里所有 prov/rule-source 结论摊平成台账 ──────────
/**
 * 遍历 chart，收集所有带 rule+source 的结论（prov() 包装或 note/detail 条目）。
 * 顺序即对象遍历顺序（确定性）；同一对象引用只列一次。
 */
export function explainRows(chart) {
  const rows = [];
  const seen = new WeakSet();
  const walk = (node, at) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${at}[${i}]`));
      return;
    }
    if (seen.has(node)) return;
    seen.add(node);
    if (node.rule && node.source) {
      rows.push({
        path: at,
        value: Object.prototype.hasOwnProperty.call(node, 'value') ? node.value : (node.name == null ? '' : node.name),
        rule: node.rule,
        source: node.source,
        basis: node.basis || '',
      });
      return; // prov 包装对象不再下钻
    }
    for (const k of Object.keys(node)) walk(node[k], at ? `${at}.${k}` : k);
  };
  walk(chart, '');
  return rows;
}

export function renderExplainText(rows, title = '依据（--explain）') {
  const lines = ['', RULE, title];
  rows.forEach((r, i) => {
    lines.push(`  [${i + 1}] ${r.path}`);
    if (r.value !== '' && r.value != null) {
      const v = typeof r.value === 'object' ? JSON.stringify(r.value) : String(r.value);
      for (const l of wrap(`值    ${v}`, 68)) lines.push('      ' + l);
    }
    lines.push(`      规则 ${r.rule}`);
    lines.push(`      出处 ${r.source}`);
    if (r.basis) for (const l of wrap(`依据 ${r.basis}`, 68)) lines.push('      ' + l);
  });
  lines.push(`  共 ${rows.length} 条结论带出处`);
  return lines.join('\n') + '\n';
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);

export function renderExplainHtml(rows, title = '依据（--explain）') {
  const body = rows.map((r, i) => {
    const v = r.value === '' || r.value == null ? ''
      : `<span class="v">${esc(typeof r.value === 'object' ? JSON.stringify(r.value) : r.value)}</span>`;
    return `<li><p class="p">[${i + 1}] ${esc(r.path)} ${v}</p>`
      + `<p class="m">规则 ${esc(r.rule)}</p>`
      + `<p class="m">出处 ${esc(r.source)}</p>`
      + (r.basis ? `<p class="m">依据 ${esc(r.basis)}</p>` : '')
      + '</li>';
  }).join('\n');
  return `<section class="explain">
<h2>${esc(title)}</h2>
<p class="n">共 ${rows.length} 条结论带出处（rule / source / basis）</p>
<ol>${body}</ol>
</section>`;
}

// 把 --explain 段落接进 render-html 的单文件输出（插在 </body> 前，不引入外链）
export function appendHtmlExplain(html, rows) {
  const section = renderExplainHtml(rows);
  const i = html.lastIndexOf('</body>');
  return i < 0 ? html + section : html.slice(0, i) + section + html.slice(i);
}

// ── --compare：同一输入并列两口径 ──────────────────────────────────────
function gzOf(chart) {
  return chart.pillars.map((p) => p.gz).join('/');
}
function atText(t) {
  return t ? fmtMin(t) : '（无）';
}
function startText(chart) {
  const s = chart.yun && chart.yun.start;
  if (!s) return '（未算）';
  return `${s.y}-${String(s.m).padStart(2, '0')}-${String(s.d).padStart(2, '0')}`;
}
function yunHead(chart) {
  return chart.yun ? chart.yun.dayun.slice(0, 3).map((d) => d.gz).join(' ') : '（未算）';
}

/**
 * 两口径对比：返回 {input, lunarJs, wz, diffs}。
 * diffs 只列**有差异**的字段，并给出为什么（D3 节气表差异 → 换柱/换起运）。
 */
export function compareCharts(input) {
  const a = cast({ ...input, jieqiSource: 'lunar-js' });
  const b = cast({ ...input, jieqiSource: 'wz' });
  const diffs = [];
  const push = (field, av, bv, note) => {
    const A = av == null ? '' : String(av);
    const B = bv == null ? '' : String(bv);
    if (A !== B) diffs.push({ field, lunarJs: A, wz: B, note });
  };

  push('四柱', gzOf(a), gzOf(b), '节气时刻差异（D3）导致换柱');
  for (let i = 0; i < 4; i++) {
    push(POS[i], a.pillars[i].gz, b.pillars[i].gz, `${POS[i]}随对应节气/节令时刻判定而变`);
  }
  push('前节气', a.resolved.jieqi.prev ? `${a.resolved.jieqi.prev.name} ${atText(a.resolved.jieqi.prev.at)}` : '（无）',
    b.resolved.jieqi.prev ? `${b.resolved.jieqi.prev.name} ${atText(b.resolved.jieqi.prev.at)}` : '（无）',
    'wz 口径覆盖已实测到的节气时刻（data/jieqi/overrides-wz.json），未覆盖项回落 lunar-js');
  push('后节气', a.resolved.jieqi.next ? `${a.resolved.jieqi.next.name} ${atText(a.resolved.jieqi.next.at)}` : '（无）',
    b.resolved.jieqi.next ? `${b.resolved.jieqi.next.name} ${atText(b.resolved.jieqi.next.at)}` : '（无）',
    '同上：节气表差 14 秒（2024 立春 16:27:07 vs 16:26:53）');
  push('起运日', startText(a), startText(b), '起运按「到节的天数」折算（D5），节气时刻差会改变起运日');
  push('交运', a.yun ? a.yun.jiaoYun : '（未算）', b.yun ? b.yun.jiaoYun : '（未算）', '交运文本随起运与节气外推变化');
  push('大运（前3步）', yunHead(a), yunHead(b), '大运自月柱起排，月柱不同则整串不同');
  push('格局', a.reading.geju ? a.reading.geju.name : '（未定）', b.reading.geju ? b.reading.geju.name : '（未定）',
    '格局由月令藏干与透干决定（D6 序判据），月柱/藏干变则格局可能变');
  push('用神', a.reading.tiaohou ? a.reading.tiaohou.yongshen.join('') : '（无）',
    b.reading.tiaohou ? b.reading.tiaohou.yongshen.join('') : '（无）',
    '调候用神按「日干+月支」查表，月支变则用神变');

  return { input, lunarJs: a, wz: b, diffs };
}

function compareLede(cmp) {
  const c = cmp.input;
  const when = c.mode === 'lunar'
    ? `农历 ${c.lunar.y}-${c.lunar.isLeap ? '闰' : ''}${c.lunar.m}-${c.lunar.d} ${String(c.lunar.h).padStart(2, '0')}:${String(c.lunar.mi).padStart(2, '0')}`
    : `公历 ${c.solar.y}-${String(c.solar.m).padStart(2, '0')}-${String(c.solar.d).padStart(2, '0')} ${String(c.solar.h).padStart(2, '0')}:${String(c.solar.mi).padStart(2, '0')}`;
  return `${when} · ${c.sex === 'female' ? '女' : '男'} · 真太阳时 ${c.truesolar ? 'on' : 'off'} · lateZi ${c.lateZi ? 'on' : 'off'}`;
}

export function renderCompareText(cmp) {
  const rows = [
    ['四柱', gzOf(cmp.lunarJs), gzOf(cmp.wz)],
    ['年柱', cmp.lunarJs.pillars[0].gz, cmp.wz.pillars[0].gz],
    ['月柱', cmp.lunarJs.pillars[1].gz, cmp.wz.pillars[1].gz],
    ['日柱', cmp.lunarJs.pillars[2].gz, cmp.wz.pillars[2].gz],
    ['时柱', cmp.lunarJs.pillars[3].gz, cmp.wz.pillars[3].gz],
    ['前节气', cmp.lunarJs.resolved.jieqi.prev ? `${cmp.lunarJs.resolved.jieqi.prev.name} ${atText(cmp.lunarJs.resolved.jieqi.prev.at)}` : '（无）',
      cmp.wz.resolved.jieqi.prev ? `${cmp.wz.resolved.jieqi.prev.name} ${atText(cmp.wz.resolved.jieqi.prev.at)}` : '（无）'],
    ['后节气', cmp.lunarJs.resolved.jieqi.next ? `${cmp.lunarJs.resolved.jieqi.next.name} ${atText(cmp.lunarJs.resolved.jieqi.next.at)}` : '（无）',
      cmp.wz.resolved.jieqi.next ? `${cmp.wz.resolved.jieqi.next.name} ${atText(cmp.wz.resolved.jieqi.next.at)}` : '（无）'],
    ['起运日', startText(cmp.lunarJs), startText(cmp.wz)],
    ['大运', yunHead(cmp.lunarJs), yunHead(cmp.wz)],
    ['格局', cmp.lunarJs.reading.geju ? cmp.lunarJs.reading.geju.name : '（未定）', cmp.wz.reading.geju ? cmp.wz.reading.geju.name : '（未定）'],
    ['用神', cmp.lunarJs.reading.tiaohou ? cmp.lunarJs.reading.tiaohou.yongshen.join('') : '（无）',
      cmp.wz.reading.tiaohou ? cmp.wz.reading.tiaohou.yongshen.join('') : '（无）'],
  ];
  const CW = 26;
  const lines = [];
  lines.push('口径对比 · ' + compareLede(cmp));
  lines.push('并列两种节气源：lunar-js（默认，lunar-javascript MIT）/ wz（问真实测覆盖）');
  lines.push(RULE);
  lines.push(padTo('字段', 10) + '  ' + padTo('lunar-js', CW) + '  ' + padTo('wz', CW));
  for (const [k, a, b] of rows) {
    lines.push(padTo(k, 10) + '  ' + padTo(ellipsis(a, CW), CW) + '  ' + padTo(ellipsis(b, CW), CW));
  }
  lines.push(RULE);
  lines.push('差异');
  if (!cmp.diffs.length) {
    lines.push('  · 无差异：wz 未覆盖本例节气时刻，两口径得盘一致。');
    lines.push('  · 说明：wz 只覆盖已实测到的节气（当前为 2024 立春），其余回落 lunar-js（D3）。');
  } else {
    cmp.diffs.forEach((d) => {
      const head = `  · ${d.field}：`;
      const body = `lunar-js = ${d.lunarJs} ｜ wz = ${d.wz}`;
      const tail = d.note ? `（${d.note}）` : '';
      const wrapped = wrap(body + tail, 70 - width(head));
      lines.push(head + wrapped[0]);
      for (let i = 1; i < wrapped.length; i++) lines.push(' '.repeat(width(head)) + wrapped[i]);
    });
  }
  const c = cmp.input;
  lines.push('');
  lines.push('说明：D3 规定默认 lunar-js；需要逐例对齐目标站点时用 --jieqi-source wz。');
  lines.push('本对比只切换 jieqiSource（lunar-js ↔ wz），其余入参一致：');
  for (const l of wrap(`${c.lng}°E / tz ${c.tzOffsetMin}min / 真太阳时 ${c.truesolar ? 'on' : 'off'} / lateZi ${c.lateZi ? 'on' : 'off'}。`, 68)) {
    lines.push('  ' + l);
  }
  return lines.join('\n') + '\n';
}

const COMPARE_CSS = `
body{margin:0;background:#12100e;color:#e8e0d2;font-family:"Songti SC","SimSun",serif;line-height:1.7}
main{max-width:900px;margin:0 auto;padding:44px 26px}
h1{font-size:21px;font-weight:600;letter-spacing:2px;margin:0 0 6px}
p.lede{color:#a89b86;margin:0 0 22px;font-size:13px}
hr{border:0;border-top:1px solid #3a3229;margin:20px 0}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{border-bottom:1px solid #2b251f;padding:7px 8px;text-align:left;vertical-align:top}
th{color:#c9a86a;font-weight:600;letter-spacing:1px}
td.k{color:#a89b86;width:88px}
.diff{color:#e5c07b}
h2{font-size:16px;color:#c9a86a;letter-spacing:1px;margin:26px 0 8px}
li{margin:0 0 10px}
.n{color:#8b7f6c;font-size:12px}
.explain{border-top:1px solid #3a3229;margin-top:30px;padding-top:18px}
.explain .p{color:#e8e0d2;margin:0}
.explain .v{color:#e5c07b}
.explain .m{color:#a89b86;font-size:12px;margin:2px 0 0}
footer{color:#6f6558;font-size:12px;margin-top:26px}
`;

export function renderCompareHtml(cmp) {
  const rows = [
    ['四柱', gzOf(cmp.lunarJs), gzOf(cmp.wz)],
    ['年柱', cmp.lunarJs.pillars[0].gz, cmp.wz.pillars[0].gz],
    ['月柱', cmp.lunarJs.pillars[1].gz, cmp.wz.pillars[1].gz],
    ['日柱', cmp.lunarJs.pillars[2].gz, cmp.wz.pillars[2].gz],
    ['时柱', cmp.lunarJs.pillars[3].gz, cmp.wz.pillars[3].gz],
    ['前节气', cmp.lunarJs.resolved.jieqi.prev ? `${cmp.lunarJs.resolved.jieqi.prev.name} ${atText(cmp.lunarJs.resolved.jieqi.prev.at)}` : '（无）',
      cmp.wz.resolved.jieqi.prev ? `${cmp.wz.resolved.jieqi.prev.name} ${atText(cmp.wz.resolved.jieqi.prev.at)}` : '（无）'],
    ['后节气', cmp.lunarJs.resolved.jieqi.next ? `${cmp.lunarJs.resolved.jieqi.next.name} ${atText(cmp.lunarJs.resolved.jieqi.next.at)}` : '（无）',
      cmp.wz.resolved.jieqi.next ? `${cmp.wz.resolved.jieqi.next.name} ${atText(cmp.wz.resolved.jieqi.next.at)}` : '（无）'],
    ['起运日', startText(cmp.lunarJs), startText(cmp.wz)],
    ['大运', yunHead(cmp.lunarJs), yunHead(cmp.wz)],
    ['格局', cmp.lunarJs.reading.geju ? cmp.lunarJs.reading.geju.name : '（未定）', cmp.wz.reading.geju ? cmp.wz.reading.geju.name : '（未定）'],
    ['用神', cmp.lunarJs.reading.tiaohou ? cmp.lunarJs.reading.tiaohou.yongshen.join('') : '（无）',
      cmp.wz.reading.tiaohou ? cmp.wz.reading.tiaohou.yongshen.join('') : '（无）'],
  ];
  const body = rows.map(([k, a, b]) => `<tr><td class="k">${esc(k)}</td><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('\n');
  const diff = cmp.diffs.length
    ? `<ul>${cmp.diffs.map((d) => `<li><span class="diff">${esc(d.field)}</span>：lunar-js = ${esc(d.lunarJs)} ｜ wz = ${esc(d.wz)}${d.note ? `（${esc(d.note)}）` : ''}</li>`).join('\n')}</ul>`
    : '<p>无差异：wz 未覆盖本例节气时刻，两口径得盘一致。wz 只覆盖已实测到的节气（当前为 2024 立春），其余回落 lunar-js（D3）。</p>';
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>口径对比 · ${esc(gzOf(cmp.lunarJs))}</title>
<style>${COMPARE_CSS}</style>
</head>
<body>
<main>
<h1>口径对比 · lunar-js / wz</h1>
<p class="lede">${esc(compareLede(cmp))}</p>
<table>
<thead><tr><th>字段</th><th>lunar-js（默认）</th><th>wz（问真实测覆盖）</th></tr></thead>
<tbody>
${body}
</tbody>
</table>
<hr>
<h2>差异</h2>
${diff}
<footer>离线八字引擎 ${esc(ENGINE.version)} · 单文件报告 · 规则与古籍均来自本地 data/，不发起任何网络请求</footer>
</main>
</body>
</html>
`;
}

// ── 输出组装 ────────────────────────────────────────────────────────────
/**
 * 跑一次 CLI：返回要写到 stdout 的字符串。
 * @param {{input:object,out:string,explain:boolean,compare:boolean}} opts
 */
export function run(opts) {
  if (opts.compare) {
    const cmp = compareCharts(opts.input);
    if (opts.out === 'json') {
      const doc = { input: cmp.input, lunarJs: cmp.lunarJs, wz: cmp.wz, diffs: cmp.diffs };
      if (opts.explain) doc.explain = { lunarJs: explainRows(cmp.lunarJs), wz: explainRows(cmp.wz) };
      return JSON.stringify(doc, null, 2) + '\n';
    }
    if (opts.out === 'html') {
      const html = renderCompareHtml(cmp);
      if (!opts.explain) return html;
      const section = renderExplainHtml(explainRows(cmp.lunarJs), '依据 · lunar-js（--explain）')
        + renderExplainHtml(explainRows(cmp.wz), '依据 · wz（--explain）');
      const i = html.lastIndexOf('</body>');
      return i < 0 ? html + section : html.slice(0, i) + section + html.slice(i);
    }
    const text = renderCompareText(cmp);
    if (!opts.explain) return text;
    return text
      + renderExplainText(explainRows(cmp.lunarJs), '依据 · lunar-js（--explain）')
      + renderExplainText(explainRows(cmp.wz), '依据 · wz（--explain）');
  }

  const chart = cast(opts.input);
  if (opts.out === 'json') {
    const doc = JSON.parse(renderJson(chart)); // 借 render-json 固定键序
    if (opts.explain) doc.explain = explainRows(chart);
    return JSON.stringify(doc, null, 2) + '\n';
  }
  if (opts.out === 'report') {
    return renderReport(chart);
  }
  if (opts.out === 'brief') {
    // HB-02：没有解读层就出不了包，这是「做不了」而不是「做完了」——必须非零退出，
    // 否则管道会把这一行提示当成解读包写进 out/briefs/，下一步模型读到一句中文提示。
    if (!chart.reading.brief) {
      throw new Error('--out brief 需要 --caliber zhuqiao：未开启解读层时没有解读包可出（不会输出占位提示）');
    }
    return renderBrief(chart, chart.reading.brief, { compact: opts.compact });
  }
  if (opts.out === 'final') {
    if (!opts.reading) throw new Error('--out final 需要 --reading <解读文件>');
    // 路径给错时给一句人话：不存在 / 是目录，都不要把 fs 的栈抛给用户（审计 L6）。
    if (!existsSync(opts.reading)) throw new Error(`--reading 指定的文件不存在：${opts.reading}`);
    if (!statSync(opts.reading).isFile()) throw new Error(`--reading 需要普通文件，收到的是目录：${opts.reading}`);
    const md = readFileSync(opts.reading, 'utf8');
    // HB-15：先把解读稿里的四柱 + 性别解出来，与命盘比对；不是同一个人就拒绝合成。
    // 不这么做的话，把女盘解读塞进男盘排盘也能「成功」产出成品（spec 005 旧 S5-04）。
    assertSamePerson(chart, md);
    return renderFinal(chart, md);
  }
  if (opts.out === 'html') {
    const html = renderHtml(chart);
    return opts.explain ? appendHtmlExplain(html, explainRows(chart)) : html;
  }
  const text = renderText(chart);
  return opts.explain ? text + renderExplainText(explainRows(chart)) : text;
}

/**
 * CLI 主入口。
 * @param {string[]} argv 不含 node 与脚本名
 * @returns {number} 退出码（0 成功 / 1 运行错误 / 2 参数错误）
 */
export function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgv(argv);
  } catch (e) {
    process.stderr.write(`参数错误：${(e && e.message) || e}\n\n${USAGE}`);
    return 2;
  }
  if (opts.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  // HB-14：--out report 是 LEGACY（被 --out final 取代）。仍可出稿，但必须让调用方
  // 在 stderr 看到弃用提示——写进 stdout 会污染 HTML 成品，所以走 stderr。
  if (opts.out === 'report') {
    process.stderr.write('警告：--out report 已弃用（LEGACY），请改用 --out final --reading <解读文件>；'
      + '本次仍按旧格式输出。\n');
  }
  for (const n of opts.notes || []) process.stderr.write(n + '\n');
  try {
    const out = run(opts);
    process.stdout.write(out.endsWith('\n') ? out : out + '\n');
    return 0;
  } catch (e) {
    process.stderr.write(`错误：${(e && e.message) || e}\n`);
    if (opts.explain) process.stderr.write('提示：--explain 只补充依据，不改变排盘。\n');
    return 1;
  }
}

// 只有被直接执行时才跑 main（被测试 import 时不执行）
const self = fileURLToPath(import.meta.url);
const invoked = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invoked === self) {
  process.exitCode = main(process.argv.slice(2));
}
