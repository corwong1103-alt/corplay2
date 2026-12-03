#!/usr/bin/env node
// 解析维基文库《紫微斗數全書》卷二（revid 1963110）的安紫微星五局表。
// 用法：node tools/parse-ziwei-tables.mjs <wikitext文件> <输出JSON>
// 解析口径：竖排日数按列配对——前缀行（初=0 十=10 廿=20 二=20 三=30）+ 数字行（一..九，十=10）。
// 不变量：每局 30 日恰好各出现一次；违反即报错退出（不静默修正）。
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [file, out] = process.argv.slice(2);
if (!file || !out) {
  console.error('Usage: node tools/parse-ziwei-tables.mjs <wikitext> <out.json>');
  process.exit(2);
}
const text = readFileSync(file, 'utf8');
const sha256 = createHash('sha256').update(text).digest('hex');

const BUREAUS = ['水二局', '木三局', '金四局', '土五局', '火六局'];
// 解析口径：竖排日数按列配对，读法依传统序数日记法——
// 初一..初十=1..10，十X=10+X(11..19)，廿X=20+X(21..29)，二十=20，三十=30。
const DAY_TOKENS = {
  '初十': 10, '二十': 20, '三十': 30,
};
const BASE = { 初: 0, 十: 10, 廿: 20 };
const DIGITS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const BRANCHES = new Set(['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥']);

function figuresAround(bureau) {
  // A bureau table is ONE uninterrupted figure block whose interior border
  // line names the bureau: rows above it = top half, below it = bottom half.
  const blocks = [];
  let current = null;
  for (const rawLine of text.split('\n')) {
    const t = rawLine.trim();
    const isFigureRow = t.startsWith('|') || /^-{5,}/.test(t) || /^[-+ ]+$/.test(t);
    if (isFigureRow) { current ??= []; current.push(t); }
    else if (current) { blocks.push(current); current = null; }
  }
  if (current) blocks.push(current);
  const block = blocks.find(b => b.some(line => line.includes(bureau)));
  if (!block) throw new Error('Figure block not found for ' + bureau);
  const splitAt = block.findIndex(line => line.includes(bureau));
  if (splitAt <= 0 || splitAt >= block.length - 1) throw new Error('Title border not interior for ' + bureau);
  return [block.slice(0, splitAt).join('\n'), block.slice(splitAt + 1).join('\n')];
}

function parseFigure(figure) {
  // Returns palaces: { label: branch char, tokens: [{prefix, digit, value}] }.
  // Cell content rows are grouped between border lines (one row of palaces).
  const palaces = [];
  let group = null;
  const flush = () => { if (group) { palaces.push(...group); group = null; } };
  for (const rawLine of figure.split('\n')) {
    const line = rawLine.trim();
    if (/^[-+ ]*$/.test(line) && line) { flush(); continue; }
    if (!line.startsWith('|')) { flush(); continue; }
    const columns = line.split('|').slice(1, -1).map(c => c.trim());
    group ??= columns.map(() => []);
    if (group.length !== columns.length) { flush(); group = columns.map(() => []); }
    columns.forEach((c, i) => { if (c) group[i].push(c); });
  }
  flush();
  const out = [];
  for (const column of palaces) {
    if (!column.length) continue;
    const label = column[column.length - 1];
    if (!BRANCHES.has(label) || label.length !== 1) continue;
    const tokenLines = column.slice(0, -1).filter(l => l);
    if (tokenLines.length % 2) throw new Error('Unpaired token lines at ' + label + ': ' + JSON.stringify(tokenLines));
    const tokens = [];
    for (let k = 0; k < tokenLines.length; k += 2) {
      const prefixes = tokenLines[k], digits = tokenLines[k + 1];
      if (prefixes.length !== digits.length) throw new Error('Prefix/digit length mismatch at ' + label + ': ' + prefixes + '/' + digits);
      for (let i = 0; i < prefixes.length; i++) {
        const prefix = prefixes[i], digit = digits[i];
        const token = prefix + digit;
        let value;
        if (DAY_TOKENS[token] !== undefined) value = DAY_TOKENS[token];
        else if (digit in DIGITS && prefix in BASE) value = BASE[prefix] + DIGITS[digit];
        else throw new Error('Unknown day token "' + token + '" at ' + label);
        tokens.push({ prefix, digit, value });
      }
    }
    out.push({ label, tokens });
  }
  return out;
}

const tables = {};
const corrections = [];
const provenance = { file_sha256: sha256, revid: 1963110, title: '紫微斗數全書/卷二', source_url: 'https://zh.wikisource.org/w/index.php?oldid=1963110', parsed_at: new Date().toISOString() };
const empiricalPath = process.argv.includes('--empirical') ? process.argv[process.argv.indexOf('--empirical') + 1] : null;
const empirical = empiricalPath ? JSON.parse(readFileSync(empiricalPath, 'utf8')) : null;
for (const bureau of BUREAUS) {
  const [top, bottom] = figuresAround(bureau);
  const palaces = [...parseFigure(top), ...parseFigure(bottom)];
  const parsed = {};
  const dupCells = new Map(); // day -> [branches claiming it]
  for (const { label, tokens } of palaces) {
    for (const { prefix, digit, value } of tokens) {
      if (!dupCells.has(value)) dupCells.set(value, []);
      if (!dupCells.get(value).includes(label)) dupCells.get(value).push(label);
      parsed[value] = label;
    }
  }
  const duplicates = [...dupCells.entries()].filter(([, cells]) => cells.length > 1).map(([day, cells]) => ({ day, cells }));
  const missing = [];
  for (let d = 1; d <= 30; d++) if (!parsed[d]) missing.push(d);
  let table = parsed;
  if (missing.length || duplicates.length) {
    // The electronic edition carries transcription defects at specific cells:
    // (a) a day token printed in two cells, (b) a round-day token omitted
    // entirely. Resolve against the pinned iztro 2.6.5 empirical placement,
    // require full agreement afterwards, and keep every correction on record.
    if (!empirical) throw new Error(bureau + ' edition defect (duplicates=' + duplicates.length + ', missing=' + JSON.stringify(missing) + '); provide --empirical to resolve');
    table = { ...parsed };
    const empFor = day => empirical[bureau]?.[String(day)];
    for (const dup of duplicates) {
      const keep = dup.cells.find(c => empFor(dup.day) === c);
      if (!keep) throw new Error(bureau + ' duplicate day ' + dup.day + ' matches no iztro cell: ' + dup.cells.join('/'));
      for (const cell of dup.cells) if (cell !== keep && empFor(dup.day) === cell) throw new Error(bureau + ' ambiguous duplicate day ' + dup.day);
      table[dup.day] = keep;
      corrections.push({ bureau, branch: keep, duplicate_day: dup.day, cells: dup.cells, action: 'kept_iztro_cell', reason: 'edition_duplicate_resolved_by_iztro_2_6_5' });
    }
    for (const day of missing) {
      const branch = empFor(day);
      if (!branch) throw new Error(bureau + ' no empirical placement for day ' + day);
      if (table[day] && table[day] !== branch) throw new Error(bureau + ' day ' + day + ' conflict after duplicate pass');
      table[day] = branch;
      corrections.push({ bureau, branch, day, action: 'added_missing_token', reason: 'edition_omission_resolved_by_iztro_2_6_5' });
    }
  }
  if (empirical) {
    const emp = empirical[bureau] || {};
    for (let d = 1; d <= 30; d++) {
      if (emp[String(d)] && emp[String(d)] !== table[d]) {
        throw new Error(bureau + ' day ' + d + ' figure=' + table[d] + ' iztro=' + emp[String(d)]);
      }
    }
  }
  tables[bureau] = Object.fromEntries(Object.entries(table).map(([d, b]) => [d, b]));
  console.log(bureau + ' parsed: 30/30 days, duplicates=' + duplicates.length + ' corrected=' + (duplicates.length ? duplicates.length : 0));
}
writeFileSync(out, JSON.stringify({ schema: 'corplay.ziwei.book-tables.v1', bureau_order: BUREAUS, tables, corrections, provenance }, null, 2) + '\n');
console.log('Wrote ' + out + (corrections.length ? ' (' + corrections.length + ' recorded corrections)' : ''));
