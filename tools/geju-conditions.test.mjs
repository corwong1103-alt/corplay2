#!/usr/bin/env node
// tools/geju-conditions.test.mjs —— 格局条件索引（来源逐字校验 + decision-brief 接入）
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { decisionBrief } from '../gateway/decision-brief.mjs';
import { collectReading } from '../gateway/reading-export.mjs';
import { paipan } from '../gateway/paipan.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const data = JSON.parse(readFileSync(path.join(ROOT, 'data/quotes/geju-conditions.json'), 'utf8'));
const rows = data.conditions || [];
ok(rows.length >= 90, `条件条目 ≥90（实际 ${rows.length}）`);
ok(rows.every((r) => r.no && r.book && r.id && r.locator && r.quote), '每条字段齐全');

const cache = new Map();
const textOf = (id) => {
  if (id.startsWith('qiongtong#')) {
    if (!cache.has('qt')) cache.set('qt', JSON.parse(readFileSync(path.join(ROOT, 'data/classics/qiongtong.json'), 'utf8')));
    const s = (cache.get('qt').sections || []).find((x) => 'qiongtong#' + x.key === id);
    return s ? (s.paras || []).join('') : null;
  }
  const b = id.split('#')[0];
  if (!cache.has(b)) cache.set(b, JSON.parse(readFileSync(path.join(ROOT, `data/classics/${b}.json`), 'utf8')));
  const p = (cache.get(b).paragraphs || []).find((x) => x.id === id);
  return p ? p.text : null;
};
let bad = 0;
for (const r of rows) { const t = textOf(r.id); if (!t || !t.includes(r.quote)) { bad++; console.log('BAD', r.no, r.id); } }
ok(bad === 0, `quote 逐字来自底本（${rows.length - bad}/${rows.length}）`);

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const brief = decisionBrief(paipan(base), [], { gejuName: '正官格' });
const g = brief.domains.find((d) => d.domain === '格局');
ok(Array.isArray(g.condition_candidates) && g.condition_candidates.length > 0, '格局域带条件候选');
ok(g.condition_candidates.some((c) => c.no.startsWith('ZG')), '正官格包含 ZG 条目');
ok(g.condition_candidates.some((c) => c.no.startsWith('M')), '包含通用 M 条目');
ok(g.condition_candidates.every((c) => c.status === 'source_supported' && !('verdict' in c)), '候选只标来源支持，无裁决字段');
ok(brief.verdict === 'NOT_RUN', '综合裁决仍 NOT_RUN');

const recs = collectReading(base, 'reasoning').records;
const rec = recs.find((x) => x.id === 'geju-conditions');
ok(!!rec, 'reasoning 含 geju-conditions 记录');
ok(!!rec.pattern, `记录带格局名（${rec.pattern}）`);
ok(rec.candidates.some((c) => c.no.startsWith('M')), '候选含通用 M');
ok(rec.candidates.every((c) => !('verdict' in c)), '候选无裁决字段');
ok((rec.checks || []).some((c) => c.id === 'formation_verdict' && c.result === 'unknown'), '成破结论保持 unknown');

console.log(`\n[geju-conditions] ${process.exitCode ? '失败' : '全部通过'}`);
