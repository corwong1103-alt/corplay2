import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdirSync,copyFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
const base=process.argv[2]||'replicas';
const dirs=readdirSync(base).sort();
assert.equal(dirs.length,3,'three independent clean jobs required');
const records=dirs.map(d=>{
 const dir=path.join(base,d),manifest=JSON.parse(readFileSync(path.join(dir,'package-manifest.json'),'utf8'));
 const archive=readFileSync(path.join(dir,manifest.package));
 assert.equal(createHash('sha256').update(archive).digest('hex'),manifest.sha256);
 const extractor=readFileSync(path.join(dir,'extract-package.mjs'));
 assert.equal(createHash('sha256').update(extractor).digest('hex'),manifest.extractor_sha256);
 const smoke=JSON.parse(readFileSync(path.join(dir,'portable-result.json'),'utf8'));
 assert.equal(smoke.archive_sha256,manifest.sha256);
 assert.equal(smoke.source.source_commit,manifest.source_commit);
 assert.equal(smoke.source.source_tree,manifest.source_tree);
 assert.equal(smoke.four_tools_discovered,true);
 return {dir,manifest,smoke};
});
const first=records[0];
for(const r of records){
 assert.equal(r.manifest.sha256,first.manifest.sha256,'cross-OS clean build archives differ');
 assert.equal(r.manifest.source_commit,first.manifest.source_commit);
 assert.equal(r.manifest.source_tree,first.manifest.source_tree);
 assert.equal(r.smoke.engine_fingerprint,first.smoke.engine_fingerprint);
 assert.equal(r.smoke.fact_digest,first.smoke.fact_digest);
}
mkdirSync('verified-candidate',{recursive:true});
for(const n of [first.manifest.package,'package-manifest.json','extract-package.mjs'])copyFileSync(path.join(first.dir,n),path.join('verified-candidate',n));
writeFileSync('verified-candidate/SHA256SUMS',first.manifest.sha256+'  '+first.manifest.package+'\n'+first.manifest.extractor_sha256+'  extract-package.mjs\n');
const report={status:'INSTALLABLE_CANDIDATE_READY',final_acceptance:'BLOCKED',source_commit:first.manifest.source_commit,source_tree:first.manifest.source_tree,ci_merge_sha:process.env.GITHUB_SHA,run_id:process.env.GITHUB_RUN_ID,product_name:'corplay',package:first.manifest,replicas:records.map(r=>r.smoke),external_blockers:['two-real-agent-local-install','normalized-start-second-independent-oracle']};
writeFileSync('verified-candidate/verification.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({status:report.status,sha256:first.manifest.sha256,source_commit:report.source_commit,replicas:records.map(r=>r.smoke.os)}));
