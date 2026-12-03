import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cast } from '../src/index.js';
import { normalizePaipanRequest } from './paipan.mjs';
import { callTool } from './product.mjs';
import { knowledgeRecords } from './reading-knowledge.mjs';
import { splitItems } from './reading-pages.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

const request = SYNTHETIC_CASES['synthetic-2020-male-001'];
const { reading: { brief } } = cast({ ...normalizePaipanRequest(request), caliber: 'zhuqiao' });
const natal = knowledgeRecords(brief, 'natal');
assert.equal(natal.length, brief.natal.matched);
assert.ok(natal.length > brief.natal.selected);
assert.deepEqual(natal.map(({ id }) => id), brief.natal.allKeys.map(({ key }) => key));
assert.ok(natal.some(({ lines }) => lines.length > 2));
assert.equal(knowledgeRecords(brief, 'dayun-1').length, brief.dayun[0].matched);
assert.equal(knowledgeRecords(brief, 'liunian-2026').length, brief.liunian[0].matched);

const get = (section, cursor) => callTool('corplay_analyze', {
  ...request, analysis_mode: 'research',
  delivery: { view: 'knowledge', section, page_size: 3, ...(cursor && { cursor }) },
});
const first = get('natal');
const items = splitItems(natal);
assert.deepEqual(first.items, items.slice(0, 3));
assert.equal(first.pagination.total, items.length);
assert.deepEqual(get('natal', first.pagination.next_cursor).items, items.slice(3, 6));
assert.throws(() => get('dayun-1', first.pagination.next_cursor), { code: 'E_INVALID_CURSOR' });
assert.throws(() => get('dayun-0'), { code: 'E_SCHEMA' });
assert.throws(() => callTool('corplay_analyze', {
  ...request, delivery: { view: 'knowledge' },
}), { code: 'E_RESEARCH_OPT_IN' });
assert.throws(() => callTool('corplay_analyze', {
  ...request, analysis_mode: 'research', analysis_school: '沈氏子平真诠',
  delivery: { view: 'knowledge' },
}), { code: 'E_SCHEMA' });
const cli = fileURLToPath(new URL('../bin/corplay.mjs', import.meta.url));
assert.deepEqual(JSON.parse(execFileSync(process.execPath, [cli, 'analyze'], {
  input: JSON.stringify({ ...request, analysis_mode: 'research', delivery: { view: 'knowledge', section: 'natal', page_size: 3 } }),
  encoding: 'utf8',
})), first);
console.log('Knowledge paging: matched candidates and source lines preserved; scope and research opt-in PASS');
