import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {canonicalArchive} from './canonical-archive.mjs';
import {inspectPackage,extractPackage} from './extract-package.mjs';
const tmp=mkdtempSync(path.join(tmpdir(),'wzh-extract-test-')),root='corplay-2.0.0';
const hash=b=>createHash('sha256').update(b).digest('hex');
try{
 mkdirSync(path.join(tmp,root));
 writeFileSync(path.join(tmp,root,'中文.json'),'{"unicode":"完整"}');
 writeFileSync(path.join(tmp,root,'SHA256SUMS'),'fixture\n');
 const archive=canonicalArchive(tmp,root),sha=hash(archive),out=path.join(tmp,'installed');
 const result=extractPackage(archive,sha,out);
 assert.equal(readFileSync(path.join(result.root,'中文.json'),'utf8'),'{"unicode":"完整"}');
 assert.throws(()=>extractPackage(archive,sha,out),/exists/);
 assert.throws(()=>extractPackage(archive,'0'.repeat(64),path.join(tmp,'wrong')),/SHA256/);
 assert.equal(existsSync(path.join(tmp,'wrong')),false);
 const modified=(name,type)=>{
  const raw=gunzipSync(archive),h=raw.subarray(0,512);
  h.fill(0,0,100);h.write(name,0,'utf8');if(type)h[156]=type.charCodeAt(0);
  h.fill(32,148,156);const sum=h.reduce((n,x)=>n+x,0);
  h.write(sum.toString(8).padStart(6,'0')+'\0 ',148,'ascii');
  return gzipSync(raw);
 };
 for(const name of ['../escape','/absolute','C:/escape','corplay-2.0.0/../escape','corplay-2.0.0\\escape']){
  const b=modified(name);assert.throws(()=>inspectPackage(b,hash(b)),undefined,name);
 }
 const link=modified(root,'2');assert.throws(()=>inspectPackage(link,hash(link)),/links/);
 const truncated=archive.subarray(0,archive.length-8);assert.throws(()=>inspectPackage(truncated,hash(truncated)));
 console.log('UTF-8 extraction + hash/overwrite/traversal/absolute/drive/backslash/symlink/truncation negatives PASS');
}finally{rmSync(tmp,{recursive:true,force:true});}
