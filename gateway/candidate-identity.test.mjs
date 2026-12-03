import assert from 'node:assert/strict';
import {validateCandidatePin} from './candidate-identity.mjs';
const expected={engine_fingerprint:'a'.repeat(64),fact_digest:'b'.repeat(64),package_version:'1.3.6'};
const pin={...expected,source_commit:'c'.repeat(40),source_tree:'d'.repeat(40),package_sha256:'e'.repeat(64),artifact_url:'https://github.com/corwong1103-alt/bazi-offline/actions/runs/123/artifacts/456'};
const git=(...a)=>a[0]==='rev-parse'?pin.source_tree:'';
assert.equal(validateCandidatePin(pin,expected,'.',git),pin,'audit-only commits preserve actual package identity');
for(const key of ['engine_fingerprint','fact_digest','package_version','source_tree','package_sha256','artifact_url']){
 const wrong={...pin,[key]:'wrong'};
 assert.throws(()=>validateCandidatePin(wrong,expected,'.',git),undefined,key);
}
assert.throws(()=>validateCandidatePin(pin,expected,'.',(...a)=>{if(a[0]==='diff')throw new Error('packaged inputs changed');return git(...a);}),/packaged inputs/);
assert.throws(()=>validateCandidatePin(pin,expected,'.',(...a)=>{if(a[0]==='merge-base')throw new Error('not an ancestor');return git(...a);}),/ancestor/);
console.log('candidate identity: audit-only positive, changed source/tree/hash/fixtures/artifact/ancestry negatives PASS');
