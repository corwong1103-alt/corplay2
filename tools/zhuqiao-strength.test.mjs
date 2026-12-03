#!/usr/bin/env node
// tools/zhuqiao-strength.test.mjs —— 朱鹊桥旺弱 + 扶抑方向的 reasoning 记录
//
// 验收：
//   1) 朱鹊桥口径产出 school_scoped_verdict 记录（带 verdict/direction/favorable/source_refs）；
//   2) 方向规则可追溯 ZQ-CJ-YONG-01；
//   3) 流派隔离：analysis_school=渊海子平时不产出；
//   4) decision-brief 的旺衰域汇总到该记录。
import { collectReading } from '../gateway/reading-export.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';
import { decisionBrief } from '../gateway/decision-brief.mjs';
import { paipan } from '../gateway/paipan.mjs';

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const recs = collectReading(base, 'reasoning').records;
const r = recs.find((x) => x.id === 'zhuqiao-strength');
ok(!!r, '产出 zhuqiao-strength 记录');
ok(r.school === '朱鹊桥' && r.status === 'school_scoped_verdict', '标记为朱鹊桥流派裁决');
ok(['身弱', '身旺', '身强', 'ambiguous'].some((v) => (r.verdict || '').includes(v)), `verdict 合法（${r.verdict}）`);
ok(r.direction === '生扶' || r.direction === '剋洩', '带扶抑方向');
ok(Array.isArray(r.favorable) && r.favorable.length === 4, '喜用十神 4 项');
ok((r.source_refs || []).some((x) => x.rule === 'ZQ-CJ-YONG-01'), '方向规则可追溯 ZQ-CJ-YONG-01');
ok((r.limitations || []).some((x) => x.includes('NOT_RUN')), '限制里注明专业审核 NOT_RUN');

const other = collectReading({ ...base, analysis_school: '渊海子平' }, 'reasoning').records;
ok(!other.some((x) => x.id === 'zhuqiao-strength'), '流派隔离：渊海子平不产出朱鹊桥记录');

const chart = paipan(base);
const brief = decisionBrief(chart, recs, {});
const wang = brief.domains.find((d) => d.domain === '旺衰');
ok(wang.evidence.some((e) => e.id === 'zhuqiao-strength'), 'decision-brief 旺衰域含该记录');

console.log(`\n[zhuqiao-strength] ${process.exitCode ? '失败' : '全部通过'}`);
