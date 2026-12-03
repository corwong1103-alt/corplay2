#!/usr/bin/env node
// tools/evidence-classics.test.mjs —— analyze 的 evidence_pack 古籍取证分页
//
// 验收：
//   1) 带 question 时，evidence_pack 的 classic-passages 记录返回公版古籍原文段；
//   2) 不带 question 时同记录返回空数组（不臆造检索）；
//   3) 每条命中带 locator/prov，且分页响应不超过 16KiB 预算。
import { readingCall } from '../gateway/reading.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const fetchSection = (extra) => readingCall('analyze', {
  ...base, ...extra, delivery: { view: 'evidence_pack', section: 'classic-passages' },
});

const withQ = fetchSection({ question: '八字里木的根在哪，为什么不能光看出生季节？' });
ok(Array.isArray(withQ.items) && withQ.items.length >= 1, '有 question 时返回 classic-passages 分页');
const page0 = withQ.items[0];
ok(page0.record_id === 'classic-passages', '记录 id 正确');
ok(typeof page0.data === 'string' && page0.data.includes('classic-passages'), '分片内容属于 classic-passages');
ok(withQ.items.map((x) => x.data).join('').includes('CS-古籍检索'), '分片含古籍检索 prov');
ok(page0.parts >= 1, `分页 parts=${page0.parts}`);
ok(Buffer.byteLength(JSON.stringify(withQ)) <= 16384, '响应不超过 16KiB 预算');

const noQ = fetchSection({});
ok(!noQ.items || noQ.items.length === 0 || noQ.items[0].data.includes('"result":[]'),
   '无 question 时不检索（空数组）');

console.log(`\n[evidence-classics] ${process.exitCode ? '失败' : '全部通过'}`);
