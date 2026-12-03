#!/usr/bin/env node
// tools/accept.js —— 按 docs/ACCEPTANCE.md 的 L1–L5 逐项验收
//
// 用法：node tools/accept.js [--verbose]
// 退出码：0 = 全部达标（可交付）；1 = 有未达标项
//
// 设计：判定只看命令输出，不接受口头结论（ACCEPTANCE R1）。
//       样本来自 data/wenzhen/*.json（冻结，带 sha256 记录在案）。

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { verifyDayunCase } from './verify-dayun.mjs';
import {auditL4} from '../gateway/acceptance-l4.mjs';
import {auditL5} from '../gateway/acceptance-l5.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERBOSE = process.argv.includes('--verbose');
const rows = [];
function record(id, name, ok, detail, threshold) {
  rows.push({ id, name, ok, detail, threshold });
}

const readJson = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
const cli = (args) =>
  execFileSync('node', [path.join(ROOT, 'bin/bazi.js'), ...args], { encoding: 'utf8' });

// ── L1 算法正确性 ──────────────────────────────────────────────────────────
const gong = readJson('data/wenzhen/命宫身宫-144盘.json').cases;
const yun = readJson('data/wenzhen/交运-144盘.json').cases;

let pz = 0, mg = 0, sg = 0, dy = 0, jy = 0;
const missJy = [];
for (let i = 0; i < gong.length; i++) {
  const c = gong[i];
  const b = yun[i].birth;
  const date = `${b.y}-${String(b.m).padStart(2, '0')}-${String(b.d).padStart(2, '0')} ${String(b.h).padStart(2, '0')}:00`;
  const chart = JSON.parse(cli(['--date', date, '--sex', 'male', '--caliber', 'wenzhen', '--out', 'json']));
  // Reference fixtures are ordinal; never silently compare different charts.
  if (c.bz !== yun[i]?.bz) throw new Error(`E_REFERENCE_ALIGNMENT: sample ${i}`);
  const got = Array.isArray(chart.pillars) ? chart.pillars.map((p) => p.gz).join('') : '';
  if (got === c.bz) pz++;
  if (chart.extras?.minggong?.gz === c.minggong) mg++;
  if (chart.extras?.shenggong?.gz === c.shenggong) sg++;
  const gotJy = chart.yun?.jiaoYun || '';
  if (gotJy === yun[i].jiaoYun) jy++;
  else if (missJy.length < 3) missJy.push(`${c.bz} 期望「${yun[i].jiaoYun}」实际「${gotJy}」`);
  // Independent, full 12-step oracle (direction, gz order, reference ages and start years).
  const dayunCheck = verifyDayunCase(chart, yun[i]);
  if (dayunCheck.ok) dy++;
  else if (VERBOSE && missJy.length < 6) missJy.push(`大运 ${c.bz}: ${dayunCheck.errors.slice(0, 3).join('; ')}`);
}

const n = gong.length;
const pct = (a) => (a / n * 100).toFixed(1);
record('L1-01', '四柱', pz === n, `${pz}/${n} = ${pct(pz)}%`, '100%');
record('L1-02', '命宫', mg === n, `${mg}/${n} = ${pct(mg)}%`, '100%');
record('L1-03', '身宫', sg === n, `${sg}/${n} = ${pct(sg)}%`, '100%');
record('L1-04', '交运文本', jy === n, `${jy}/${n} = ${pct(jy)}%`, '100%');
record('L1-06', '大运十二步', dy === n, `${dy}/${n} = ${pct(dy)}%`, '100%');

// L1-05 派生表：调用现成对拍测试
let l105 = false, l105Detail = '未运行';
try {
  const out = execFileSync('node', [path.join(ROOT, 'src/core/wenzhen-parity.test.mjs')], { encoding: 'utf8' });
  l105 = /357\/357/.test(out);
  l105Detail = l105 ? '357/357' : '有失败';
} catch (e) { l105Detail = '测试失败'; }
record('L1-05', '十神/纳音/长生/藏干/空亡', l105, l105Detail, '100%');

// ── L2 工程完整性 ──────────────────────────────────────────────────────────
let ciOk = false, ciDetail = '';
try {
  const out = execFileSync('bash', [path.join(ROOT, 'tools/ci.sh')], { encoding: 'utf8' });
  ciOk = /PASS（7\/7/.test(out);
  ciDetail = ciOk ? 'PASS(7/7)' : '有组未过';
} catch (e) { ciDetail = 'CI 未通过'; }
record('L2-05', 'tools/ci.sh 总判定', ciOk, ciDetail, 'PASS(7/7)');

// ── L3 确定性 ──────────────────────────────────────────────────────────────
const d1 = cli(['--date', '1993-05-12 00:00', '--sex', 'male', '--caliber', 'wenzhen']);
const d2 = cli(['--date', '1993-05-12 00:00', '--sex', 'male', '--caliber', 'wenzhen']);
const same = createHash('sha256').update(d1).digest('hex') === createHash('sha256').update(d2).digest('hex');
record('L3-01', '同输入两次输出一致', same, same ? '逐字节一致' : '不一致', '一致');

// ── L4 边界 ────────────────────────────────────────────────────────────────
function expectThrow(args) {
  try { cli(args); return false; } catch (e) { return /E_|参数错误|必须/.test(String(e.stdout || '') + String(e.stderr || '') + String(e.message || '')); }
}
const b1 = expectThrow(['--date', '1899-12-31 00:00', '--sex', 'male']);
const b2 = expectThrow(['--date', '1990-01-01 00:00']);
const b3 = expectThrow(['--date', '不是日期', '--sex', 'male']);
const b4 = expectThrow(['--date', '1990-01-01 00:00', '--sex', 'x']);
record('L4-01/02', '边界与非法输入明确报错', b1 && b2 && b3 && b4,
  [b1, b2, b3, b4].map((x) => (x ? '✓' : '✗')).join(''), '100%');

const l4=auditL4();
record('L4-03', '完整边界与未知时辰契约', l4.pass, l4.rows.filter(r=>r.pass).length+'/'+l4.total, '100%');
const l5=auditL5();
record('L5-01', '计算字段出处完整性', l5.algorithm.pass, l5.algorithm.rows.filter(r=>r.pass).length+'/'+l5.algorithm.total, '100%');
record('L5-02', '参考样本来源与抓取日期', l5.references.pass, (l5.references.total-l5.references.failed)+'/'+l5.references.total+'；未知日期 '+l5.references.failed, '100%');

// ── 输出 ───────────────────────────────────────────────────────────────────
const pass = rows.filter((r) => r.ok).length;
const wName = 12, wDet = 22;
console.log('\n验收（docs/ACCEPTANCE.md）\n' + '─'.repeat(72));
for (const r of rows) {
  console.log(
    `${r.ok ? '✓' : '✗'} ${r.id.padEnd(8)} ${r.name.padEnd(wName)} ${r.detail.padEnd(wDet)} 阈值 ${r.threshold}`,
  );
}
console.log('─'.repeat(72));
console.log(`总分：${pass}/${rows.length} ${pass === rows.length ? 'PASS → 可交付' : 'FAIL → 不可交付'}`);
if (VERBOSE && missJy.length) console.log('\n交运差异样例：\n  ' + missJy.join('\n  '));
console.log('\n已知边界见 docs/ACCEPTANCE.md §6；新增需求池见 §7。\n');
process.exit(pass === rows.length ? 0 : 1);
