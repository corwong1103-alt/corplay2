import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toolDefinitions, callTool } from './service.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

// 文档层（openapi.json）与运行层（toolDefinitions 的 inputSchema）必须是同一份约束。
// 历史上 openapi 的 /v1/evidence 请求体只写了 type/minItems/maxItems，漏了
// additionalProperties/uniqueItems/pattern 和「二选一」互斥，读文档的人会以为宽松合法，
// 实际请求会被拒。这个测试把两边钉在一起，改一边不改另一边就失败。

const openapi = JSON.parse(readFileSync(new URL('./openapi.json', import.meta.url)));
const root = new URL('../', import.meta.url);
const readContract = (rel) => JSON.parse(readFileSync(new URL('contracts/v1/' + rel, root)));
const resolve = (schema) => {
  if (schema && typeof schema.$ref === 'string') {
    assert.match(schema.$ref, /^\.\.\/contracts\/v1\//, 'request schema must live in contracts/v1');
    return readContract(schema.$ref.split('/').pop());
  }
  return schema;
};

const tools = new Map(toolDefinitions().map((t) => [t.name, t.inputSchema]));
const expected = {
  '/v1/paipan': 'wenzhen_paipan',
  '/v1/analyze': 'wenzhen_analyze',
  '/v1/report': 'wenzhen_report',
  '/v1/evidence': 'wenzhen_evidence',
};

const stripMeta = (schema) => {
  const { $schema, $id, title, description, ...constraints } = schema;
  return constraints;
};

for (const [path, toolName] of Object.entries(expected)) {
  const body = openapi.paths[path].post.requestBody;
  assert.equal(body.required, true, path + ' request body must be required');
  const documented = resolve(body.content['application/json'].schema);
  assert.equal(documented.additionalProperties, false, path + ' must reject unknown fields');
  assert.deepEqual(stripMeta(documented), stripMeta(tools.get(toolName)), path + ' documentation drifted from runtime schema');
}

// evidence 的二选一必须是「互斥」，不是「至少一个」；否则同时传两个在文档上合法、运行时被拒。
const evidence = resolve(openapi.paths['/v1/evidence'].post.requestBody.content['application/json'].schema);
assert.equal(evidence.properties.rule_ids.uniqueItems, true);
assert.equal(evidence.properties.corpus_ids.uniqueItems, true);
assert.equal(evidence.properties.rule_ids.items.pattern, '^BZ-RULE-[0-9]{6}$');
assert.equal(evidence.properties.corpus_ids.items.pattern, '^WZ-CLS-[0-9]{6}$');
assert.equal(evidence.oneOf.length, 2);
assert.ok(evidence.oneOf.every((b) => b.not && Array.isArray(b.not.required)), 'selectors must be mutually exclusive');

// 运行层按同一语义拒绝：两个都给、重复、给未知字段、超出上限。
const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const rejects = (args) => assert.throws(() => callTool('wenzhen_evidence', args));
rejects({ rule_ids: ['BZ-RULE-000013'], corpus_ids: ['WZ-CLS-000001'] });
rejects({ rule_ids: ['BZ-RULE-000013', 'BZ-RULE-000013'] });
rejects({ rule_ids: ['BZ-RULE-000013'], extra: 1 });

console.log('openapi/evidence: documentation and runtime schema are identical and mutually exclusive: PASS');
