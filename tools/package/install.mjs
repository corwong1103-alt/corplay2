#!/usr/bin/env node
// Verified staging plus transactional runtime/launcher/record switch. No Agent configuration is changed.
import {readFileSync,writeFileSync,mkdirSync,existsSync,rmSync,renameSync,lstatSync,readdirSync,chmodSync,realpathSync} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import {homedir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const SRC=path.dirname(fileURLToPath(import.meta.url)),argv=process.argv.slice(2);
const opt=n=>{const i=argv.indexOf('--'+n);return i>=0&&argv[i+1]&&!argv[i+1].startsWith('--')?argv[i+1]:null;};
const force=argv.includes('--force'),expectedPackageSha=opt('package-sha256'),MARKER='# corplay-launcher v1';
const fail=(message,code=1)=>{console.error(message);process.exit(code);};
const defaultPrefix=process.platform==='win32'?path.join(process.env.LOCALAPPDATA||path.join(homedir(),'AppData','Local'),'corplay'):path.join(homedir(),'.local','share','corplay');
let prefix=path.resolve(opt('prefix')||defaultPrefix);
const sourceFiles=[];
function list(dir,rel=''){
 for(const n of readdirSync(dir)){
  const p=path.join(dir,n),r=rel?rel+'/'+n:n,st=lstatSync(p);
  if(st.isSymbolicLink()||(!st.isFile()&&!st.isDirectory()))throw new Error('包内符号链接或特殊文件：'+r);
  if(st.isDirectory())list(p,r);else sourceFiles.push(r);
 }
}
try{list(SRC);}catch(e){fail(e.message);}
const pkg=JSON.parse(readFileSync(path.join(SRC,'package.json'),'utf8')),version=pkg.version;
if(!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(String(version||'')))fail('package.json 版本号非法');
const sumsRaw=readFileSync(path.join(SRC,'SHA256SUMS'),'utf8').trim().split('\n').filter(Boolean),owned=[],seen=new Set();
for(const line of sumsRaw){
 const m=line.match(/^([0-9a-f]{64}) {2}(.+)$/);
 if(!m)fail('SHA256SUMS 格式非法');
 const rel=m[2];
 if(rel.includes('\\')||rel.includes(':')||rel.startsWith('/')||rel.split('/').some(p=>!p||p==='.'||p==='..')||seen.has(rel))fail('SHA256SUMS 路径非法或重复');
 seen.add(rel);
 if(!sourceFiles.includes(rel))fail('包内缺文件：'+rel);
 if(createHash('sha256').update(readFileSync(path.join(SRC,rel))).digest('hex')!==m[1])fail('文件校验失败：'+rel);
 owned.push(rel);
}
if(!owned.length||sourceFiles.some(r=>r!=='SHA256SUMS'&&!seen.has(r)))fail('包内存在未列入 SHA256SUMS 的文件');
if(expectedPackageSha&&!/^[0-9a-f]{64}$/.test(expectedPackageSha))fail('--package-sha256 格式非法');
mkdirSync(prefix,{recursive:true});prefix=realpathSync(prefix);
const target=path.join(prefix,'corplay-'+version),binDir=path.join(prefix,'bin'),launcher=path.join(binDir,process.platform==='win32'?'corplay.cmd':'corplay'),recordPath=path.join(prefix,'installed.json');
function snapshot(file){
 if(!existsSync(file))return null;
 const st=lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink())fail('目标不是普通文件，拒绝覆盖：'+file);
 return {bytes:readFileSync(file),mode:st.mode&0o777};
}
if(existsSync(binDir)&&(!lstatSync(binDir).isDirectory()||lstatSync(binDir).isSymbolicLink()))fail('bin 不是普通目录，拒绝安装');
const oldLauncher=snapshot(launcher),oldRecord=snapshot(recordPath);
if(oldLauncher&&!oldLauncher.bytes.toString('utf8').includes(MARKER)&&!force)fail('启动器已存在且不属于 corplay，拒绝覆盖');
if(oldRecord){try{if(JSON.parse(oldRecord.bytes.toString('utf8')).name!=='corplay')fail('安装记录不属于 corplay');}catch{fail('安装记录损坏，拒绝覆盖');}}
if(existsSync(target)&&!force)fail('目标版本已存在（确认后使用 --force）');
const stamp=Date.now().toString(36)+'-'+randomBytes(4).toString('hex');
const staging=path.join(prefix,'.corplay-staging-'+stamp),backup=path.join(prefix,'corplay-'+version+'.backup-'+stamp);
const tmpLauncher=path.join(binDir,'.corplay-launcher-'+stamp),tmpRecord=path.join(prefix,'.corplay-record-'+stamp);
let movedBackup=false,installed=false,launcherSwitched=false,recordSwitched=false;
function restore(file,before,tmp){
 if(before){writeFileSync(tmp,before.bytes,{mode:before.mode});if(process.platform!=='win32')chmodSync(tmp,before.mode);renameSync(tmp,file);}
 else if(existsSync(file))rmSync(file,{force:true});
}
try{
 mkdirSync(staging,{recursive:true});
 for(const rel of sourceFiles){
  const dest=path.join(staging,...rel.split('/'));mkdirSync(path.dirname(dest),{recursive:true});
  writeFileSync(dest,readFileSync(path.join(SRC,...rel.split('/'))));
 }
 chmodSync(path.join(staging,'bin/corplay.mjs'),0o755);
 mkdirSync(binDir,{recursive:true});
 // All candidate files are prepared BEFORE touching the previous runtime or launcher.
 const shellQuote=s=>"'"+s.replaceAll("'","'\\''")+"'";
 const launcherBody=process.platform==='win32'
  ? '@echo off\r\nrem '+MARKER+'\r\nnode "'+path.join(target,'bin','corplay.mjs')+'" %*\r\n'
  : '#!/bin/sh\n'+MARKER+'\nexec node '+shellQuote(path.join(target,'bin','corplay.mjs'))+' "$@"\n';
 writeFileSync(tmpLauncher,launcherBody);
 if(process.platform!=='win32')chmodSync(tmpLauncher,0o755);
 const source=existsSync(path.join(SRC,'SOURCE.json'))?JSON.parse(readFileSync(path.join(SRC,'SOURCE.json'),'utf8')):{};
 const manifest={name:'corplay',version,target,launcher,package_sha256:expectedPackageSha||null,source_commit:source.source_commit||null,source_tree:source.source_tree||null,files:owned,installed_at:new Date().toISOString()};
 writeFileSync(tmpRecord,JSON.stringify(manifest,null,2)+'\n');
 if(existsSync(target)){renameSync(target,backup);movedBackup=true;}
 renameSync(staging,target);installed=true;
 renameSync(tmpLauncher,launcher);launcherSwitched=true;
 renameSync(tmpRecord,recordPath);recordSwitched=true;
 let bytes=0,files=0;
 function size(d){for(const n of readdirSync(d)){const p=path.join(d,n),st=lstatSync(p);if(st.isDirectory())size(p);else{files++;bytes+=st.size;}}}size(target);
 console.log(JSON.stringify({installed:true,version,prefix,target,files,bytes,kb:Math.round(bytes/1024),launcher,backup:movedBackup?backup:null,package_sha256:expectedPackageSha||null,source_commit:manifest.source_commit,source_tree:manifest.source_tree,uninstall:'node "'+path.join(target,'uninstall.mjs')+'" --prefix "'+prefix+'"'},null,2));
}catch(e){
 const errors=[];
 const attempt=(label,fn)=>{try{fn();}catch(error){errors.push(label+': '+(error.code||error.message));}};
 if(recordSwitched)attempt('restore record',()=>restore(recordPath,oldRecord,tmpRecord));
 if(launcherSwitched)attempt('restore launcher',()=>restore(launcher,oldLauncher,tmpLauncher));
 if(installed&&existsSync(target))attempt('remove failed runtime',()=>rmSync(target,{recursive:true,force:true}));
 if(movedBackup&&existsSync(backup))attempt('restore previous runtime',()=>renameSync(backup,target));
 for(const p of [staging,tmpLauncher,tmpRecord])if(existsSync(p))attempt('remove owned temporary file',()=>rmSync(p,{recursive:true,force:true}));
 fail('安装失败：'+e.message+'；'+(errors.length?'回滚未完全成功，保留备份并人工检查：'+errors.join('; '):'已恢复安装前的版本、启动器和记录'));
}
