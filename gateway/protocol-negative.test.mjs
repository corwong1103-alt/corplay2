import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {createGateway} from './server.mjs';
const token=randomBytes(32).toString('hex'),scopes=['wenzhen_paipan'];
for(const patch of [
 {maxWorkers:0},{maxWorkers:1.5},{maxBody:0},{timeoutMs:NaN},{rateLimit:0},{rateWindowMs:-1},{origins:['*']},{origins:['https://example.invalid/path']},
 {tokens:[null]},{tokens:[{token,scopes},{token,scopes:[]}]}
])assert.throws(()=>createGateway({tokens:[{token,scopes}],...patch}),/E_CONFIG/,'invalid runtime configuration must fail closed');
const server=createGateway({tokens:[{token,scopes}]});server.listen(0,'127.0.0.1');await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/mcp';
const headers={Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-06-18'};
const send=(body,h=headers)=>fetch(url,{method:'POST',headers:h,body:JSON.stringify(body)});
try{
 for(const params of [undefined,{}, {protocolVersion:'2025-06-18',capabilities:[] ,clientInfo:{name:'fixture',version:'1'}}]){
  const r=await send({jsonrpc:'2.0',id:1,method:'initialize',params}),x=await r.json();
  assert.equal(x.error?.code,-32602,'malformed initialize must not return success');
 }
 const init={jsonrpc:'2.0',id:2,method:'initialize',params:{protocolVersion:'2099-01-01',capabilities:{},clientInfo:{name:'SIMULATED',version:'1'}}};
 assert.equal((await(await send(init)).json()).result.protocolVersion,'2025-06-18','negotiate a supported version');
 const noVersion={...headers};delete noVersion['MCP-Protocol-Version'];
 const r=await send({jsonrpc:'2.0',id:3,method:'tools/list'},noVersion);
 assert.equal(r.status,400);assert.equal((await r.json()).error.code,'E_UNSUPPORTED_VERSION');
 for(const params of [null,[],{}, {name:123}])assert.equal((await(await send({jsonrpc:'2.0',id:4,method:'tools/call',params})).json()).error?.code,-32602);
 assert.equal((await(await send({jsonrpc:'2.0',id:5,method:'tools/list',params:{cursor:'unknown'}})).json()).error?.code,-32602);
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
console.log('MCP lifecycle/header/params and runtime configuration negative tests PASS; no real Agent invoked');
