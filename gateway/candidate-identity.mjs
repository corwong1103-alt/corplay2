// A published candidate remains pinned across documentation/audit-only commits.
import {execFileSync} from 'node:child_process';
export function validateCandidatePin(pin,expected,root,git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim()){
 for(const k of ['source_commit','source_tree'])if(!/^[a-f0-9]{40}$/.test(pin?.[k]||''))throw new Error('invalid candidate '+k);
 if(!/^[a-f0-9]{64}$/.test(pin?.package_sha256||''))throw new Error('invalid candidate archive hash');
 for(const k of ['engine_fingerprint','fact_digest','package_version'])if(pin[k]!==expected[k])throw new Error('stale candidate '+k);
 if(!/^https:\/\/github\.com\/corwong1103-alt\/bazi-offline\/actions\/runs\/\d+\/artifacts\/\d+$/.test(pin.artifact_url||''))throw new Error('candidate artifact proof missing');
 if(git('rev-parse',pin.source_commit+'^{tree}')!==pin.source_tree)throw new Error('candidate source tree differs');
 git('merge-base','--is-ancestor',pin.source_commit,'HEAD');
 // Fail on any packaged input change; audit/receipt/report commits do not change the candidate.
 const packaged=['src','vendor','contracts','data/eqtime.json','data/jieqi','data/rules','data/wenzhen','data/classics/qiongtong.json',
 'bin/wenzhen.mjs','bin/corplay.mjs','gateway/product.mjs','gateway/reading.mjs','gateway/reading-pages.mjs','gateway/reading-timeline.mjs','gateway/reading-quality.mjs','gateway/reading-response.schema.json','gateway/product-errors.mjs','gateway/reading-export.mjs','gateway/reading-conditions.mjs','INSTALL_FOR_AGENT.md','gateway/service.mjs','gateway/paipan.mjs','gateway/complete.mjs','gateway/rule-evaluator.mjs',
 'gateway/errors.mjs','gateway/version.mjs','gateway/runtime-inputs.mjs','gateway/adapters.mjs','gateway/mcp-stdio.mjs',
 'gateway/knowledge-lock.json','gateway/conflict-lock.json','gateway/corpus-lock.json','skill/wenzhen','skill/corplay',
 'tools/package','tools/build-package.mjs','tools/build-source.mjs','tools/canonical-archive.mjs','tools/extract-package.mjs'];
 git('diff','--exit-code',pin.source_commit,'HEAD','--',...packaged);
 return pin;
}
