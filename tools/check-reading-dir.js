#!/usr/bin/env node
// tools/check-reading-dir.js —— 门禁第 3 组的「有没有成品」判定（HB-24）
//
// 为什么单独拆出来：先前的 ci.sh 用 `if compgen -G "out/reading/*.md"`，
// 无匹配时只打一句「跳过」，不计失败、也不计 SKIP，
// 于是「从没写过成品」和「成品全过」在门禁上是同一个绿灯。
//
// 现在的判定（三态，不再把「没有」当「好」）：
//   0 = 有成品，交给 verify-interpretation.js 逐项验收
//   1 = 明确失败：out/briefs 有解读包却没有成品（配置上应当有成品），
//       或调用方用 BAZI_EXPECT_READING=1 声明了「本次应当有成品」
//   2 = 跳过（且必须计入 SKIP 计数，结论措辞会变成「N/7 组通过」而不是「7/7 组全过」）
//
// 用法：node tools/check-reading-dir.js [readingDir] [briefsDir]
import fs from 'node:fs';
import path from 'node:path';

const readingDir = process.argv[2] || 'out/reading';
const briefsDir = process.argv[3] || 'out/briefs';

function mdFiles(dir) {
  try {
    return fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
  } catch {
    return [];
  }
}

const readings = mdFiles(readingDir);
const briefs = mdFiles(briefsDir);

if (readings.length > 0) {
  console.log(`  成品 ${readings.length} 份（${readingDir}）`);
  process.exit(0);
}

if (briefs.length > 0) {
  console.error(`  ✗ ${briefsDir} 下有 ${briefs.length} 份解读包，但 ${readingDir} 下没有任何成品。`);
  console.error('   解读没写完，不能当「通过」。');
  process.exit(1);
}

if (process.env.BAZI_EXPECT_READING === '1') {
  console.error(`  ✗ BAZI_EXPECT_READING=1 声明本次应当有成品，但 ${readingDir} 下没有任何成品。`);
  process.exit(1);
}

console.log(`  ~ 跳过：${readingDir} 下无成品（不计 PASS；写出第一份成品后本组自动生效）`);
process.exit(2);
