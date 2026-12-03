// Strict release gate. A blocked product exits nonzero even when development CI is green.
import { spawnSync } from 'node:child_process';
import { readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {callTool,PRODUCT_VERSION} from './product.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
import {validateCandidatePin} from './candidate-identity.mjs';
import {buildSource} from '../tools/build-source.mjs';
import {assessClients} from './client-verifier.mjs';
const checks=[];
function run(id,command,args){const r=spawnSync(command,args,{encoding:'utf8',maxBuffer:8*1024*1024,timeout:120000});checks.push({id,status:r.status===0?'PASS':'FAIL',exit_code:r.status,command:[command,...args].join(' '),output_sha256:createHash('sha256').update((r.stdout||'')+(r.stderr||'')).digest('hex'),summary:(r.stdout||'').split('\n').filter(x=>/PASS|FAIL|总分|结论|public_reference_pass/.test(x)).slice(-5)});return r;}
for(const f of ['contract-regression','service-contract','completeness','unknown-time','unknown-string','unknown-cli','expanded-engine','traceability','derived-provenance','palace-provenance','acceptance-audit','corpus','schools','rule-decisions','conflicts','legacy-definition','report-audit','client-verifier','protocol-negative','server','metrics','public-reference','boundary-reference','artifact-negative','openapi-consistency','oauth'])run(f,'node',['gateway/'+f+'.test.mjs']);
run('frozen-theoretical-edge-33','node',['tests/run.js','--source','wz','--file','tests/edge.json']);
run('L4-full-contract','node',['gateway/acceptance-l4.mjs']);
run('L5-no-provenance-waiver','node',['gateway/acceptance-l5.mjs']);
run('schema','python',['gateway/schema-test.py']);
run('resource-benchmark','node',['gateway/resource-benchmark.mjs']);
run('mcp-stdio','node',['gateway/mcp-stdio.test.mjs']);
run('local-release','node',['tools/package.test.mjs']);
run('corplay-rename','node',['tools/corplay-rename.test.mjs']);
run('corplay-coexist','node',['tools/corplay-coexist.test.mjs']);
run('candidate-identity','node',['gateway/candidate-identity.test.mjs']);
run('source-identity','node',['tools/build-source.test.mjs']);
run('package-reproducibility','node',['tools/package-reproducibility.test.mjs']);
run('package-safety','node',['tools/package-safety.test.mjs']);
run('v8-content-quality','node',['tools/v8-report.test.mjs']);
const legacy=run('legacy-product-acceptance','node',['tools/accept.js']);
const strict=run('legacy-release-no-skip','bash',['tools/ci.sh','--release']);
const clients=JSON.parse(readFileSync(new URL('./corplay-client-attestations.json',import.meta.url)));
const case_id='synthetic-2020-male-001',chart=callTool('corplay_paipan',SYNTHETIC_CASES[case_id]);
// 当前发布候选：包哈希 + 源 Commit，用于本地安装回执的一致性校验。
 const root=path.resolve(import.meta.dirname,'..');
 const actualSource=buildSource(root);
 const baseExpected={case_id,engine_fingerprint:chart.engine.fingerprint,fact_digest:createHash('sha256').update(JSON.stringify(chart.facts)).digest('hex'),package_version:PRODUCT_VERSION};
 const pinFile=path.join(root,'docs/wz-master/CORPLAY-V8-CANDIDATE.json');
 const pin=existsSync(pinFile)?validateCandidatePin(JSON.parse(readFileSync(pinFile,'utf8')),baseExpected,root):null;
 const pkgDir=mkdtempSync(path.join(tmpdir(),'wzh-gate-'));
 let package_sha256=null,worktree=null;
 try{
  const pkgOut=path.join(pkgDir,'corplay.tar.gz');
  if(pin){
   worktree=path.join(pkgDir,'source');
   const added=spawnSync('git',['worktree','add','--detach',worktree,pin.source_commit],{encoding:'utf8'});
   if(added.status!==0)throw new Error('pinned source checkout failed: '+added.stderr);
  }
  const buildRoot=worktree||root;
  const built=spawnSync(process.execPath,[path.join(buildRoot,'tools/build-package.mjs'),'--out',pkgOut],{cwd:buildRoot,encoding:'utf8',env:{...process.env,WZH_SOURCE_COMMIT:pin?.source_commit||actualSource.source_commit}});
  if(built.status!==0)throw new Error('package build failed: '+(built.stderr||'').slice(-500));
  package_sha256=createHash('sha256').update(readFileSync(pkgOut)).digest('hex');
  if(pin && package_sha256!==pin.package_sha256)throw new Error('rebuilt candidate archive differs from published pinned SHA256');
 }finally{
  if(worktree)spawnSync('git',['worktree','remove','--force',worktree],{encoding:'utf8'});
  rmSync(pkgDir,{recursive:true,force:true});
 }
 const commit_sha=pin?.source_commit||actualSource.source_commit;
 const source_tree=pin?.source_tree||actualSource.source_tree;
 const expected={...baseExpected,package_sha256,commit_sha,source_tree,audit_commit_sha:actualSource.source_commit,ci_merge_sha:process.env.GITHUB_SHA||null};

const client=assessClients(clients,expected);
checks.push({id:'two-real-agent-local-install',status:client.pass?'PASS':'BLOCKED',reason:'V5 本地可安装工具：需两种真实 Agent 各自启动独立 stdio 进程并调用（可共享已验证安装）；当前 '+client.reason,validation:client});
const deploy=clients.production_deploy;
const authorized=deploy?.authorized===true&&typeof deploy.verified_https_url==='string'&&deploy.verified_https_url.startsWith('https://')&&typeof deploy.user_approval_url==='string'&&deploy.user_approval_url.startsWith('https://github.com/corwong1103-alt/');
checks.push({id:'production-authorization',status:'N/A',reason:'V5 产品形态变更为本地可安装 Agent 工具，公网部署不再是交付前提；历史远程要求保留在报告里，不改成 PASS'});
checks.push({id:'normalized-start-second-independent-oracle',status:'BLOCKED',reason:'52 observed public cases verify start age years/months/days and displayed jiaoyun. Full qiyunarr tail semantics and normalized start seconds remain independently unverified; matching age triples cannot establish them.'});
checks.push({id:'v8-professional-reading-review',status:'BLOCKED',reason:'传统专业/用户内容复核NOT_RUN；确定性事实与引用测试不是专家完整验收。'});
checks.push({id:'v8-real-client-complete-page-read',status:'BLOCKED',reason:'新版分页只完成CLI/stdio模拟；需用户已启动客户端实际取全报告并核对身份，不擅自启动Agent。'});
const result={task:'WZ-MASTER-001',status:'IN_PROGRESS',delivery:'PARTIAL',review_requested:false,product:{name:'corplay',version:PRODUCT_VERSION},engine:chart.engine,expected_client_fixture:expected,release_acceptance:checks.every(x=>x.status==='PASS'||x.status==='N/A')?'PASS':'FAIL',checks,legacy_summary:legacy.stdout?.split('\n').filter(x=>/总分|L2-05/.test(x))||[],strict_summary:strict.stdout?.split('\n').filter(x=>/结论/.test(x))||[],actual_cloud_endpoint:authorized?deploy.verified_https_url:null};
result.limitations=['Machine report-integrity checks do not waive the old seven human-reading checks or any reference provenance requirements; historical App dates now have explicit session evidence, not a waiver.','Actual Agent identity requires human review of linked user acknowledgements.','Container/TLS/SDK have separate WZ Master jobs; verify the exact run/head.'];
if(result.release_acceptance==='PASS'){result.status='REVIEW_REQUIRED';result.delivery='CANDIDATE';}
writeFileSync('release-audit.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({status:result.status,delivery:result.delivery,release_acceptance:result.release_acceptance,failed_or_blocked:checks.filter(x=>x.status!=='PASS'&&x.status!=='N/A').map(x=>x.id)}));
process.exit(result.release_acceptance==='PASS'?0:1);
