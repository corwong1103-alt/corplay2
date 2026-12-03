// src/out/render-text.js
// ─────────────────────────────────────────────────────────────
// 渲染层：终端纯文本报告（契约 §3.17）
//   export function render(chart): string
//
// 版式
//   抬头：公历/真太阳/节气/起运  四柱一行
//   四柱盘：四柱横排；主星、天干、地支、藏干、副星、星运、自坐、
//           空亡、纳音、神煞 逐行竖排
//   运程：大运按 5 柱一带横排（年龄 / 干支 / 十神），附小运
//   解读：格局 / 用神 / 干支关系 / 十神落宫 / 断语（每条带规则与出处）/ 古籍
//   末尾：注意（caveats）与关键出处
//
// 约束
//   · 零依赖；不打印、不写文件、无时间/随机（纯函数）
//   · 中文按双宽计算，所有行 ≤ 80 列（内部上限 78），保证不错位
//   · 只读 chart，不做任何命理推导；字段可能是 prov() 包装，显示时取 .value
// ─────────────────────────────────────────────────────────────
import { plain } from '../util/prov.js';
import { fmtMin } from '../util/moment.js';

const MAX_COL = 78;
const LABEL_W = 8;
const RULE = '─'.repeat(MAX_COL);
const POS_LABEL = ['年柱', '月柱', '日柱', '时柱'];
const SEX_LABEL = { male: '男', female: '女' };

// ── 宽度计算：CJK 全角/宽字符按 2 列 ───────────────────────────
function isWide(cp) {
  return (cp >= 0x1100 && cp <= 0x115f)
    || (cp >= 0x2e80 && cp <= 0xa4cf)
    || (cp >= 0xac00 && cp <= 0xd7a3)
    || (cp >= 0xf900 && cp <= 0xfaff)
    || (cp >= 0xfe30 && cp <= 0xfe4f)
    || (cp >= 0xff00 && cp <= 0xff60)
    || (cp >= 0xffe0 && cp <= 0xffe6)
    || (cp >= 0x1f300 && cp <= 0x1faff)
    || (cp >= 0x20000 && cp <= 0x3fffd);
}

function textWidth(str) {
  let w = 0;
  for (const ch of String(str)) w += isWide(ch.codePointAt(0)) ? 2 : 1;
  return w;
}

function rtrim(s) { return String(s).replace(/[ \t]+$/, ''); }

function padTo(str, w) {
  const s = String(str);
  return s + ' '.repeat(Math.max(0, w - textWidth(s)));
}

// 行首禁则：这些收尾标点不另起一行（宁可多占 2 列，也不出现孤标点）
const NO_LINE_START = new Set(['。', '，', '、', '；', '：', '？', '！', '）', '」', '』', '】', '》', '〉', '…', '·', '”', '’']);
// 按显示宽度折行；超长英文词也硬断，保证不越界
function wrapText(value, max) {
  const str = String(value == null ? '' : value).replace(/\r\n?/g, '\n');
  const out = [];
  for (const para of str.split('\n')) {
    if (para === '') { out.push(''); continue; }
    let line = '';
    let used = 0;
    for (const ch of para) {
      const cw = isWide(ch.codePointAt(0)) ? 2 : 1;
      if (used + cw > max && line !== '') {
        if (NO_LINE_START.has(ch)) { line += ch; used += cw; continue; }
        out.push(rtrim(line));
        line = '';
        used = 0;
        if (ch === ' ') continue;
      }
      line += ch;
      used += cw;
    }
    out.push(rtrim(line));
  }
  return out.length ? out : [''];
}

// ── 取值：吞掉 prov 包装、数组/字符串两种形态 ─────────────────
function val(v) { return plain(v); }

function str(v) {
  const x = val(v);
  if (x === undefined || x === null) return '';
  return String(x);
}

function list(v) {
  const x = val(v);
  if (Array.isArray(x)) return x.map((y) => str(y)).filter((y) => y !== '');
  if (x === undefined || x === null || x === '') return [];
  return String(x).split(/[\s,、]+/).filter(Boolean);
}

// 『丙戊庚』→ ['丙','戊','庚']；['丙','戊','庚'] 原样
function chars(v) {
  const a = list(v);
  if (a.length === 1 && !/[\s,、]/.test(a[0])) {
    const cs = [...a[0]];
    if (cs.length > 1 && cs.every((c) => textWidth(c) === 2)) return cs;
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

// ── 规范化 chart → 四柱视图（只取展示所需字段） ────────────────
function viewPillars(chart) {
  const raw = Array.isArray(chart.pillars) ? chart.pillars.slice(0, 4) : [];
  const d = chart.derive || chart.derived || {};
  const at = (name, i) => (Array.isArray(d[name]) ? d[name][i] : undefined);
  const out = [];

  for (let i = 0; i < 4; i += 1) {
    const p = raw[i] && typeof raw[i] === 'object' ? raw[i] : {};
    const gan = str(p.gan);
    const zhi = str(p.zhi);
    const gz = str(p.gz) || gan + zhi;
    const ss = str(firstDefined(p.ss, p.shiShen, at('ss', i))) || (i === 2 ? '日主' : '');
    const cg = chars(firstDefined(p.cg, p.cangGan, at('cg', i)));
    const cgss = list(firstDefined(p.cgss, p.fuXing, at('cgss', i)));
    const changSheng = str(firstDefined(p.changSheng, p.xingYun, p.cs, at('changSheng', i)));
    const ziZuo = str(firstDefined(p.ziZuo, at('ziZuo', i)));
    const nayin = str(firstDefined(p.nayin, at('nayin', i)));
    const shensha = list(firstDefined(p.shensha, (chart.shensha && chart.shensha.byPillar && chart.shensha.byPillar[i])));

    out.push({
      pos: POS_LABEL[i], gz, gan, zhi, ss, cg, cgss, changSheng, ziZuo, nayin, shensha,
      kongWang: kongWangOf(chart, p, i)
    });
  }
  return out;
}

// 空亡：柱上单值优先；否则按 derive.kongWang{byYear,byDay} 分别落在年柱/日柱；
// 只有一个字符串时落在日柱（避免四列重复同一旬空）
function kongWangOf(chart, pillar, i) {
  const own = val(pillar.kongWang);
  if (typeof own === 'string' && own) return own;
  if (own && typeof own === 'object') {
    if (i === 0) return str(own.byYear);
    if (i === 2) return str(own.byDay);
    return '';
  }
  const d = chart.derive || chart.derived || {};
  const kw = val(firstDefined(d.kongWang, chart.kongWang));
  if (typeof kw === 'string') return i === 2 ? kw : '';
  if (kw && typeof kw === 'object') {
    if (i === 0) return str(kw.byYear);
    if (i === 2) return str(kw.byDay);
  }
  return '';
}

function viewYun(chart) {
  const y = chart.yun || {};
  const dayun = Array.isArray(y.dayun) ? y.dayun : [];
  const start = y.start && typeof y.start === 'object' ? y.start : null;
  return {
    direction: str(y.direction),
    start,
    jiaoYun: str(y.jiaoYun),
    dayun: dayun.filter((x) => x && typeof x === 'object'),
    xiaoyun: Array.isArray(y.xiaoyun) ? y.xiaoyun.filter((x) => x && typeof x === 'object') : [],
    caveats: list(y.caveats)
  };
}

function ageRange(d) {
  const a = val(d.startAge);
  const b = val(d.endAge);
  if (typeof a === 'number' && typeof b === 'number') return `${a}-${b}`;
  if (typeof a === 'number') return `${a}+`;
  return '';
}

// ── 出处收集（末尾「关键出处」） ──────────────────────────────
function collectSources(chart, pillars) {
  const out = [];
  const seen = new Set();
  const add = (v) => {
    const s = str(v).trim();
    if (s && !seen.has(s)) { seen.add(s); out.push(s); }
  };
  const addProv = (v) => {
    if (v && typeof v === 'object' && (v.rule || v.source)) add(v.source);
  };

  for (const p of pillars) {
    addProv(p.nayin);
  }
  const raw = Array.isArray(chart.pillars) ? chart.pillars : [];
  for (const p of raw) {
    for (const k of ['ss', 'changSheng', 'ziZuo', 'kongWang', 'nayin']) addProv(p && p[k]);
  }
  const r = chart.reading || {};
  if (r.geju && typeof r.geju === 'object') {
    addProv(r.geju);
    add(r.geju.source);
  }
  addProv(r.tiaohou);
  if (r.tiaohou && typeof r.tiaohou === 'object') add(r.tiaohou.source);
  for (const n of Array.isArray(r.notes) ? r.notes : []) {
    addProv(n);
    add(n && n.source && n.source);
  }
  for (const g of Array.isArray(r.guji) ? r.guji : []) {
    add(g && g.source);
    if (!str(g && g.source) && str(g && g.book)) add(`《${str(g.book)}》`);
  }
  const rel = r.relations || {};
  for (const it of Array.isArray(rel.items) ? rel.items : []) add(it && it.source);
  const extras = chart.extras || {};
  if (extras.rysl && typeof extras.rysl === 'object') add(extras.rysl.source);
  return out;
}

// ── 渲染 ─────────────────────────────────────────────────────
/**
 * 契约 §3.17：渲染为终端文本。
 * @param {object} chart meta/input/resolved/pillars/yun/extras/reading
 * @returns {string}
 */
export function render(chart) {
  if (!chart || typeof chart !== 'object' || Array.isArray(chart)) {
    throw new Error('E_CHART: render-text 需要 chart 对象');
  }

  const lines = [];
  const push = (s = '') => lines.push(rtrim(s));

  // 带标签的段落：首行「标签 + 正文」，续行按标签宽度缩进
  const pushLabeled = (label, text, labelW = LABEL_W) => {
    const body = wrapText(str(text), MAX_COL - labelW);
    body.forEach((l, k) => push((k === 0 ? padTo(label, labelW) : ' '.repeat(labelW)) + l));
  };

  const pillars = viewPillars(chart);
  const yun = viewYun(chart);
  const meta = chart.meta || {};
  const input = chart.input || {};
  const resolved = chart.resolved || {};

  const gzLine = pillars.map((p) => p.gz).filter(Boolean).join(' ');
  push('八字排盘 · ' + (gzLine || '（缺四柱）'));
  push(RULE);

  // 抬头
  const civil = resolved.civil || input.solar;
  const trueSolar = resolved.trueSolar;
  if (isMoment(civil)) {
    let line = fmtMin(civil);
    if (isMoment(trueSolar) && fmtMin(trueSolar) !== fmtMin(civil)) line += '  → 真太阳 ' + fmtMin(trueSolar);
    const sex = SEX_LABEL[str(input.sex)] || str(input.sex);
    if (sex) line += '  ·  ' + sex;
    if (typeof input.lng === 'number') {
      const dir = input.lng < 0 ? 'W' : 'E';
      line += `  ·  ${Math.abs(input.lng).toFixed(2)}°${dir}`;
    }
    pushLabeled('公历', line);
  }

  const jq = resolved.jieqi || chart.jieqi;
  if (jq && jq.prev && jq.next && isMoment(jq.prev.at) && isMoment(jq.next.at)) {
    pushLabeled('节气', `${str(jq.prev.name)} ${fmtMin(jq.prev.at)} → ${str(jq.next.name)} ${fmtMin(jq.next.at)}`);
  } else if (str(meta.jieqiText)) {
    pushLabeled('节气', meta.jieqiText);
  }

  {
    const dirMap = { forward: '顺行', backward: '逆行' };
    const parts = [];
    if (yun.jiaoYun) parts.push('起运 ' + yun.jiaoYun);
    if (dirMap[yun.direction]) parts.push(dirMap[yun.direction]);
    if (yun.start && str(yun.start.basis)) parts.push(str(yun.start.basis));
    if (parts.length) pushLabeled('运程', parts.join(' · '));
  }
  if (typeof input.refYear === 'number') pushLabeled('参考年', String(input.refYear));

  push('');

  // 四柱盘：四柱横排，十项逐行竖排
  const rows = [
    { label: '主星', cells: pillars.map((p) => p.ss) },
    { label: '天干', cells: pillars.map((p) => p.gan) },
    { label: '地支', cells: pillars.map((p) => p.zhi) },
    { label: '藏干', cells: pillars.map((p) => p.cg.join('')) },
    { label: '副星', cells: pillars.map((p) => p.cgss.join('')) },
    { label: '星运', cells: pillars.map((p) => p.changSheng) },
    { label: '自坐', cells: pillars.map((p) => p.ziZuo) },
    { label: '空亡', cells: pillars.map((p) => p.kongWang) },
    { label: '纳音', cells: pillars.map((p) => p.nayin) },
    { label: '神煞', cells: pillars.map((p) => p.shensha.join(' ')) }
  ];

  const widest = rows.reduce((m, r) => Math.max(m, ...r.cells.map((c) => textWidth(String(c)))), 4);
  const colW = Math.max(6, Math.min(14, widest));
  pushTable(push, POS_LABEL, rows, LABEL_W, colW);

  // 辅参（chart.extras 有则显示，渲染层不自行推导）
  const extras = chart.extras || {};
  const gzNayin = (o) => {
    if (!o || typeof o !== 'object') return '';
    const gz = str(o.gz);
    if (!gz) return '';
    const ny = str(o.nayin);
    return ny ? `${gz}（${ny}）` : gz;
  };
  const taiyuan = gzNayin(extras.taiyuan);
  const taixi = gzNayin(extras.taixi);
  const minggong = gzNayin(extras.minggong);
  const shenggong = gzNayin(extras.shenggong);
  if (taiyuan || taixi) pushLabeled('  胎元', [taiyuan, taixi ? `胎息 ${taixi}` : ''].filter(Boolean).join('   ·   '), 10);
  if (minggong || shenggong) pushLabeled('  命宫', [minggong, shenggong ? `身宫 ${shenggong}` : ''].filter(Boolean).join('   ·   '), 10);
  if (str(extras.minggua)) pushLabeled('  命卦', str(extras.minggua), 10);
  if (extras.rysl && typeof extras.rysl === 'object') {
    const ryslText = [str(extras.rysl.value), str(extras.rysl.school)].filter(Boolean).join(' · ');
    if (ryslText) pushLabeled('  司令', ryslText, 10);
  }
  if (extras.chengGu && typeof extras.chengGu === 'object') {
    const cgText = [str(extras.chengGu.weight), str(extras.chengGu.poem)].filter(Boolean).join(' · ');
    if (cgText) pushLabeled('  称骨', cgText, 10);
  }

  // 五行/阴阳统计（引擎给了就显示，渲染层不自行计算）
  const counts = val((chart.derive || {}).counts) || val(chart.counts);
  if (counts && typeof counts === 'object') {
    const wx = val(counts.wx);
    const yy = val(counts.yy);
    const wxText = wx && typeof wx === 'object'
      ? Object.keys(wx).map((k) => `${k}${str(wx[k])}`).join(' ')
      : '';
    const yyText = yy && typeof yy === 'object'
      ? Object.keys(yy).map((k) => `${k}${str(yy[k])}`).join(' ')
      : '';
    push('');
    if (wxText) pushLabeled('五行', wxText);
    if (yyText) pushLabeled('阴阳', yyText);
  }

  // 运程
  push('');
  push('大运');
  const dirMap = { forward: '顺行', backward: '逆行' };
  const yunHead = [];
  if (dirMap[yun.direction]) yunHead.push(dirMap[yun.direction]);
  if (yun.jiaoYun) yunHead.push('起运 ' + yun.jiaoYun);
  if (yun.start && str(yun.start.basis)) yunHead.push(str(yun.start.basis));
  if (yunHead.length) pushLabeled('概要', yunHead.join(' · '));

  if (!yun.dayun.length) {
    pushLabeled('说明', '未计算（chart.yun.dayun 缺失或为空），不代填。');
  } else {
    const bands = [];
    for (let i = 0; i < yun.dayun.length; i += 5) bands.push(yun.dayun.slice(i, i + 5));
    bands.forEach((band, bi) => {
      if (bi > 0) push('');
      const bandRows = [
        { label: '年龄', cells: band.map(ageRange) },
        { label: '干支', cells: band.map((d) => str(d.gz)) },
        { label: '十神', cells: band.map((d) => str(d.ss)) }
      ];
      const w = bandRows.reduce((m, r) => Math.max(m, ...r.cells.map((c) => textWidth(c))), 2);
      pushTable(push, null, bandRows, LABEL_W, Math.max(6, Math.min(9, w)));
    });
  }

  if (yun.xiaoyun.length) {
    push('');
    push((input && input.xiaoyunMode === 'full') ? '小运' : '小运（童限）');
    // 这里是小运（童限逐年），不是流年——旧标签写成「流年」，会让读文本输出的人
    // 以为这是未来十年流年表（HB-32）。
    pushLabeled('年份', yun.xiaoyun.slice(0, 8).map((x) => `${str(x.year)}${str(x.gz)}`).join('  '));
  }

  // 解读
  const reading = chart.reading || {};
  const hasReading = reading.geju || reading.tiaohou
    || (reading.relations && ((reading.relations.items || []).length || (reading.relations.summary)))
    || (reading.sixKin && reading.sixKin.length)
    || (reading.notes && reading.notes.length)
    || (reading.guji && reading.guji.length);

  push('');
  push('解读');
  if (hasReading) {

    if (reading.geju && typeof reading.geju === 'object') {
      const g = reading.geju;
      pushField(push, '格局', str(g.name) || '未定');
      const judges = [str(g.basis), str(g.rule), str(g.source)].filter(Boolean);
      if (judges.length) pushField(push, '判据', judges.join(' · '));
      if (Array.isArray(g.path) && g.path.length) pushField(push, '路径', g.path.map(str).join(' → '));
      if (typeof g.confidence === 'number') pushField(push, '置信', String(g.confidence));
    }

    if (reading.tiaohou && typeof reading.tiaohou === 'object') {
      const t = reading.tiaohou;
      const ys = list(t.yongshen);
      const src = str(t.source);
      pushField(push, '用神', ys.join(' ') + (src ? `（${src}）` : ''));
      const tou = list(t.tou);
      const cang = list(t.cang);
      if (tou.length || cang.length) {
        pushField(push, '透藏', `透 ${tou.join('') || '无'} · 藏 ${cang.join('') || '无'}`);
      }
    }

    const rel = reading.relations;
    if (rel && typeof rel === 'object' && Array.isArray(rel.items) && rel.items.length) {
      rel.items.forEach((it, i) => {
        const pos = Array.isArray(it.positions)
          ? it.positions.map((n) => POS_LABEL[n] || `位${n}`).join('·')
          : '';
        const text = [str(it.kind), str(it.pair)].filter(Boolean).join(' ') + (pos ? `（${pos}）` : '') + (str(it.source) ? ` · ${str(it.source)}` : '');
        pushField(push, i === 0 ? '关系' : '', text);
      });
    }

    if (Array.isArray(reading.sixKin) && reading.sixKin.length) {
      reading.sixKin.forEach((k, i) => {
        const kin = list(k.kin).join('、');
        const text = [str(k.gong), str(k.shishen), str(k.kind), kin ? `· ${kin}` : ''].filter(Boolean).join(' ');
        pushField(push, i === 0 ? '落宫' : '', text);
      });
    }

    const notes = Array.isArray(reading.notes) ? reading.notes : [];
    if (notes.length) {
      push('');
      push('  断语');
      notes.forEach((n, i) => {
        pushNote(push, `${i + 1}. `, str(n.text));
        const provText = [str(n.rule), str(n.source)].filter(Boolean).join(' · ');
        if (provText) pushWrapped(push, '       出处 ', provText);
        if (str(n.basis)) pushWrapped(push, '       依据 ', str(n.basis));
      });
    }

    const guji = Array.isArray(reading.guji) ? reading.guji : [];
    if (guji.length) {
      push('');
      push('  古籍');
      guji.forEach((g) => {
        const head = `《${str(g.book) || '佚名'}》${str(g.section) ? ' ' + str(g.section) : ''}`;
        pushWrapped(push, '    ', head);
        pushWrapped(push, '      ', str(g.text));
        const hits = Array.isArray(g.hits) ? g.hits : [];
        if (hits.length) {
          pushWrapped(push, '      命中 ', hits.map((h) => `${str(h.term)}（${str(h.inChart)}）`).join('  '));
        }
      });
    }
  } else {
    pushLabeled('', '未生成（chart.reading 缺失或为空），不代填。');
  }

  // 末尾：注意 + 关键出处
  push('');
  push('注意');
  const caveats = [];
  for (const c of list(meta.caveats)) caveats.push(c);
  for (const c of yun.caveats) caveats.push(c);
  if (!caveats.length) push('  无（本盘未记录口径提示）');
  else caveats.forEach((c) => pushWrapped(push, '  · ', c));

  push('');
  push('关键出处');
  const sources = collectSources(chart, pillars);
  if (!sources.length) push('  无（chart 未带出处字段）');
  else sources.forEach((s) => pushWrapped(push, '  · ', s));

  return lines.join('\n') + '\n';
}

// 横排表格：header 为 null 时无表头；单元格左对齐、列首固定，超宽折行
function pushTable(push, headerCells, rows, labelW, colW) {
  const all = [];
  if (headerCells) all.push({ label: headerCells.length ? '柱位' : '', cells: headerCells });
  all.push(...rows);

  for (const row of all) {
    const cells = row.cells.map((c) => wrapText(str(c), colW));
    const height = cells.reduce((m, x) => Math.max(m, x.length), 1);
    for (let k = 0; k < height; k += 1) {
      let line = k === 0 ? padTo(row.label, labelW) : ' '.repeat(labelW);
      for (const w of cells) line += '  ' + padTo(w[k] || '', colW);
      push(line);
    }
  }
}

// 解读字段：标签宽 6，缩进 2
function pushField(push, label, text) {
  const indent = 2;
  const labW = 6;
  const body = wrapText(str(text), MAX_COL - indent - labW);
  body.forEach((l, k) => push((k === 0 ? ' '.repeat(indent) + padTo(label, labW) : ' '.repeat(indent + labW)) + l));
}

// 断语正文：首行带序号，续行缩进
function pushNote(push, head, text) {
  const indent = 4;
  const body = wrapText(str(text), MAX_COL - indent - textWidth(head));
  body.forEach((l, k) => push(' '.repeat(indent) + (k === 0 ? head : ' '.repeat(textWidth(head))) + l));
}

// 带前缀的自动折行段落
function pushWrapped(push, prefix, text) {
  const pw = textWidth(prefix);
  const body = wrapText(str(text), MAX_COL - pw);
  body.forEach((l, k) => push((k === 0 ? prefix : ' '.repeat(pw)) + l));
}
