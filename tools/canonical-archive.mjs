// Portable USTAR: sorted UTF-8 paths, fixed headers/modes/ownership/epoch; deterministic gzip.
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import path from 'node:path';
import {gzipSync,constants} from 'node:zlib';
export function canonicalArchive(stage,root){
 const chunks=[];
 let paxIndex=0;
 function entry(rel,dir,data=Buffer.alloc(0),type=dir?'5':'0'){
  // USTAR has no UTF-8 declaration. PAX path records avoid Windows ACP filename corruption.
  if(Buffer.byteLength(rel)!==rel.length){
   const original=rel, id=String(++paxIndex).padStart(6,'0');
   const body='path='+original+'\n';
   let length=Buffer.byteLength(body)+2;
   while(length!==Buffer.byteLength(body)+String(length).length+1)length=Buffer.byteLength(body)+String(length).length+1;
   entry('PaxHeaders/'+id,false,Buffer.from(String(length)+' '+body),'x');
   rel='PaxEntry/'+id;
  }
  const h=Buffer.alloc(512);
  const str=(s,off,len)=>{if(Buffer.byteLength(s)>len)throw new Error('tar field too long: '+s);h.write(s,off,len,'utf8');};
  let name=rel, prefix='';
  if(Buffer.byteLength(name)>100){
   const parts=name.split('/');
   while(parts.length>1){const tail=parts.pop();prefix=parts.join('/');name=rel.slice(prefix.length+1);if(Buffer.byteLength(name)<=100&&Buffer.byteLength(prefix)<=155)break;}
  }
  str(name,0,100);
  const oct=(n,off,len)=>str(n.toString(8).padStart(len-1,'0')+'\0',off,len);
  oct(dir?0o755:0o644,100,8);oct(0,108,8);oct(0,116,8);oct(data.length,124,12);oct(0,136,12);
  h.fill(32,148,156);str(type,156,1);str('ustar\0',257,6);str('00',263,2);str(prefix,345,155);
  const sum=h.reduce((a,b)=>a+b,0);
  str(sum.toString(8).padStart(6,'0')+'\0 ',148,8);
  chunks.push(h);
  if(!dir){chunks.push(data);const pad=(512-data.length%512)%512;if(pad)chunks.push(Buffer.alloc(pad));}
 }
 function walk(rel){
  const full=path.join(stage,rel),st=lstatSync(full);
  if(st.isSymbolicLink()||(!st.isDirectory()&&!st.isFile()))throw new Error('unsupported archive entry');
  if(st.isDirectory()){entry(rel+'/',true);for(const n of readdirSync(full).sort())walk(rel+'/'+n);}
  else entry(rel,false,readFileSync(full));
 }
 walk(root);chunks.push(Buffer.alloc(1024));
 const gz=gzipSync(Buffer.concat(chunks),{level:9,strategy:constants.Z_DEFAULT_STRATEGY,mtime:0});
 // RFC1952 OS field is informational; make it platform-neutral.
 gz[9]=255;
 return gz;
}
