#!/usr/bin/env node
// 庙旺异本对照（⑤，2026-11-30 ZCode）。
// 卷二七级总表（data/quotes/ziwei-brightness.json）vs iztro 2.6.5 六级亮度：
// 全网格探测（覆盖 14 主星 × 12 支所有可达组合），逐对映射比较，产出分歧登记簿。
// 映射：庙→庙 旺→旺 得地→得 利益→利 平和→平 不得地→不 落陷→陷。
// 运行：node tools/compare-brightness.mjs <证据输出目录>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const outDir = resolve(process.argv[2] ?? join(root, 'docs', 'wz-master', 'evidence', 'local-multisystem', 'zcode-20261130-brightness'));
mkdirSync(outDir, { recursive: true });

const layerPath = join(root, 'data', 'quotes', 'ziwei-brightness.json');
const layer = JSON.parse(readFileSync(layerPath, 'utf8'));
delete layer.meta.stored_sha256;
const integrity = createHash('sha256').update(JSON.stringify(layer)).digest('hex') === (JSON.parse(readFileSync(layerPath, 'utf8')).meta.stored_sha256) ? 'verified' : 'tampered';
if (integrity !== 'verified') throw new Error('brightness layer integrity failed');

const MAP = { 庙: '庙', 旺: '旺', 得地: '得', 利益: '利', 平和: '平', 不得地: '不', 落陷: '陷' };
const MAIN = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];

const { castZiwei } = await import(pathToFileURL(join(root, 'systems', 'ziwei', 'ziwei.mjs')).href);
const observed = {}; // star@branch -> brightness
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const probe = (date, t) => {
  try { return castZiwei({ calendar: 'solar', date, time_index: t, sex: 'male', leap_month_policy: 'split', reference_date: date.slice(0, 4) + '-06-15' }).chart; } catch { return null; }
};
for (const year of [1970, 1979, 1988, 2001, 2020]) {
  for (let m = 1; m <= 12; m++) {
    for (const d of [1, 8, 15, 22, 28]) {
      for (const t of [0, 6]) {
        const chart = probe(`${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, t);
        if (!chart) continue;
        for (const p of chart.palaces) for (const s of p.majorStars ?? []) {
          observed[s.name + '@' + p.earthlyBranch] = s.brightness;
        }
      }
    }
  }
}
const pairs = Object.keys(observed).length;
const divergences = [];
const agreements = [];
for (const branch of ZHI) {
  for (const star of MAIN) {
    const bookLevel = layer.table[branch]?.[star];
    const iz = observed[star + '@' + branch];
    if (bookLevel === undefined || iz === undefined) continue; // 未对拍对在 notCompared 单列
    (MAP[bookLevel] === iz ? agreements : divergences).push({
      star, branch, book_level: bookLevel, book_mapped: MAP[bookLevel], iztro: iz,
      ...(MAP[bookLevel] !== iz ? { book_raw_excerpt: rawExcerpt(branch), reason: '异本口径差异（卷二七级 vs iztro 六级）；两侧均为流派数据，不调和' } : {}),
    });
  }
}
const rawRows = layer.raw_rows ?? {};
const rawExcerpt = (branch) => (rawRows[branch] ?? []).join(' ').slice(0, 160);
const notCompared = [];
for (const branch of ZHI) for (const star of MAIN) {
  const hasBook = layer.table[branch]?.[star] !== undefined;
  const hasIz = observed[star + '@' + branch] !== undefined;
  if (hasBook && !hasIz) notCompared.push({ star, branch, reason: 'book lists the pair but the iztro grid never placed it' });
  if (!hasBook && hasIz) notCompared.push({ star, branch, reason: 'iztro placed it but the book table has no entry' });
}
const artifact = {
  schema: 'corplay.ziwei.brightness-comparison.v2',
  superseded_note: null,
  generated_at: new Date().toISOString(),
  book: { source: layer.meta.source_id, edition: layer.meta.edition, document_sha256: layer.meta.document_sha256, integrity, levels: 7, transcription_conflicts: layer.meta.conflicts },
  iztro: { version: '2.6.5', levels: 6, pairs_observed: pairs },
  mapping: MAP,
  pairs,
  totals: { comparable: agreements.length + divergences.length, agree: agreements.length, diverge: divergences.length, not_compared: notCompared.length },
  divergences,
  in_book_conflicts: (layer.meta.conflicts ?? []).map(c => ({
    ...c,
    iztro_brightness: observed[c.star + '@' + c.branch] ?? null,
    book_raw_excerpt: rawExcerpt(c.branch),
    resolution: '转录歧义登记：同支同星两级并存，原文两处均已摘录；iztro 值仅供人工裁决参考，机器不改表',
  })),
  not_compared: notCompared,
  caliber_notes: [
    '卷二另有「定十二宫星辰落闲」枚举（闲级）与七级总表并存，为同书内两种口径。',
    '分歧仅登记口径差异；两侧各自为流派数据，不强行调和，不据此修改任一侧排盘。',
    '杂曜（羊陀火铃昌曲禄马）与主星同表；本登记仅比对 14 主星。',
  ],
};
writeFileSync(join(outDir, 'comparison.json'), JSON.stringify(artifact, null, 1) + '\n');
console.log(JSON.stringify({ pairs, comparable: artifact.totals.comparable, agree: agreements.length, diverge: divergences.length, not_compared: notCompared.length }));
