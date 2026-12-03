#!/usr/bin/env node
// tools/attr-keys.js —— 逐句挂 key 辅助
//
// 给成品里每个实质句子，从解读包的候选里找最匹配的判据，输出建议。
// 只输出建议，不自动改文件——须人工复核后采用。
//
// 用法：
//   node tools/attr-keys.js <成品.md> <解读包.md> [--apply]
//
// --apply 会直接写入（把建议的 key 附在句末），否则只打印建议表。

import fs from 'node:fs';

function read(f) { return fs.readFileSync(f, 'utf8'); }

/** 从解读包解析候选 */
function parseCandidates(brief) {
  const sec = brief.split('## 三、')[1].split('## 四、')[0] || '';
  const out = [];
  for (const line of sec.split('\n')) {
    const m = line.match(/^- \[([^\]]+)\] (.+)$/);
    if (m) { out.push({ key: m[1], title: m[2], says: [] }); continue; }
    const li = line.match(/^ {2}·\s+(.+)$/);
    if (li && out.length) out[out.length - 1].says.push(li[1]);
  }
  return out;
}

/** 中文字符二元组 */
function grams(t) {
  const s = String(t).replace(/[^\u4e00-\u9fff]/g, '');
  const g = new Set();
  for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2));
  return g;
}

/** 给一句话挑最匹配的候选 */
function bestFor(sentence, cands) {
  const sg = grams(sentence);
  if (!sg.size) return null;
  let best = null, bestScore = 0;
  for (const c of cands) {
    const cg = grams(c.title + ' ' + c.says.join(' '));
    if (!cg.size) continue;
    let hit = 0;
    for (const g of sg) if (cg.has(g)) hit++;
    // 归一化：命中数 / sqrt(候选长度)，避免长句通吃
    const score = hit / Math.sqrt(cg.size);
    if (score > bestScore) { bestScore = score; best = { c, score, hit }; }
  }
  return bestScore >= 1.2 ? best : null;
}

function splitSentences(line) {
  const out = [];
  let buf = '';
  for (const ch of line) {
    buf += ch;
    if ('。！？；'.includes(ch)) { out.push(buf); buf = ''; }
  }
  if (buf.trim()) out.push(buf);
  return out;
}

function main() {
  const argv = process.argv.slice(2);
  const apply = argv.includes('--apply');
  const files = argv.filter((x) => !x.startsWith('--'));
  if (files.length < 2) {
    console.error('用法: node tools/attr-keys.js <成品.md> <解读包.md> [--apply]');
    process.exit(2);
  }
  const [readingPath, briefPath] = files;
  const text = read(readingPath);
  const cands = parseCandidates(read(briefPath));
  if (!cands.length) { console.error('解读包里没有候选，检查路径'); process.exit(2); }

  const bi = text.indexOf('【本报告依据】');
  const body = bi >= 0 ? text.slice(0, bi) : text;
  const basis = bi >= 0 ? text.slice(bi) : '';

  const lines = body.split('\n');
  const report = [];
  const out = [];
  let n = 0, ok = 0;
  for (const line of lines) {
    if (/^\s*$/.test(line) || /^【[^】]+】\s*$/.test(line.trim()) || /^#/.test(line) || /^---/.test(line)) {
      out.push(line); continue;
    }
    const m = line.match(/^(\s*[-*>]?\s*)(.*)$/);
    const lead = m[1], rest = m[2];
    const sents = splitSentences(rest);
    const built = sents.map((s) => {
      const core = s.replace(/[。！？；]$/, '');
      if (/\[(?:ZQ|JP)-[A-Z0-9]+-[A-Za-z0-9-]+(?:#\d+)?\]/.test(core)) { ok++; return s; }
      if (core.trim().length < 12) return s;
      n++;
      const b = bestFor(core, cands);
      if (!b) {
        report.push({ s: core, key: '（无匹配→标[推断]）', score: 0 });
        return s.replace(/([。！？；])$/, ' [推断]$1');
      }
      ok++;
      report.push({ s: core, key: b.c.key, score: b.score });
      return s.replace(/([。！？；])$/, ` [${b.c.key}]$1`);
    }).join('');
    out.push(lead + built);
  }

  console.log(`句子总数 ${n + ok}｜已挂 ${ok}｜新挂 ${ok - (n + ok - n)}｜待复核 ${report.length}`);
  console.log('');
  for (const r of report) console.log(`  ${r.score.toFixed(2)}  ${r.key.padEnd(22)} ${r.s.slice(0, 60)}`);

  if (apply) {
    const merged = out.join('\n') + '\n' + basis;
    fs.writeFileSync(readingPath, merged, 'utf8');
    console.log('\n已写入：' + readingPath);
  } else {
    console.log('\n（未写入。确认无误后加 --apply）');
  }
}

main();
