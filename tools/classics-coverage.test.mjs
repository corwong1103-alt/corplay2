#!/usr/bin/env node
// tools/classics-coverage.test.mjs —— 古籍底库覆盖门禁（穷通宝鉴 120 组合）
//
// 验收目标（对应主任务 E/G 与「知识底库全面接入」）：
//   1) 120 个「日干 × 月支」组合全部有原文条目，无缺口、无重复键；
//   2) 每条都有来源定位（源行区间）、原书章节、粒度标注；
//   3) 粒度分布如实：month / grouped / season / element，且回退项不得超过登记上限；
//   4) meta 必须记录底本、来源 URL、来源提交、原文 SHA-256、公版声明。
//
// 本测试只证明「原文底库覆盖与可追溯」，不证明命理判断正确；后者属专业审核。
import { readFileSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const data = JSON.parse(readFileSync(path.join(ROOT, 'data/classics/qiongtong.json'), 'utf8'));

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const GRANULARITY = new Set(['month', 'grouped', 'season', 'element']);

assert.equal(data.book, '穷通宝鉴', 'book 名称');
assert.ok(data.meta && data.meta.source && data.meta.source_url, 'meta 必须记录底本与来源 URL');
assert.match(data.meta.source_commit, /^[0-9a-f]{40}$/, '必须固定来源提交 SHA');
assert.match(data.meta.source_sha256, /^[0-9a-f]{64}$/, '必须固定底本原文 SHA-256');
assert.match(data.meta.license, /public-domain/, '必须声明公版来源');
assert.equal(data.meta.coverage.total, 120, 'meta.coverage.total 应为 120');

assert.equal(data.sections.length, 120, '120 组合必须全部有条目');
const keys = new Set();
const stats = { month: 0, grouped: 0, season: 0, element: 0 };
for (const gan of GAN) {
  for (const zhi of ZHI) {
    const s = data.sections.find((x) => x.gan === gan && x.monthZhi === zhi);
    const label = `${gan}${zhi}`;
    assert.ok(s, `缺组合 ${label}`);
    assert.equal(s.key, `论${gan}生${zhi}月`, `${label} 的检索键必须与引擎一致`);
    assert.ok(!keys.has(s.key), `重复键 ${s.key}`);
    keys.add(s.key);
    assert.ok(Array.isArray(s.paras) && s.paras.length >= 1, `${label} 必须有原文`);
    assert.ok(s.paras.every((p) => typeof p === 'string' && p.trim().length > 0), `${label} 原文不得为空行`);
    assert.ok(s.chapter && s.chapter.trim().length > 0, `${label} 必须有原书章节名`);
    assert.match(s.locator, /^源行 \d+-\d+/, `${label} 必须有源行定位`);
    assert.ok(GRANULARITY.has(s.granularity), `${label} 粒度标注非法：${s.granularity}`);
    stats[s.granularity]++;
  }
}

// 粒度下限与上限：原文按季节编排，月度条文至少 100 条；回退项必须有登记上限。
assert.ok(stats.month >= 100, `月度精确条文应 ≥100，实际 ${stats.month}`);
assert.equal(stats.element, data.meta.coverage.element, 'element 回退数与 meta 登记一致');
assert.ok(stats.element <= 2, `element 回退不得超过 2 条，实际 ${stats.element}`);
assert.deepEqual(stats, {
  month: data.meta.coverage.month,
  grouped: data.meta.coverage.grouped,
  season: data.meta.coverage.season,
  element: data.meta.coverage.element,
}, '粒度统计必须与 meta.coverage 一致');

console.log(JSON.stringify({ ok: true, sections: data.sections.length, stats }, null, 1));
