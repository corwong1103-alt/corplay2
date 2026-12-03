// src/out/render-final.js —— 最终成品合成
//
// 输入：chart（命盘，确定性算出来的）+ readingMd（模型写出的人话解读）
// 输出：单文件 HTML
//
// 分工：命盘部分由引擎渲染（不经过模型，防止排盘被改写），
//       解读部分原样嵌入模型写好的 Markdown（不做二次加工）。

const POS = ['年柱', '月柱', '日柱', '时柱'];
const SEX = { male: '男', female: '女' };
const WX_COLOR = { 木:'#3f9b4f', 火:'#c8402f', 土:'#a8792f', 金:'#8a8f98', 水:'#2b6cb0' };
const WX_GAN = { 甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水' };
const WX_ZHI = { 子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水' };
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#0e1116;color:#d8dbe0;font:15px/1.85 -apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:780px;margin:0 auto;padding:28px 20px 64px}
.hd{padding:18px 0 22px;border-bottom:1px solid #232833;margin-bottom:26px}
.hd .gz{font-size:22px;font-weight:600;color:#f0d9a8;letter-spacing:.06em}
.hd .line{font-size:13px;color:#8d939e;margin-top:6px}
table{width:100%;border-collapse:collapse;font-size:14px;margin-bottom:10px}
th,td{padding:9px 6px;text-align:center;border-bottom:1px solid #1c2029;vertical-align:top}
td.lbl{color:#7d8390;font-size:12.5px;text-align:left;padding-left:10px;letter-spacing:.06em}
.big{font-size:20px;font-weight:600}
.sm{font-size:12px;color:#8d939e;line-height:1.5}
h2{font-size:15px;font-weight:600;color:#f0d9a8;margin:34px 0 14px;padding-left:10px;border-left:3px solid #c9a55c;letter-spacing:.06em}
.reading{background:#12161d;border:1px solid #232833;border-radius:10px;padding:20px 22px}
.reading h2,.reading h3{font-size:15px;color:#f0d9a8;margin:24px 0 10px;padding:0 0 6px;border-bottom:1px solid #1c2029;letter-spacing:.04em}
.reading h2:first-child,.reading h3:first-child{margin-top:0}
.reading p{margin:0 0 12px;color:#cfd4dc;line-height:1.9}
.reading ul{margin:8px 0 12px;padding-left:20px}
.reading li{margin-bottom:7px;color:#cfd4dc}
.reading strong{color:#e8e2d4}
.reading hr{border:0;border-top:1px solid #1c2029;margin:22px 0}
details{margin-top:18px;background:#0f131a;border:1px solid #1c2029;border-radius:8px;padding:12px 16px}
summary{cursor:pointer;color:#7d8390;font-size:13px}
details p,details li{font-size:12.5px;color:#8d939e;line-height:1.7}
.note{color:#8d939e;font-size:12.5px;margin-top:20px;padding-top:14px;border-top:1px solid #1c2029}
.infer{display:inline-block;margin-left:4px;padding:0 6px;border-radius:4px;font-size:11.5px;background:#2a2418;color:#c9a55c;vertical-align:2px}
`;

/** 极简 Markdown → HTML（够用即可：标题/段落/列表/加粗/分隔线） */
function md2html(md) {
  const lines = String(md).split('\n');
  const out = [];
  let inList = false;
  const closeList = () => { if (inList) { out.push('</ul>'); inList = false; } };
  for (let raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) { closeList(); continue; }
    if (/^---+$/.test(line.trim())) { closeList(); out.push('<hr>'); continue; }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      // HB-16 / N-2：标题层级由**标题文本的角色**决定，不由稿件的 #/##/### 深度决定。
      //   · 文本以【】开头的＝章节级 → 恒 <h3>（模型写 ## 还是 ### 都一个样）
      //   · 其余一级标题（#）＝报告标题 → <h2>
      //   · 其余更深的非章节标题 → <h3>
      closeList();
      const text = h[2];
      const lv = /^【[^】]+】/u.test(text.trim()) ? 3 : (h[1].length === 1 ? 2 : 3);
      out.push(`<h${lv}>${inline(text)}</h${lv}>`);
      continue;
    }
    const sec = line.match(/^【([^】]+)】(.*)$/);
    if (sec) {
      closeList();
      out.push(`<h3>${esc(sec[1])}</h3>`);
      if (sec[2].trim()) out.push(`<p>${inline(sec[2].trim())}</p>`);
      continue;
    }
    const li = line.match(/^\s*[-*]\s+(.*)$/);
    if (li) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${inline(li[1])}</li>`); continue; }
    closeList();
    out.push(`<p>${inline(line.trim())}</p>`);
  }
  closeList();
  return out.join('\n');
}
// ── 内部判据标记清洗（H1）────────────────────────────────────────────
// 成品只给人看，[ZQ-…#n] / [ZQ-…] 这类内部编号绝不能出现。旧正则只认 ASCII `#`，
// 把 `＃`（全角）换进去就整段漏网。这里改成：
//   ① 整段方括号：只要括号里（NFKC 后）出现 ZQ/JP，就整段删——覆盖 [key#n]、[key＃n]、
//      [key]、以及「[ + ZQ/JP 开头但格式不合规」的方括号（宁可多剥，不许漏）；
//   ② 兜底：括号未闭合 / 半角全角混排的残渣，按空白 token 找归一后的 key 区段，
//      再按 1:1 位置从原文删掉（含全角字母、全角 ＃ 的写法）。
// 注意：只对**标记片段**做 NFKC，绝不归一化整篇正文——整篇 NFKC 会把中文全角标点
// ，；（ 变成 ASCII ,;()，是肉眼可见的排版回归。
const BRACKET_PAIR = /[[［][^[［\]］\n]*[\]］]/gu;
const KEY_TOKEN = /(?:ZQ|JP)-[A-Z0-9]+(?:-[A-Za-z0-9]+)*(?:#\d+)?/gi;

function stripInternalRefs(text) {
  let s = String(text);
  // ① 整段方括号（含全角 ［］ 与混排）
  s = s.replace(BRACKET_PAIR, (whole) => (/(?:ZQ|JP)/i.test(whole.normalize('NFKC')) ? '' : whole));
  // ② 兜底：裸露的 key 令牌（方括号未闭合、半全角混排的残渣）
  s = s.replace(/\S+/gu, (tok) => {
    const norm = tok.normalize('NFKC');
    // NFKC 会改长度时（连字/圈码等），不做位置映射，只在整 token 就是 key 时删
    if (norm.length !== tok.length) return /^(?:ZQ|JP)-/i.test(norm) ? '' : tok;
    let out = '';
    let last = 0;
    for (const m of norm.matchAll(KEY_TOKEN)) {
      out += tok.slice(last, m.index);
      last = m.index + m[0].length;
    }
    out += tok.slice(last);
    // 删掉 key 后残留的孤立开括号（如「[ZQ-XXX」未闭合）
    return out.replace(/[[［]\s*$/u, '');
  });
  // 剥完标记后，正文里可能留下「空格 + 中文标点」，贴回去
  return s.replace(/[ \t]+([，。、；：！？）】》,.;:!?])/gu, '$1');
}

function inline(s) {
  // 剥掉内部判据标记（[ZQ-XXX-NN] / 行级 [ZQ-XXX-NN#n] / 全角混排），这些只给验收用，不进成品
  const clean = stripInternalRefs(String(s));
  return esc(clean)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[推断\]/g, '<span class="infer">推断</span>');
}

// ── 解读稿身份：四柱 + 性别（HB-15）────────────────────────────────────
// 成品由「命盘」与「解读稿」两半合成，两半必须是同一个人的。旧行为不校验，
// 把女盘解读塞进男盘排盘也能产出成品（spec 005 旧 S5-04）。这里只负责**解析**，
// 是否拒绝合成由调用方（bin/bazi.js 的 --out final）决定。
const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
// 四柱：4 组干支，允许空格/全角空格分隔（也容忍「乙亥甲申壬寅壬寅」连写）
const PILLAR4_RE = new RegExp(`[${GAN}][${ZHI}](?:[\\s　]*[${GAN}][${ZHI}]){3}`, 'u');

function splitPillars(text) {
  const m = PILLAR4_RE.exec(String(text || ''));
  if (!m) return null;
  const s = m[0].replace(/[\s　]/gu, '');
  return [s.slice(0, 2), s.slice(2, 4), s.slice(4, 6), s.slice(6, 8)];
}

function titleLine(text) {
  return String(text || '').split('\n').find((l) => /^#{1,6}\s/.test(l)) || '';
}

/** 从解读稿里解出四柱与性别；解不出的项为 null */
export function readingIdentity(readingMd) {
  const text = String(readingMd || '');
  // 优先认正文首部的「四柱：…」「性别：…」（允许 ** 加粗）
  let pillars = null;
  const pm = /四柱\*{0,3}\s*[：:]\s*([^\n]{0,120})/u.exec(text);
  if (pm) pillars = splitPillars(pm[1]);
  if (!pillars) pillars = splitPillars(titleLine(text)); // 退路：标题「# 乙亥 甲申 壬寅 壬寅 · 女」

  let sex = null;
  const sm = /性\s*别\*{0,3}\s*[：:]\s*(男|女)/u.exec(text);
  if (sm) sex = sm[1] === '男' ? 'male' : 'female';
  else {
    const tm = /[·・]\s*(男|女)/u.exec(titleLine(text)) || /(?:^|\s)(男|女)\s*(?:命|造|解读)/u.exec(titleLine(text));
    if (tm) sex = tm[1] === '男' ? 'male' : 'female';
  }
  return { pillars, sex };
}

/**
 * 断言解读稿与命盘是同一个人；不是就抛错（调用方据此非零退出）。
 * 缺四柱/性别也视为无法确认，同样抛错——不能把「没写」当成「通过」。
 */
export function assertSamePerson(chart, readingMd) {
  const id = readingIdentity(readingMd);
  const cp = (chart.pillars || []).map((x) => x.gz);
  const cs = (chart.input && chart.input.sex) || null;
  const cn = SEX[cs] || '（未填）';

  if (!id.pillars || !id.sex) {
    const lack = [!id.pillars && '四柱', !id.sex && '性别'].filter(Boolean).join('、');
    throw new Error(`解读稿缺少${lack}，无法确认与命盘是同一人。--out final 要求解读稿首部写明`
      + `「**四柱**：甲子 乙丑 丙寅 丁卯 **性别**：男/女」（或标题「# 四柱 · 性别」）。`);
  }
  const rp = id.pillars;
  const rn = SEX[id.sex] || '';
  const diff = [];
  for (let i = 0; i < 4; i++) {
    if (cp[i] !== rp[i]) diff.push(`${POS[i]} ${cp[i] || '（无）'} ≠ ${rp[i]}`);
  }
  if (id.sex !== cs) diff.push(`性别 ${cn} ≠ ${rn}`);
  if (diff.length) {
    throw new Error(`解读稿与命盘不是同一人：命盘 ${cp.join(' ')} ${cn}｜解读稿 ${rp.join(' ')} ${rn}`
      + `（${diff.join('；')}）。请核对 --date/--sex 与 --reading 是否配对。`);
  }
}

// ── 依据段：折叠附录（HB-17）─────────────────────────────────────────
// 旧代码把【本报告依据】切出来存进 basis 之后**从未使用**（死代码）。这里真正渲染：
// 默认折叠的 <details> 附录，不进正文。
// 注意：依据正文里是判据编号 + 书名 + 页码，判据标题本身也带内部术语（身弱/則/喜神…），
// 这些都受「成品不得出现禁用词」约束（见 src/out/banned.js 与 N-1 门禁），
// 所以附录只给**可核对的条数与引用数**，不列编号、标题、书名与页码。
function basisKeys(basis) {
  const keys = [];
  for (const line of String(basis || '').split('\n')) {
    const m = /^\s*[-*]\s+((?:ZQ|JP)-[A-Z0-9]+-[A-Za-z0-9-]+)(?:#\d+)?/u.exec(line);
    if (m) keys.push(m[1]);
  }
  return keys;
}

function renderBasisAppendix(basis) {
  const lines = basisKeys(basis);          // 每行 = 一处行级引用
  const keys = [...new Set(lines)];        // 同一判据可能被引用多行
  if (!keys.length) return '';
  return `
<details>
<summary>依据附录 · ${keys.length} 条判据（${lines.length} 处行级引用）</summary>
<p class="sm">参与写作的每条判据都逐行核对过；完整清单保留在解读稿里，不随成品展示。</p>
</details>`;
}

export function renderFinal(chart, readingMd) {
  const p = chart.pillars || [];
  const inp = chart.input || {};
  const civil = (chart.resolved && chart.resolved.civil) || {};
  const gz = p.map((x) => x.gz).join('　');
  const row = (label, cells) => `<tr><td class="lbl">${label}</td>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;

  // 依据段抽出来做成折叠附录；正文里不留（HB-17）
  let body = String(readingMd || '');
  let basis = '';
  const bi = body.indexOf('【本报告依据】');
  if (bi >= 0) {
    basis = body.slice(bi + '【本报告依据】'.length);
    // 该标题常写成「## 【本报告依据】」；切在标记处会留下孤零零的「##」，一并清掉
    body = body.slice(0, bi).replace(/\s*#{1,6}\s*$/u, '');
  }
  const appendix = basis ? renderBasisAppendix(basis) : '';

  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.map((x) => x.gz).join(' '))} · 命理解读</title>
<style>${CSS}</style></head><body><div class="wrap">
<div class="hd">
  <div class="gz">${esc(gz)}</div>
  <div class="line">${esc(SEX[inp.sex] || '')}　·　阳历 ${esc(civil.y || '')}-${String(civil.m || '').padStart(2,'0')}-${String(civil.d || '').padStart(2,'0')} ${String(civil.h || 0).padStart(2,'0')}:${String(civil.mi || 0).padStart(2,'0')}</div>
</div>

<h2>命盘</h2>
<table>
  <tr><th></th>${POS.map((x) => `<th style="text-align:center">${x}</th>`).join('')}</tr>
  ${row('主星', p.map((x) => esc(x.ss || '')))}
  ${row('天干', p.map((x) => `<span class="big" style="color:${WX_COLOR[WX_GAN[x.gan]] || '#ddd'}">${esc(x.gan)}</span>`))}
  ${row('地支', p.map((x) => `<span class="big" style="color:${WX_COLOR[WX_ZHI[x.zhi]] || '#ddd'}">${esc(x.zhi)}</span>`))}
  ${row('藏干', p.map((x) => (x.cg || []).map((g) => `<span style="color:${WX_COLOR[WX_GAN[g]] || '#ddd'}">${esc(g)}</span>`).join(' ')))}
  ${row('副星', p.map((x) => `<span class="sm">${(x.cgss || []).map(esc).join('<br>')}</span>`))}
  ${row('星运', p.map((x) => esc(x.changSheng || '')))}
  ${row('纳音', p.map((x) => `<span class="sm">${esc(x.nayin || '')}</span>`))}
  ${row('神煞', p.map((x) => `<span class="sm">${(x.shensha || []).join('<br>')}</span>`))}
</table>

<h2>解读</h2>
<div class="reading">
${md2html(body)}
</div>
${appendix}
<div class="note">命盘部分由确定性排盘引擎计算；解读部分的每句话都对应到具体依据，逐句可核。命理讲的是倾向与节奏，不是判决——具体怎么走，仍在你自己。</div>
</div></body></html>`;
  return html;
}

export default renderFinal;
