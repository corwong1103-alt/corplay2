#!/usr/bin/env node
// 同名卡裁决核验（E/G 批次 2，2026-11-30 ZCode）。
// 校验：PASS1 的每个 duplicate_title 组都必须在 PASS2 裁决登记簿里有且仅有一条；
// 组内卡片路径必须存在于冻结 blob 清单；同源组必须给出正本建议；任何组都不得
// 标记 merged=true（合并须人工裁决后另行提交）。导出 verifyAdjudication 供测试。
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? process.cwd());
const fileUrl = p => new URL(p, `file://${root}/`);
const readJsonl = p => readFileSync(fileUrl(p), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));

export function verifyAdjudication({ pass1, pass2, blobs }) {
  const issues = [];
  const blobPaths = new Set(blobs.map(b => b.path));
  const groups = pass1.issues.filter(i => i.kind === 'duplicate_title').map(i => i.detail.title);
  const adjudicated = new Map(pass2.map(r => [r.group, r]));
  for (const title of groups) {
    if (!adjudicated.has(title)) issues.push({ kind: 'group_unadjudicated', title });
  }
  for (const rec of pass2) {
    if (!groups.includes(rec.group)) issues.push({ kind: 'adjudication_without_group', title: rec.group });
    if (rec.classification === 'same_source_transcript' && !rec.canonical_recommendation) {
      issues.push({ kind: 'same_source_without_canonical', title: rec.group });
    }
    if (rec.merged !== false) issues.push({ kind: 'premature_merge', title: rec.group });
    for (const card of rec.cards ?? []) {
      if (!blobPaths.has(card.path)) issues.push({ kind: 'card_path_not_in_blob_manifest', title: rec.group, path: card.path });
    }
    if (!['cross_source_variant', 'same_source_transcript'].includes(rec.classification)) {
      issues.push({ kind: 'unknown_classification', title: rec.group, classification: rec.classification });
    }
  }
  return { groups: groups.length, adjudicated: adjudicated.size, issues };
}

export function editorialPacket({pass2,blobs}) {
  const byPath = new Map(blobs.map(record=>[record.path,record.blob_sha]));
  return pass2.filter(record=>record.classification==='same_source_transcript').map(record=>({
    group:record.group,status:'PENDING_EDITORIAL_REVIEW',
    recommendation:record.canonical_recommendation,
    cards:record.cards.map(card=>({...card,blob_sha:byPath.get(card.path)})),
  }));
}

export function verifyEditorialDecision(decision,packet) {
  const expected = packet.find(record=>record.group===decision?.group);
  const fields = ['reviewer','locator','reasoning'];
  const substantiated = expected && fields.every(key=>
    typeof decision[key]==='string' && decision[key].trim() && decision[key].length<=2_000);
  if (!substantiated) return {valid:false,scope:'decision_record_validation',reason:'INCOMPLETE_OR_UNKNOWN_GROUP'};
  const {outcome,canonical,reviewed_source_sha256,card_blobs} = decision;
  const blobs = expected.cards.map(card=>card.blob_sha);
  const sameBlobs = Array.isArray(card_blobs) && card_blobs.length===blobs.length &&
    new Set(card_blobs).size===blobs.length && blobs.every(blob=>/^[a-f0-9]{40}$/.test(blob) && card_blobs.includes(blob));
  const sameSource = /^[a-f0-9]{64}$/.test(reviewed_source_sha256) &&
    expected.cards.every(card=>card.source_sha===reviewed_source_sha256);
  const disposition = outcome==='retain_distinct' ? canonical===undefined
    : outcome==='select_canonical' && expected.cards.some(card=>card.path===canonical);
  const valid = sameBlobs && sameSource && disposition;
  return {valid,scope:'decision_record_validation',...(!valid ? {reason:'SOURCE_OR_DISPOSITION_MISMATCH'} : {})};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const pass1 = JSON.parse(readFileSync(fileUrl('docs/knowledge/AUDIT-PASS1.json'),'utf8'));
  const pass2 = readJsonl('docs/knowledge/DUPLICATE-ADJUDICATION-PASS2.jsonl');
  const blobs = readJsonl('docs/knowledge/kb-card-blobs.jsonl');
  const result = verifyAdjudication({pass1,pass2,blobs});
  const mode = process.argv[3];
  if (!result.issues.length && mode==='--editorial-packet') {
    console.log(JSON.stringify(editorialPacket({pass2,blobs}),null,2));
  } else if (!result.issues.length && mode==='--verify-editorial') {
    const read = verifyEditorialDecision(JSON.parse(readFileSync(0,'utf8')),editorialPacket({pass2,blobs}));
    console.log(JSON.stringify(read));
    process.exitCode = read.valid ? 0 : 1;
  } else {
    console.log(JSON.stringify({groups:result.groups,adjudicated:result.adjudicated,issues:result.issues.length}));
    process.exitCode = result.issues.length || mode ? 1 : 0;
  }
}
