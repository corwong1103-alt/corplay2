import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paipan } from './paipan.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';
const lock=JSON.parse(readFileSync(new URL('./knowledge-lock.json',import.meta.url)));
assert.equal(lock.rules.length,26);
assert.equal(new Set(lock.rules.map(r=>r.rule_id)).size,26);
for(const r of lock.rules){
 assert.equal(r.status,'approved');assert.equal(r.evidence_level,'page_verified');
 assert.ok(!r.path.startsWith('candidates/'));assert.ok(r.pages.length);
 assert.match(r.source_sha256,/^[a-f0-9]{64}$/);assert.match(r.card_blob_sha,/^[a-f0-9]{40}$/);
 assert.ok(r.conditions.length);assert.ok(r.uses.length);assert.ok(!r.uses.includes('grading'));
}
const p=paipan(SYNTHETIC_CASES['synthetic-2020-male-001']);
function walk(x){if(!x||typeof x!=='object')return;if('rule'in x){assert.ok(x.rule);assert.ok(x.source);assert.ok(x.basis);}for(const v of Object.values(x))walk(v);}
walk(p.facts.provenance);
console.log('L5 provenance fields and approved registry isolation PASS; historical capture-date completeness audited separately');
