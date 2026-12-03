import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { buildDossiers } from './same-source-dossier.mjs';

const root = join(import.meta.dirname, '..');
const kbRepo = process.env.HOME + '/.local/state/corplay-local-v9/20261130-012427/bazi-knowledge-base/repo.git';
const commit = '7f380123ae9ab92e002347bfdaca406c07c9d0b9';
const show = path => execFileSync('git', ['-C', kbRepo, 'show', `${commit}:${path}`], { encoding: 'utf8', maxBuffer: 1e8 });
const pass2 = readFileSync(new URL('../docs/knowledge/DUPLICATE-ADJUDICATION-PASS2.jsonl', import.meta.url), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));

const dossiers = buildDossiers({ pass2, show });
assert.equal(dossiers.length, 2, 'exactly the two same-source suspect groups');
assert.deepEqual(dossiers.map(d => d.group).sort(), ['华盖', '天乙贵人']);
for (const d of dossiers) {
  assert.ok(d.markdown.includes('人工裁决：PENDING'), 'decision stays pending');
  assert.ok(d.markdown.includes('```diff'), 'body diff present');
  assert.ok(d.markdown.includes('editorial_decision', 'null'), 'machine never fills the decision');
  const rec = pass2.find(r => r.group === d.group);
  for (const card of rec.cards) assert.ok(d.markdown.includes(card.path), 'both paths cited');
  assert.ok(d.markdown.includes('```yaml'), 'frontmatter blocks present');
}
// 负例：跨源组不出档案。
assert.ok(!pass2.filter(r => r.classification === 'cross_source_variant').some(r => dossiers.some(d => d.group === r.group)));
console.log('Same-source dossiers: two pending groups with diffs and explicit human-decision gates PASS');
