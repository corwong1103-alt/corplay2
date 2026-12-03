import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { intake } from './intake.mjs';

const item = {
  source_id:'synthetic-source',source_version:'fixture-1',locator:'卷一・第1段',
  source_url:'https://example.invalid/fixture',document_sha256:'0'.repeat(64),
  original_text:'甲　乙\r\n丙',ocr_status:'uncollated',license:'UNKNOWN',
  redistribution:'local_research',
};
test('preserves transcription, normalizes search separately and records the text hash', () => {
  const result = intake(item);
  assert.equal(result.original_text,item.original_text);
  assert.equal(result.normalized_text,'甲 乙\n丙');
  assert.equal(result.segment_sha256,createHash('sha256').update(item.original_text).digest('hex'));
  assert.equal(result.distributable,false);
});
test('redistribution requires a documented rights basis', () => {
  assert.throws(()=>intake({...item,redistribution:'redistributable'}));
  assert.equal(intake({
    ...item,redistribution:'redistributable',license:'CC0-1.0',
    rights_evidence_url:'https://example.invalid/rights',
  }).distributable,true);
});
