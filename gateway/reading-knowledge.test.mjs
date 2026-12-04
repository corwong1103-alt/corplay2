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

function chapter(mode, question, section) {
  const args = { ...request, question, analysis_mode: mode, delivery: { view: 'sections', section } };
  const fragments = [];
  do {
    const result = callTool('corplay_analyze', args);
    fragments.push(...result.items);
    if (result.pagination.complete) break;
    args.delivery.cursor = result.pagination.next_cursor;
  } while (true);
  return JSON.parse(fragments.map(item => item.data).join(''));
}

const strict = chapter('strict', '调候用神', 'useful');
const research = chapter('research', '调候用神', 'useful');
assert.notEqual(research.text, strict.text);
assert.equal(strict.research_evidence, undefined);
assert.equal(research.research_evidence.status, 'hit');
for (const citation of research.research_evidence.citations) {
  assert.ok(citation.source_id && citation.id && citation.locator);
  assert.ok(research.text.includes(citation.id));
}
assert.equal(chapter('research', 'zzzzzzzzz', 'limitations').research_evidence.status, 'no_match');

for (const query of [{ term: '正官' }, { topic: '正官' }, { question: '如何理解正官？' }]) {
  const result = callTool('corplay_evidence', query);
  assert.equal(result.status, 'ok');
  assert.ok(result.items.some(item => item.source_id && item.locator && item.source_version));
}
const hit = callTool('corplay_evidence', { term: '正官', collection: 'zhuqiao_legacy' }).items[0];
const body = callTool('corplay_evidence', { body_id: hit.id });
assert.equal(body.status, 'ok');
assert.equal(body.item.id, hit.id);
assert.ok(body.body.key === hit.id && body.item.locator);
assert.deepEqual(JSON.parse(execFileSync(process.execPath, [cli, 'evidence', '--body-id', hit.id], {
  encoding: 'utf8',
})), body);
