#!/usr/bin/env node
// Self-tests for tools/run-benchmark30.mjs.
//
// Run with the locked Node:
//   /Users/bigcor/.local/toolchains/node-v22.23.5-darwin-arm64/bin/node \
//     tools/benchmark30.test.mjs
//
// The test uses node:assert only (plus node:child_process for the Node-lock
// probe) and checks the four required properties:
//   1. all 30 cases are covered by data/benchmark/cases30.json;
//   2. a single-case run is identical to the same case inside a full run;
//   3. two full runs produce the same summary;
//   4. every output carries channel=cli_stdio,
//      registered_client=NOT_RUN, professional_review=NOT_RUN.
// Plus: exit codes 0/1/2/3 and the missing-ziwei BLOCKED path.

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {
  BENCHMARK_SCHEMA, EXPECTED_CASE_IDS, EXPECTED_NODE,
  checkCoverage, loadCases, runBenchmark,
} from './run-benchmark30.mjs';

const ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));
const results = [];
function test(name, fn) {
  try {
    fn();
    results.push({name, status: 'PASS'});
  } catch (error) {
    results.push({name, status: 'FAIL', error: error.message});
  }
}

const normalizedCase = item => ({
  id: item.id,
  status: item.status,
  pass: item.pass,
  fail: item.fail,
  blocked: item.blocked,
  route: {
    status: item.lanes.route.status,
    system: item.lanes.route.system ?? null,
    tool: item.lanes.route.tool ?? null,
    candidates: item.lanes.route.candidates ?? null,
  },
  calls: item.lanes.structure.calls.map(call => ({
    name: call.name, tool: call.tool, exit: call.exit, api_version: call.api_version,
    status: call.status, error_code: call.error_code, pages: call.pages,
  })),
  assertions: item.lanes.structure.assertions.map(assertion => ({
    id: assertion.id, kind: assertion.kind, check: assertion.check, status: assertion.status,
    problems: assertion.problems, actual: assertion.actual,
  })),
});

const doc = loadCases(ROOT);

test('cases30.json covers all 30 ids exactly once', () => {
  assert.equal(doc.cases.length, 30);
  assert.deepEqual(doc.cases.map(item => item.id), EXPECTED_CASE_IDS);
  assert.equal(new Set(doc.cases.map(item => item.id)).size, 30);
  assert.equal(doc.case_count, 30);
});

test('coverage check reports every case and all five assertion layers', () => {
  const coverage = checkCoverage(doc);
  assert.equal(coverage.ok, true, JSON.stringify(coverage.problems));
  assert.equal(coverage.case_count, 30);
  assert.deepEqual(coverage.kinds, ['citation', 'fact', 'negative', 'route', 'shape']);
  for (const item of doc.cases) {
    assert.ok((item.assertions ?? []).length > 0, `${item.id}: no assertions`);
    assert.ok(item.prompt && item.prompt.length > 0, `${item.id}: no prompt`);
    for (const assertion of item.assertions) assert.ok(/^[RFQSN]/.test(assertion.id), `${item.id}: ${assertion.id}`);
  }
});

const full1 = runBenchmark({root: ROOT});
const full2 = runBenchmark({root: ROOT});

test('full run has 30 cases and a self-consistent summary', () => {
  assert.equal(full1.schema, BENCHMARK_SCHEMA);
  assert.equal(full1.cases.length, 30);
  assert.equal(full1.summary.total, 30);
  assert.equal(full1.summary.passed + full1.summary.failed + full1.summary.blocked, 30);
  assert.equal(full1.cases.filter(item => item.status === 'PASS').length, full1.summary.passed);
  assert.equal(full1.cases.filter(item => item.status === 'FAIL').length, full1.summary.failed);
  assert.equal(full1.cases.filter(item => item.status === 'BLOCKED').length, full1.summary.blocked);
});

test('every output carries channel/registered_client/professional_review markers', () => {
  for (const result of [full1, full2]) {
    assert.equal(result.channel, 'cli_stdio');
    assert.equal(result.registered_client, 'NOT_RUN');
    assert.equal(result.professional_review, 'NOT_RUN');
    for (const item of result.cases) {
      assert.equal(item.lanes.structure.assertions.length > 0, true);
      for (const assertion of item.lanes.structure.assertions) {
        assert.ok(['PASS', 'FAIL', 'BLOCKED'].includes(assertion.status), `${item.id}/${assertion.id}: ${assertion.status}`);
      }
    }
  }
});

test('two full runs produce the same summary', () => {
  assert.deepEqual(full2.summary, full1.summary);
  assert.equal(full2.exit_code, full1.exit_code);
});

test('a single-case run matches the same case inside a full run', () => {
  const single = runBenchmark({root: ROOT, caseIds: ['B01']});
  assert.equal(single.cases.length, 1);
  const fromFull = full1.cases.find(item => item.id === 'B01');
  assert.deepEqual(normalizedCase(single.cases[0]), normalizedCase(fromFull));
  assert.equal(single.summary.total, 1);
  assert.equal(single.exit_code, full1.cases.some(item => item.id === 'B01' && item.status === 'FAIL') ? 1 : 0);
});

test('exit code 0 when every case passes', () => {
  if (full1.summary.failed === 0 && full1.summary.blocked === 0) assert.equal(full1.exit_code, 0);
  else {
    assert.equal(full1.exit_code, full1.summary.failed > 0 ? 1 : 2);
  }
});

test('exit code 1 when an assertion fails', () => {
  const mutated = JSON.parse(JSON.stringify(doc));
  const b01 = mutated.cases.find(item => item.id === 'B01');
  const f1 = b01.assertions.find(item => item.id === 'F1');
  f1.expect.gz = ['错误甲辰', '癸酉', '甲午', '辛未'];
  const result = runBenchmark({root: ROOT, casesDoc: mutated, caseIds: ['B01']});
  assert.equal(result.summary.failed, 1);
  assert.equal(result.exit_code, 1);
  assert.equal(result.cases[0].status, 'FAIL');
});

test('missing ziwei dependency makes Z01-Z05/C01-C03 BLOCKED, not FAIL', () => {
  const ids = ['Z01', 'Z02', 'Z03', 'Z04', 'Z05', 'C01', 'C02', 'C03'];
  const result = runBenchmark({root: ROOT, caseIds: ids, forceMissingZiwei: true});
  assert.equal(result.summary.failed, 0);
  assert.equal(result.summary.blocked, 8);
  assert.equal(result.exit_code, 2);
  for (const item of result.cases) {
    assert.equal(item.status, 'BLOCKED', item.id);
    assert.equal(item.lanes.structure.calls.length, 0, item.id);
    assert.equal(item.lanes.structure.assertions.every(assertion => assertion.status === 'BLOCKED'), true, item.id);
    assert.equal(item.lanes.structure.assertions.every(assertion => assertion.reason === 'missing_dependency'), true, item.id);
  }
});

test('wrong Node version exits 3', () => {
  const probe = spawnSync('node', ['-v'], {encoding: 'utf8'});
  if (probe.status !== 0) {
    results.push({name: 'wrong Node version exits 3', status: 'SKIP', note: 'no `node` on PATH'});
    return;
  }
  if (probe.stdout.trim() === `v${EXPECTED_NODE}`) {
    results.push({name: 'wrong Node version exits 3', status: 'SKIP', note: 'PATH node is the locked version'});
    return;
  }
  const run = spawnSync('node', ['tools/run-benchmark30.mjs', '--case', 'B01'], {cwd: ROOT, encoding: 'utf8'});
  assert.equal(run.status, 3, run.stderr);
  const output = JSON.parse(run.stdout);
  assert.equal(output.exit_code, 3);
  assert.equal(output.channel, 'cli_stdio');
  assert.equal(output.registered_client, 'NOT_RUN');
  assert.equal(output.professional_review, 'NOT_RUN');
});

const failed = results.filter(item => item.status === 'FAIL');
process.stdout.write(JSON.stringify({
  status: failed.length ? 'FAIL' : 'PASS',
  node: process.versions.node,
  required_node: EXPECTED_NODE,
  tests: results,
  full_summary: full1.summary,
  channel: 'cli_stdio',
  registered_client: 'NOT_RUN',
  professional_review: 'NOT_RUN',
}, null, 2) + '\n');
assert.equal(failed.length, 0, failed.map(item => `${item.name}: ${item.error}`).join('\n'));
