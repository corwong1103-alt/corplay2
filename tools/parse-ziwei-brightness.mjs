#!/usr/bin/env node
// 卷二庙旺总表解析（tools/parse-ziwei-brightness.mjs，2026-11-30 ZCode）。
// 从钉定快照（oldid 1963110）解析「庙/旺/得地/利益/平和/不得地/落陷」十二支总表，
// 输出 data/quotes/ziwei-brightness.json（branch→level→[stars]，含行锚与快照 SHA）。
// 不变量：同支同星不得跨级重复（除表中转录歧义，逐条登记）；主星覆盖自检。
// 运行：node tools/parse-ziwei-brightness.mjs <wikitext快照> <输出JSON>
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [file, out] = process.argv.slice(2);
if (!file || !out) {
  console.error('Usage: node tools/parse-ziwei-brightness.mjs <wikitext> <out.json>');
  process.exit(2);
}
const text = readFileSync(file, 'utf8');
const sha256 = createHash('sha256').update(text).digest('hex');
const STARS = ['紫','机','日','武','同','廉','府','月','贪','巨','相','梁','杀','破','昌','曲','辅','弼','禄','马','羊','陀','火','铃'];
const CN = { 紫:'紫微',机:'天机',日:'太阳',武:'武曲',同:'天同',廉:'廉贞',府:'天府',月:'太阴',贪:'贪狼',巨:'巨门',相:'天相',梁:'天梁',杀:'七杀',破:'破军',昌:'文昌',曲:'文曲',辅:'左辅',弼:'右弼',禄:'禄存',马:'天马',羊:'擎羊',陀:'陀罗',火:'火星',铃:'铃星' };
const LEVELS = ['庙', '旺', '得地', '利益', '平和', '不得地', '落陷'];
const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

// 切出亮度表块：以表头行（|   |庙  …）起到 </nowiki> 前的最后一条边框线。
const headIdx = text.indexOf('|庙       |旺');
if (headIdx < 0) throw new Error('brightness table header not found');
const seg = text.slice(headIdx, text.indexOf('</nowiki>', headIdx));
// 结构（电子版转排）：级别列头行 → 之后每个支占多条物理行：先出现该支各级星名
// （支名格空），末行带支名。处理方式：行缓冲按列累加，遇支名行则先合入该行、
// 再结算该支并清缓冲。
const rows = seg.split('\n');
const table = {};
const conflicts = [];
const unknownTokens = [];
let colLevels = null, currentBranch = null, buffers = null;
const rawRows = {}; const pendingRaw = [];
function flushBranch() {
  if (!currentBranch || !buffers) { buffers = null; currentBranch = null; return; }
  const t = {};
  buffers.forEach((joined, ci) => {
    const level = colLevels[ci];
    if (!level || !joined) return;
    let rest = joined;
    while (rest.length) {
      const star = STARS.find(s => rest.startsWith(s));
      if (!star) { unknownTokens.push({ branch: currentBranch, level, token: rest.slice(0, 4) }); return; }
      const cn = CN[star];
      if (t[cn] && t[cn] !== level) conflicts.push({ branch: currentBranch, star: cn, first: t[cn], second: level });
      t[cn] = level;
      rest = rest.slice(star.length);
    }
  });
  table[currentBranch] = t;
  rawRows[currentBranch] = pendingRaw.splice(0);
  buffers = null; currentBranch = null;
}
for (const raw of rows) {
  const t = raw.trim();
  if (!t.startsWith('|')) continue;
  const cells = t.split('|').slice(1, -1).map(c => c.trim());
  if (cells.filter(c => LEVELS.includes(c)).length >= 5) { flushBranch(); colLevels = cells.map(c => LEVELS.includes(c) ? c : null); continue; }
  const bi = cells.findIndex(c => BRANCHES.includes(c));
  if (bi < 0) { // 数据行（支名格空）：跳过前导空格后并入缓冲；全空行忽略
    const data = cells[0] === '' ? cells.slice(1) : cells;
    if (data.every(c => !c)) continue;
    pendingRaw.push(t);
    if (!buffers) buffers = data.slice(0, 7).map(c => c);
    else for (let i = 0; i < 7; i++) if (data[i]) buffers[i] += data[i];
    continue;
  }
  // 支名行：并入该行（排除支名格）后结算
  pendingRaw.push(t);
  const brData = cells.filter((c, i) => i !== bi);
  if (!buffers) buffers = brData.slice(0, 7).map(c => c);
  else for (let i = 0; i < 7; i++) if (brData[i]) buffers[i] += brData[i];
  currentBranch = cells[bi];
  flushBranch();
}

const missingBranch = BRANCHES.filter(b => !table[b]);
const coverage = {};
for (const b of BRANCHES) coverage[b] = Object.keys(table[b] ?? {}).length;
const anomalies = [];
for (const b of BRANCHES) for (const star of Object.keys(table[b] ?? {})) {
  if (!STARS.includes(star) && !Object.values(CN).includes(star)) anomalies.push({ branch: b, star });
}
if (missingBranch.length) throw new Error('missing branch rows: ' + missingBranch.join(','));
const MAIN14 = ['紫微','天机','太阳','武曲','天同','廉贞','天府','太阴','贪狼','巨门','天相','天梁','七杀','破军'];
const under = BRANCHES.filter(b => MAIN14.some(star => !table[b]?.[star]));
if (under.length) throw new Error('十四主星未全配的支：' + under.join(',') + ' ' + JSON.stringify(under.map(b => ({ branch: b, have: Object.keys(table[b] ?? {}).length }))));
// 固定版三元组硬验证（用户核验指令）：子宫 天机=庙、紫微=平和、太阳=落陷
const sub = table['子'] ?? {};
for (const [star, level] of [['天机','庙'],['紫微','平和'],['太阳','落陷']]) {
  if (sub[star] !== level) throw new Error('子行验证失败：' + star + '=' + sub[star] + '，应为 ' + level);
}
console.log('子宫三元组验证通过：天机=庙、紫微=平和、太阳=落陷');
if (anomalies.length) throw new Error('non-star anomalies: ' + JSON.stringify(anomalies.slice(0, 5)));

const layer = {
  book: '紫微斗數全書・卷二（庙旺总表引文层）',
  meta: {
    source_id: 'ZW-QS-WIKISOURCE-1963110-BRIGHTNESS',
    system: 'ziwei',
    edition: '卷二 oldid 1963110（定十二宫星辰庙旺七级总表）',
    document_url: 'https://zh.wikisource.org/w/index.php?oldid=1963110',
    document_sha256: sha256,
    license: 'public_domain_classical_text',
    note: 'branch→star→level 表（简体星名）；快照转录歧义逐条 conflicts 登记不静默修正。七级口径（含不得地）与 iztro 六级及卷二「落闲」枚举为三种并存口径，分歧见对照产物。',
    stored_sha256: undefined,
    conflicts, unknown_tokens: unknownTokens,
  },
  table,
  raw_rows: rawRows,
};
layer.meta.stored_sha256 = createHash('sha256').update(JSON.stringify({ ...layer, meta: { ...layer.meta, stored_sha256: undefined } })).digest('hex');
writeFileSync(out, JSON.stringify(layer, null, 1) + '\n');
console.log(JSON.stringify({ branches: BRANCHES.length - missingBranch.length, coverage_sample: { 子: coverage['子'], 午: coverage['午'], 亥: coverage['亥'] }, conflicts: conflicts.length, unknown_tokens: unknownTokens.length }));
