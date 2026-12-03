#!/usr/bin/env node
// tools/wangshuai-records.test.mjs —— 旺衰四域结构条件候选的逐字证据与 unknown 门禁
//
// 依据 docs/final-delivery/agents/wangshuai-draft.md §2–§5 与 §7.3/§8：
//   1) synthetic-2020-male-001 走 collectReading(request,'reasoning') 必须出现
//      wang-deling / wang-dedi / wang-deshi / wang-zhihua 四条记录；
//   2) 每条记录带 facts_paths / observations / checks / classic_evidence / limitations，
//      status 只允许 conditional_guidance 或 insufficient_evidence；
//   3) classic_evidence 每项 {book,id,locator,quote}，quote 必须逐字出现在对应
//      data/classics/*.json 段落的 text 中（A4 断言）；
//   4) 不得出现 verdict / strength_verdict / score 字段；旺衰合判（overall_strength）
//      与力权衡（weight_balance）必须 result=unknown，不得升级为 pass；
//   5) decision-brief 的旺衰域 evidence 必须包含这四个 id。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { collectReading } from '../gateway/reading-export.mjs';
import { decisionBrief } from '../gateway/decision-brief.mjs';
import { paipan } from '../gateway/paipan.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const WANG_IDS = ['wang-deling', 'wang-dedi', 'wang-deshi', 'wang-zhihua'];
const AGGREGATE_IDS = new Set(['overall_strength', 'weight_balance', 'strength_premise']);

let passed = 0;
function ok(condition, message) {
  assert.ok(condition, message);
  passed++;
  console.log('✓ ' + message);
}

// 载入 data/classics 原文，按「书名:段 id」建索引；穷通宝鉴无独立段 id，
// 按 section.key + '#' + paras 索引（与 draft 附录 A 的核对口径一致）。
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
const qiongtong = JSON.parse(readFileSync(path.join(ROOT, 'data/classics/qiongtong.json'), 'utf8'));
for (const section of qiongtong.sections || []) {
  (section.paras || []).forEach((text, index) => corpus.set('穷通宝鉴:' + section.key + '#' + index, text));
}

// 递归收集键名：只查字段名，不查字符串值（reason 里可以出现「不得评分」等说明）。
function forbiddenKeys(node, trail = '$') {
  const hits = [];
  if (Array.isArray(node)) {
    node.forEach((item, index) => hits.push(...forbiddenKeys(item, trail + '[' + index + ']')));
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      // 只禁 verdict / strength_verdict / score 三类字段（含 strength_score、score_value 等变体）。
      if (/verdict/i.test(key) || /^score/i.test(key) || /_score$/i.test(key)) hits.push(trail + '.' + key);
      hits.push(...forbiddenKeys(value, trail + '.' + key));
    }
  }
  return hits;
}

const request = SYNTHETIC_CASES['synthetic-2020-male-001'];
assert.ok(request, 'synthetic-2020-male-001 存在');
const records = collectReading(request, 'reasoning').records;
const selected = WANG_IDS.map((id) => {
  const record = records.find((item) => item.id === id);
  ok(!!record, 'reasoning 记录含 ' + id);
  return record;
});

for (const record of selected) {
  ok(['conditional_guidance', 'insufficient_evidence'].includes(record.status),
    record.id + ' status 只取 conditional_guidance/insufficient_evidence（实际 ' + record.status + '）');
  ok(Array.isArray(record.facts_paths) && record.facts_paths.length > 0,
    record.id + ' 带非空 facts_paths（' + record.facts_paths.join(' ') + '）');
  ok(Array.isArray(record.observations) && record.observations.length > 0 &&
    record.observations.every((observation) => typeof observation === 'string'),
    record.id + ' observations 为非空字符串数组（盘面事实，不是评分）');
  ok(Array.isArray(record.checks) && record.checks.length > 0, record.id + ' 带 checks');
  ok(Array.isArray(record.limitations) && record.limitations.some((text) => text.includes('不产出旺衰结论')),
    record.id + ' limitations 明确「不产出旺衰结论」');

  const aggregate = record.checks.filter((check) => AGGREGATE_IDS.has(check.id));
  ok(aggregate.some((check) => check.id === 'overall_strength') &&
    aggregate.some((check) => check.id === 'weight_balance'),
    record.id + ' 含旺衰合判与力权衡两项聚合检查');
  ok(aggregate.every((check) => check.result === 'unknown' && typeof check.reason === 'string' && check.reason.length > 0),
    record.id + ' 聚合检查（overall_strength/weight_balance/strength_premise）恒 unknown 且写明原因');
  ok(record.checks.filter((check) => !AGGREGATE_IDS.has(check.id)).every((check) => ['pass', 'not_applicable'].includes(check.result)),
    record.id + ' 结构检查只取 pass/not_applicable（不把结构缺口升级为 pass）');

  ok(Array.isArray(record.classic_evidence) && record.classic_evidence.length > 0,
    record.id + ' 带非空 classic_evidence');
  for (const evidence of record.classic_evidence) {
    ok(typeof evidence.book === 'string' && typeof evidence.id === 'string' &&
      typeof evidence.locator === 'string' && typeof evidence.quote === 'string' && evidence.quote.length > 0,
      record.id + ' classic_evidence 项含 book/id/locator/quote：' + evidence.book + ' ' + evidence.id);
    const text = corpus.get(evidence.book + ':' + evidence.id);
    ok(typeof text === 'string', record.id + ' 摘句 id 可在 data/classics 定位：' + evidence.book + ':' + evidence.id);
    ok(text.includes(evidence.quote), record.id + ' 摘句逐字命中原文：' + evidence.book + ':' + evidence.id);
  }

  const forbidden = forbiddenKeys(record);
  ok(forbidden.length === 0, record.id + ' 不含 verdict/strength_verdict/score 字段（' + (forbidden.join(',') || '无') + '）');
}

// 丑月无四时休王表行：状态记空、整体 insufficient_evidence，不编造表行。
const deling = selected[0];
ok(deling.season === null && deling.day_master_state === null &&
  deling.status === 'insufficient_evidence', 'wang-deling 丑月无表行 → 状态记空且 status=insufficient_evidence');
// 同一函数在春月走表定查读：状态标签可供读，但仍不得升级为旺衰结论。
const spring = collectReading({ ...request, birth_datetime: '2024-02-20T12:00:00' }, 'reasoning')
  .records.find((record) => record.id === 'wang-deling');
ok(spring && spring.day_master_state === '王' && spring.status === 'conditional_guidance',
  'wang-deling 春月表定查读为「王」（仅状态标签）');
// 条件性挂入的穷通宝鉴证据也须逐字命中（甲日寅月例）。
const springRecords = collectReading({ ...request, birth_datetime: '2024-02-20T12:00:00' }, 'reasoning').records;
const springShi = springRecords.find((record) => record.id === 'wang-deshi');
const qiongtongEvidence = springShi && springShi.classic_evidence.find((evidence) => evidence.book === '穷通宝鉴');
ok(qiongtongEvidence && corpus.get('穷通宝鉴:' + qiongtongEvidence.id)?.includes(qiongtongEvidence.quote),
  '穷通宝鉴条件证据逐字命中（' + (qiongtongEvidence?.id || '未命中') + '）');

const chart = paipan(request);
const brief = decisionBrief(chart, records, { timeline: [] });
const strengthDomain = brief.domains.find((domain) => domain.domain === '旺衰');
ok(!!strengthDomain, 'decision-brief 含旺衰域');
const evidenceIds = strengthDomain.evidence.map((item) => item.id);
for (const id of WANG_IDS) ok(evidenceIds.includes(id), 'decision-brief 旺衰域 evidence 含 ' + id);

console.log(`\n[wangshuai-records] 全部通过（${passed} 项断言）`);
