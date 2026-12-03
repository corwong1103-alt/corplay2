// Only public fixture IDs. This script is for ephemeral GitHub runners.
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { paipan } from './paipan.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';
const [key,target]=process.argv.slice(2);
if(!Object.hasOwn(SYNTHETIC_CASES,key)||!target)throw Error('E_SYNTHETIC_CASE');
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const run_id=process.env.GITHUB_RUN_ID,run_attempt=process.env.GITHUB_RUN_ATTEMPT;
if(!/^[a-f0-9]{40}$/.test(sha)||!/^\d+$/.test(run_id||'')||!/^\d+$/.test(run_attempt||''))throw Error('E_EXECUTION_METADATA');
const result=paipan(SYNTHETIC_CASES[key]);
if(result.status!=='ok')throw Error('E_SYNTHETIC_RESULT');
result.execution={commit_sha:sha,mode:'github-actions-synthetic',run_id,run_attempt,case_id:key};
const bytes=JSON.stringify(result,null,2)+'\n';
writeFileSync(target,bytes,{mode:0o600});
writeFileSync(target+'.manifest.json',JSON.stringify({...result.execution,sha256:createHash('sha256').update(bytes).digest('hex'),fingerprint:result.engine.fingerprint})+'\n',{mode:0o600});
console.log('WZH_CLOUD_SYNTHETIC_OK');
