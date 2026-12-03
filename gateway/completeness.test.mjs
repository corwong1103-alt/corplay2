import assert from 'node:assert/strict';
import { assertComplete } from './complete.mjs';
import { paipan } from './paipan.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';
const chart=paipan(SYNTHETIC_CASES['synthetic-2020-male-001']);
assertComplete(chart.facts);
for(const mutate of [
 x=>x.pillars[0].gz='??',x=>x.pillars[1].pos='year',x=>x.pillars[2].ss=null,
 x=>x.yun.dayun[0].startAt=null,x=>x.yun.start.s=60,x=>x.provenance.year.source='',
 x=>x.yun.dayun.pop()
]){
 const f=structuredClone(chart.facts);mutate(f);assert.throws(()=>assertComplete(f),e=>e.code==='E_INCOMPLETE_CHART');
}
console.log('critical facts mutation rejection PASS');
