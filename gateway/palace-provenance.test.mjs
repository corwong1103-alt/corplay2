import assert from 'node:assert/strict';
import {paipan} from './paipan.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const p=paipan(SYNTHETIC_CASES['synthetic-2020-male-001']),e=p.facts.provenance.extras;
for(const key of ['minggong','shenggong']){
 assert.ok(e[key].source.includes('冻结观测'),'observed proprietary convention must not be attributed to an unverified book formula');
 assert.ok(e[key].basis.includes('子=0'),'branch index convention must be explicit');
 assert.ok(!e[key].basis.includes('月将'),'monthly general is not the implemented input');
}
assert.ok(e.minggong.basis.includes('5 -'));
assert.ok(e.shenggong.basis.includes('1 +'));
assert.ok(p.facts.extras.status.notes.some(x=>x.includes('144')));
console.log('ENG11 observed palace formula provenance agrees with implemented calculation PASS');
