#!/usr/bin/env node
// tools/qiyun-caliber.test.mjs —— 起运折算口径披露
import { collectReading } from '../gateway/reading-export.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';
import { decisionBrief } from '../gateway/decision-brief.mjs';
import { paipan } from '../gateway/paipan.mjs';

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const recs = collectReading(base, 'reasoning').records;
const r = recs.find((x) => x.id === 'qiyun-caliber');
ok(!!r, '产出 qiyun-caliber 记录');
ok(typeof r.days_to_jie === 'number', '带天数');
ok(Math.abs(r.years_by_three_day - r.days_to_jie / 3) < 1e-9, '按三日一岁折算');
ok(r.integer_boundary === (Math.abs(r.days_to_jie % 3) < 1e-9), '整数边界判定一致');
ok((r.checks || []).some((c) => c.id === 'three_day_one_year' && c.result === 'pass'), '引 ZQ-CJ-PAN-06/07');
ok((r.checks || []).some((c) => c.id === 'second_level_oracle' && c.result === 'unknown'), '秒级 oracle 保持 unknown');
ok((r.limitations || []).some((x) => x.includes('NOT_RUN')), '限制注明 NOT_RUN');

const brief = decisionBrief(paipan(base), recs, {});
ok(brief.domains.find((d) => d.domain === '岁运').evidence.some((e) => e.id === 'qiyun-caliber'), 'decision-brief 岁运域含口径记录');

console.log(`\n[qiyun-caliber] ${process.exitCode ? '失败' : '全部通过'}`);
