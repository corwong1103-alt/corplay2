#!/usr/bin/env node
// tools/check-specs.js —— 第 6 组：规格一致性
//
// spec 层（docs/product/specs/ 或 specs/）里的每条验收命令，必须真的能落地：
//   a) 每个 spec 至少有 1 条可执行命令（`node ...` / `bash ...`）与至少 1 个验收场景
//   b) 命令的入口脚本必须存在（防止重命名 / 删文件后 spec 变成空话）
//   c) 命令引用的项目内文件（data/ tests/ bin/ tools/ src/ vendor/ docs/）必须存在
//   d) 场景内的命令会被**实际执行**，核对退出码：
//        - 场景写了「退出码 N」就按 N 核对；没写按 0 核对
//        - 含管道 / 重定向、依赖 out/ 命例数据、或场景本身允许部分失败（退出码语义不唯一）的
//          命令不执行，只做静态核对，并在汇总里报数（不假装通过）
//
// 用法：
//   node tools/check-specs.js [--root .] [--dir specs]
//
// 退出码：0 = 通过；1 = 不一致；2 = 跳过（spec 层未就绪，会打印原因）
//
// 为什么不做「全量执行所有命令」：spec 里大量命令是片段（例如只写 `--out json`）、
// 负向用例（期望非零退出）、或依赖 out/ 下的命例数据（不入库）。见 specs/README.md
// 的「运行约定」。本组因此执行「可执行且退出码可判定」的命令，其余静态核对。

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..');

function parseArgs(argv) {
  const opt = { root: DEFAULT_ROOT, dir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') opt.root = path.resolve(argv[++i] || '.');
    else if (a === '--dir') opt.dir = argv[++i];
    else if (a === '-h' || a === '--help') {
      console.log('用法：node tools/check-specs.js [--root .] [--dir specs]');
      process.exit(0);
    } else {
      console.error(`check-specs: 未知参数 ${a}`);
      process.exit(1);
    }
  }
  return opt;
}

function walk(dir, out) {
  for (const name of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      // fixtures/ 是验收工具的测试样本，不是 spec
      if (name === 'fixtures' || name === 'node_modules' || name.startsWith('.')) continue;
      walk(p, out);
    } else if (name.endsWith('.md') && name !== 'README.md' && name !== 'HIDDEN-BEHAVIOR.md') {
      out.push(p);
    }
  }
  return out;
}

function findSpecDirs(root) {
  const candidates = [path.join(root, 'docs', 'product', 'specs'), path.join(root, 'specs')];
  const found = [];
  for (const dir of candidates) {
    if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
      const files = walk(dir, []);
      if (files.length) found.push({ dir, files });
    }
  }
  return found;
}

const COMMAND_RE = /^(node|bash|npm|pnpm)\s+/;
const SCRIPT_EXT_RE = /\.(js|mjs|cjs|sh)$/;
const KNOWN_DIR_RE = /^(bin|tools|tests|src|vendor|data|docs|specs)\//;
const FILE_REF_RE = /^(data|tests|bin|tools|src|vendor|docs|specs)\//;

function tokenize(cmd) {
  // 足够用的 shell 分词：按空白切，保留引号内空白（命令里的路径不会含空格之外的花样）
  const tokens = [];
  let cur = '';
  let quote = '';
  for (const ch of cmd) {
    if (quote) {
      if (ch === quote) quote = '';
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur) { tokens.push(cur); cur = ''; }
    } else {
      cur += ch;
    }
  }
  if (cur) tokens.push(cur);
  return tokens;
}

function checkCommand(cmd, root) {
  const errors = [];
  const tokens = tokenize(cmd);
  const tool = tokens[0];
  if (tool === 'npm' || tool === 'pnpm') return errors; // 包管理器不在本仓库路径核对范围
  const script = tokens[1];
  if (!script || script.startsWith('-')) return errors;
  if (/[*$<>]/.test(script) || script.startsWith('/') || script.startsWith('~')) return errors;
  if (SCRIPT_EXT_RE.test(script) || KNOWN_DIR_RE.test(script)) {
    if (!fs.existsSync(path.join(root, script))) {
      errors.push(`入口脚本不存在：${script}`);
    }
  }
  // 参数里引用的项目内文件/目录也要存在
  for (const token of tokens.slice(2)) {
    if (!FILE_REF_RE.test(token)) continue;
    if (/[*$<>]/.test(token)) continue;
    if (token.startsWith('out/') || token.startsWith('reports/')) continue;
    if (!fs.existsSync(path.join(root, token))) {
      errors.push(`引用的文件不存在：${token}`);
    }
  }
  return errors;
}

function hasShellMeta(cmd) {
  return /[|>&;<]|\$\(|`/.test(cmd);
}

function runCommand(cmd, root) {
  const res = spawnSync('/bin/sh', ['-c', cmd], {
    cwd: root,
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 16 * 1024 * 1024,
  });
  return res;
}

function main() {
  const opt = parseArgs(process.argv.slice(2));
  const dirs = opt.dir
    ? (() => {
        const dir = path.resolve(opt.root, opt.dir);
        return fs.existsSync(dir) ? [{ dir, files: walk(dir, []) }] : [];
      })()
    : findSpecDirs(opt.root);

  if (dirs.length === 0) {
    console.log('  ⚠ 跳过：未找到可用的 spec 目录（找过 docs/product/specs/ 与 specs/，均无 spec 文件）');
    console.log('    这不是 PASS：规格一致性检查尚未生效。spec 层就绪后本组自动开始检查。');
    process.exit(2);
  }

  let totalScenario = 0;
  let totalCommands = 0;
  let totalExecuted = 0;
  let totalStatic = 0;
  const failures = [];
  const summary = [];

  for (const { dir, files } of dirs) {
    for (const file of files) {
      const rel = path.relative(opt.root, file);
      const text = fs.readFileSync(file, 'utf8');

      // —— 场景 ——
      const scenarioRe = /\*\*(S\d+-\d+)\*\*/g;
      const scenarioIds = [];
      let m;
      while ((m = scenarioRe.exec(text)) !== null) scenarioIds.push(m[1]);
      const uniqScenarios = [...new Set(scenarioIds)];
      totalScenario += uniqScenarios.length;

      // —— 命令（全文静态核对）——
      const spans = [...text.matchAll(/`([^`\n]+)`/g)].map((x) => x[1]);
      const commands = [...new Set(spans.filter((s) => COMMAND_RE.test(s.trim())).map((s) => s.trim()))];
      totalCommands += commands.length;

      const fileErrors = [];
      for (const cmd of commands) {
        for (const e of checkCommand(cmd, opt.root)) fileErrors.push(`${e}  ← ${cmd}`);
      }
      if (uniqScenarios.length === 0) fileErrors.push('没有任何验收场景（形如 **S1-01**）');
      if (commands.length === 0) fileErrors.push('没有任何可执行命令（形如 `node bin/bazi.js ...`）');

      // —— 场景内命令：能判定退出码的实际执行 ——
      const blocks = [];
      const blockRe = /\*\*(S\d+-\d+)\*\*/g;
      let bm;
      const starts = [];
      while ((bm = blockRe.exec(text)) !== null) starts.push({ id: bm[1], at: bm.index });
      for (let i = 0; i < starts.length; i++) {
        const end = i + 1 < starts.length ? starts[i + 1].at : text.length;
        blocks.push({ id: starts[i].id, body: text.slice(starts[i].at, end) });
      }

      let executed = 0;
      let staticOnly = 0;
      const runResults = [];
      const seen = new Set();
      for (const block of blocks) {
        const spans = [...block.body.matchAll(/`([^`\n]+)`/g)];
        for (const mt of spans) {
          const cmd = mt[1].trim();
          if (!COMMAND_RE.test(cmd)) continue;
          if (seen.has(cmd)) continue;
          seen.add(cmd);
          // 只执行「When ... `命令`」里的命令；括号里的补充说明/恢复命令只做静态核对
          const before = block.body.slice(Math.max(0, mt.index - 40), mt.index);
          if (!/\bWhen\b[^\n]{0,30}$/i.test(before)) continue;
          const toks = tokenize(cmd);
          if (!toks[1] || toks[1].startsWith('-')) {
            staticOnly += 1;
            runResults.push({ cmd, skipped: '不是完整命令（缺入口脚本）' });
            continue;
          }
          const after = block.body.slice(mt.index + mt[0].length, mt.index + mt[0].length + 300);
          const explicit = /退出码\s*\*{0,2}(\d+)/.exec(after);
          const allowsFailure = /失败|FAIL/.test(block.body) && !explicit;
          const skipReason =
            hasShellMeta(cmd) ? '含管道/重定向/多命令'
              : /(^|\s)--write(\s|$)/.test(cmd) ? '会改写 data/manifest.sha256（破坏性）'
                : /\b(out|reports)\//.test(cmd) ? '依赖 out/ 命例数据（不入库）'
                  : allowsFailure ? '场景允许部分失败，退出码语义不唯一'
                    : null;
          if (skipReason) {
            staticOnly += 1;
            runResults.push({ cmd, skipped: skipReason });
            continue;
          }
          const expected = explicit ? Number(explicit[1]) : 0;
          const res = runCommand(cmd, opt.root);
          executed += 1;
          if (res.error) {
            fileErrors.push(`命令执行失败（${res.error.message}）：${cmd}`);
          } else if (res.status !== expected) {
            const tail = `${res.stdout || ''}\n${res.stderr || ''}`.trim().split('\n').slice(-6).join('\n');
            fileErrors.push(`命令退出码 ${res.status}，期望 ${expected}：${cmd}${tail ? `\n${tail}` : ''}`);
          }
          runResults.push({ cmd, expected, status: res.status });
        }
      }
      totalExecuted += executed;
      const staticTotal = Math.max(0, commands.length - executed);
      totalStatic += staticTotal;

      summary.push(`  ${fileErrors.length ? '✗' : '✓'} ${rel}：${uniqScenarios.length} 条场景 / ${commands.length} 条命令（执行 ${executed}、静态核对 ${staticTotal}）`);
      if (fileErrors.length) failures.push({ rel, errors: fileErrors });
    }
  }

  console.log(`规格目录：${dirs.map((d) => path.relative(opt.root, d.dir)).join('、')}`);
  for (const line of summary) console.log(line);
  console.log(`  合计：${totalScenario} 条场景 / ${totalCommands} 条命令（执行 ${totalExecuted}、静态核对 ${totalStatic}）`);

  if (failures.length) {
    console.log('\n规格一致性未过：');
    for (const f of failures) {
      console.log(`  ${f.rel}`);
      for (const e of f.errors) console.log(`    - ${e.replace(/\n/g, '\n      ')}`);
    }
    process.exit(1);
  }
  process.exit(0);
}

main();
