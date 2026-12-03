// SDK interoperability fixture only. This is NOT a real Codex/DSH/ZCode session.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { createGateway } from './server.mjs';
import { toolDefinitions,callTool } from './service.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';
const sdk=pathToFileURL(process.env.WZH_SDK_PATH+'/node_modules/@modelcontextprotocol/sdk/dist/esm/');
const {Client}=await import(new URL('client/index.js',sdk));
const {StreamableHTTPClientTransport}=await import(new URL('client/streamableHttp.js',sdk));
const token=randomBytes(32).toString('hex'),scopes=toolDefinitions().map(x=>x.name);
const server=createGateway({tokens:[{token,scopes}]});server.listen(0,'127.0.0.1');await once(server,'listening');
const client=new Client({name:'SIMULATED-official-sdk',version:'1.32.2'},{capabilities:{}});
try{
 await client.connect(new StreamableHTTPClientTransport(new URL('http://127.0.0.1:'+server.address().port+'/mcp'),{requestInit:{headers:{Authorization:'Bearer '+token}}}));
 assert.equal((await client.listTools()).tools.length,4);
 const request=SYNTHETIC_CASES['synthetic-2020-male-001'];
 const result=await client.callTool({name:'wenzhen_paipan',arguments:request});
 assert.equal(result.isError,false);assert.deepEqual(result.structuredContent,callTool('wenzhen_paipan',request));
 const denied=await client.callTool({name:'wenzhen_paipan',arguments:{...request,time_precision:'unknown'}});assert.equal(denied.isError,true);
 console.log('official SDK 1.32.2 Streamable HTTP PASS; SIMULATED client, not actual Agent acceptance');
}finally{await client.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
