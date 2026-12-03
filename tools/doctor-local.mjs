import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync, statfsSync } from 'node:fs';
import path from 'node:path';

const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');

function verify(prefix) {
  const base = realpathSync(prefix);
  const { bsize, bavail } = statfsSync(base);
  const manifest = JSON.parse(readFileSync(path.join(base,'installed.json'),'utf8'));
  if (manifest.name!=='corplay' || !/^\d+\.\d+\.\d+$/.test(manifest.version)) throw new Error('Invalid install identity.');
  const target = path.join(base,'corplay-'+manifest.version);
  if (manifest.target!==target || realpathSync(target)!==target) throw new Error('Runtime does not reside in the requested prefix.');
  const seen = new Set();
  const lines = readFileSync(path.join(target,'SHA256SUMS'),'utf8').trim().split(/\r?\n/);
  for (const line of lines) {
    const match=/^([a-f0-9]{64}) {2}(.+)$/.exec(line);
    const rel=match?.[2];
    if (!rel || seen.has(rel) || /[\\:]/.test(rel) || rel.split('/').some(part=>!part||part==='.'||part==='..')) {
      throw new Error('Invalid integrity manifest path.');
    }
    const file=path.join(target,rel);
    if (!lstatSync(file).isFile() || realpathSync(file)!==file || digest(file)!==match[1]) {
      throw new Error('Integrity mismatch: '+rel);
    }
    seen.add(rel);
  }
  if (!['SOURCE.json','bin/corplay.mjs','gateway/mcp-stdio.mjs'].every(file=>seen.has(file)) ||
      !Array.isArray(manifest.files) || manifest.files.length!==seen.size || manifest.files.some(rel=>!seen.has(rel))) {
    throw new Error('Installed files and integrity manifest disagree.');
  }
  const source=JSON.parse(readFileSync(path.join(target,'SOURCE.json'),'utf8'));
  if (!/^[a-f0-9]{40}$/.test(source.source_commit)||source.source_commit!==manifest.source_commit ||
      source.source_tree!==manifest.source_tree) throw new Error('Source identity mismatch.');
  const cli=path.join(target,'bin/corplay.mjs');
  const runtime=JSON.parse(execFileSync(process.execPath,[cli,'--version'],{encoding:'utf8'}));
  if (runtime.product_version!==manifest.version) throw new Error('Runtime version mismatch.');
  const cacheConfigured = Boolean(process.env.CORPLAY_KNOWLEDGE_INDEX);
  let knowledge = {mode:'in_memory'};
  if (cacheConfigured) {
    if (!runtime.tools.includes('knowledge')) throw new Error('Configured index cannot be checked on this runtime.');
    const result = JSON.parse(execFileSync(process.execPath,[cli,'knowledge'],{
      encoding:'utf8',input:JSON.stringify({limit:1}),
    }));
    knowledge = {mode:'read_only_cache',index_version:result.index_version,index_rows:result.total};
  }
  return {
    ok:true, knowledge, prefix:base, files_verified:seen.size, source_commit:source.source_commit,
    source_tree:source.source_tree, free_bytes:bsize*bavail, node:process.version,runtime,
    launch:{command:process.execPath,args:[path.join(target,'gateway/mcp-stdio.mjs')]},
  };
}

const [option,prefix,...extra]=process.argv.slice(2);
try {
  if (option!=='--prefix'||!prefix||!path.isAbsolute(prefix)||extra.length) {
    throw new Error('Usage: node tools/doctor-local.mjs --prefix ABSOLUTE_INSTALL_PREFIX');
  }
  console.log(JSON.stringify(verify(prefix),null,2));
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
}
