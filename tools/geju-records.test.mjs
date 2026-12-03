#!/usr/bin/env node
// tools/geju-records.test.mjs —— 伤官格 / 印格结构候选记录的逐字证据与 unknown 门禁
//
// 依据 docs/final-delivery/agents/geju-draft.md §6（印格）、§7（食伤格）、§11.2（fixture）
// 与 §12（证据附录）：
//   1) 伤官格 fixture：2024-06-19T12:00:00 男 → 甲辰 庚午 甲寅 庚午（draft §5/§11.2 T6）；
//      必须出现 id=shang-guan-pattern。
//   2) 印格 fixture：2024-11-26T12:00:00 → 甲辰 乙亥 甲午 庚午（draft §11.2 T5）；
//      必须出现 id=yinshou-pattern。
//   3) 两份记录都用 collectReading(request,'reasoning') 取 records；id 精确匹配；
//      status 只允许 conditional_guidance / insufficient_evidence。
//   4) checks：结构项只取 pass/not_applicable；formation（成格）/ rescue（救应）/
//      strength（身旺）必须 result='unknown' 且写原因，不得把 unknown 改成 pass。
//   5) classic_evidence 每项 {book,id,locator,quote}，quote 必须逐字出现在对应
//      data/classics/*.json 段落的 text 中；不得出现 verdict / formation_verdict / score 字段。
//   6) decision-brief 的格局域 ids 必须命中这两个 id（前缀 pick）。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { collectReading } from '../gateway/reading-export.mjs';
import { decisionBrief } from '../gateway/decision-brief.mjs';
import { paipan } from '../gateway/paipan.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SHANG_GUAN_ID = 'shang-guan-pattern';
const YIN_SHOU_ID = 'yinshou-pattern';
const RECORD_IDS = [SHANG_GUAN_ID, YIN_SHOU_ID];
const UNKNOWN_IDS = new Set(['formation', 'rescue', 'strength']);
const ALLOWED_STATUS = ['conditional_guidance', 'insufficient_evidence'];
const LIMIT_PHRASE = '不产出成格/破格/救应结论，待专业裁决';

let passed = 0;
function ok(condition, message) {
  assert.ok(condition, message);
  passed++;
  console.log('✓ ' + message);
}

// 载入 data/classics 原文，按「书名:段 id」建索引（与 draft §12 附录的核对口径一致）。
const corpus = new Map();
const BOOK_FILES = {
  五行大义: 'wuxing-dayi.json',
  滴天髓阐微: 'ditiansui.json',
  渊海子平: 'yuanhai.json',
  三命通会: 'sanming.json',
};
for (const [book, file] of Object.entries(BOOK_FILES)) {
  const data = JSON.parse(readFileSync(path.join(ROOT, 'data/classics', file), 'utf8'));
  for (const paragraph of data.paragraphs || []) corpus.set(book + ':' + paragraph.id, paragraph.text);
}

// 递归收集禁用键名：只查字段名，不查字符串值（reason 里可以说明「不评分」）。
function forbiddenKeys(node, trail = '$') {
  const hits = [];
  if (Array.isArray(node)) {
    node.forEach((item, index) => hits.push(...forbiddenKeys(item, trail + '[' + index + ']')));
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (/verdict/i.test(key) || /^score/i.test(key) || /_score$/i.test(key)) hits.push(trail + '.' + key);
      hits.push(...forbiddenKeys(value, trail + '.' + key));
    }
  }
  return hits;
}

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const reasoning = (request) => collectReading(request, 'reasoning').records;

const SHANG_GUAN_REQUEST = { ...base, birth_datetime: '2024-06-19T12:00:00' };
const YIN_SHOU_REQUEST = { ...base, birth_datetime: '2024-11-26T12:00:00' };

// fixture 四柱先按引擎核验，避免八字被改动后测试仍假过。
const shangGuanPillars = paipan(SHANG_GUAN_REQUEST).facts.pillars.map((pillar) => pillar.gz);
const yinShouPillars = paipan(YIN_SHOU_REQUEST).facts.pillars.map((pillar) => pillar.gz);
ok(shangGuanPillars.join(' ') === '甲辰 庚午 甲寅 庚午',
  '伤官格 fixture 四柱为 甲辰 庚午 甲寅 庚午（实际 ' + shangGuanPillars.join(' ') + '）');
ok(yinShouPillars.join(' ') === '甲辰 乙亥 甲午 庚午',
  '印格 fixture 四柱为 甲辰 乙亥 甲午 庚午（实际 ' + yinShouPillars.join(' ') + '）');

const shangGuanRecords = reasoning(SHANG_GUAN_REQUEST);
const yinShouRecords = reasoning(YIN_SHOU_REQUEST);

const shangGuan = shangGuanRecords.find((record) => record.id === SHANG_GUAN_ID);
const yinShou = yinShouRecords.find((record) => record.id === YIN_SHOU_ID);
ok(!!shangGuan, '伤官格 fixture 的 reasoning 记录含 ' + SHANG_GUAN_ID);
ok(!!yinShou, '印格 fixture 的 reasoning 记录含 ' + YIN_SHOU_ID);

// 只在「月令取格候选」时产出：两个 fixture 不得互相串格。
ok(!shangGuanRecords.some((record) => record.id === YIN_SHOU_ID),
  '伤官格 fixture（月支午本气伤官）不产出 ' + YIN_SHOU_ID);
ok(!yinShouRecords.some((record) => record.id === SHANG_GUAN_ID),
  '印格 fixture（月支亥本气偏印）不产出 ' + SHANG_GUAN_ID);
// 非月令取格候选的盘（2020-01-15：丁日丑月，本气食神，且不在印绶配对表内）不产出记录。
const baseRecords = reasoning(base);
ok(!baseRecords.some((record) => RECORD_IDS.includes(record.id)),
  '非月令取格候选盘（丁日丑月）不产出伤官格/印格记录');
// 流派隔离：两格沿用渊海子平门控。
for (const school of ['朱鹊桥', '沈氏子平真诠', '梁湘润']) {
  const isolated = reasoning({ ...SHANG_GUAN_REQUEST, analysis_school: school });
  ok(!isolated.some((record) => RECORD_IDS.includes(record.id)), '流派隔离：' + school + ' 不产出伤官格/印格记录');
}

const selected = [[shangGuan, '伤官格'], [yinShou, '印格']];
for (const [record, label] of selected) {
  ok(record.id === (label === '伤官格' ? SHANG_GUAN_ID : YIN_SHOU_ID), label + ' 记录 id 精确匹配（' + record.id + '）');
  ok(record.pattern === label, label + ' pattern 字段为「' + label + '」');
  ok(ALLOWED_STATUS.includes(record.status),
    label + ' status 只取 conditional_guidance/insufficient_evidence（实际 ' + record.status + '）');
  ok(Array.isArray(record.facts_paths) && record.facts_paths.length > 0,
    label + ' 带非空 facts_paths（' + record.facts_paths.join(' ') + '）');
  ok(Array.isArray(record.observations) && record.observations.length > 0, label + ' 带盘面 observations');
  ok(Array.isArray(record.citations) && record.citations.length > 0, label + ' 带已批卡 citations');
  ok(Array.isArray(record.limitations) && record.limitations.some((text) => text.includes(LIMIT_PHRASE)),
    label + ' limitations 明确「不产出成格/破格/救应结论，待专业裁决」');

  ok(Array.isArray(record.checks) && record.checks.length > 0, label + ' 带 checks');
  const aggregate = record.checks.filter((check) => UNKNOWN_IDS.has(check.id));
  ok(['formation', 'rescue', 'strength'].every((id) => aggregate.some((check) => check.id === id)),
    label + ' checks 含 formation/rescue/strength 三项');
  ok(aggregate.every((check) => check.result === 'unknown' && typeof check.reason === 'string' && check.reason.length > 0),
    label + ' formation/rescue/strength 恒 unknown 且写明原因（不得把 unknown 改成 pass）');
  ok(record.checks.filter((check) => !UNKNOWN_IDS.has(check.id))
    .every((check) => ['pass', 'not_applicable'].includes(check.result)),
    label + ' 结构检查只取 pass/not_applicable（不把结构缺口或成破结论升级为 pass/fail）');

  ok(Array.isArray(record.classic_evidence) && record.classic_evidence.length > 0,
    label + ' 带非空 classic_evidence（' + (record.classic_evidence || []).length + ' 条）');
  for (const evidence of record.classic_evidence) {
    ok(typeof evidence.book === 'string' && typeof evidence.id === 'string' &&
      typeof evidence.locator === 'string' && typeof evidence.quote === 'string' && evidence.quote.length > 0,
      label + ' classic_evidence 项含 book/id/locator/quote：' + evidence.book + ' ' + evidence.id);
    const text = corpus.get(evidence.book + ':' + evidence.id);
    ok(typeof text === 'string', label + ' 摘句 id 可在 data/classics 定位：' + evidence.book + ':' + evidence.id);
    ok(text.includes(evidence.quote), label + ' 摘句逐字命中原文：' + evidence.book + ':' + evidence.id);
  }

  const forbidden = forbiddenKeys(record);
  ok(!('verdict' in record) && forbidden.length === 0,
    label + ' 不含 verdict/formation_verdict/score 字段（' + (forbidden.join(',') || '无') + '）');
  // 成格/破格/救应只允许作为条件或 unknown 原因出现，不得作为结论字段。
  ok(!/verdict/i.test(JSON.stringify(Object.keys(record))), label + ' 顶层键不含 verdict 类字段');
}

// 确定性：同一输入两次运行的这两条记录逐字节一致。
const again = reasoning(SHANG_GUAN_REQUEST).find((record) => record.id === SHANG_GUAN_ID);
ok(JSON.stringify(again) === JSON.stringify(shangGuan), '同一输入两次运行 shang-guan-pattern 逐字节一致');
const againYin = reasoning(YIN_SHOU_REQUEST).find((record) => record.id === YIN_SHOU_ID);
ok(JSON.stringify(againYin) === JSON.stringify(yinShou), '同一输入两次运行 yinshou-pattern 逐字节一致');

// 印格 fixture 的研究视图仍保留既有 research_only 记录，两条记录并存、id 不冲突。
const yinShouResearch = collectReading({ ...YIN_SHOU_REQUEST, analysis_mode: 'research' }, 'reasoning').records;
ok(yinShouResearch.some((record) => record.id === 'yinshou-month-source'),
  '印格 research 视图仍保留 yinshou-month-source（既有 research_only 记录未改动）');
ok(yinShouResearch.filter((record) => record.id === YIN_SHOU_ID).length === 1,
  '印格 research 视图 yinshou-pattern 只出现一次（id 唯一）');

// decision-brief 的格局域必须能用前缀 pick 命中两条新记录。
const shangGuanBrief = decisionBrief(paipan(SHANG_GUAN_REQUEST), shangGuanRecords, { timeline: [] });
const patternDomain = shangGuanBrief.domains.find((domain) => domain.domain === '格局');
ok(!!patternDomain, 'decision-brief 含格局域');
const patternIds = patternDomain.evidence.map((item) => item.id);
ok(patternIds.includes(SHANG_GUAN_ID), 'decision-brief 格局域 evidence 含 ' + SHANG_GUAN_ID);
const yinShouBrief = decisionBrief(paipan(YIN_SHOU_REQUEST), yinShouRecords, { timeline: [] });
const yinPatternIds = yinShouBrief.domains.find((domain) => domain.domain === '格局').evidence.map((item) => item.id);
ok(yinPatternIds.includes(YIN_SHOU_ID), 'decision-brief 格局域 evidence 含 ' + YIN_SHOU_ID);
ok(patternDomain.unknown_checks.some((check) => check.record === SHANG_GUAN_ID && check.check === 'formation'),
  'decision-brief 格局域 unknown_checks 逐条列出伤官格 formation');

console.log(`\n[geju-records] 全部通过（${passed} 项断言）`);
