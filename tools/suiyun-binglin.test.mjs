#!/usr/bin/env node
// tools/suiyun-binglin.test.mjs —— 岁运并临检测（两读并列，不裁决）
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { suiyunBinglin } from '../gateway/reading-conditions.mjs';
import { decisionBrief } from '../gateway/decision-brief.mjs';

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const sanming = JSON.parse(readFileSync(path.join(ROOT, 'data/classics/sanming.json'), 'utf8'));
const textOf = (id) => (sanming.paragraphs.find((p) => p.id === id) || {}).text || '';

const chart = { facts: { yun: { dayun: [
  { gz: '丙午', startAge: 2, endAge: 12, startAt: { y: 2024, m: 1, d: 1 } },
  { gz: '丁未', startAge: 12, endAge: 22, startAt: { y: 2034, m: 1, d: 1 } },
] } } };
const timeline = [
  { id: 'year-2026', year: 2026, gz: '丙午', start_inclusive: '2026-02-04 04:00:00' },
  { id: 'year-2027', year: 2027, gz: '丁未', start_inclusive: '2027-02-04 04:00:00' },
];

const recs = suiyunBinglin(chart, timeline);
ok(recs.length === 1, '检测到并临记录');
const r = recs[0];
ok(r.id === 'suiyun-binglin' && r.status === 'needs_adjudication', '状态=需裁决');
ok(r.matches.length === 1 && r.matches[0].year === 2026, '命中 2026 丙午');
ok(r.readings.length === 3, '三种原文读法并列');
ok(r.readings.every((x) => textOf(x.id).includes(x.quote)), '每条读法 quote 逐字在底本');
ok((r.checks || []).some((c) => c.id === 'definition_conflict' && c.result === 'unknown'), '定义冲突标 unknown');
ok(!('verdict' in r), '不产出裁决字段');
ok(suiyunBinglin(chart, [{ id: 'year-2028', year: 2028, gz: '戊申', start_inclusive: '2028-02-04 04:00:00' }]).length === 0, '不同干支不命中');

const fake = [{ id: 'suiyun-binglin', status: 'needs_adjudication' }];
const brief = decisionBrief({ input: { analysis_school: 'all' }, facts: { pillars: [] } }, fake, {});
ok(brief.domains.find((d) => d.domain === '岁运').evidence.some((e) => e.id === 'suiyun-binglin'), 'decision-brief 岁运域可汇总');

console.log(`\n[suiyun-binglin] ${process.exitCode ? '失败' : '全部通过'}`);
