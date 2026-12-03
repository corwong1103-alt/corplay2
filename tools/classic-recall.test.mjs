#!/usr/bin/env node
// tools/classic-recall.test.mjs —— 古籍召回评测金标与评测器门禁
//
// 验收目标（任一不过即失败）：
//   1) 金标结构合法：40 条、字段齐全、meta.labeling 如实标注「单标注者、无盲审」；
//   2) 金标 id 全部可解析到当前语料（8 部段落书 + 穷通 qiongtong#论X生Y月），且主题词逐字出现在金标段；
//   3) 同一查询两次检索结果逐字节一致（确定性）；
//   4) 评测脚本退出码语义正确：--threshold 0.0 → 0，--threshold 0.95 与实际 R_topic@10 一致，
//      --threshold 1.01（非法阈值）与非现金标 → 2。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_GOLD,
  EXIT_GATE_FAILED,
  EXIT_INVALID,
  EXIT_PASS,
  EXPECTED_LABELING,
  FROZEN_N,
  GOLD_QUERY_KEYS,
  judgeQuery,
  loadCorpus,
  topicTokens,
  validateGold,
} from './eval-classic-recall.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(ROOT, 'tools/eval-classic-recall.mjs');
const gold = JSON.parse(readFileSync(DEFAULT_GOLD, 'utf8'));
const corpus = loadCorpus();
const norm = (s) => String(s || '').replace(/\s+/g, '');

function runEvalCli(args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

test('金标结构合法：40 条、字段齐全、meta 如实标注单标注者未盲审', () => {
  assert.equal(typeof gold.meta, 'object');
  assert.equal(typeof gold.meta.version, 'string');
  assert.ok(gold.meta.version.length > 0);
  assert.match(gold.meta.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(typeof gold.meta.note, 'string');
  assert.ok(gold.meta.note.length > 0);
  assert.equal(gold.meta.labeling, EXPECTED_LABELING, 'labeling 必须声明 single_labeler_no_blind_review（不得冒充已盲审）');
  assert.match(gold.meta.note, /单标注者/, 'meta.note 必须明写「单标注者」');
  assert.match(gold.meta.note, /不能当终值/, 'meta.note 必须明写「结果只能作基线、不能当终值」');

  assert.ok(Array.isArray(gold.queries));
  assert.equal(gold.queries.length, FROZEN_N, '冻结分母为 40 条');
  const ids = gold.queries.map((q) => q.id);
  assert.deepEqual([...ids].sort(), Array.from({ length: FROZEN_N }, (_, i) => `Q${String(i + 1).padStart(2, '0')}`));

  for (const q of gold.queries) {
    assert.deepEqual(Object.keys(q).sort(), [...GOLD_QUERY_KEYS].sort(), `${q.id} 字段集必须与冻结 schema 一致`);
    assert.match(q.id, /^Q\d{2}$/);
    assert.ok(norm(q.question).length >= 4, `${q.id} 问题不得为空`);
    assert.equal(q.pillars.length, 4, `${q.id} 四柱必须 4 个`);
    for (const p of q.pillars) assert.match(p, /^[\u4e00-\u9fff]{2}$/, `${q.id} 柱「${p}」应为两字干支`);
    assert.ok(Array.isArray(q.expected_books) && q.expected_books.length >= 1 && q.expected_books.length <= 2);
    assert.ok(topicTokens(q).length >= 1);
    assert.ok(Array.isArray(q.gold_ids) && q.gold_ids.length >= 1);
    assert.ok(norm(q.reason).length >= 6, `${q.id} 标注理由不得为空`);
  }
});

test('金标自检零错误：id 可解析、体系一致、主题词逐字出现在金标段', () => {
  const errors = validateGold(gold, corpus);
  assert.deepEqual(errors, [], `金标自检不过：\n${errors.join('\n')}`);

  for (const q of gold.queries) {
    const tokens = topicTokens(q);
    for (const gid of q.gold_ids) {
      const rec = corpus.texts.get(gid);
      assert.ok(rec, `${q.id} 的 gold id「${gid}」不在当前语料`);
      assert.ok(
        q.expected_books.includes(rec.book),
        `${q.id} 的 gold id「${gid}」来自「${rec.book}」，不在 expected_books（${q.expected_books.join('/')}）`,
      );
    }
    const kwOk = q.gold_ids.some((gid) => {
      const rec = corpus.texts.get(gid);
      return rec && tokens.some((t) => norm(rec.text).includes(t));
    });
    assert.ok(kwOk, `${q.id} 主题词「${q.expected_topic}」逐字不在任何金标段中`);
  }
});

test('确定性：同一查询两次检索结果逐字节一致（40 条全量）', () => {
  for (const q of gold.queries) {
    const a = judgeQuery(q, corpus, 10);
    const b = judgeQuery(q, corpus, 10);
    assert.deepEqual(b, a, `${q.id} 两次检索结果不一致（引擎存在非确定性）`);
    assert.ok(a.system, `${q.id} 未解析出体系`);
  }
});

test('脚本 --threshold 0.0：退出码 0，输出完整 JSON（两档 k、40 行）', () => {
  const r = runEvalCli(['--threshold', '0.0']);
  assert.equal(r.status, EXIT_PASS, `期望退出 0，实际 ${r.status}\n${r.stderr}`);
  const report = JSON.parse(r.stdout);
  assert.equal(report.summary.n, FROZEN_N);
  assert.equal(report.summary.gate.pass, true);
  assert.equal(report.summary.gate.threshold, 0);
  assert.deepEqual(Object.keys(report.summary.by_k).sort(), ['10', '6'], '必须同时给出 k=10 与产品口径 k=6');
  for (const k of ['10', '6']) {
    const s = report.summary.by_k[k].summary;
    assert.equal(s.n, FROZEN_N);
    assert.equal(s.R_topic.hits, report.summary.by_k[k].rows.filter((x) => x.hit_topic).length, `k=${k} R_topic 计数与逐条结果不一致`);
    assert.equal(s.R_book.hits, report.summary.by_k[k].rows.filter((x) => x.hit_book).length);
    assert.equal(s.R_para.hits, report.summary.by_k[k].rows.filter((x) => x.hit_para).length);
  }
  assert.equal(report.rows.length, FROZEN_N);
  assert.ok(report.meta.gold_sha256 && report.meta.gold_sha256.length === 64, '输出应带金标 sha256，便于冻结核对');
  assert.equal(report.meta.limits.single_labeler, true);
  assert.equal(report.meta.limits.blind_review, false);
});

test('脚本 --threshold 0.95：退出码与实测 R_topic@10 语义一致', () => {
  const r = runEvalCli(['--threshold', '0.95']);
  assert.ok(r.status === EXIT_PASS || r.status === EXIT_GATE_FAILED, `阈值判定只允许 0/1，实际 ${r.status}\n${r.stderr}`);
  const report = JSON.parse(r.stdout);
  const rate = report.summary.by_k['10'].summary.R_topic.rate;
  assert.equal(report.summary.gate.metric, 'R_topic@10');
  assert.equal(report.summary.gate.threshold, 0.95);
  assert.equal(report.summary.gate.pass, rate >= 0.95);
  assert.equal(r.status, rate >= 0.95 ? EXIT_PASS : EXIT_GATE_FAILED);
});

test('脚本 --threshold 1.01：非法阈值必须非零退出（拒绝而不是静默通过）', () => {
  const r = runEvalCli(['--threshold', '1.01']);
  assert.notEqual(r.status, EXIT_PASS, '越界阈值不得返回 0');
  assert.equal(r.status, EXIT_INVALID, `非法参数应退 ${EXIT_INVALID}，实际 ${r.status}`);
  assert.match(r.stderr, /threshold/i);
  assert.equal(r.stdout.trim(), '', '参数无效时不输出评测 JSON（避免被误当结果）');
});

test('脚本：金标含不可解析 id 时必须退 2，不得用「引擎没找到」掩盖标注错误', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'classic-recall-'));
  const badPath = path.join(dir, 'gold-bad.json');
  const bad = JSON.parse(JSON.stringify(gold));
  bad.queries[0].gold_ids[0] = 'yuanhai#999999';
  writeFileSync(badPath, JSON.stringify(bad, null, 2), 'utf8');
  try {
    const r = runEvalCli(['--gold', badPath, '--threshold', '0.0']);
    assert.equal(r.status, EXIT_INVALID, `期望退 ${EXIT_INVALID}，实际 ${r.status}\n${r.stdout}\n${r.stderr}`);
    assert.match(r.stderr, /不可解析/);
    assert.equal(r.stdout.trim(), '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
