import assert from 'node:assert/strict';
import test from 'node:test';
import { callTool } from '../gateway/product.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';
import { startWeb } from './server.mjs';

test('loopback serves the same calculation with session and origin checks', async t => {
  const {url, server} = await startWeb();
  t.after(() => new Promise(resolve => server.close(resolve)));
  assert.equal(server.address().address, '127.0.0.1');
  const index = await fetch(url);
  assert.equal(index.status, 200);
  assert.equal(index.headers.get('cache-control'), 'no-store');
  assert.match(index.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const token = (await index.text()).match(/name="corplay-session" content="([a-f0-9]{64})"/)[1];
  const args = SYNTHETIC_CASES['synthetic-2020-male-001'];
  const post = (headers = {}, body = JSON.stringify({tool:'corplay_paipan', args})) => fetch(url + '/api/tool', {
    method:'POST', headers:{'content-type':'application/json','x-corplay-session':token,origin:url,...headers}, body,
  });
  const calculation = await post();
  assert.deepEqual(await calculation.json(), callTool('corplay_paipan', args));
  const {request} = await import('node:http');
  const wrongHost = await new Promise((resolve,reject) => {
    request(url,{headers:{host:'invalid.test'}},response=>{
      response.resume();
      resolve(response.statusCode);
    }).on('error',reject).end();
  });
  assert.equal(wrongHost,403);
  const capabilities = await (await fetch(url+'/api/capabilities',{
    method:'POST',headers:{'content-type':'application/json','x-corplay-session':token,origin:url},body:'{}',
  })).json();
  assert.equal(capabilities.systems.find(item=>item.id==='bazi')?.available,true);
  assert.equal(capabilities.systems.find(item=>item.id==='taiyi')?.available,false);
  assert.equal((await post({origin:'https://example.invalid'})).status, 403);
  assert.equal((await post({'x-corplay-session':'invalid'})).status, 403);
  assert.equal((await post({}, '{')).status, 400);
  assert.equal((await post({}, ' '.repeat(65_537))).status, 413);
  assert.equal((await post({}, JSON.stringify({tool:'wenzhen_paipan',args}))).status, 400);
  assert.equal((await fetch(url + '/gateway/knowledge-lock.json')).status, 404);
  assert.equal((await fetch(url + '/api/tool')).status, 404);
});

test('report evidence transfer uses the same verifier as the CLI', async t => {
  const {url, server} = await startWeb();
  t.after(() => new Promise(resolve => server.close(resolve)));
  const token = (await (await fetch(url)).text()).match(/name="corplay-session" content="([a-f0-9]{64})"/)[1];
  const post = (path,body) => fetch(url+path,{
    method:'POST',headers:{'content-type':'application/json','x-corplay-session':token,origin:url},
    body:JSON.stringify(body),
  });
  const request = {...SYNTHETIC_CASES['synthetic-2020-male-001'],analysis_school:'五行大义'};
  const output = await post('/api/evidence/export',request);
  assert.equal(output.status,200);
  const pack = await output.json();
  assert.equal(pack.identity.facts_sha256,callTool('corplay_report',request).identity.facts_sha256);
  assert.equal((await (await post('/api/evidence/verify',{request,pack})).json()).valid,true);
  pack.records.pop();
  assert.equal((await (await post('/api/evidence/verify',{request,pack})).json()).valid,false);
});

test('a timed-out or crashed worker leaves the loopback server responsive', async t => {
  const {url,server} = await startWeb(0,{
    timeoutMs:300,maxWorkers:1,
    workerUrl:new URL('../gateway/fixtures/pool-worker.mjs',import.meta.url),
  });
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const token = (await (await fetch(url)).text()).match(/name="corplay-session" content="([a-f0-9]{64})"/)[1];
  const run = operation=>fetch(url+'/api/tool',{
    method:'POST',
    headers:{origin:url,'content-type':'application/json','x-corplay-session':token},
    body:JSON.stringify({tool:'corplay_paipan',args:{operation}}),
  });
  const warm = await run('fast');
  assert.equal(warm.status,200);
  const first = await warm.json();
  const slow = run('slow');
  assert.equal((await fetch(url+'/style.css')).status,200);
  const timeout = await slow;
  assert.equal(timeout.status,408);
  assert.equal((await timeout.json()).error.code,'E_TIMEOUT');
  const recovered = await run('fast');
  assert.equal(recovered.status,200);
  assert.notEqual(await recovered.json(),first);
  const crash = await run('crash');
  assert.equal(crash.status,500);
  assert.equal((await crash.json()).error.code,'E_INTERNAL');
  assert.equal((await run('fast')).status,200);
});
