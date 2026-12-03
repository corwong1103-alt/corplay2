// src/out/render-report.js —— 问真式排盘报告（单文件 HTML）
//
// 设计目标（参考问真八字的呈现顺序）：
//   ① 基本信息  ② 四柱命盘（表格式）  ③ 起运  ④ 大运  ⑤ 流年  ⑥ 命局解读（人话）
//
// 硬性要求：
//   · **不显示任何书名、页码、规则编号** —— 书本知识只用于内部支撑结论，不出现在展示层
//   · 解释用大白话，用户能看懂「我好、我不好、什么时候」
//   · 单文件、无外链、断网可看
import { plain } from '../util/prov.js';

const POS = ['年柱', '月柱', '日柱', '时柱'];
const SEX = { male: '男', female: '女' };
const DIR = { forward: '顺行', backward: '逆行' };

const WX_COLOR = { 木: '#3f9b4f', 火: '#c8402f', 土: '#a8792f', 金: '#8a8f98', 水: '#2b6cb0' };
const WX_GAN = { 甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水' };
const WX_ZHI = { 子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水' };

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const v = (x) => plain(x);

function gz2(gz) {
  const g = gz ? gz[0] : '', z = gz ? gz[1] : '';
  return `<span style="color:${WX_COLOR[WX_GAN[g]] || '#ddd'}">${esc(g)}</span>`
       + `<span style="color:${WX_COLOR[WX_ZHI[z]] || '#ddd'}">${esc(z)}</span>`;
}

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#0e1116;color:#d8dbe0;font:15px/1.75 -apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:760px;margin:0 auto;padding:28px 20px 64px}
.hd{padding:18px 0 22px;border-bottom:1px solid #232833;margin-bottom:26px}
.hd .name{font-size:20px;font-weight:600;color:#f0d9a8;letter-spacing:.04em}
.hd .line{font-size:13px;color:#8d939e;margin-top:6px}
h2{font-size:15px;font-weight:600;color:#f0d9a8;margin:34px 0 14px;padding-left:10px;border-left:3px solid #c9a55c;letter-spacing:.06em}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:9px 6px;text-align:center;border-bottom:1px solid #1c2029;vertical-align:top}
th{color:#7d8390;font-weight:400;font-size:12.5px;letter-spacing:.06em;width:64px;text-align:left;padding-left:10px}
td.lbl{color:#7d8390;font-size:12.5px;text-align:left;padding-left:10px;letter-spacing:.06em}
.big{font-size:21px;font-weight:600;letter-spacing:.06em}
.sm{font-size:12px;color:#8d939e;line-height:1.5}
.hero{background:#141922;border:1px solid #232833;border-radius:10px;padding:18px 16px;margin-bottom:6px}
.hero .k{color:#7d8390;font-size:12.5px;letter-spacing:.06em}
.hero .v{color:#e8e2d4;font-size:15px}
.yun{width:100%;border-collapse:collapse;font-size:13px}
.yun th{text-align:center;word-break:keep-all}
.lv{display:inline-block;min-width:24px;padding:1px 7px;border-radius:5px;font-size:12px;font-weight:600}
.lv-吉{background:#123a24;color:#7ed99a}
.lv-平{background:#26282e;color:#a9b0bb}
.lv-凶{background:#3a1618;color:#ef8a8a}
.lv-txt{font-size:12px;color:#8d939e;margin-left:2px}
.dy td,.ly td{padding:8px 5px;border-bottom:1px solid #1a1e26}
.dy td.g,{white-space:nowrap}
.note{color:#e0b95c;font-size:12px}
.read{background:#12161d;border:1px solid #232833;border-radius:10px;padding:18px 20px}
.read p{margin:0 0 12px}
.read .tag{display:inline-block;padding:2px 9px;margin:0 6px 6px 0;border-radius:11px;font-size:12.5px;background:#1b2330;color:#a9c1e0}
.read .tag.bad{background:#2b1a1d;color:#e0a0a0}
.read ul{margin:8px 0 0;padding-left:20px}
.read li{margin-bottom:7px}
.hint{color:#8d939e;font-size:12.5px;margin-top:16px;padding-top:14px;border-top:1px solid #1c2029}
.sec{background:#12161d;border:1px solid #232833;border-radius:10px;padding:16px 18px;margin-bottom:14px}
.sec h3{margin:0 0 12px;font-size:14.5px;color:#f0d9a8;letter-spacing:.08em;font-weight:600}
.blk{margin-bottom:12px}
.blk .t{font-size:12.5px;letter-spacing:.08em;margin-bottom:5px}
.blk.good .t{color:#7ed99a}
.blk.bad  .t{color:#ef8a8a}
.blk.adv  .t{color:#e0b95c}
.blk p{margin:0 0 7px;color:#cfd4dc;font-size:14px;line-height:1.78}
.total .blk p{font-size:14.5px}
`;

export function renderReport(chart) {
  const p = chart.pillars || [];
  const inp = chart.input || {};
  const res = chart.resolved || {};
  const yun = chart.yun || {};
  const rd = chart.reading || {};
  const st = rd.strength;
  const f = rd.fortune;
  const geju = rd.geju;
  const sex = SEX[inp.sex] || '';

  const civil = res.civil || {};
  const name = inp.name || '命主';

  // ── ① 头部 ───────────────────────────────────────────────
  const head = `
  <div class="hd">
    <div class="name">${esc(p.map((x) => x.gz).join('　'))}</div>
    <div class="line">${esc(name)}　${esc(sex)}　·　阳历 ${esc(civil.y || '')}-${String(civil.m || '').padStart(2,'0')}-${String(civil.d || '').padStart(2,'0')} ${String(civil.h || 0).padStart(2,'0')}:${String(civil.mi || 0).padStart(2,'0')}
    ${chart.resolved && chart.resolved.truesolar ? `（真太阳时）` : ''}</div>
    <div class="line">出生地经度 ${esc(inp.lng != null ? inp.lng : '—')}°E${chart.notes && chart.notes.length ? `　·　${esc(chart.notes[0])}` : ''}</div>
  </div>`;

  // ── ② 四柱命盘 ───────────────────────────────────────────
  const row = (label, cells) => `<tr><td class="lbl">${label}</td>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
  const pillarsTable = `
  <h2>四柱命盘</h2>
  <table>
    <tr><th></th>${POS.map((x) => `<th style="text-align:center">${x}</th>`).join('')}</tr>
    ${row('主星', p.map((x) => esc(x.ss || '')))}
    ${row('天干', p.map((x) => `<span class="big" style="color:${WX_COLOR[WX_GAN[x.gan]] || '#ddd'}">${esc(x.gan)}</span>`))}
    ${row('地支', p.map((x) => `<span class="big" style="color:${WX_COLOR[WX_ZHI[x.zhi]] || '#ddd'}">${esc(x.zhi)}</span>`))}
    ${row('藏干', p.map((x) => (x.cg || []).map((g) => `<span style="color:${WX_COLOR[WX_GAN[g]] || '#ddd'}">${esc(g)}</span>`).join(' ')))}
    ${row('副星', p.map((x) => `<span class="sm">${(x.cgss || []).map(esc).join('<br>')}</span>`))}
    ${row('星运', p.map((x) => esc(x.changSheng || '')))}
    ${row('自坐', p.map((x) => esc(x.ziZuo || '')))}
    ${row('空亡', p.map((x) => esc(x.kongWang || '')))}
    ${row('纳音', p.map((x) => `<span class="sm">${esc(x.nayin || '')}</span>`))}
    ${row('神煞', p.map((x) => `<span class="sm">${(x.shensha || []).join('<br>')}</span>`))}
  </table>`;

  // ── ③ 起运 ───────────────────────────────────────────────
  const qy = yun.start && yun.start.age
    ? `出生后 ${yun.start.age.y} 年 ${yun.start.age.m} 个月 ${yun.start.age.d} 天起运`
    : '—';
  const jy = yun.jiaoYun && yun.jiaoYun.text ? yun.jiaoYun.text : (yun.jiaoYun ? JSON.stringify(yun.jiaoYun) : '—');
  const qiyun = `
  <h2>起运</h2>
  <div class="hero">
    <div class="k">运程方向</div><div class="v">${esc(DIR[yun.direction] || '—')}　·　${esc(qy)}</div>
    <div class="k" style="margin-top:10px">交运</div><div class="v">${esc(jy)}</div>
  </div>`;

  // ── ④ 大运 ───────────────────────────────────────────────
  let dayunHTML = '';
  if (f && f.ok && f.dayun.length) {
    dayunHTML = `
  <h2>大运</h2>
  <table class="dy">
    <tr><th>年龄</th><th>干支</th><th>十神</th><th>判</th><th style="text-align:left">说明</th></tr>
    ${f.dayun.map((d) => `<tr>
      <td class="sm">${esc(d.range)}</td>
      <td class="g">${gz2(d.gz)}</td>
      <td class="sm">${esc(d.干十神 || '')}${d.支十神 ? '/' + esc(d.支十神) : ''}</td>
      <td><span class="lv lv-${esc(d.level)}">${esc(d.level)}</span></td>
      <td class="sm" style="text-align:left">${esc(d.plain)}</td>
    </tr>`).join('')}
  </table>`;
  }

  // ── ⑤ 流年 ───────────────────────────────────────────────
  let liunianHTML = '';
  if (f && f.ok && f.liunian.length) {
    liunianHTML = `
  <h2>流年（${f.liunian[0].year}–${f.liunian[f.liunian.length - 1].year}）</h2>
  <table class="ly">
    <tr><th>年份</th><th>干支</th><th>十神</th><th>判</th><th style="text-align:left">说明</th></tr>
    ${f.liunian.map((l) => `<tr>
      <td class="sm">${esc(l.year)}</td>
      <td class="g">${gz2(l.gz)}</td>
      <td class="sm">${esc(l.干十神 || '')}${l.支十神 ? '/' + esc(l.支十神) : ''}</td>
      <td><span class="lv lv-${esc(l.level)}">${esc(l.level)}</span></td>
      <td class="sm" style="text-align:left">${l.note ? `<span class="note">★${esc(l.note)}</span>　` : ''}${esc(l.plain)}</td>
    </tr>`).join('')}
  </table>`;
  }

  // ── ⑥ 命局解读（人话，无出处）─────────────────────────────
  const dayGan = p[2] ? p[2].gan : '';
  const monthZhi = p[1] ? p[1].zhi : '';
  const wangshuai = st && st.ok
    ? (String(st.verdict).startsWith('身旺') ? '日主偏旺' : '日主偏弱')
    : null;
  const de = st && st.ok ? st.detail : null;
  const hits = de ? [de.得令.value && '得令', de.得地.value && '得地', de.得势.value && '得势'].filter(Boolean) : [];

  const trend = [];
  if (f && f.ok) {
    // 把连续的同类运程归并成区间，避免罗列一堆年份
    const groupBy = (arr) => {
      const out = []; let cur = null;
      for (const d of arr) {
        if (!cur || cur.level !== d.level) { cur = { level: d.level, from: d.range, to: d.range, items: [d] }; out.push(cur); }
        else { cur.to = d.range; cur.items.push(d); }
      }
      return out;
    };
    const dyDesc = { 吉: '较顺', 平: '平稳', 凶: '宜守' };
    const groups = groupBy(f.dayun).filter((g) => g.items.length >= 1);
    const dyLines = groups.map((g) => {
      const f0 = g.from.replace('岁',''), t0 = g.to.replace('岁','');
      const span = f0 === t0 ? f0 + '岁' : `${f0.split('-')[0]}–${t0.split('-')[1]}岁`;
      return `${span}　${dyDesc[g.level] || g.level}`;
    });
    trend.push(`大运走势：${dyLines.join('　｜　')}`);

    // 流年：只挑出「值得单说的」，避免全列
    const bad = f.liunian.filter((l) => l.level === '凶');
    const good = f.liunian.filter((l) => l.level === '吉');
    const notes = f.liunian.filter((l) => l.note);
    if (bad.length >= f.liunian.length * 0.7) {
      trend.push(`未来十年整体偏吃力，宜稳守沉淀，不宜大动（其中 ${good.map((l) => l.year).join('、') || '—'} 相对顺些）`);
    } else if (bad.length) {
      trend.push(`需要留意的年份：${bad.map((l) => l.year).join('、')}`);
    }
    if (good.length && bad.length < f.liunian.length * 0.7) trend.push(`相对顺的年份：${good.map((l) => l.year).join('、')}`);
    for (const n of notes) trend.push(`${n.year} 年：${n.note}，宜格外谨慎`);
  }

  // ── ⑦ 流月 ──────────────────────────────────────────────
  let liuyueHTML = '';
  const ly = rd.liuyue;
  if (ly && ly.length) {
    liuyueHTML = `
  <h2>流月（${(ly[0] && ly[0].year) || ''}年）</h2>
  <table class="ly">
    <tr><th>月</th><th>节</th><th>干支</th><th>十神</th><th>判</th><th style="text-align:left">说明</th></tr>
    ${ly.map((m) => `<tr>
      <td class="sm">${esc(m.month)}</td>
      <td class="sm">${esc(m.jie || '')}</td>
      <td class="g">${gz2(m.gz)}</td>
      <td class="sm">${esc(m.干十神 || '')}${m.支十神 ? '/' + esc(m.支十神) : ''}</td>
      <td><span class="lv lv-${esc(m.level)}">${esc(m.level)}</span></td>
      <td class="sm" style="text-align:left">${esc(m.plain)}</td>
    </tr>`).join('')}
  </table>`;
  }

  // ── ⑧ 分项详解 ──────────────────────────────────────────
  const an = rd.analysis;
  const block = (kind, title, arr) => (arr && arr.length
    ? `<div class="blk ${kind}"><div class="t">${title}</div>${arr.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`
    : '');
  let detailHTML = '';

  // ── ⑧b 书上怎么说（按生活领域，内容是书本判据）────────────
  const bookHTML = '';   // 书本原文不展示：书是判断依据，不是给用户看的输出

  // ── ⑧c 神煞与特点（生活化）────────────────────────────────
  const lf = rd.life;
  let lifeHTML = '';
  if (lf && lf.sections && lf.sections.length) {
    lifeHTML = `<h2>生活解读</h2>` + lf.sections.map((sec) => `
    <div class="sec"><h3>${esc(sec.title)}</h3>
      ${sec.items.map((x) => `<p>${esc(x)}</p>`).join('')}
    </div>`).join('');
  }

  // ── ⑨ 总评 ──────────────────────────────────────────────
  let totalHTML = '';
  if (an && an.overall) {
    totalHTML = `
  <h2>总评与建议</h2>
  <div class="sec total">
    ${block('good', '这个八字的优势', an.overall.优势)}
    ${block('bad', '这个八字的劣势', an.overall.劣势)}
    ${block('adv', '给你的建议', an.overall.建议)}
  </div>`;
  }

  const readHTML = `
  <h2>命局解读</h2>
  <div class="read">
    <p><strong>你的日主是 ${esc(dayGan)}${WX_GAN[dayGan] || ''}</strong>，生于 ${esc(monthZhi)} 月（${WX_ZHI[monthZhi] || ''}）。
    ${wangshuai ? `综合来看，${wangshuai}${hits.length ? `（${hits.join('、')}）` : ''}。` : ''}
    ${geju && geju.name ? `格局取「${esc(geju.name)}」，也就是说这个命局里最有影响力的那颗星是「${esc(String(geju.name).replace('格', ''))}」。` : ''}</p>
    ${f && f.ok ? `
    <p><strong>喜用（对你有利）</strong><br>${esc(f.喜用说明)}</p>
    <p><strong>忌用（要提防）</strong><br>${esc(f.忌用说明)}</p>
    ${trend.length ? `<p><strong>走势要点</strong></p><ul>${trend.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ` : '<p class="sm">未启用朱鹊桥口径，故无旺弱与运势研判。加 --caliber zhuqiao 可得到完整解读。</p>'}
    <p class="sm" style="margin-top:14px">说明：吉／平／凶是按日主旺弱与干支生克关系给出的相对倾向，用于把握节奏，不是绝对结论。命理讲趋势，具体决定仍在你自己。</p>
  </div>`;

  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.map((x) => x.gz).join(' '))} · 排盘报告</title>
<style>${CSS}</style></head>
<body><div class="wrap">
${head}
${pillarsTable}
${qiyun}
${dayunHTML}
${liunianHTML}
${liuyueHTML}
${readHTML}
${bookHTML}
${lifeHTML}
${totalHTML}
</div></body></html>`;
}

export default renderReport;
