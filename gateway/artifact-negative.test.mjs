import assert from 'node:assert/strict';
import { execFileSync,spawnSync } from 'node:child_process';
import { mkdtempSync,readFileSync,writeFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const dir=mkdtempSync(path.join(tmpdir(),'wzh-test-'));
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const file=path.join(dir,'result.json'),id='synthetic-2020-male-001';
try{
 execFileSync('node',['gateway/run-synthetic.mjs',id,file],{env:{...process.env,GITHUB_RUN_ID:'123',GITHUB_RUN_ATTEMPT:'1'}});
 const args=['gateway/verify-artifact.mjs',file,'123','1',sha,id];
 assert.equal(spawnSync('node',args).status,0);
 const wrong=[...args];wrong[2]='999';assert.notEqual(spawnSync('node',wrong).status,0);
 const wrongSha=[...args];wrongSha[4]='0'.repeat(40);assert.notEqual(spawnSync('node',wrongSha).status,0);
 const bytes=readFileSync(file,'utf8');writeFileSync(file,bytes.replace('"ok"','"partial"'));assert.notEqual(spawnSync('node',args).status,0);
 assert.notEqual(spawnSync('node',['gateway/run-synthetic.mjs','not-allowed',file]).status,0);
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('artifact integrity/run correlation negative tests PASS');
