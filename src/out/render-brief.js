// src/out/render-brief.js —— 输出「解读包」
//
// 这是给**模型**读的输入，不是给用户看的成品。
// 设计依据：子平术数「代码算关系、古籍给候选、模型判断」的三段式。
//
// 包里包含：
//   ① 命盘自证（四柱/性别/时刻/口径声明/免责）
//   ② 命盘事实（旺弱/格局/五行/十神/神煞）
//   ③ 本命候选（书本判据，带锚点）
//   ④ 每步大运候选 + 覆盖记录
//   ⑤ 每个流年候选 + 覆盖记录
//   ⑥ 输出约束（禁词表 / 必须点名 / 无依据要声明）
//
// 铁律：包里没有的，模型不许说。
//
// 输出层禁用词的**唯一真源**是 src/out/banned.js（D-01）：
// 本文件与验收端 tools/verify-interpretation.js 都从那里 import，不再各维护一份。
// 先前包内 75 条、验收端 83 条，模型照包内清单写完、到验收被打回——返工的根源。
import { BANNED } from './banned.js';

// 继续 re-export，调用方仍可从 render-brief.js 拿到同一份清单（同一数组引用）。
export { BANNED };

const WX_GAN = { 甲:'木',乙:'木',丙:'火',丁:'火',戊:'土',己:'土',庚:'金',辛:'金',壬:'水',癸:'水' };
const WX_ZHI = { 子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水' };

const esc = (s) => String(s == null ? '' : s);

function anchorText(a) {
  if (!a) return '（无锚点）';
  return `${a.source_id || '?'} · pdf:${a.pdf_page ?? '?'} · 书:${a.book_page ?? '?'} · 页内第${a.seq_on_pdf_page ?? '?'}条 · sha1:${a.quote_sha1 || '?'}`;
}

/** 判据行 + 行号：引用是一行一行挂的，[key] 不够，必须 [key#n] */
function lineRefs(c) {
  return c.says.map((s, i) => {
    const n = Array.isArray(c.saysIdx) && c.saysIdx[i] != null ? c.saysIdx[i] : i + 1;
    return { n, s };
  });
}

/**
 * 判据行被 lineCap 截掉的行数（HB-06）。
 * 检索层给 hiddenLines；没给或为 0 时不打（向后兼容旧数据）。
 */
function hiddenLine(c, indent, compact) {
  if (!Number.isFinite(c.hiddenLines) || c.hiddenLines <= 0) return null;
  return `${indent}  ${compact ? '·' : '-'} …（另有 ${c.hiddenLines} 行同类判据未展示）`;
}

function candidateBlock(c, indent = '', compact = false) {
  const lines = [];
  const hidden = hiddenLine(c, indent, compact);
  if (compact) {
    // 精简模式：只留 key + 标题 + 判据行（模型不需要锚点和原文）
    lines.push(`${indent}- [${c.key}] ${esc(c.title)}（P${esc(c.book_page)}）`);
    for (const { n, s } of lineRefs(c)) lines.push(`${indent}  · [${c.key}#${n}] ${esc(s)}`);
    // 行数截断要披露：不写，模型会以为这条判据只有这几行
    if (hidden) lines.push(hidden);
    return lines.join('\n');
  }
  lines.push(`${indent}- [${c.key}] **${esc(c.title)}**　〔${esc(c.topic)}〕${esc(c.book)} P${esc(c.book_page)}　置信:${esc(c.confidence)}`);
  for (const { n, s } of lineRefs(c)) lines.push(`${indent}  - 判据 [${c.key}#${n}]：${esc(s)}`);
  if (hidden) lines.push(hidden);
  if (c.quote) lines.push(`${indent}  - 原文：「${esc(c.quote)}」`);
  lines.push(`${indent}  - 锚点：${anchorText(c.anchor)}`);
  return lines.join('\n');
}

function coverageBlock(cov, scope, shown, listsUnselected = false) {
  const covTxt = cov.covered.map((x) => `${x.domain}(${x.n})`).join('、') || '无';
  const missTxt = cov.missing.length ? cov.missing.join('、') : '无';
  // 「单薄」的阈值由检索层给（HB-10 已从 n===1 改成 0<n<thinThreshold，默认 3），
  // 文案跟着数据走，不能再写死「仅 1 条依据」——那会把 2 条依据的方面说成 1 条。
  const thinN = cov.thinThreshold ?? 3;
  const thinTxt = (cov.thin && cov.thin.length) ? `\n- 单薄（不足 ${thinN} 条依据）：${cov.thin.join('、')}` : '';
  // HB-09：「缺口：无」不等于「所有匹配的判据都归进了八个方面」。
  // 未归类的条数由检索层按记录去重后给出（不能用 matched − Σcovered.n，那会算出负数）。
  // 旧数据/单测没有该字段时不打这一行（向后兼容）。
  const unclassifiedTxt = Number.isFinite(cov.unclassified)
    ? `\n- 未归入任何方面：${cov.unclassified} 条（命中的判据里不属于上述八方面者）`
    : '';
  let head = '';
  // 三处（本命 / 大运 / 流年）口径一致：匹配数、入选数、本节展示数 + 未入选计数（HB-29）。
  let unselectedTxt = '';
  if (scope && typeof scope.matched === 'number') {
    const K = typeof shown === 'number'
      ? shown
      : (typeof scope.selected === 'number' ? scope.selected : 0);
    head = `- 匹配 ${scope.matched} 条，入选 ${scope.selected} 条，本节展示 ${K} 条` +
      (scope.truncated
        ? `　⚠ **发生截断**：未入选的不代表不适用，只代表本次没给到你`
        : '') + '\n';
    // 未入选怎么处理决定索引口径（ADR-0005）：
    //   本命 —— 下方有全量匹配索引（key+标题），未入选也在里面，② 靠它认 key；
    //   大运/流年 —— 未入选只计数，不列 key（R2 的膨胀就出在这两处）。
    unselectedTxt = `- 未入选（引擎未选入本节）${scope.matched - scope.selected} 条，`
      + (listsUnselected ? '仅列于下方索引（不展开原文）' : '不列出') + '\n';
  }
  return `${head}${unselectedTxt}- 已覆盖（按完整匹配统计）：${covTxt}${unclassifiedTxt}\n- **缺口**：${missTxt}${thinTxt}`;
}

/**
 * 「附：未展示但同样匹配的判据」——本命的全量匹配索引（ADR-0005）。
 *
 * 本命列全量匹配集里没展示的部分（N = M − K，含未入选）：key + 标题。
 * 这不是为了撑包，而是 ② 溯源的前提：成品引用「匹配但未入选」的判据时，
 * key 必须能在包内找到，否则既有正确引用会被判成「key 不在包里」（假阴性）。
 * 大运/流年不这么做——只有本命需要全量（见 selectedIndexBlock）。
 *
 * @param {object} scope 该范围的 brief 节点（读 allKeys 作全量匹配集）
 * @param {Array}  shown 正文里实际展示的候选
 * @param {string} where 索引说明里的范围名（本盘）
 */
function fullIndexBlock(scope, shown, where) {
  const all = (scope && Array.isArray(scope.allKeys)) ? scope.allKeys : null;
  if (!all) return '';                    // 旧数据没有全量索引：不伪造
  const shownKeys = new Set((shown || []).map((c) => c.key));
  const rest = all.filter((x) => !shownKeys.has(x.key));
  const n = rest.length;
  const lines = [`### 附：未展示但同样匹配的判据（${n} 条${n ? '，仅列 key 与标题' : ''}）`];
  if (n) {
    lines.push('', `> 这些判据命中了${where}，只是没进入上面的精选。需要时可对照 key 在 \`09-朱鹊桥-解释判据.json\` 中检索全文。`, '');
    for (const x of rest) lines.push(`- ${x.key}　${esc(x.title)}`);
  }
  lines.push('');
  return lines.join('\n');
}

/**
 * 「附：入选但未展示的判据」索引（HB-29 / ADR-0005）。
 *
 * 本命 / 大运 / 流年三处格式完全一致：
 *   S−K 条 → 列 key + 标题；S−K=0 时也保留头行，说明没有「入选却藏着」的判据。
 * 未入选的**不列 key**，只在覆盖段给一行计数——模型能引用的 key 只有入选的那些
 * （R2 曾把 616 条未入选也列出来，包被撑到 411KB，且口径三处不一）。
 *
 * @param {object} scope 该范围的 brief 节点（取 candidates 作入选集）
 * @param {Array}  shown 正文里实际展示的候选
 * @param {string} where 索引说明里的范围名（本盘 / 该步大运 / 该年）
 */
function selectedIndexBlock(scope, shown, where) {
  const shownKeys = new Set((shown || []).map((c) => c.key));
  const rest = ((scope && scope.candidates) || []).filter((c) => !shownKeys.has(c.key));
  const n = rest.length;
  const lines = [`### 附：入选但未展示的判据（${n} 条）`];
  if (n) {
    lines.push('', `> 这些判据引擎已在${where}入选，只是正文没有逐条展开。需要时可对照 key 在 \`09-朱鹊桥-解释判据.json\` 中检索全文。`, '');
    for (const c of rest) lines.push(`- ${c.key}　${esc(c.title)}`);
  }
  lines.push('');
  return lines.join('\n');
}

/** 单个范围的缺口文字：缺（完全没依据）+ 单薄（有依据但不足阈值） */
function gapText(cov) {
  const parts = [];
  if (cov && cov.missing && cov.missing.length) parts.push(`缺 ${cov.missing.join('、')}`);
  if (cov && cov.thin && cov.thin.length) parts.push(`单薄 ${cov.thin.join('、')}`);
  return parts.join('；') || '无缺口';
}

/**
 * 生成解读包（Markdown）。
 * @param {object} chart
 * @param {object} brief retrieveAll() 的结果
 */
export function renderBrief(chart, brief, opts = {}) {
  const compact = !!opts.compact;
  const p = chart.pillars || [];
  const inp = chart.input || {};
  const res = chart.resolved || {};
  const civil = res.civil || {};
  const rd = chart.reading || {};
  const st = rd.strength;
  const f = rd.fortune;
  const gz = p.map((x) => x.gz).join(' ');
  const L = [];

  L.push(`# 解读包 · ${gz}`);
  L.push('');
  L.push('> 本文件是给模型读的**输入**，不是给用户看的成品。模型只能引用本文件里的判据；');
  L.push('> 本文件没有涉及的方面，模型必须显式声明「古籍未覆盖」，不得自行补写。');
  L.push('> 引用一律**落到行**：`[判据key#行号]`，行号就是方括号里 `#` 后面那个数（原文 logic 数组的序号，从 1 起）。');
  L.push('');

  // ① 命盘自证
  L.push('## 一、命盘（自证）');
  L.push('');
  L.push(`- **四柱**：${gz}`);
  L.push(`- **性别**：${inp.sex === 'male' ? '男（大运顺逆按此定）' : '女（大运顺逆按此定）'}`);
  L.push(`- **出生（公历）**：${civil.y || ''}-${String(civil.m || '').padStart(2,'0')}-${String(civil.d || '').padStart(2,'0')} ${String(civil.h || 0).padStart(2,'0')}:${String(civil.mi || 0).padStart(2,'0')}`);
  L.push(`- **经度**：${inp.lng ?? '—'}°E　**真太阳时**：${res.truesolar ? '启用' : '未启用（直接用所给钟点）'}`);
  L.push(`- **节气源**：${inp.jieqiSource || '—'}　**人元司令流派**：${inp.rysl || '—'}`);
  L.push('');
  L.push('**口径声明**：');
  L.push('- 排盘与格局：问真口径（引擎计算，非模型推断）');
  L.push('- 旺弱：朱鹊桥三判准（得令/得地/得势）');
  L.push('- 调候：穷通宝鉴');
  L.push('- 以下「候选」为古籍判据，只作依据，最终判断需结合全局');
  L.push('');

  // ② 命盘事实
  L.push('## 二、命盘事实');
  L.push('');
  if (st && st.ok) {
    const d = st.detail || {};
    L.push(`- **旺弱**：${esc(st.verdict)}（得令 ${d.得令 && d.得令.value} / 得地 ${d.得地 && d.得地.value} / 得势 ${d.得势 && d.得势.value}）`);
    if (st.ambiguous) L.push('- ⚠ 三支主气呈 1自2异 或持平，《【四】》P.37 未列此组合，旺弱存两说');
    if (st.exception && st.exception.hit) L.push('- ⚠ 命中《【四】》P.58 例外覆写（劫星秉令＋天干透劫比）');
  } else {
    L.push('- **旺弱**：未计算（需 caliber:zhuqiao）');
  }
  if (rd.geju) L.push(`- **格局**：${esc(rd.geju.name)}（置信 ${esc(rd.geju.confidence)}）`);
  const wx = { 木:0, 火:0, 土:0, 金:0, 水:0 };
  for (const x of p) { wx[WX_GAN[x.gan]]++; wx[WX_ZHI[x.zhi]]++; }
  L.push(`- **五行**：${Object.entries(wx).map(([k, v]) => `${k}${v}`).join(' ')}`);
  L.push(`- **十神（天干）**：${p.map((x) => x.ss).join(' ')}`);
  L.push(`- **神煞**：${[...new Set(p.flatMap((x) => x.shensha || []))].join('、') || '无'}`);
  if (f && f.ok) {
    L.push(`- **喜用**：${f.喜用.join('、')}　**忌用**：${f.忌用.join('、')}`);
  }
  L.push('');

  // ③ 本命候选
  L.push('## 三、本命候选（古籍判据）');
  L.push('');
  L.push(coverageBlock(brief.natal.coverage, brief.natal, brief.natal.candidates.length, true));
  L.push('');
  for (const c of brief.natal.candidates) { L.push(candidateBlock(c, '', compact)); }
  L.push('');
  // 本命：全量匹配索引（含未入选的 key + 标题，ADR-0005）。② 溯源靠它认「匹配但未入选」的判据。
  L.push(fullIndexBlock(brief.natal, brief.natal.candidates, '本盘'));

  // ④ 大运
  L.push('## 四、大运（逐步候选）');
  L.push('');
  for (const d of brief.dayun) {
    const s = d.step;
    L.push(`### ${esc(s.range)}　${esc(s.gz)}　〔${esc(s.level)}〕　十神 ${esc(s.shiGan || '')}/${esc(s.shiZhi || '')}`);
    L.push('');
    L.push(coverageBlock(d.coverage, d, d.candidates.length));
    L.push('');
    for (const c of d.candidates) { L.push(candidateBlock(c, '', compact)); }
    L.push('');
    L.push(selectedIndexBlock(d, d.candidates, '该步大运'));
  }

  // ⑤ 流年
  // 展示条数（4/6）与 retrieve 的 selected 不是一回事：selected 是入选包的上限，
  // 正文只展示前几条。三处（本命/大运/流年）统一披露：匹配数 / 入选数 / 展示数，
  // 入选未展示的进索引，未入选的只计数（HB-05 / HB-29）。
  const LIUNIAN_SHOW = compact ? 4 : 6;
  L.push('## 五、流年（逐年候选）');
  L.push('');
  for (const d of brief.liunian) {
    const s = d.step;
    const shown = d.candidates.slice(0, LIUNIAN_SHOW);
    L.push(`### ${esc(s.year)}　${esc(s.gz)}　〔${esc(s.level)}〕　十神 ${esc(s.shiGan || '')}/${esc(s.shiZhi || '')}`);
    L.push('');
    L.push(coverageBlock(d.coverage, d, shown.length));
    L.push('');
    for (const c of shown) { L.push(candidateBlock(c, '', compact)); }
    L.push('');
    L.push(selectedIndexBlock(d, shown, '该年'));
  }

  // ⑥ 输出约束
  L.push('## 六、输出约束（模型必须遵守）');
  L.push('');
  L.push('1. **只能引用本文件里的判据**。本文件没有涉及的结论，必须写「古籍未覆盖此方面」，不得编造。');
  L.push('   **引用必须落到行**：写成 `[key#行号]`（行号见每条「判据 [key#n]」），不许只写 `[key]`；');
  L.push('   那句话必须是这一行判据的意思，验收会把这一行原文与句子做 2-gram 比对。');
  L.push('2. **禁止出现内部术语**。以下词一个都不许出现在成品里：');
  L.push(`   ${BANNED.join('、')}`);
  L.push(`   （词表来源：src/out/banned.js，与验收端 tools/verify-interpretation.js 同源，共 ${BANNED.length} 条）`);
  L.push('3. **每条结论必须点名具体对象**（爸/妈/兄弟/伴侣/孩子/钱/工作/身体/朋友），不许说空泛的「运势」');
  L.push('4. **必须交代缺口**：本文件标了「缺口」的方面，成品里要如实说「这方面古籍没给出依据」。');
  L.push('5. **必须写成过日子的话**，不写命理术语、不写成论文。');
  L.push('6. 成品末尾附「本报告依据」：列出实际用了哪些判据行（key#行号 + 书页）。');
  L.push('');
  // 统计尾行：缺口必须汇总本命 + 每步大运 + 每年流年（HB-11）。
  // 先前只报本命缺口，模型会把「本命缺口：无」当成全盘无缺口，
  // 而大运/流年里其实有「缺」或「单薄」的方面——尾行必须把这些一起摆出来。
  const stepScopes = [
    ...brief.dayun.map((d) => ({ label: `大运 ${d.step.range} ${d.step.gz}`, cov: d.coverage })),
    ...brief.liunian.map((d) => ({ label: `流年 ${d.step.year} ${d.step.gz}`, cov: d.coverage })),
  ];
  const allScopes = [{ label: '本命', cov: brief.natal.coverage }, ...stepScopes];
  const hasGap = (x) => !!(x.cov && ((x.cov.missing && x.cov.missing.length) || (x.cov.thin && x.cov.thin.length)));
  const missCount = allScopes.filter((x) => x.cov && x.cov.missing && x.cov.missing.length).length;
  const thinCount = allScopes.filter((x) => x.cov && x.cov.thin && x.cov.thin.length).length;
  const gapScopes = allScopes.filter(hasGap);
  const gapDomains = [...new Set(gapScopes.flatMap((x) => (x.cov.missing || []).concat(x.cov.thin || [])))];
  L.push(`> 统计：本命候选 ${brief.natal.candidates.length} 条；大运 ${brief.dayun.length} 步；流年 ${brief.liunian.length} 年（每年展示前 ${LIUNIAN_SHOW} 条，其余见各年「附」索引）。`);
  L.push(`> 缺口汇总（本命 1 + 大运 ${brief.dayun.length} 步 + 流年 ${brief.liunian.length} 年 = ${allScopes.length} 个范围）：`);
  L.push(`> - 本命：${gapText(brief.natal.coverage)}`);
  for (const x of stepScopes.filter(hasGap)) L.push(`> - ${x.label}：${gapText(x.cov)}`);
  L.push(`> - 合计：缺 ${missCount} 个范围、单薄（不足 ${brief.natal.coverage.thinThreshold ?? 3} 条依据）${thinCount} 个范围（两类可重叠），涉及方面：${gapDomains.join('、') || '无'}；其余 ${allScopes.length - gapScopes.length} 个范围无缺口`);

  return L.join('\n') + '\n';
}

export default renderBrief;
