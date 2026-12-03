import assert from 'node:assert/strict';
import {callTool} from './service.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const base=SYNTHETIC_CASES['synthetic-2020-male-001'],r=callTool('wenzhen_report',base);
for(const heading of ['规范化时间与农历','附加盘与验证状态'])assert.ok(r.markdown.includes(heading),'complete base report missing '+heading);
for(const p of r.chart.facts.pillars) for(const field of ['gz','ss','changSheng','ziZuo','nayin','kongWang'])assert.ok(r.markdown.includes(p[field]),'pillar display missing '+field);
assert.ok(!r.markdown.includes('[object Object]')&&!r.markdown.includes('undefined'));
const {auditReport}=await import('./report-audit.mjs');
assert.equal(auditReport(base,r).pass,true);
for(const mutate of [
 x=>x.chart.facts.pillars[0].gz='甲子',
 x=>x.chart.input.sex='female',
 x=>x.chart.engine.fingerprint='0'.repeat(64),
 x=>x.analysis[0].claim='虚构的人生事件',
 x=>x.rule_evaluations[0].condition_result='matched',
 x=>x.markdown+='\n虚构的额外结论',
 x=>x.unresolved=[],
 x=>x.status='ok'
]){const x=structuredClone(r);mutate(x);assert.equal(auditReport(base,x).pass,false,'untrusted report change must fail');}
const other={...base,sex:'female'};assert.equal(auditReport(other,r).pass,false,'foreign-person report must fail');
console.log('complete Chinese base report and untrusted report integrity negative tests PASS');
