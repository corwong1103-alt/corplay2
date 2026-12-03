#!/usr/bin/env node
// tools/check-dod.js —— Definition of Done 检查
//
// 两件事：
//   1. 结构：docs/DoD.md 必须覆盖 功能 / 测试 / 文档 / 数据 / 发布 五类，
//      每类至少 2 项，每项有唯一编号 DOD-XX-NN，并写明「怎么查：」。
//   2. 豁免：commit message 里声明 `DoD waivers:` 时，每一条豁免都必须带理由；
//      空声明、占位理由（TODO / 无 / 略 / 待补 / N/A）一律 FAIL。
//      「静默豁免是坏味道」——豁免可以发生，但必须被写下来、被打印出来。
//
// 用法：
//   node tools/check-dod.js                         # 结构 + 审计 HEAD 的提交信息
//   node tools/check-dod.js --range v1.0.0..HEAD    # 审计一段范围
//   node tools/check-dod.js --message-file <文件>   # 只审计一条消息（测试 / 钩子用）
//   node tools/check-dod.js --file docs/DoD.md --repo .
//
// 退出码：0 = 通过（豁免已写明）；1 = 结构或豁免不合规；2 = 跳过（DoD 文件不存在）

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..');
const CATEGORIES = ['功能', '测试', '文档', '数据', '发布'];
const PLACEHOLDER = /^(todo|tbd|n\/?a|none|无|略|—+|-+|待补|待定|稍后|以后|先这样|不适用|同上|见上)[。.!！]?$/i;

function parseArgs(argv) {
  const opt = { root: DEFAULT_ROOT, file: null, range: null, message: null, messageFile: null, repo: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--root') opt.root = path.resolve(next() || '.');
    else if (a === '--file') opt.file = next();
    else if (a === '--range') opt.range = next();
    else if (a === '--message') opt.message = next();
    else if (a === '--message-file') opt.messageFile = next();
    else if (a === '--repo') opt.repo = path.resolve(next() || '.');
    else if (a === '-h' || a === '--help') {
      console.log('用法：node tools/check-dod.js [--file docs/DoD.md] [--range HEAD] [--message-file F] [--repo .]');
      process.exit(0);
    } else {
      console.error(`check-dod: 未知参数 ${a}`);
      process.exit(1);
    }
  }
  return opt;
}

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function isGitRepo(root) {
  try {
    git(root, ['rev-parse', '--git-dir']);
    return true;
  } catch {
    return false;
  }
}

function charLen(s) {
  return [...s].length;
}

function isPlaceholder(s) {
  const t = s.trim();
  return t === '' || PLACEHOLDER.test(t) || /^(todo|tbd)\b/i.test(t);
}

function checkStructure(text) {
  const errors = [];
  const lines = text.split(/\r?\n/);
  const sections = new Map(); // 类别 -> 条目数
  const items = new Map(); // id -> { section, line, notes }
  let section = null;
  let current = null;

  const finalize = () => {
    if (!current) return;
    const note = current.notes.join('\n');
    const m = /怎么查[:：]\s*([^\n]+)/.exec(note);
    if (!m) {
      errors.push(`${current.id}（${current.title}）缺少「怎么查：」（没有验证方法 = 不可判定）`);
    } else if (charLen(m[1].trim()) < 6) {
      errors.push(`${current.id} 的「怎么查」太短：${m[1].trim()}`);
    }
    current = null;
  };

  for (const raw of lines) {
    const line = raw;
    const heading = /^##\s+(.+)$/.exec(line);
    if (heading) {
      finalize();
      const title = heading[1];
      const cat = CATEGORIES.find((c) => title.includes(c));
      section = cat || null;
      if (section) sections.set(section, sections.get(section) || 0);
      continue;
    }
    if (!section) continue;
    const item = /^-\s+(DOD-[A-Z]+-\d+)\s+(.+)$/.exec(line);
    if (item) {
      finalize();
      const id = item[1];
      if (items.has(id)) errors.push(`重复的 DoD 编号：${id}`);
      items.set(id, { id, section, title: item[2].trim(), notes: [] });
      current = items.get(id);
      sections.set(section, (sections.get(section) || 0) + 1);
      continue;
    }
    if (current && /^\s+\S/.test(line)) current.notes.push(line.trim());
    else if (current && line.trim() === '') current.notes.push('');
  }
  finalize();

  for (const cat of CATEGORIES) {
    if (!sections.has(cat)) errors.push(`缺少类别标题：## …${cat}…`);
    else if (sections.get(cat) < 2) errors.push(`类别「${cat}」只有 ${sections.get(cat)} 项（至少 2 项）`);
  }
  if (items.size < 15) errors.push(`DoD 条目只有 ${items.size} 条（至少 15 条）`);

  return { errors, sections, items };
}

// 从一段提交信息里提取 DoD waivers 条目；返回 {declared, entries, raw}
function extractWaivers(body) {
  const lines = body.split(/\r?\n/);
  const idx = lines.findIndex((l) => /^\s*DoD\s+waivers\s*[:：]/i.test(l));
  if (idx < 0) return { declared: false, entries: [] };
  const entries = [];
  const inline = lines[idx].replace(/^\s*DoD\s+waivers\s*[:：]\s*/i, '').trim();
  if (inline) entries.push(inline);
  for (let i = idx + 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.trim() === '') {
      if (entries.length) break;
      continue;
    }
    const bullet = /^\s*[-*]\s+(.+)$/.exec(l);
    if (bullet) entries.push(bullet[1].trim());
    else break;
  }
  return { declared: true, entries };
}

function auditBody(short, body, errors) {
  const w = extractWaivers(body);
  if (!w.declared) return 0;
  if (w.entries.length === 0) {
    errors.push(`${short}：声明了 DoD waivers 但没有任何条目（空声明 = 静默豁免）`);
    return 0;
  }
  for (const entry of w.entries) {
    if (isPlaceholder(entry) || charLen(entry.replace(/^DOD-[A-Z]+-\d+\s*/, '')) < 8) {
      errors.push(`${short}：豁免条目没有说清理由：「${entry}」`);
    } else {
      console.log(`  ⚠ ${short} 声明 DoD 豁免：${entry}`);
    }
  }
  return w.entries.length;
}

function main() {
  const opt = parseArgs(process.argv.slice(2));
  const file = opt.file ? path.resolve(opt.root, opt.file) : path.join(opt.root, 'docs', 'DoD.md');
  if (!fs.existsSync(file)) {
    console.log(`  ⚠ 跳过：找不到 ${path.relative(opt.root, file)}（DoD 尚未建立）`);
    process.exit(2);
  }

  const text = fs.readFileSync(file, 'utf8');
  const { errors, sections, items } = checkStructure(text);

  const counts = CATEGORIES.map((c) => `${c} ${sections.get(c) || 0}`).join(' / ');
  console.log(`DoD：${path.relative(opt.root, file)} —— 5 类 / ${items.size} 项（${counts}）`);

  // —— 豁免审计 ——
  let waiverCount = 0;
  if (opt.message != null || opt.messageFile != null) {
    const body = opt.message != null ? opt.message : fs.readFileSync(opt.messageFile, 'utf8');
    waiverCount += auditBody('消息', body, errors);
  } else {
    const repo = opt.repo || opt.root;
    if (!isGitRepo(repo)) {
      console.log('  （非 git 仓库，跳过提交信息豁免审计）');
    } else {
      const range = opt.range || 'HEAD';
      let raw;
      try {
        raw = git(repo, ['log', '--format=%H%x00%B%x1e', range]);
      } catch (e) {
        console.log(`  （git log ${range} 失败，跳过豁免审计：${String(e.stderr || e.message).trim()}）`);
        raw = '';
      }
      const records = raw.split('\x1e').map((r) => r.trim()).filter(Boolean);
      for (const rec of records) {
        const sep = rec.indexOf('\0');
        const hash = rec.slice(0, sep).trim();
        const body = rec.slice(sep + 1);
        waiverCount += auditBody(hash.slice(0, 7), body, errors);
      }
      if (records.length && waiverCount === 0) console.log(`  ✓ ${range}：${records.length} 条提交，没有 DoD waivers 声明`);
    }
  }

  if (errors.length) {
    console.log('\n  ✗ DoD 检查未过：');
    for (const e of errors) console.log(`      - ${e}`);
    process.exit(1);
  }
  console.log(`  ✓ DoD 结构完整；豁免 ${waiverCount} 项（均已写明理由）`);
  process.exit(0);
}

main();
