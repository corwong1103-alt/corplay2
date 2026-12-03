import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {callTool} from './service.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const base=SYNTHETIC_CASES['synthetic-2020-male-001'];
const lock=JSON.parse(readFileSync(new URL('./knowledge-lock.json',import.meta.url)));
const a=callTool('wenzhen_analyze',base);
assert.equal(a.rule_evaluations?.length,26,'every approved card needs an explicit decision');
assert.deepEqual(a.rule_evaluations.map(x=>x.rule_id).sort(),lock.rules.map(x=>x.rule_id).sort());
for(const d of a.rule_evaluations) {
 assert.ok(['matched','not_matched','insufficient_evidence','excluded'].includes(d.condition_result));
 assert.ok(d.reason&&d.checks.length&&d.source_sha256&&d.card_blob_sha);
 assert.ok(d.checks.every(c=>c.id&&['pass','fail','unknown'].includes(c.result)));
}
assert.ok(a.analysis.every(c=>a.rule_evaluations.some(d=>d.rule_id===c.rule_id&&d.condition_result==='matched')));
assert.equal(a.rule_evaluations.find(x=>x.rule_id==='BZ-RULE-000050').condition_result,'excluded','body review conflict must quarantine');
assert.equal(a.rule_evaluations.find(x=>x.rule_id==='BZ-RULE-000022').condition_result,'insufficient_evidence','presence of a ten god cannot establish a full pattern');
const filtered=callTool('wenzhen_analyze',{...base,analysis_school:'朱鹊桥'});
assert.equal(filtered.analysis.length,0);
assert.ok(filtered.rule_evaluations.every(d=>d.condition_result==='excluded'));
const e=callTool('wenzhen_evidence',{rule_ids:['BZ-RULE-000050']});
assert.equal(e.status,'partial');
assert.ok(e.limitations.some(x=>x.includes('二次视觉')));
const r=callTool('wenzhen_report',base);
for(const heading of ['输入与历法口径','四柱明细','起运与十二步大运','规则逐项判定','证据与流派边界']) assert.ok(r.markdown.includes(heading),heading);
for(const d of a.rule_evaluations) assert.ok(r.markdown.includes(d.rule_id));
assert.equal(JSON.stringify(r),JSON.stringify(callTool('wenzhen_report',base)));
console.log('26-card explicit decisions, quarantine, school isolation and complete report PASS');
