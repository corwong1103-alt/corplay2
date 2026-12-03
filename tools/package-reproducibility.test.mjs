// Actual archives, not a dry-run or a hash of selected source files.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const tmp=mkdtempSync(path.join(tmpdir(),'wzh-repro-'));
try {
 const build=n=>JSON.parse(execFileSync(process.execPath,[path.join(root,'tools/build-package.mjs'),'--out',path.join(tmp,n+'.tar.gz')],{encoding:'utf8'}));
 const a=build('first');
 await new Promise(r=>setTimeout(r,1200));
 const b=build('second');
 assert.equal(a.sha256,b.sha256,'independent staging times must not change archive bytes');
 assert.deepEqual(readFileSync(path.join(tmp,'first.tar.gz')),readFileSync(path.join(tmp,'second.tar.gz')));
 assert.match(a.source_commit,/^[a-f0-9]{40}$/);
 assert.match(a.source_tree,/^[a-f0-9]{40}$/);
 const wrong= '0'.repeat(40);
 const {spawnSync}=await import('node:child_process');
 const bad=spawnSync(process.execPath,[path.join(root,'tools/build-package.mjs'),'--out',path.join(tmp,'wrong.tar.gz')],{encoding:'utf8',env:{...process.env,WZH_SOURCE_COMMIT:wrong}});
 assert.notEqual(bad.status,0,'declared source mismatch must fail');
 const probe=path.join(root,'src/wzh-untracked-build-probe.js');
 try{
  writeFileSync(probe,'// synthetic untracked build-input negative probe\n',{flag:'wx'});
  const untracked=spawnSync(process.execPath,[path.join(root,'tools/build-package.mjs'),'--out',path.join(tmp,'untracked.tar.gz')],{encoding:'utf8'});
  assert.notEqual(untracked.status,0,'untracked runtime input must never be attributed to HEAD');
 }finally{rmSync(probe,{force:true});}
 console.log('actual archive reproducibility + wrong-source negative PASS',a.sha256);
} finally {rmSync(tmp,{recursive:true,force:true});}
