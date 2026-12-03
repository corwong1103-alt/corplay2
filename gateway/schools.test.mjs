import assert from 'node:assert/strict';
import {callTool} from './service.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const base=SYNTHETIC_CASES['synthetic-2020-male-001'];
const a=callTool('wenzhen_analyze',{...base,analysis_school:'渊海子平',rysl:'sanmingtonghui'});
assert.equal(a.chart.input.rysl,'sanmingtonghui');assert.ok(a.analysis.length);
const b=callTool('wenzhen_analyze',{...base,analysis_school:'朱鹊桥'});
assert.equal(b.analysis.length,0,'unencoded school conditions cannot reuse another school claims');
assert.deepEqual(a.chart.facts.pillars,b.chart.facts.pillars);
assert.throws(()=>callTool('wenzhen_analyze',{...base,rysl:'invented'}),e=>e.code==='E_INVALID_FIELD');
console.log('school selection and unsupported-school isolation PASS');

for(const [school,id] of [['李顺祥','BZ-RULE-000054'],['沈氏子平真诠','BZ-RULE-000052']]){
 const r=callTool('wenzhen_analyze',{...base,analysis_school:school});
 assert.equal(r.rule_evaluations.find(x=>x.rule_id===id).condition_result,'insufficient_evidence');
 assert.ok(r.analysis.every(x=>x.systems.includes(school)),'no cross-school claim substitution');
}
