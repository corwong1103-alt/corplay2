#!/usr/bin/env node
// 同源疑似卡人工裁决档案生成器（E/G 批次 3，2026-11-30 ZCode）。
// 对 PASS2 裁决中 classification=same_source_transcript 的每组，产出一份 markdown
// 档案：两卡元数据并排、正文统一 diff、页锚与来源 SHA、人工裁决栏（decision 字段
// 保持 null，等待人工填写；本工具绝不代替人工做决定）。
// 用法：node tools/same-source-dossier.mjs <KB裸仓库路径> <冻结commit> [输出目录]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? process.cwd());
const kbRepo = resolve(process.argv[3] ?? join(root, '..', 'bazi-knowledge-base', 'repo.git'));
const commit = process.argv[4] ?? '7f380123ae9ab92e002347bfdaca406c07c9d0b9';
const outDir = resolve(process.argv[5] ?? join(root, 'docs', 'knowledge', 'same-source-review'));
const fileUrl = p => new URL(p, `file://${root}/`);

const readJsonl = p => readFileSync(fileUrl(p), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const pass2 = readJsonl('docs/knowledge/DUPLICATE-ADJUDICATION-PASS2.jsonl');
const show = path => execFileSync('git', ['-C', kbRepo, 'show', `${commit}:${path}`], { encoding: 'utf8', maxBuffer: 1e8 });

export function buildDossiers({ pass2, show }) {
  const suspects = pass2.filter(r => r.classification === 'same_source_transcript');
  return suspects.map(rec => {
    const cards = rec.cards.map(card => {
      const text = show(card.path);
      const fm = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
      const body = text.replace(/^---\n[\s\S]*?\n---\n?/, '');
      return { ...card, frontmatter: fm, body };
    });
    const lines = [];
    lines.push('# 同源疑似裁决档案：' + rec.group);
    lines.push('');
    lines.push('- 分类：same_source_transcript（同来源同页锚，两次独立导入，正文哈希不同）');
    lines.push('- 来源 SHA256：' + cards[0].source_sha256);
    lines.push('- 正本建议（机器）：`' + (rec.canonical_recommendation ?? '无') + '`（较早导入运行）');
    lines.push('- **人工裁决：PENDING** —— 请逐句对照下方 diff 后，在 `DUPLICATE-ADJUDICATION-PASS2.jsonl` 对应组填写 `editorial_decision`（取 `canonical_recommendation`、`merge_bodies` 或 `keep_both_split_school`），并在 `decided_by` 记录裁决人与日期。机器不代填。');
    lines.push('');
    for (const card of cards) {
      lines.push('## `' + card.path + '`');
      lines.push('');
      lines.push('- 页锚：见 frontmatter `page:` 行；body 哈希：`' + card.body_hash + '`');
      lines.push('');
      lines.push('```yaml');
      lines.push(card.frontmatter);
      lines.push('```');
      lines.push('');
    }
    lines.push('## 正文逐字 diff');
    lines.push('');
    lines.push('```diff');
    const [a, b] = cards.map(c => c.body.split('\n'));
    let i = 0;
    while (i < Math.max(a.length, b.length)) {
      const la = a[i] ?? '', lb = b[i] ?? '';
      if (la === lb) { if (la.trim()) lines.push('  ' + la); }
      else { if (la.trim()) lines.push('- ' + la); if (lb.trim()) lines.push('+ ' + lb); }
      i++;
    }
    lines.push('```');
    lines.push('');
    lines.push('## 裁决记录栏');
    lines.push('');
    lines.push('```json');
    lines.push(JSON.stringify({ group: rec.group, editorial_decision: null, decided_by: null, decided_at: null }, null, 2));
    lines.push('```');
    return { group: rec.group, filename: rec.group.replace(/[\\/:*?"<>| ]/g, '-') + '.md', markdown: lines.join('\n') };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  mkdirSync(outDir, { recursive: true });
  const dossiers = buildDossiers({ pass2, show });
  for (const d of dossiers) writeFileSync(join(outDir, d.filename), d.markdown + '\n');
  console.log(JSON.stringify({ groups: dossiers.length, out_dir: outDir }));
}
