#!/usr/bin/env node
// 知识迁移清单第一遍机器审计（E/G 批次 1，2026-11-30 ZCode）。
// 范围（本遍只做机器可验项）：条目 ID 唯一性、KB 卡片路径/blob 与冻结清单一致、
// 26 张批准卡与 knowledge-lock 的 card_blob_sha 交叉核对、卡片标题重复登记、
// 朱鹊桥 HAS_ANCHOR 条目的 locator 完整性。
// 不在本遍范围：卡片正文与来源页的逐字核验（逐条人工/视觉核验另行批次），诚实登记。
// 用法：node tools/knowledge-audit.mjs [repo-root]（默认当前仓根；输出 stdout 摘要，
// 明细写入 docs/knowledge/AUDIT-PASS1.json）。
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? process.cwd());
const fileUrl = p => new URL(p, `file://${root}/`);
const readJsonl = path => readFileSync(fileUrl(path), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const loadInputs = () => ({
  inventory: readJsonl('docs/knowledge/MIGRATION-INVENTORY.jsonl'),
  blobs: readJsonl('docs/knowledge/kb-card-blobs.jsonl'),
  lock: JSON.parse(readFileSync(fileUrl('gateway/knowledge-lock.json'), 'utf8')),
});

function titleOf(path) {
  const base = path.split('/').pop().replace(/\.md$/, '');
  const m = /^BZ-RULE-\d{6}-(.*)$/.exec(base);
  return m ? m[1] : base;
}

export function auditKnowledge({ inventory, blobs, lock }) {
  const issues = [];
  const add = (kind, detail) => issues.push({ kind, detail });
  const seen = new Map();
  for (const entry of inventory) {
    const key = entry.collection + ':' + entry.id;
    if (seen.has(key)) add('duplicate_id', { key, first_path: seen.get(key), second_path: entry.path });
    else seen.set(key, entry.path);
  }
  const blobByPath = new Map(blobs.map(b => [b.path, b.blob_sha]));
  const kbEntries = inventory.filter(e => e.collection === 'knowledge_base');
  for (const entry of kbEntries) {
    if (!blobByPath.has(entry.path)) add('kb_entry_missing_blob', { id: entry.id, path: entry.path });
  }
  const inventoryPaths = new Set(kbEntries.map(e => e.path));
  for (const blob of blobs) {
    if (!inventoryPaths.has(blob.path)) add('blob_without_inventory_entry', { path: blob.path });
  }
  for (const rule of lock.rules) {
    const entry = kbEntries.find(e => e.id === rule.rule_id);
    if (!entry) { add('lock_card_not_in_inventory', { rule_id: rule.rule_id }); continue; }
    const sha = blobByPath.get(entry.path);
    if (!sha) { add('lock_card_blob_missing', { rule_id: rule.rule_id, path: entry.path }); continue; }
    if (rule.card_blob_sha && rule.card_blob_sha !== sha) add('lock_card_blob_mismatch', { rule_id: rule.rule_id, expected: rule.card_blob_sha, actual: sha });
  }
  const byTitle = new Map();
  for (const blob of blobs) {
    const title = titleOf(blob.path);
    if (!byTitle.has(title)) byTitle.set(title, []);
    byTitle.get(title).push(blob.path);
  }
  for (const [title, paths] of byTitle) {
    if (paths.length > 1) add('duplicate_title', { title, paths });
  }
  for (const entry of inventory) {
    if (entry.collection === 'zhuqiao_legacy' && entry.source_status === 'HAS_ANCHOR') {
      const locator = entry.locator ?? {};
      if (!locator.source_id || locator.pdf_page === undefined) add('zhuqiao_anchor_incomplete', { id: entry.id });
    }
  }
  const summary = {
    schema: 'corplay.knowledge.audit-pass1.v1',
    generated_at: new Date().toISOString(),
    totals: { inventory: inventory.length, knowledge_base: kbEntries.length, zhuqiao_legacy: inventory.length - kbEntries.length, blobs: blobs.length, lock_rules: lock.rules.length },
    issue_counts: issues.reduce((acc, i) => { acc[i.kind] = (acc[i.kind] ?? 0) + 1; return acc; }, {}),
    not_in_scope: '卡片正文与来源页逐字核验未做（另行批次）；结论仅覆盖上列机器可验项',
    issues,
  };
  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const summary = auditKnowledge(loadInputs());
  writeFileSync(fileUrl('docs/knowledge/AUDIT-PASS1.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log(JSON.stringify({ totals: summary.totals, issue_counts: summary.issue_counts }));
  process.exit(Object.keys(summary.issue_counts).some(k => k.startsWith('lock_') || k === 'duplicate_id' || k === 'kb_entry_missing_blob') ? 1 : 0);
}
