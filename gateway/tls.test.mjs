import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import https from 'node:https';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {createGateway} from './server.mjs';
import {callTool,toolDefinitions} from './service.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const token=randomBytes(32).toString('hex'),cert=readFileSync(process.env.WZH_TEST_CERT),key=readFileSync(process.env.WZH_TEST_KEY);
const server=createGateway({tokens:[{token,scopes:toolDefinitions().map(t=>t.name)}],tls:{cert,key,minVersion:'TLSv1.2'}});
server.listen(0,'127.0.0.1');await once(server,'listening');
const headers={Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-06-18'};
function send(method,path,body,options={}){
 return new Promise((resolve,reject)=>{
  const req=https.request({host:'127.0.0.1',port:server.address().port,method,path,headers,ca:cert,...options},r=>{const chunks=[];r.on('data',x=>chunks.push(x));r.on('end',()=>resolve({status:r.statusCode,body:JSON.parse(Buffer.concat(chunks).toString())}));});
  req.once('error',reject);req.end(body===undefined?undefined:JSON.stringify(body));
 });
}
try{
 assert.equal((await send('GET','/healthz')).status,200);
 await assert.rejects(send('GET','/healthz',undefined,{ca:undefined}),e=>String(e.code).includes('SELF_SIGNED'));
 assert.equal((await send('GET','/healthz',undefined,{headers:{...headers,Authorization:'Bearer invalid'}})).status,401);
 const request=SYNTHETIC_CASES['synthetic-2020-male-001'];
 for(const name of ['paipan','analyze','report','evidence']){
  const args=name==='evidence'?{rule_ids:['BZ-RULE-000013']}:request,r=await send('POST','/v1/'+name,args);
  assert.equal(r.status,200);assert.deepEqual(r.body,callTool('wenzhen_'+name,args),'HTTPS and direct core must agree for '+name);
 }
 const rpc=async(method,params,id=1)=>{const r=await send('POST','/mcp',{jsonrpc:'2.0',id,method,params});assert.equal(r.status,200);return r.body;};
 assert.equal((await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'SIMULATED-TLS',version:'1'}})).result.protocolVersion,'2025-06-18');
 assert.equal((await rpc('tools/list',{})).result.tools.length,4);
 for(const name of ['paipan','analyze','report','evidence']){
  const args=name==='evidence'?{rule_ids:['BZ-RULE-000013']}:request,x=await rpc('tools/call',{name:'wenzhen_'+name,arguments:args});
  assert.equal(x.result.isError,false);assert.deepEqual(x.result.structuredContent,callTool('wenzhen_'+name,args));
 }
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
console.log('HTTPS trusted/untrusted certificate, authentication, four API/MCP tools E2E PASS; SIMULATED only');
