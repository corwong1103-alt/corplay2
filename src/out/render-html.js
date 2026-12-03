// src/out/render-html.js
// ─────────────────────────────────────────────────────────────
// 渲染层：单文件 HTML 报告（契约 §3.17）
//   export function render(chart): string
//
// 约束
//   · 单文件：<style> 内联，无 <link>/<script>/src/href/url()/字体 CDN
//   · 断网可完整显示；字体只走系统字体栈（宋体/思源宋体等）
//   · 零 JS、零依赖、确定性；只读 chart，不做命理推导
//   · 版式：深墨底 + 金线，克制，接近专业排盘报告而非网页模板
//   · 内容：四柱盘、基本信息、运程（大运）、解读（逐条带规则/出处）、
//           古籍原文、注意（caveats）
// ─────────────────────────────────────────────────────────────
import { plain } from '../util/prov.js';
import { fmtMin } from '../util/moment.js';

const POS_LABEL = ['年柱', '月柱', '日柱', '时柱'];
const SEX_LABEL = { male: '男', female: '女' };
const DIR_LABEL = { forward: '顺行', backward: '逆行' };

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
}

function val(v) { return plain(v); }

function str(v) {
  const x = val(v);
  return x === undefined || x === null ? '' : String(x);
}

function list(v) {
  const x = val(v);
  if (Array.isArray(x)) return x.map((y) => str(y)).filter(Boolean);
  if (x === undefined || x === null || x === '') return [];
  return String(x).split(/[\s,、]+/).filter(Boolean);
}

function chars(v) {
  const a = list(v);
  if (a.length === 1 && !/[\s,、]/.test(a[0])) {
    const cs = [...a[0]];
    if (cs.length > 1) return cs;
  }
  return a;
}

function firstDefined(...xs) {
  for (const x of xs) {
    const p = val(x);
    if (p !== undefined && p !== null && p !== '') return p;
  }
  return '';
}

function isMoment(m) {
  return !!m && typeof m === 'object'
    && typeof m.y === 'number' && typeof m.m === 'number' && typeof m.d === 'number';
}

// ── 规范化 chart → 视图（只做取值与排版，不推导命理） ──────────
function viewPillars(chart) {
  const raw = Array.isArray(chart.pillars) ? chart.pillars.slice(0, 4) : [];
  const d = chart.derive || chart.derived || {};
  const at = (name, i) => (Array.isArray(d[name]) ? d[name][i] : undefined);
  const out = [];
  for (let i = 0; i < 4; i += 1) {
    const p = raw[i] && typeof raw[i] === 'object' ? raw[i] : {};
    const gan = str(p.gan);
    const zhi = str(p.zhi);
    out.push({
      label: POS_LABEL[i],
      gz: str(p.gz) || gan + zhi,
      gan,
      zhi,
      ss: str(firstDefined(p.ss, p.shiShen, at('ss', i))) || (i === 2 ? '日主' : ''),
      cg: chars(firstDefined(p.cg, p.cangGan, at('cg', i))),
      cgss: list(firstDefined(p.cgss, p.fuXing, at('cgss', i))),
      changSheng: str(firstDefined(p.changSheng, p.xingYun, p.cs, at('changSheng', i))),
      ziZuo: str(firstDefined(p.ziZuo, at('ziZuo', i))),
      kongWang: kongWangOf(chart, p, i),
      nayin: str(firstDefined(p.nayin, at('nayin', i))),
      shensha: list(firstDefined(p.shensha, chart.shensha && chart.shensha.byPillar && chart.shensha.byPillar[i]))
    });
  }
  return out;
}

function kongWangOf(chart, pillar, i) {
  const own = val(pillar.kongWang);
  if (typeof own === 'string' && own) return own;
  if (own && typeof own === 'object') return i === 0 ? str(own.byYear) : i === 2 ? str(own.byDay) : '';
  const d = chart.derive || chart.derived || {};
  const kw = val(firstDefined(d.kongWang, chart.kongWang));
  if (typeof kw === 'string') return i === 2 ? kw : '';
  if (kw && typeof kw === 'object') return i === 0 ? str(kw.byYear) : i === 2 ? str(kw.byDay) : '';
  return '';
}

function viewYun(chart) {
  const y = chart.yun || {};
  return {
    direction: str(y.direction),
    start: y.start && typeof y.start === 'object' ? y.start : null,
    jiaoYun: str(y.jiaoYun),
    dayun: Array.isArray(y.dayun) ? y.dayun.filter((x) => x && typeof x === 'object') : [],
    xiaoyun: Array.isArray(y.xiaoyun) ? y.xiaoyun.filter((x) => x && typeof x === 'object') : [],
    caveats: list(y.caveats)
  };
}

function ageRange(d) {
  const a = val(d.startAge);
  const b = val(d.endAge);
  if (typeof a === 'number' && typeof b === 'number') return `${a}–${b}`;
  if (typeof a === 'number') return `${a}+`;
  return '';
}

// 交叉核对的「现行」标注：仅按 参考年 − 出生年 落在区间内做导航标记
function currentDayunIndex(chart, dayun) {
  const refYear = val((chart.input || {}).refYear);
  const civil = (chart.resolved || {}).civil || (chart.input || {}).solar;
  if (typeof refYear !== 'number' || !isMoment(civil)) return -1;
  const age = refYear - civil.y;
  return dayun.findIndex((d) => {
    const a = val(d.startAge);
    const b = val(d.endAge);
    return typeof a === 'number' && typeof b === 'number' && age >= a && age < b;
  });
}

function gzWithNayin(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const gz = str(obj.gz);
  if (!gz) return '';
  const nayin = str(obj.nayin);
  return nayin ? `${gz}（${nayin}）` : gz;
}

// ── 版式片段 ─────────────────────────────────────────────────
const CSS = `
:root{
  --ink:#0b0d11;
  --ink-2:#0f1218;
  --panel:#12151c;
  --panel-2:#171b24;
  --gold:#c8a662;
  --gold-deep:#8f7642;
  --gold-line:rgba(200,166,98,.30);
  --gold-faint:rgba(200,166,98,.14);
  --paper:#e9e4d8;
  --paper-2:#c7c0af;
  --muted:#8b8474;
  --serif:"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",Georgia,"Times New Roman",serif;
  --sans:"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",system-ui,-apple-system,"Segoe UI",sans-serif;
}
*{box-sizing:border-box;}
html{background:var(--ink);}
body{
  margin:0;color:var(--paper);background-color:var(--ink);
  background-image:linear-gradient(180deg,rgba(200,166,98,.055),rgba(200,166,98,0) 380px);
  font-family:var(--serif);font-size:15.5px;line-height:1.75;
  -webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;
}
.sheet{max-width:880px;margin:0 auto;padding:62px 48px 72px;}

/* 抬头 */
.masthead{padding-bottom:6px;}
.brand{margin:0 0 20px;font-family:var(--sans);font-size:10.5px;letter-spacing:.42em;color:var(--gold);text-transform:uppercase;}
.pillars-title{margin:0 0 14px;font-size:42px;line-height:1.18;font-weight:500;letter-spacing:.04em;color:var(--paper);}
.pillars-title .sep{color:var(--gold-deep);font-size:.62em;padding:0 .22em;vertical-align:.12em;}
.lede{margin:0;color:var(--paper-2);font-size:13.5px;letter-spacing:.02em;}
.lede .dot{color:var(--gold-deep);padding:0 .7em;}
.hairline{height:1px;margin-top:26px;background:linear-gradient(90deg,var(--gold),rgba(200,166,98,.04) 72%,rgba(200,166,98,0));}

/* 分节 */
.block{border-top:1px solid var(--gold-faint);margin-top:40px;padding-top:26px;}
.sec-head{display:flex;align-items:baseline;gap:12px;margin:0 0 20px;}
.sec-num{font-family:var(--sans);font-size:10.5px;letter-spacing:.24em;color:var(--gold-deep);}
.sec-head h2{margin:0;font-size:17px;font-weight:500;letter-spacing:.24em;color:var(--paper);}
.sec-en{margin-left:auto;font-family:var(--sans);font-size:9px;letter-spacing:.32em;color:var(--muted);text-transform:uppercase;}

/* 四柱盘 */
.chart{width:100%;border-collapse:collapse;table-layout:fixed;}
.chart th,.chart td{padding:9px 6px;text-align:center;vertical-align:middle;}
.chart thead th{font-family:var(--sans);font-size:10.5px;font-weight:400;letter-spacing:.28em;color:var(--gold);border-bottom:1px solid var(--gold-line);padding-bottom:11px;}
.chart th.rowhead{width:64px;text-align:right;padding-right:16px;font-family:var(--sans);font-size:10.5px;font-weight:400;letter-spacing:.18em;color:var(--muted);white-space:nowrap;}
.chart td{border-left:1px solid var(--gold-faint);}
.chart tbody tr:first-child td,.chart tbody tr:first-child th{border-top:0;}
.chart .glyph{font-size:33px;line-height:1.1;letter-spacing:.04em;}
.chart .stem .glyph{color:var(--gold);}
.chart .branch .glyph{color:var(--paper);}
.chart .tss{font-size:13.5px;color:var(--paper-2);letter-spacing:.06em;}
.chart .cg{font-size:15px;color:var(--paper-2);letter-spacing:.16em;}
.chart .sub{font-size:12.5px;color:var(--muted);letter-spacing:.08em;}
.chart .nayin{font-size:13px;color:var(--paper-2);}
.tag{display:inline-block;margin:2px 3px;padding:1px 6px;border:1px solid var(--gold-faint);font-family:var(--sans);font-size:10.5px;letter-spacing:.1em;color:var(--paper-2);line-height:1.6;white-space:nowrap;}
.dim{color:var(--muted);}

/* 基本信息 */
.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:var(--gold-faint);border:1px solid var(--gold-faint);}
.facts>div{background:var(--panel);padding:13px 16px;}
.facts dt{margin:0 0 4px;font-family:var(--sans);font-size:10px;font-weight:400;letter-spacing:.26em;color:var(--gold);}
.facts dd{margin:0;font-size:13.5px;line-height:1.65;color:var(--paper-2);}

/* 运程 */
.cycle-note{margin:0 0 16px;font-size:13px;color:var(--paper-2);letter-spacing:.02em;}
.cycles{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(94px,1fr));gap:8px;margin:0;padding:0;}
.cycles li{position:relative;padding:13px 8px 12px;border:1px solid var(--gold-faint);border-top:1px solid var(--gold-line);background:var(--panel);text-align:center;}
.cycles li.current{background:var(--panel-2);border-color:var(--gold-line);}
.cycles .age{display:block;font-family:var(--sans);font-size:10px;letter-spacing:.14em;color:var(--muted);}
.cycles .gz{display:block;margin:2px 0 1px;font-size:23px;line-height:1.35;letter-spacing:.08em;color:var(--paper);}
.cycles .ss{display:block;font-family:var(--sans);font-size:10.5px;letter-spacing:.12em;color:var(--gold);opacity:.92;}
.current-mark{display:block;margin-top:5px;font-family:var(--sans);font-size:9px;letter-spacing:.24em;color:var(--gold-deep);}
.legend{margin:14px 0 0;font-family:var(--sans);font-size:10.5px;line-height:1.7;letter-spacing:.04em;color:var(--muted);}
.xiaoyun{margin:16px 0 0;font-size:13px;color:var(--paper-2);letter-spacing:.04em;}
.xiaoyun b{font-family:var(--sans);font-weight:400;font-size:10px;letter-spacing:.22em;color:var(--gold);margin-right:.8em;}

/* 解读 */
.duo{display:grid;grid-template-columns:1.35fr 1fr;gap:18px;}
.panel{border:1px solid var(--gold-faint);background:var(--panel);padding:20px 22px 18px;}
.panel h3{margin:0 0 10px;font-family:var(--sans);font-size:10px;font-weight:400;letter-spacing:.28em;color:var(--gold);}
.panel .headline{margin:0 0 8px;font-size:26px;line-height:1.3;letter-spacing:.06em;color:var(--paper);}
.panel .path{margin:0 0 10px;font-size:12.5px;line-height:1.7;color:var(--muted);letter-spacing:.02em;}
.prov{margin:0;font-family:var(--sans);font-size:10.5px;line-height:1.85;letter-spacing:.04em;color:var(--muted);}
.prov b{font-weight:400;color:var(--gold-deep);letter-spacing:.16em;margin-right:.5em;}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px;padding:0;list-style:none;}
.chips li{padding:1px 12px;border:1px solid var(--gold-line);font-size:19px;line-height:1.6;color:var(--gold);}
.sub-head{margin:30px 0 8px;font-family:var(--sans);font-size:10px;font-weight:400;letter-spacing:.28em;color:var(--gold);}
.mini{width:100%;border-collapse:collapse;font-size:13px;}
.mini th{padding:8px 12px;text-align:left;font-family:var(--sans);font-size:10px;font-weight:400;letter-spacing:.2em;color:var(--muted);border-bottom:1px solid var(--gold-faint);}
.mini td{padding:9px 12px;border-bottom:1px solid rgba(200,166,98,.07);color:var(--paper-2);line-height:1.65;}
.mini td.kind{color:var(--gold);letter-spacing:.08em;}
.notes{list-style:none;margin:4px 0 0;padding:0;counter-reset:note;}
.notes li{position:relative;padding:15px 0 15px 34px;border-top:1px solid rgba(200,166,98,.09);}
.notes li:first-child{border-top:0;padding-top:6px;}
.notes li::before{counter-increment:note;content:"0" counter(note);position:absolute;left:0;top:18px;font-family:var(--sans);font-size:9.5px;letter-spacing:.1em;color:var(--gold-deep);}
.notes li:first-child::before{top:9px;}
.note-text{margin:0 0 6px;font-size:15.5px;line-height:1.8;color:var(--paper);}
.basis{margin:4px 0 0;font-family:var(--sans);font-size:10.5px;line-height:1.75;letter-spacing:.03em;color:var(--muted);}
.classic{margin:6px 0 0;padding:8px 0 8px 20px;border-left:2px solid var(--gold-deep);background:linear-gradient(90deg,rgba(200,166,98,.05),rgba(200,166,98,0) 72%);}
.classic blockquote{margin:0;font-size:14.5px;line-height:1.95;color:var(--paper-2);white-space:pre-line;}
.classic figcaption{margin-top:10px;font-family:var(--sans);font-size:10.5px;letter-spacing:.14em;color:var(--muted);}
.hits{margin:8px 0 0;font-family:var(--sans);font-size:10.5px;letter-spacing:.08em;color:var(--gold-deep);}
.empty{margin:0;font-size:13px;color:var(--muted);}

/* 注意 */
.caveats ul{list-style:none;margin:0;padding:0;}
.caveats li{position:relative;padding:11px 0 11px 22px;border-top:1px solid rgba(200,166,98,.09);font-size:13.5px;line-height:1.8;color:var(--paper-2);}
.caveats li:first-child{border-top:0;padding-top:2px;}
.caveats li::before{content:"※";position:absolute;left:0;top:11px;font-size:10px;color:var(--gold-deep);}
.caveats li:first-child::before{top:2px;}

/* 页脚 */
.colophon{margin-top:52px;padding-top:20px;border-top:1px solid var(--gold-line);font-family:var(--sans);font-size:10px;line-height:1.9;letter-spacing:.12em;color:var(--muted);}
.colophon p{margin:0;}

@media (max-width:660px){
  body{overflow-x:hidden;}
  .sheet{padding:40px 20px 56px;}
  .pillars-title{font-size:28px;}
  .facts,.duo{grid-template-columns:1fr;}
  .chart .glyph{font-size:23px;}
  .chart th.rowhead{width:46px;padding-right:8px;font-size:9.5px;letter-spacing:.1em;}
  .chart th,.chart td{padding:7px 3px;}
  .chart .tss,.chart .sub{font-size:11.5px;letter-spacing:0;}
  .chart .cg{letter-spacing:.06em;}
  .tag{white-space:normal;font-size:10px;padding:1px 4px;margin:2px 2px;letter-spacing:.02em;}
  .sec-en{display:none;}
  .chips li{font-size:17px;padding:1px 10px;}
  .cycles{grid-template-columns:repeat(auto-fit,minmax(74px,1fr));}
  .cycles .gz{font-size:20px;}
  .notes li{padding-left:26px;}
}
@media print{
  html,body{background:#fff;color:#161616;}
  body{background-image:none;}
  .sheet{max-width:none;padding:0;}
  .block{border-color:#d8d0bd;}
  .chart td,.facts,.mini td,.mini th,.cycles li,.panel,.tag,.chips li{border-color:#d8d0bd;}
  .facts>div,.panel,.cycles li{background:#fff;}
  .glyph,.headline,.pillars-title,.sec-head h2,.note-text{color:#161616;}
  .stem .glyph,.chips li,.tag{color:#6d5620;}
  .sec-en,.current-mark{color:#6d5620;}
  .classic{background:none;}
}
`;

function sectionHead(num, title, en) {
  return `<div class="sec-head"><span class="sec-num">${esc(num)}</span><h2>${esc(title)}</h2>`
    + `<span class="sec-en">${esc(en)}</span></div>`;
}

function pillarsTable(pillars) {
  const head = pillars.map((p) => `<th scope="col">${esc(p.label)}</th>`).join('');
  const row = (label, cls, cells) => {
    const tds = cells.map((c) => `<td>${c || '<span class="dim">—</span>'}</td>`).join('');
    return `<tr${cls ? ` class="${cls}"` : ''}><th class="rowhead" scope="row">${esc(label)}</th>${tds}</tr>`;
  };
  const tags = pillars.map((p) => (p.shensha.length
    ? p.shensha.map((s) => `<span class="tag">${esc(s)}</span>`).join('')
    : '<span class="dim">—</span>'));

  return `<table class="chart">
  <thead><tr><th class="rowhead" scope="col">柱位</th>${head}</tr></thead>
  <tbody>
    ${row('主星', '', pillars.map((p) => `<span class="tss">${esc(p.ss)}</span>`))}
    ${row('天干', 'stem', pillars.map((p) => `<span class="glyph">${esc(p.gan)}</span>`))}
    ${row('地支', 'branch', pillars.map((p) => `<span class="glyph">${esc(p.zhi)}</span>`))}
    ${row('藏干', '', pillars.map((p) => `<span class="cg">${esc(p.cg.join(''))}</span>`))}
    ${row('副星', '', pillars.map((p) => `<span class="sub">${esc(p.cgss.join(' '))}</span>`))}
    ${row('星运', '', pillars.map((p) => `<span class="sub">${esc(p.changSheng)}</span>`))}
    ${row('自坐', '', pillars.map((p) => `<span class="sub">${esc(p.ziZuo)}</span>`))}
    ${row('空亡', '', pillars.map((p) => `<span class="sub">${esc(p.kongWang)}</span>`))}
    ${row('纳音', '', pillars.map((p) => `<span class="nayin">${esc(p.nayin)}</span>`))}
    ${row('神煞', '', tags)}
  </tbody>
</table>`;
}

function factsSection(chart, yun) {
  const input = chart.input || {};
  const resolved = chart.resolved || {};
  const extras = chart.extras || {};
  const facts = [];
  const fact = (term, detail, raw) => {
    if (!detail && !raw) return;
    facts.push(`<div><dt>${esc(term)}</dt><dd>${raw || esc(detail)}</dd></div>`);
  };

  const jq = resolved.jieqi || chart.jieqi;
  if (jq && jq.prev && jq.next && isMoment(jq.prev.at) && isMoment(jq.next.at)) {
    fact('节气', `${str(jq.prev.name)} ${fmtMin(jq.prev.at)} → ${str(jq.next.name)} ${fmtMin(jq.next.at)}`);
  } else if (str(extras.jieqiText)) {
    fact('节气', str(extras.jieqiText));
  }

  if (isMoment(resolved.trueSolar)) {
    const offset = val(resolved.offsetSec);
    fact('真太阳时', fmtMin(resolved.trueSolar)
      + (typeof offset === 'number' && offset !== 0 ? `（偏移 ${offset} 秒）` : '（未修正）'));
  }

  const yunBits = [];
  if (yun.jiaoYun) yunBits.push(yun.jiaoYun);
  if (DIR_LABEL[yun.direction]) yunBits.push(DIR_LABEL[yun.direction]);
  if (yun.start && str(yun.start.basis)) yunBits.push(str(yun.start.basis));
  fact('起运', yunBits.join(' ｜ '));

  const rysl = extras.rysl;
  if (rysl && typeof rysl === 'object') {
    const bits = [str(rysl.value), str(rysl.school)].filter(Boolean);
    fact('人元司令', bits.join(' ｜ '));
  }
  const ty = gzWithNayin(extras.taiyuan);
  const tx = gzWithNayin(extras.taixi);
  if (ty || tx) fact('胎元 / 胎息', [ty, tx].filter(Boolean).join('   ·   '));
  const mg = gzWithNayin(extras.minggong);
  const sg = gzWithNayin(extras.shenggong);
  if (mg || sg) fact('命宫 / 身宫', [mg, sg].filter(Boolean).join('   ·   '));
  if (str(extras.minggua)) fact('命卦', str(extras.minggua));
  if (extras.chengGu && typeof extras.chengGu === 'object') {
    const w = str(extras.chengGu.weight);
    const poem = str(extras.chengGu.poem);
    if (w || poem) fact('称骨', [w, poem].filter(Boolean).join(' ｜ '));
  }
  const d = chart.derive || chart.derived || {};
  const kw = val(d.kongWang) || val(chart.kongWang);
  const kwText = typeof kw === 'string' ? kw
    : kw && typeof kw === 'object' ? [str(kw.byYear) ? `年 ${str(kw.byYear)}` : '', str(kw.byDay) ? `日 ${str(kw.byDay)}` : ''].filter(Boolean).join(' · ') : '';
  if (kwText) fact('空亡', kwText);

  if (!facts.length) return '';
  return `<section class="block">
  ${sectionHead('贰', '命造', 'PARTICULARS')}
  <dl class="facts">${facts.join('')}</dl>
</section>`;
}

function yunSection(chart, yun) {
  const current = currentDayunIndex(chart, yun.dayun);
  const dir = DIR_LABEL[yun.direction] || str(yun.direction);
  const noteBits = ['大运'];
  if (dir) noteBits.push(dir);
  if (yun.jiaoYun) noteBits.push(`起运 ${yun.jiaoYun}`);
  if (yun.start && str(yun.start.basis)) noteBits.push(str(yun.start.basis));

  let body;
  if (!yun.dayun.length) {
    body = '<p class="empty">未计算（chart.yun.dayun 缺失或为空），不代填。</p>';
  } else {
    const items = yun.dayun.map((d, i) => {
      const cls = i === current ? ' class="current"' : '';
      const mark = i === current ? '<span class="current-mark">现行</span>' : '';
      return `<li${cls}><span class="age">${esc(ageRange(d))}</span>`
        + `<span class="gz">${esc(str(d.gz))}</span>`
        + `<span class="ss">${esc(str(d.ss))}</span>${mark}</li>`;
    }).join('');
    body = `<ol class="cycles">${items}</ol>`;
    body += '<p class="legend">「现行」按参考年与起运年龄区间标注，仅作阅读导航，不作断语。</p>';
  }

  let xiaoyun = '';
  if (yun.xiaoyun.length) {
    const items = yun.xiaoyun.slice(0, 10)
      .map((x) => `${esc(str(x.year))} ${esc(str(x.gz))}`).join('　');
    xiaoyun = `<p class="xiaoyun"><b>小运</b>${items}</p>`;
  }

  return `<section class="block">
  ${sectionHead('叁', '运程', 'LUCK CYCLES')}
  <p class="cycle-note">${esc(noteBits.join(' ｜ '))}</p>
  ${body}
  ${xiaoyun}
</section>`;
}

function readingSection(chart) {
  const r = chart.reading || {};
  const has = r.geju || r.tiaohou
    || (r.relations && ((r.relations.items || []).length || r.relations.summary))
    || (r.sixKin && r.sixKin.length)
    || (r.notes && r.notes.length)
    || (r.guji && r.guji.length);
  if (!has) {
    return `<section class="block">
  ${sectionHead('肆', '解读', 'READING')}
  <p class="empty">解读未生成（chart.reading 缺失或为空），不代填。</p>
</section>`;
  }

  const parts = [];

  // 格局 / 用神
  const cards = [];
  if (r.geju && typeof r.geju === 'object') {
    const g = r.geju;
    const path = Array.isArray(g.path) && g.path.length
      ? `<p class="path">${g.path.map(str).map(esc).join(' → ')}</p>` : '';
    const prov = [str(g.basis) ? `判据 ${str(g.basis)}` : '', str(g.rule), str(g.source)].filter(Boolean);
    const conf = typeof g.confidence === 'number' ? `置信 ${g.confidence}` : '';
    if (conf) prov.push(conf);
    cards.push(`<article class="panel">
      <h3>格局</h3>
      <p class="headline">${esc(str(g.name) || '未定')}</p>
      ${path}
      <p class="prov">${prov.map(esc).join(' ｜ ')}</p>
    </article>`);
  }
  if (r.tiaohou && typeof r.tiaohou === 'object') {
    const t = r.tiaohou;
    const ys = list(t.yongshen);
    const chips = ys.length ? `<ul class="chips">${ys.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : '';
    const tou = list(t.tou);
    const cang = list(t.cang);
    const tc = (tou.length || cang.length)
      ? `<p class="path">透 ${esc(tou.join('') || '无')} · 藏 ${esc(cang.join('') || '无')}</p>` : '';
    cards.push(`<article class="panel">
      <h3>用神</h3>
      ${chips}
      ${tc}
      <p class="prov">${esc(str(t.source))}</p>
    </article>`);
  }
  if (cards.length) parts.push(`<div class="duo">${cards.join('')}</div>`);

  // 干支关系
  const rel = r.relations;
  if (rel && typeof rel === 'object' && Array.isArray(rel.items) && rel.items.length) {
    const rows = rel.items.map((it) => {
      const pos = Array.isArray(it.positions)
        ? it.positions.map((n) => POS_LABEL[n] || `位${n}`).join(' · ') : '';
      return `<tr><td class="kind">${esc(str(it.kind))}</td><td>${esc(str(it.pair))}</td>`
        + `<td>${esc(pos)}</td><td>${esc(str(it.source))}</td></tr>`;
    }).join('');
    parts.push(`<h3 class="sub-head">干支关系</h3>
    <table class="mini">
      <thead><tr><th>类别</th><th>干支</th><th>落位</th><th>出处</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`);
  }

  // 十神落宫
  if (Array.isArray(r.sixKin) && r.sixKin.length) {
    const rows = r.sixKin.map((k) => `<tr><td>${esc(str(k.gong))}</td><td class="kind">${esc(str(k.shishen))}</td>`
      + `<td>${esc(str(k.kind))}</td><td>${esc(list(k.kin).join('、'))}</td></tr>`).join('');
    parts.push(`<h3 class="sub-head">十神落宫</h3>
    <table class="mini">
      <thead><tr><th>宫位</th><th>十神</th><th>类别</th><th>亲属/社会</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`);
  }

  // 断语（每条带 rule 与 source）
  const notes = Array.isArray(r.notes) ? r.notes : [];
  if (notes.length) {
    const lis = notes.map((n) => {
      const rule = str(n.rule) || '—';
      const source = str(n.source) || '—';
      const basis = str(n.basis) ? `<p class="basis">依据 ${esc(n.basis)}</p>` : '';
      return `<li>
        <p class="note-text">${esc(str(n.text))}</p>
        <p class="prov"><b>规则</b>${esc(rule)}<b>出处</b>${esc(source)}</p>
        ${basis}
      </li>`;
    }).join('');
    parts.push(`<h3 class="sub-head">断语</h3><ol class="notes">${lis}</ol>`);
  }

  // 古籍
  const guji = Array.isArray(r.guji) ? r.guji : [];
  if (guji.length) {
    const figs = guji.map((g) => {
      const hits = Array.isArray(g.hits) && g.hits.length
        ? `<p class="hits">命中 ${esc(g.hits.map((h) => `${str(h.term)}（${str(h.inChart)}）`).join('  '))}</p>` : '';
      return `<figure class="classic">
        <blockquote>${esc(str(g.text))}</blockquote>
        <figcaption>《${esc(str(g.book) || '佚名')}》${esc(str(g.section))}</figcaption>
        ${hits}
      </figure>`;
    }).join('');
    parts.push(`<h3 class="sub-head">古籍</h3>${figs}`);
  }

  return `<section class="block">
  ${sectionHead('肆', '解读', 'READING')}
  ${parts.join('\n')}
</section>`;
}

function caveatsSection(chart, yun) {
  const meta = chart.meta || {};
  const caveats = [];
  const seen = new Set();
  for (const c of [...list(meta.caveats), ...yun.caveats]) {
    if (!seen.has(c)) { seen.add(c); caveats.push(c); }
  }
  const body = caveats.length
    ? `<ul>${caveats.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`
    : '<p class="empty">无（本盘未记录口径提示）。</p>';
  return `<section class="block caveats">
  ${sectionHead('伍', '注意', 'CAVEATS')}
  ${body}
</section>`;
}

// ── 渲染 ─────────────────────────────────────────────────────
/**
 * 契约 §3.17：渲染为单文件 HTML。
 * @param {object} chart meta/input/resolved/pillars/yun/extras/reading
 * @returns {string}
 */
export function render(chart) {
  if (!chart || typeof chart !== 'object' || Array.isArray(chart)) {
    throw new Error('E_CHART: render-html 需要 chart 对象');
  }

  const pillars = viewPillars(chart);
  const yun = viewYun(chart);
  const input = chart.input || {};
  const meta = chart.meta || {};
  const resolved = chart.resolved || {};
  const extras = chart.extras || {};

  const gzLine = pillars.map((p) => p.gz).filter(Boolean);
  const titleGz = gzLine.join(' ');
  const dayGan = pillars[2].gan;

  const lede = [];
  const civil = resolved.civil || input.solar;
  if (isMoment(civil)) {
    let t = `公历 ${fmtMin(civil)}`;
    if (isMoment(resolved.trueSolar) && fmtMin(resolved.trueSolar) !== fmtMin(civil)) {
      t += `（真太阳 ${fmtMin(resolved.trueSolar)}）`;
    }
    lede.push(t);
  }
  const sex = SEX_LABEL[str(input.sex)] || str(input.sex);
  if (sex) lede.push(sex);
  if (dayGan) lede.push(`日主 ${dayGan}`);
  if (str(extras.jieqiText)) lede.push(str(extras.jieqiText));

  const footerMeta = [
    meta.version ? `引擎 ${str(meta.version)}` : '',
    meta.jieqiSource ? `节气 ${str(meta.jieqiSource)}` : '',
    meta.rysl ? `人元司令 ${str(meta.rysl)}` : '',
    typeof input.refYear === 'number' ? `参考年 ${input.refYear}` : ''
  ].filter(Boolean).join(' ｜ ');

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titleGz ? esc(titleGz) + ' · ' : ''}八字排盘</title>
<style>${CSS}</style>
</head>
<body>
<main class="sheet">

  <header class="masthead">
    <p class="brand">离线八字引擎 · Bazi Offline</p>
    <h1 class="pillars-title">${gzLine.length ? gzLine.map(esc).join('<span class="sep">·</span>') : '八字排盘'}</h1>
    <p class="lede">${lede.map(esc).join('<span class="dot">｜</span>')}</p>
    <div class="hairline"></div>
  </header>

  <section class="block">
    ${sectionHead('壹', '四柱', 'FOUR PILLARS')}
    ${pillarsTable(pillars)}
  </section>

  ${factsSection(chart, yun)}

  ${yunSection(chart, yun)}

  ${readingSection(chart)}

  ${caveatsSection(chart, yun)}

  <footer class="colophon">
    <p>离线八字引擎 · 单文件报告 · 规则与古籍均来自本地 data/，不发起任何网络请求</p>
    <p>${esc(footerMeta || '取舍以 docs/DECISIONS.md 为准')}</p>
  </footer>

</main>
</body>
</html>
`;
  return html;
}
