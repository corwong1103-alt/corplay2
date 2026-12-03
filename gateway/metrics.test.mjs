import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { createGateway } from './server.mjs';
const token=randomBytes(32).toString('hex');
const server=createGateway({tokens:[{token,scopes:['wenzhen_paipan']}]});server.listen(0,'127.0.0.1');await once(server,'listening');
try{
 const url='http://127.0.0.1:'+server.address().port;
 assert.equal((await fetch(url+'/metrics')).status,401);
 const r=await fetch(url+'/metrics',{headers:{Authorization:'Bearer '+token}});
 assert.equal(r.status,200);
 const data=await r.json();
 assert.ok(data.requests>=1);assert.ok(data.responses['401']>=1);assert.ok(data.elapsed_ms_total>=0);
 assert.ok(!JSON.stringify(data).includes(token));
 assert.equal(data.retention,'process-memory-only');
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
console.log('authenticated aggregate metrics without payload/token retention PASS');
