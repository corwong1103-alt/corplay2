import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditKnowledge } from './knowledge-audit.mjs';

const root = new URL('..', import.meta.url).pathname;
const readJsonl = p => readFileSync(new URL('..' + p, import.meta.url), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const inventory = readJsonl('/docs/knowledge/MIGRATION-INVENTORY.jsonl');
const blobs = readJsonl('/docs/knowledge/kb-card-blobs.jsonl');
const lock = JSON.parse(readFileSync(new URL('../gateway/knowledge-lock.json', import.meta.url), 'utf8'));

const summary = auditKnowledge({ inventory, blobs, lock });
assert.equal(summary.totals.inventory, 1946);
assert.equal(summary.totals.knowledge_base, 977);
assert.equal(summary.totals.zhuqiao_legacy, 969);
assert.equal(summary.totals.blobs, 977);
assert.equal(summary.totals.lock_rules, 26);
assert.equal(summary.issue_counts.duplicate_id ?? 0, 0, 'no duplicate ids');
assert.equal(summary.issue_counts.kb_entry_missing_blob ?? 0, 0, 'every KB entry has a frozen blob');
assert.equal(summary.issue_counts.blob_without_inventory_entry ?? 0, 0, 'no orphan blob');
assert.equal(summary.issue_counts.lock_card_blob_mismatch ?? 0, 0, 'lock blob SHAs cross-verified');
assert.equal(summary.issue_counts.lock_card_not_in_inventory ?? 0, 0, 'all 26 approved cards inventoried');
assert.equal(summary.issue_counts.zhuqiao_anchor_incomplete ?? 0, 0, 'Zhuqiao anchors complete');
assert.ok(summary.not_in_scope.includes('逐字核验'), 'content verification stays honestly out of scope');

// 负例：篡改一张卡的 blob SHA 必须被发现。
const tamperedBlobs = blobs.map(b => b.path.includes('BZ-RULE-000001') ? { ...b, blob_sha: '0'.repeat(40) } : b);
const bad = auditKnowledge({ inventory, blobs: tamperedBlobs, lock });
assert.equal(bad.issue_counts.lock_card_blob_mismatch ?? 0, 1, 'tampering detected');
console.log('Knowledge audit pass 1: inventory/blob/lock cross-checks and tamper detection PASS');
