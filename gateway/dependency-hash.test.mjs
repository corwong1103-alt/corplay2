// Real pip hash rejection, only in a disposable cloud directory.
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
if(!process.env.GITHUB_ACTIONS||!process.env.RUNNER_TEMP)throw Error('E_CLOUD_ONLY_TEST');
const dir=mkdtempSync(path.join(process.env.RUNNER_TEMP,'wzh-bad-hash-'));
try{
 const req=path.join(dir,'bad.txt');
 writeFileSync(req,'attrs==25.3.0 --hash=sha256:'+'0'.repeat(64)+'\n');
 const r=spawnSync('python',['-m','pip','download','--no-deps','--require-hashes','--only-binary=:all:','--no-cache-dir','--dest',dir,'-r',req],{encoding:'utf8',timeout:45000});
 assert.notEqual(r.status,0);assert.match(r.stdout+r.stderr,/DO NOT MATCH THE HASHES|hashes/i);
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('real pip corrupted-hash negative test PASS');
