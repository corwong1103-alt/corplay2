#!/usr/bin/env bash
# Ephemeral cloud checkout only, compare candidate -> prior version -> candidate.
set -euo pipefail
previous=2b6d648bb30fe7fac8b13e755bbd71bece4a9d6f
rollback_dir="$(mktemp -d "$RUNNER_TEMP/wzh-rollback-XXXXXX")"
trap 'git worktree remove --force "$rollback_dir" >/dev/null 2>&1 || true' EXIT
git fetch --depth=1 origin "$previous"
git worktree add --detach "$rollback_dir" FETCH_HEAD >/dev/null
node --input-type=module - "$rollback_dir" <<'JS'
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { paipan } from './gateway/paipan.mjs';
import { SYNTHETIC_CASES } from './gateway/synthetic-cases.mjs';
const prior=await import(pathToFileURL(process.argv[2]+'/gateway/paipan.mjs'));
const request=SYNTHETIC_CASES['synthetic-2020-male-001'];
const a=paipan(request),b=prior.paipan(request),again=paipan(request);
assert.deepEqual(a,again);
// Documented metadata migrations only: added derive ledger and corrected palace source/notes.
assert.ok(a.facts.provenance.derive?.ss?.source);
const priorFacts=structuredClone(b.facts);
priorFacts.provenance.derive=a.facts.provenance.derive;
for(const key of ['minggong','shenggong']){
 assert.ok(a.facts.provenance.extras[key].source.includes('冻结观测'));
 assert.ok(a.facts.provenance.extras[key].basis.includes('子=0'));
 priorFacts.provenance.extras[key]=a.facts.provenance.extras[key];
}
assert.ok(a.facts.extras.status.notes.some(n=>n.includes('144')));
priorFacts.extras.status.notes=a.facts.extras.status.notes;
assert.deepEqual(a.facts,priorFacts,'all prior computed values and unaffected provenance survive rollback; only named documented metadata migrations differ');
assert.notEqual(a.engine.fingerprint,b.engine.fingerprint,'distinct versions must not be silently substituted');
console.log('candidate/prior/candidate rollback fact consistency PASS; production rollback not exercised');
JS
