// Ephemeral release identity. No request, token, host path or environment dump.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fingerprint} from './version.mjs';
import {ENGINE} from '../src/index.js';
import {paipan} from './paipan.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
if(!process.env.GITHUB_ACTIONS)throw Error('E_CLOUD_ONLY_BUILD');
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const kb=JSON.parse(readFileSync('gateway/knowledge-lock.json')),corpus=JSON.parse(readFileSync('gateway/corpus-lock.json'));
const case_id='synthetic-2020-male-001',chart=paipan(SYNTHETIC_CASES[case_id]);
const result={
 task:'WZ-MASTER-001',source_commit:commit,engine:ENGINE,engine_fingerprint:fingerprint(),
 node_version:process.versions.node,platform:process.platform,architecture:process.arch,
 dependencies:{runtime_external_packages:[],vendored:[{name:'6tail/lunar-javascript',file:'vendor/lunar.js',sha256:hash('vendor/lunar.js'),license:'MIT',license_sha256:hash('vendor/lunar.js.LICENSE')}],
 official_sdk_ci_lock_sha256:hash('gateway/sdk-package-lock.json'),python_ci_hash_lock_sha256:hash('gateway/requirements-ci.txt')},
 repositories:{bazi_offline:commit,knowledge_base:kb.commit,corpus:corpus.commit,wenzhen_coordination:'2c6b2ad45754caf22729c3fde5fc933dfb090f5f'},
 docker_base:readFileSync('gateway/Dockerfile','utf8').split('\n')[0],
 compatibility_fixture:{case_id,fact_digest:createHash('sha256').update(JSON.stringify(chart.facts)).digest('hex')},
 rights:{own_code:'NOASSERTION-private repository; no public license granted here',vendored_lunar:'MIT notice retained',classics_and_modern_transcriptions:'UNVERIFIED_EXTERNAL_REDISTRIBUTION; no public registry/image publication authorized'},
 deployment:'BLOCKED_DEPLOY_AUTH',actual_agent_clients:'NOT_VERIFIED'
};
writeFileSync('build-manifest.json',JSON.stringify(result,null,2)+'\n',{mode:0o600});
console.log(JSON.stringify({build_manifest:'created',source_commit:commit,engine_fingerprint:result.engine_fingerprint,node_version:result.node_version}));
