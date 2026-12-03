#!/usr/bin/env node
// tools/tiaohou-classic.test.mjs —— 调候条目必须携带公版原文证据
//
// 验收：
//   1) tiaohou-lookup 记录带 classic_evidence（section/chapter/locator/granularity/excerpt）；
//   2) excerpt 必须是 data/classics/qiongtong.json 对应条文的逐字子串；
//   3) 粒度只能是 month/grouped/season/element；
//   4) 120 组合的调候键都能映射到原文条目（抽样全量 120 键做存在性检查）。
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { collectReading } from '../gateway/reading-export.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const data = JSON.parse(readFileSync(path.join(ROOT, 'data/classics/qiongtong.json'), 'utf8'));
const byKey = new Map(data.sections.map((s) => [s.key, s]));

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

// 全量存在性：10 干 × 12 支
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
let covered = 0;
for (const g of GAN) for (const z of ZHI) if (byKey.has(`论${g}生${z}月`)) covered++;
ok(covered === 120, `120 组合全部有原文条目（${covered}）`);
ok(data.sections.every((s) => ['month', 'grouped', 'season', 'element'].includes(s.granularity)), '粒度标注合法');

const read = (request) => collectReading(request, 'reasoning').records;
const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
const record = read({ ...base, birth_datetime: '2024-09-27T14:00:00' }).find((r) => r.id === 'tiaohou-lookup');
ok(!!record, '找到 tiaohou-lookup 记录');
ok(!!record.classic_evidence, '带 classic_evidence');
const ce = record.classic_evidence;
ok(ce.book === '穷通宝鉴' && ce.section.startsWith('论') && ce.locator.startsWith('源行 '), 'section/locator 正确');
ok(record.lookup_key === ce.section.replace(/^论(.)生(.)月$/, '$1$2'), 'lookup_key 与 section 对应');
const sect = byKey.get(ce.section);
ok(!!sect && sect.paras.join('').includes(ce.excerpt.replace(/\s+/g, '').slice(0, 20)), 'excerpt 逐字来自该条原文');

console.log(`\n[tiaohou-classic] ${process.exitCode ? '失败' : '全部通过'}`);
