import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkerPool } from './worker-pool.mjs';
import { createRateLimiter } from './rate-limiter.mjs';

test('pool reuses idle workers and replaces timed-out and crashed workers', async t => {
  const pool = createWorkerPool({
    maxWorkers:1,timeoutMs:300,workerUrl:new URL('./fixtures/pool-worker.mjs',import.meta.url),
  });
  t.after(()=>pool.close());
  const first = await pool.run('fixture',{});
  assert.equal((await pool.run('fixture',{})).value,first.value);
  const slow = pool.run('fixture',{operation:'slow'});
  await assert.rejects(pool.run('fixture',{}),{code:'E_BUSY'});
  await assert.rejects(slow,{code:'E_TIMEOUT'});
  const second = await pool.run('fixture',{});
  assert.notEqual(second.value,first.value);
  await assert.rejects(pool.run('fixture',{operation:'crash'}),{code:'E_INTERNAL'});
  assert.notEqual((await pool.run('fixture',{})).value,second.value);
  await pool.close();
  assert.equal(pool.active,0);
  await assert.rejects(pool.run('fixture',{}),{code:'E_INTERNAL'});
});

test('limiter replenishes gradually and bounds principal storage', () => {
  let time = 0;
  const limit = createRateLimiter({limit:2,windowMs:1000,maxEntries:1,now:()=>time});
  assert.equal(limit('a'),0);
  assert.equal(limit('a'),0);
  time = 499;
  assert.equal(limit('a'),1);
  assert.ok(limit('b')>0);
  time = 500;
  assert.equal(limit('a'),0);
  assert.equal(limit('a'),500);
  time = 1500;
  assert.equal(limit('b'),0);
});
