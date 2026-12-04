// Actual frozen old tarball + new package, both on one ephemeral runner. Never configures an Agent.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,readdirSync,statSync,rmSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),tmp=mkdtempSync(path.join(tmpdir(),'corplay-coexist-'));
const oldSha='275efcd7ad09e2339c1f65c436e79344f04d433f', oldHash='26b7ff71aa747ce7afee532c808fdc609dfbe815df8cafb0e31649eb25cb9282';
const oldSource=path.join(tmp,'old-source');
const run=(script,args=[],cwd=root)=>spawnSync(process.execPath,[script,...args],{cwd,encoding:'utf8',env:{...process.env,WZH_SOURCE_COMMIT:cwd===oldSource?oldSha:process.env.WZH_SOURCE_COMMIT}});
const ok=r=>{assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
const hash=b=>createHash('sha256').update(b).digest('hex');
const snapshot=dir=>{const out={};function walk(d,rel=''){for(const n of readdirSync(d)){const p=path.join(d,n),r=rel?rel+'/'+n:n;if(statSync(p).isDirectory())walk(p,r);else out[r]=hash(readFileSync(p));}}walk(dir);return out;};
// 旧候选提交在脱敏重写后可能不存在：显式 SKIP，不冒充通过。
if(spawnSync('git',['merge-base','--is-ancestor',oldSha,'HEAD'],{cwd:root}).status!==0){
  console.log(JSON.stringify({status:'SKIP',reason:'legacy commit not present in this repository (sanitized snapshot)',oldSha}));
  process.exit(0);
}
try{
 execFileSync('git',['worktree','add','--detach',oldSource,oldSha],{cwd:root,stdio:'pipe'});
 const oldArchive=path.join(tmp,'wenzhen-1.3.6.tar.gz');
 const old=ok(run(path.join(oldSource,'tools/build-package.mjs'),['--out',oldArchive],oldSource));
 assert.equal(old.sha256,oldHash,'the original Wenzhen artifact bytes must be reproducible and unchanged');
 const oldExtract=ok(run(path.join(root,'tools/extract-package.mjs'),[oldArchive,'--sha256',oldHash,'--out',path.join(tmp,'legacy-unpacked')]));
 const oldPrefix=path.join(tmp,'wenzhen'),newPrefix=path.join(tmp,'corplay');
 const oldInstall=ok(run(path.join(oldExtract.root,'install.mjs'),['--prefix',oldPrefix,'--package-sha256',oldHash]));
 const mockHome=path.join(tmp,'mock-home');mkdirSync(path.join(mockHome,'.agents/skills/wenzhen'),{recursive:true});mkdirSync(path.join(mockHome,'.codex'),{recursive:true});
 writeFileSync(path.join(mockHome,'.agents/skills/wenzhen/SKILL.md'),'legacy skill sentinel');
 writeFileSync(path.join(mockHome,'.codex/config.toml'),'[mcp_servers.wenzhen]\ncommand="node"\n');
 const before={runtime:snapshot(oldPrefix),config:snapshot(mockHome)};
 const archive=path.join(tmp,'corplay-3.0.0.tar.gz'),built=ok(run(path.join(root,'tools/build-package.mjs'),['--out',archive]));
 const unpacked=ok(run(path.join(root,'tools/extract-package.mjs'),[archive,'--sha256',built.sha256,'--out',path.join(tmp,'corplay-unpacked')]));
 const fresh=ok(run(path.join(unpacked.root,'install.mjs'),['--prefix',newPrefix,'--package-sha256',built.sha256]));
 const collision=run(path.join(unpacked.root,'install.mjs'),['--prefix',oldPrefix,'--force']);
 assert.notEqual(collision.status,0,'even force must not replace a legacy Wenzhen installation record');
 assert.deepEqual(snapshot(oldPrefix),before.runtime);assert.deepEqual(snapshot(mockHome),before.config);
 const version=ok(run(path.join(fresh.target,'bin/corplay.mjs'),['--version']));
 assert.equal(version.name,'corplay');assert.equal(version.product_version,'3.0.0');assert.equal(version.engine_version,'1.3.6');
 assert.equal(version.engine_fingerprint,'a048c26e2152538590cf1cee38672a4718aeb9c6b5518213aa05eeebb2854cbb');
 assert.equal(readFileSync(path.join(fresh.target,'SKILL.md'),'utf8').includes('name: corplay'),true);
 assert.equal(existsSync(path.join(fresh.target,'bin/wenzhen.mjs')),false);
 ok(run(path.join(fresh.target,'uninstall.mjs'),['--prefix',newPrefix],fresh.target));
 assert.deepEqual(snapshot(oldPrefix),before.runtime);assert.deepEqual(snapshot(mockHome),before.config);
 assert.equal(existsSync(fresh.target),false);
 const legacyVersion=ok(run(path.join(oldInstall.target,'bin/wenzhen.mjs'),['--version']));
 assert.equal(legacyVersion.product_version,'1.3.6');
 console.log(JSON.stringify({status:'PASS',old_archive_sha256:oldHash,corplay_archive_sha256:built.sha256,coexist:true,legacy_runtime_launcher_skill_config_unchanged:true,old_version_still_runs:true,actual_agents:0}));
}finally{
 spawnSync('git',['worktree','remove','--force',oldSource],{cwd:root,stdio:'pipe'});
 rmSync(tmp,{recursive:true,force:true});
}
