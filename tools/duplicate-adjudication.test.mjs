import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyAdjudication } from './duplicate-adjudication.mjs';

const readJsonl = p => readFileSync(new URL('..' + p, import.meta.url), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const pass1 = JSON.parse(readFileSync(new URL('../docs/knowledge/AUDIT-PASS1.json', import.meta.url), 'utf8'));
const pass2 = readJsonl('/docs/knowledge/DUPLICATE-ADJUDICATION-PASS2.jsonl');
const blobs = readJsonl('/docs/knowledge/kb-card-blobs.jsonl');

const result = verifyAdjudication({ pass1, pass2, blobs });
assert.equal(result.groups, 10);
assert.equal(result.adjudicated, 10);
assert.deepEqual(result.issues, [], 'no adjudication gaps');

// 分类分布：8 组跨来源变体（并存保留），2 组同源疑似（登记待人工择正本）。
const cross = pass2.filter(r => r.classification === 'cross_source_variant');
const same = pass2.filter(r => r.classification === 'same_source_transcript');
assert.equal(cross.length, 8);
assert.equal(same.length, 2);
assert.deepEqual(same.map(r => r.group).sort(), ['华盖', '天乙贵人']);
for (const rec of same) {
  assert.ok(rec.canonical_recommendation && !rec.canonical_recommendation.includes('intake-2026-11-10'),
    'canonical prefers the original intake run over the re-import');
  assert.equal(rec.merged, false, 'no auto merge');
}
console.log('Duplicate adjudication: 10 groups classified, canonicals proposed, no premature merges PASS');

const { editorialPacket, verifyEditorialDecision } = await import('./duplicate-adjudication.mjs');
const packet = editorialPacket({pass2,blobs});
assert.deepEqual(packet.map(record=>record.group).sort(),['华盖','天乙贵人']);
assert.ok(packet.every(record=>record.status==='PENDING_EDITORIAL_REVIEW'));
const target = packet[0];
const decision = {
  group:target.group,
  reviewer:'synthetic-operator',
  outcome:'retain_distinct',
  reviewed_source_sha256:target.cards[0].source_sha,
  locator:'合成示例：不代表实际人工裁决',
  reasoning:'合成测试只检验提交结构。',
  card_blobs:target.cards.map(({blob_sha})=>blob_sha),
};
assert.equal(verifyEditorialDecision(decision,packet).valid,true);
assert.equal(verifyEditorialDecision({...decision,reviewed_source_sha256:'0'.repeat(64)},packet).valid,false);
assert.equal(verifyEditorialDecision({...decision,outcome:'select_canonical'},packet).valid,false);
assert.equal(verifyEditorialDecision({...decision,group:cross[0].group},packet).valid,false);
