#!/usr/bin/env node
// Dependency-free UTF-8 extraction for the corplay canonical USTAR/PAX package.
// Verify the OUTER archive hash before any filesystem write; extract only into a new directory.
import {readFileSync,mkdirSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export function inspectPackage(archive,expected){
 if(!/^[a-f0-9]{64}$/.test(expected||'')||createHash('sha256').update(archive).digest('hex')!==expected)throw new Error('archive SHA256 mismatch');
 const tar=gunzipSync(archive,{maxOutputLength:32*1024*1024});
 const entries=[],seen=new Set();let off=0,pax=null,root=null,ended=false;
 const utf8=new TextDecoder('utf-8',{fatal:true});
 const field=(b,start,len)=>utf8.decode(b.subarray(start,start+len)).split('\0')[0];
 const oct=(b,start,len)=>{const raw=field(b,start,len).trim();if(!/^[0-7]+$/.test(raw))throw new Error('bad tar number');return parseInt(raw,8);};
 while(off+512<=tar.length){
  const h=tar.subarray(off,off+512);off+=512;
  if(h.every(x=>x===0)){if(pax||off+512>tar.length||!tar.subarray(off).every(x=>x===0))throw new Error('invalid tar terminator');ended=true;break;}
  const checksum=h.reduce((n,x,i)=>n+(i>=148&&i<156?32:x),0);
  if(checksum!==oct(h,148,8))throw new Error('tar header checksum mismatch');
  const size=oct(h,124,12),type=String.fromCharCode(h[156]||48);
  if(off+size>tar.length)throw new Error('truncated tar entry');
  const body=tar.subarray(off,off+size);off+=Math.ceil(size/512)*512;
  if(type==='x'){
   if(pax!==null)throw new Error('duplicate PAX header');
   const space=body.indexOf(32),n=Number(body.subarray(0,space).toString('ascii'));
   if(space<1||n!==body.length||body[n-1]!==10)throw new Error('invalid canonical PAX record');
   const record=utf8.decode(body.subarray(space+1,n-1));
   if(!record.startsWith('path='))throw new Error('unsupported PAX record');
   pax=record.slice(5);continue;
  }
  if(type!=='0'&&type!=='5')throw new Error('links and special tar entries are forbidden');
  const prefix=field(h,345,155);
  const name=(pax??(prefix?prefix+'/':'')+field(h,0,100)).replace(/\/$/,'');pax=null;
  if(!name||name.includes('\\')||name.includes(':')||name.startsWith('/')||name.split('/').some(x=>!x||x==='.'||x==='..')||seen.has(name))throw new Error('unsafe/duplicate archive path');
  seen.add(name);
  const top=name.split('/')[0];
  if(!/^(?:corplay|wenzhen)-\d+\.\d+\.\d+$/.test(top)||root&&top!==root)throw new Error('unexpected package root');
  root=top;
  if(type==='5'&&size!==0)throw new Error('directory has payload');
  entries.push({name,directory:type==='5',body});
 }
 if(!ended||!root||pax||off>tar.length||!seen.has(root+'/SHA256SUMS'))throw new Error('incomplete package');
 return {root,entries};
}
export function extractPackage(archive,expected,destination){
 const pkg=inspectPackage(archive,expected);
 const out=path.resolve(destination);
 if(existsSync(out))throw new Error('extraction destination already exists; refusing overwrite');
 // Parse and validate every entry before creating any files.
 mkdirSync(out,{recursive:true});
 try{
  for(const e of pkg.entries){const dest=path.join(out,...e.name.split('/'));if(e.directory)mkdirSync(dest,{recursive:true});else {mkdirSync(path.dirname(dest),{recursive:true});writeFileSync(dest,e.body,{flag:'wx',mode:0o644});}}
 }catch(e){rmSync(out,{recursive:true,force:true});throw e;}
 return {extracted:true,root:path.join(out,pkg.root),files:pkg.entries.filter(x=>!x.directory).length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),get=k=>args[args.indexOf(k)+1];
 try{
  if(!args[0]||!args.includes('--sha256')||!args.includes('--out'))throw new Error('Usage: node extract-package.mjs ARCHIVE --sha256 HEX --out NEW_DIRECTORY');
  console.log(JSON.stringify(extractPackage(readFileSync(args[0]),get('--sha256'),get('--out'))));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
