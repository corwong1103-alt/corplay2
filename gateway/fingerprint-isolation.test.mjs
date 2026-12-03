// This mutation test only writes a task-scoped ephemeral Actions directory.
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync,mkdirSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
if(!process.env.GITHUB_ACTIONS||!process.env.RUNNER_TEMP)throw Error('E_CLOUD_ONLY_TEST');
const root=mkdtempSync(path.join(process.env.RUNNER_TEMP,'wzh-fingerprint-'));
try{
 for(const dir of ['src','data','vendor','contracts','gateway'])cpSync(new URL('../'+dir,import.meta.url),path.join(root,dir),{recursive:true});
 const hash=()=>{const r=spawnSync(process.execPath,['--input-type=module','-e',"import {fingerprint} from './gateway/version.mjs';console.log(fingerprint())"],{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
 const original=hash();
 writeFileSync(path.join(root,'gateway/client-attestations.json'),JSON.stringify({test_marker:'SIMULATED metadata mutation, no Agent invoked'}));
 assert.equal(hash(),original,'human client attestation must not invalidate the engine identity it attests');
 mkdirSync(path.join(root,'gateway/client-evidence'),{recursive:true});
 writeFileSync(path.join(root,'gateway/client-evidence/SIMULATED.json'),'{}');
 assert.equal(hash(),original,'client evidence is audit metadata, never runtime code/data');
 for(const file of ['gateway/service.mjs','src/util/prov.js','contracts/v1/paipan.request.schema.json','gateway/knowledge-lock.json']){
  const p=path.join(root,file),before=readFileSync(p);writeFileSync(p,Buffer.concat([before,Buffer.from('\n')]));
  assert.notEqual(hash(),original,'runtime source/schema/knowledge mutation must change identity: '+file);
  writeFileSync(p,before);assert.equal(hash(),original);
 }
 // V5：指纹只承诺「计算身份」。HTTP 传输层（server/worker）改动不影响本地工具的计算结果，
 // 因此不再计入指纹；这里显式断言这一点，避免以后有人误加回目录扫描。
 for(const file of ['gateway/worker.mjs','gateway/server.mjs']){
  if(!existsSync(path.join(root,file)))continue;
  const p=path.join(root,file),before=readFileSync(p);writeFileSync(p,Buffer.concat([before,Buffer.from('\n')]));
  assert.equal(hash(),original,'transport-only file must not affect computation identity: '+file);
  writeFileSync(p,before);
 }
}finally{rmSync(root,{recursive:true,force:true});}
console.log('runtime identity changes with code/data/schema, not client audit metadata PASS');
