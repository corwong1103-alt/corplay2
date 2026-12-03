// Stateless Streamable HTTP 2025-06-18 + 同源 OAuth 2.1 授权服务。
// 静态 Bearer 供能设 header 的 Agent/API；OAuth 供 ChatGPT 的「自定义 MCP 服务器」。
// Binding/TLS/secret provisioning require deployment authorization. Never log bodies or tokens.
import http from 'node:http';
import https from 'node:https';
import { readFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { createHash, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { toolDefinitions } from './service.mjs';
import { errorEnvelope, raise } from './errors.mjs';
import { fingerprint } from './version.mjs';
import { createOAuth } from './oauth.mjs';
const PROTOCOL='2025-06-18';
const digest=s=>createHash('sha256').update(s).digest();
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function createGateway({tokens,oauth=null,origins=[],rateLimit=60,rateWindowMs=60000,maxBody=16384,timeoutMs=5000,maxWorkers=4,expectedFingerprint=null,tls=null}={}) {
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const bounded=(n,max)=>Number.isInteger(n)&&n>0&&n<=max;
 const validOrigin=o=>{try{const u=new URL(o);return typeof o==='string'&&u.origin===o&&(u.protocol==='https:'||(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)));}catch{return false;}};
 if(!Array.isArray(tokens)||!tokens.length||tokens.length>64||tokens.some(t=>!object(t)||typeof t.token!=='string'||t.token.length<32||t.token.length>512||!Array.isArray(t.scopes)||new Set(t.scopes).size!==t.scopes.length||t.scopes.some(s=>!toolDefinitions().some(d=>d.name===s)))||new Set(tokens.map(t=>t?.token)).size!==tokens.length
 ||!Array.isArray(origins)||origins.some(o=>!validOrigin(o))||!bounded(rateLimit,10000)||!bounded(rateWindowMs,3600000)||!bounded(maxBody,1048576)||!bounded(timeoutMs,60000)||!bounded(maxWorkers,32)) throw Error('E_CONFIG');
 if(oauth!==null && (typeof oauth.lookup!=='function'||typeof oauth.metadata!=='function'||typeof oauth.token!=='function')) throw Error('E_CONFIG');
 const auth=tokens.map(t=>({hash:digest(t.token),scopes:t.scopes,count:0,reset:0}));
 const issuerOrigin=oauth?oauth.origin:null;
 const allowedOrigins=new Set([...origins,...(issuerOrigin?[issuerOrigin]:[])]);
 const metrics={requests:0,responses:{},elapsed_ms_total:0};
 const workers=new Set();
 const version=fingerprint();
 if(expectedFingerprint&&expectedFingerprint!==version) throw Error('E_VERSION_MISMATCH');
 function send(res,status,data,extra={}) {
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra});
   res.end(data===undefined?'':JSON.stringify(data));
 }
 function sendHtml(res,status,html) {
   res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
     'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'});
   res.end(html);
 }
 function readRaw(req,limit=16384) {
   return new Promise((resolve,reject)=>{
    let size=0;const chunks=[];
    const timer=setTimeout(()=>reject(Object.assign(new Error(),{code:'E_TIMEOUT'})),timeoutMs);
    req.on('data',chunk=>{size+=chunk.length;if(size>limit){clearTimeout(timer);reject(Object.assign(new Error(),{code:'E_BODY_TOO_LARGE'}));}else chunks.push(chunk);});
    req.once('end',()=>{clearTimeout(timer);resolve(Buffer.concat(chunks).toString('utf8'));});
    req.once('error',()=>{clearTimeout(timer);reject(Object.assign(new Error(),{code:'E_INVALID_REQUEST'}));});
   });
 }
 function run(name,args) {
   if(workers.size>=maxWorkers) return Promise.reject(Object.assign(new Error(),{code:'E_BUSY'}));
   return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./worker.mjs',import.meta.url),{workerData:{name,args},resourceLimits:{maxOldGenerationSizeMb:128}});
    workers.add(worker);
    let settled=false;
    const timer=setTimeout(()=>finish(null,Object.assign(new Error(),{code:'E_TIMEOUT'})),timeoutMs);
    function finish(value,error) {
     if(settled)return;settled=true;clearTimeout(timer);workers.delete(worker);void worker.terminate();
     if(error)reject(error);else resolve(value);
    }
    worker.once('message',m=>finish(m));
    worker.once('error',()=>finish(null,Object.assign(new Error(),{code:'E_INTERNAL'})));
    worker.once('exit',()=>{if(!settled)finish(null,Object.assign(new Error(),{code:'E_INTERNAL'}));});
   });
 }
 const makeServer=tls?handler=>https.createServer(tls,handler):handler=>http.createServer(handler);
 const server=makeServer(async(req,res)=>{
  metrics.requests++;const started=performance.now();
  res.once('finish',()=>{const status=String(res.statusCode);metrics.responses[status]=(metrics.responses[status]||0)+1;metrics.elapsed_ms_total+=Math.max(0,performance.now()-started);});
  try {
   const url=new URL(req.url,'http://placeholder');
   const path=url.pathname;
   // OAuth 元数据必须匿名可读，否则客户端无法开始授权。
   if(oauth&&req.method==='GET'&&path==='/.well-known/oauth-authorization-server') return send(res,200,oauth.metadata());
   if(oauth&&req.method==='GET'&&path==='/.well-known/oauth-protected-resource') return send(res,200,oauth.protectedResource());
   if(oauth&&req.method==='POST'&&path==='/oauth/register') {
     if(req.headers['content-type']?.split(';')[0].trim()!=='application/json') return send(res,415,errorEnvelope({code:'E_SCHEMA'}));
     let body;try{body=JSON.parse(await readRaw(req));}catch{return send(res,400,{error:'invalid_client_metadata'});}
     const r=oauth.registerClient(body);
     return r.ok?send(res,201,r.value):send(res,400,{error:r.error});
   }
   if(oauth&&path==='/oauth/authorize') {
     if(req.method==='GET') {
       const r=oauth.authorizeRequest(url.searchParams);
       if(!r.ok) return send(res,r.status,{error:r.error});
       const v=r.value;
       return sendHtml(res,200,`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Wenzhen 授权</title>
<body style="font:16px/1.7 -apple-system,system-ui,sans-serif;max-width:34rem;margin:6vh auto;padding:0 1.2rem">
<h1 style="font-size:1.15rem">授权「${esc(v.client.client_name)}」访问 Wenzhen</h1>
<p>该客户端将获得四个只读工具：排盘、分析、报告、证据。不会读取你的任何账号资料。</p>
<form method="post" action="/oauth/authorize">
<input type="hidden" name="client_id" value="${esc(v.client.client_id)}">
<input type="hidden" name="response_type" value="code">
<input type="hidden" name="redirect_uri" value="${esc(v.redirectUri)}">
<input type="hidden" name="state" value="${esc(v.state)}">
<input type="hidden" name="code_challenge" value="${esc(v.challenge)}">
<input type="hidden" name="code_challenge_method" value="S256">
<input type="hidden" name="scope" value="${esc(v.scope)}">
<label>主人口令<input name="secret" type="password" autocomplete="current-password" required style="display:block;width:100%;padding:.5rem;margin:.4rem 0 1rem"></label>
<button type="submit" style="padding:.55rem 1.2rem">批准</button>
</form></body></html>`);
     }
     if(req.method==='POST') {
       if(req.headers['content-type']?.split(';')[0].trim()!=='application/x-www-form-urlencoded') return send(res,415,errorEnvelope({code:'E_SCHEMA'}));
       const f=new URLSearchParams(await readRaw(req));
       const r=oauth.authorizeRequest(f);
       if(!r.ok) return send(res,r.status,{error:r.error});
       const a=oauth.approve({...r.value,secret:f.get('secret')||''});
       if(!a.ok) return sendHtml(res,a.status,'<!doctype html><meta charset="utf-8"><p>口令不正确或尝试过多，请回到 ChatGPT 重新发起授权。</p>');
       res.writeHead(302,{Location:a.redirect,'Cache-Control':'no-store'});
       return res.end();
     }
     return send(res,405,errorEnvelope({code:'E_NOT_SUPPORTED'}),{Allow:'GET, POST'});
   }
   if(oauth&&req.method==='POST'&&path==='/oauth/token') {
     if(req.headers['content-type']?.split(';')[0].trim()!=='application/x-www-form-urlencoded') return send(res,415,errorEnvelope({code:'E_SCHEMA'}));
     const r=oauth.token(new URLSearchParams(await readRaw(req)));
     return r.ok?send(res,200,r.value,{'Pragma':'no-cache'}):send(res,400,{error:r.error});
   }

   if(req.headers.origin&&!allowedOrigins.has(req.headers.origin)) raise('E_FORBIDDEN');
   let principal=null;
   const raw=req.headers.authorization;
   if(typeof raw==='string'&&raw.startsWith('Bearer ')&&raw.length<=520) {
     const hash=digest(raw.slice(7));
     const found=auth.find(t=>timingSafeEqual(hash,t.hash));
     if(found) principal={scopes:found.scopes,kind:'static',state:found};
     else if(oauth) principal=oauth.lookup(raw.slice(7));
   }
   if(!principal) {
     const extra=oauth?{'WWW-Authenticate':`Bearer resource_metadata="${oauth.origin}/.well-known/oauth-protected-resource"`}:{};
     return send(res,401,errorEnvelope({code:'E_UNAUTHORIZED'}),extra);
   }
   if(principal.kind==='static') {
     const p=principal.state;const now=Date.now();
     if(now>=p.reset){p.count=0;p.reset=now+rateWindowMs;}
     if(++p.count>rateLimit) raise('E_RATE_LIMIT');
   }
   if(req.method==='GET'&&path==='/healthz') return send(res,200,{status:'ok',fingerprint:version,protocol:PROTOCOL,oauth:Boolean(oauth)});
   if(req.method==='GET'&&path==='/metrics')return send(res,200,{...metrics,active_workers:workers.size,retention:'process-memory-only',oauth:oauth?oauth.size():null});
   if(req.method!=='POST') return send(res,405,errorEnvelope({code:'E_NOT_SUPPORTED'}),{Allow:'POST'});
   if(path==='/mcp') {
     if(req.headers['content-type']?.split(';')[0].trim()!=='application/json') return send(res,415,errorEnvelope({code:'E_SCHEMA'}));
     if(req.headers['content-encoding']) return send(res,415,errorEnvelope({code:'E_NOT_SUPPORTED'}));
     if(!req.headers.accept?.includes('application/json')||!req.headers.accept?.includes('text/event-stream')) return send(res,406,errorEnvelope({code:'E_SCHEMA'}));
     if(req.headers['content-length']&&Number(req.headers['content-length'])>maxBody) raise('E_BODY_TOO_LARGE');
     let body;try{body=JSON.parse(await readRaw(req,maxBody));}catch(e){if(e.code)throw e;raise('E_INVALID_JSON');}
     const expected=req.headers['x-wenzhen-fingerprint'];
     if(expected&&expected!==version) raise('E_VERSION_MISMATCH');
     if(!body||typeof body!=='object'||Array.isArray(body)||body.jsonrpc!=='2.0'||typeof body.method!=='string'||(Object.hasOwn(body,'id')&&!(typeof body.id==='string'||typeof body.id==='number'))) return send(res,400,{jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid Request'}});
     const id=body.id;
     if(body.method!=='initialize'&&req.headers['mcp-protocol-version']!==PROTOCOL) raise('E_UNSUPPORTED_VERSION');
     if(!Object.hasOwn(body,'id')) return send(res,202);
     const reply=result=>send(res,200,{jsonrpc:'2.0',id,result});
     const invalidParams=()=>send(res,200,{jsonrpc:'2.0',id,error:{code:-32602,message:'Invalid params'}});
     if(body.method==='initialize') {
      const p=body.params;
      if(!object(p)||typeof p.protocolVersion!=='string'||!p.protocolVersion||!object(p.capabilities)||!object(p.clientInfo)||typeof p.clientInfo.name!=='string'||!p.clientInfo.name||typeof p.clientInfo.version!=='string'||!p.clientInfo.version)return invalidParams();
      return reply({protocolVersion:PROTOCOL,capabilities:{tools:{listChanged:false}},serverInfo:{name:'wenzhen',version:'1.0.0'}});
     }
     if(body.method==='ping') return reply({});
     if(body.method==='tools/list') {
      if(body.params!==undefined&&(!object(body.params)||Object.hasOwn(body.params,'cursor')))return invalidParams();
      return reply({tools:toolDefinitions().filter(t=>principal.scopes.includes(t.name))});
     }
     if(body.method==='tools/call') {
      if(!object(body.params)||typeof body.params.name!=='string'||!body.params.name||(body.params.arguments!==undefined&&!object(body.params.arguments)))return invalidParams();
      if(!principal.scopes.includes(body.params?.name)) return reply({isError:true,content:[{type:'text',text:JSON.stringify(errorEnvelope({code:'E_FORBIDDEN'}))}]});
      let result;try{result=await run(body.params.name,body.params.arguments);}catch(e){result={ok:false,error:errorEnvelope(e)};}
      const value=result.ok?result.value:result.error;
      return reply({isError:!result.ok,content:[{type:'text',text:JSON.stringify(value)}],...(result.ok?{structuredContent:value}:{})});
     }
     return send(res,200,{jsonrpc:'2.0',id,error:{code:-32601,message:'Method not found'}});
   }
   const name={'/v1/paipan':'wenzhen_paipan','/v1/analyze':'wenzhen_analyze','/v1/report':'wenzhen_report','/v1/evidence':'wenzhen_evidence'}[path];
   if(!name) raise('E_NOT_FOUND');
   if(!principal.scopes.includes(name)) raise('E_FORBIDDEN');
   if(req.headers['content-type']?.split(';')[0].trim()!=='application/json') return send(res,415,errorEnvelope({code:'E_SCHEMA'}));
   if(req.headers['content-encoding']) return send(res,415,errorEnvelope({code:'E_NOT_SUPPORTED'}));
   if(req.headers['content-length']&&Number(req.headers['content-length'])>maxBody) raise('E_BODY_TOO_LARGE');
   let body;try{body=JSON.parse(await readRaw(req,maxBody));}catch(e){if(e.code)throw e;raise('E_INVALID_JSON');}
   const expected=req.headers['x-wenzhen-fingerprint'];
   if(expected&&expected!==version) raise('E_VERSION_MISMATCH');
   const result=await run(name,body);
   return send(res,result.ok?200:422,result.ok?result.value:result.error);
  }catch(e){
   const status={E_UNAUTHORIZED:401,E_FORBIDDEN:403,E_RATE_LIMIT:429,E_BODY_TOO_LARGE:413,E_TIMEOUT:408,E_NOT_FOUND:404,E_VERSION_MISMATCH:409,E_BUSY:503}[e.code]||400;
   if(!res.headersSent)send(res,status,errorEnvelope(e),e.code==='E_RATE_LIMIT'?{'Retry-After':String(Math.ceil(rateWindowMs/1000))}:{});
  }
 });
 server.requestTimeout=timeoutMs+1000;server.headersTimeout=timeoutMs;server.maxHeadersCount=30;
 server.on('close',()=>{for(const w of workers)void w.terminate();});
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 let tokens;try{tokens=JSON.parse(process.env.WZH_TOKENS_FILE?readFileSync(process.env.WZH_TOKENS_FILE,'utf8'):(process.env.WZH_TOKENS||'null'));}catch{throw Error('E_CONFIG');}
 const tls=process.env.WZH_TLS_CERT&&process.env.WZH_TLS_KEY?{cert:readFileSync(process.env.WZH_TLS_CERT),key:readFileSync(process.env.WZH_TLS_KEY),minVersion:'TLSv1.2'}:null;
 if(Boolean(process.env.WZH_TLS_CERT)!==Boolean(process.env.WZH_TLS_KEY))throw Error('E_CONFIG');
 const ownerSecret=process.env.WZH_OAUTH_OWNER_SECRET_FILE?readFileSync(process.env.WZH_OAUTH_OWNER_SECRET_FILE,'utf8').trim():(process.env.WZH_OAUTH_OWNER_SECRET||'');
 const oauthEnabled=Boolean(process.env.WZH_OAUTH_PUBLIC_URL||ownerSecret);
 if(oauthEnabled&&!(process.env.WZH_OAUTH_PUBLIC_URL&&ownerSecret))throw Error('E_CONFIG');
 const oauth=oauthEnabled?createOAuth({publicUrl:process.env.WZH_OAUTH_PUBLIC_URL,ownerSecret,redirectAllow:(process.env.WZH_OAUTH_REDIRECT_ALLOW||'https://chatgpt.com/,https://chat.openai.com/').split(',').filter(Boolean)}):null;
 const server=createGateway({tokens,oauth,tls,origins:(process.env.WZH_ORIGINS||'').split(',').filter(Boolean),expectedFingerprint:process.env.WZH_EXPECTED_FINGERPRINT||null});
 server.listen(Number(process.env.PORT||8080),process.env.WZH_HOST||'127.0.0.1',()=>console.log('WZH_READY'));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{server.close();server.closeAllConnections();});
}
