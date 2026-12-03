#!/usr/bin/env node
// tools/check-commits.js —— 约定式提交（Conventional Commits）检查
//
// 用法：
//   node tools/check-commits.js                      自动范围：最新 v tag..HEAD；无 tag 则 HEAD 全历史
//   node tools/check-commits.js --range v1.0.0..HEAD 指定范围
//   node tools/check-commits.js --all                所有 refs 的历史
//   node tools/check-commits.js --message "feat: ..."        检查单条（手工/测试用）
//   node tools/check-commits.js --message-file <文件>        检查单条（commit-msg 钩子用）
//   node tools/check-commits.js --max-subject 72 --repo .
//
// 退出码：0 = 通过；1 = 有不合规提交；2 = 用法 / 环境错误
//
// 规则：
//   type ∈ feat|fix|docs|refactor|perf|test|build|ci|chore|style|revert
//   1. 首行必须是 `type(scope): subject`；scope 可省；破坏性变更加 `!`：`feat!: ...` / `feat(api)!: ...`
//   2. 首行（type+scope+subject 全算）不超过 --max-subject（默认 72）个字符
//   3. subject 非空、不以 `。` / `.` 结尾、不是 update / fix / wip / 改一下 这类空话
//   4. Merge 提交不检查（git 自动生成）
//
// 为什么值得装：提交信息是三个月后唯一的线索（docs/SOP.md §6.2）。

import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const TYPES = ['feat', 'fix', 'docs', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'style', 'revert'];
const HEADER_RE = /^(feat|fix|docs|refactor|perf|test|build|ci|chore|style|revert)(\([a-z0-9][a-z0-9._/-]*\))?(!)?: (.+)$/;
const VAGUE = new Set(['update', 'updates', 'fix', 'fixes', 'wip', '修改', '更新', '提交', '变更', '改一下', '临时提交', 'tmp']);

function usage(msg) {
  if (msg) console.error(`check-commits: ${msg}`);
  console.error('用法：node tools/check-commits.js [--range A..B | --all | --message S | --message-file F] [--max-subject 72] [--repo DIR]');
  process.exit(2);
}

function parseArgs(argv) {
  const opt = { repo: '.', range: null, all: false, message: null, messageFile: null, maxSubject: 72 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) usage(`${a} 需要一个参数`);
      return argv[++i];
    };
    if (a === '--repo') opt.repo = next();
    else if (a === '--range') opt.range = next();
    else if (a === '--all') opt.all = true;
    else if (a === '--message') opt.message = next();
    else if (a === '--message-file') opt.messageFile = next();
    else if (a === '--max-subject') opt.maxSubject = Number(next());
    else if (a === '-h' || a === '--help') usage();
    else if (a.startsWith('-')) usage(`未知参数 ${a}`);
    else usage(`多余参数 ${a}`);
  }
  if (!Number.isInteger(opt.maxSubject) || opt.maxSubject <= 0) usage('--max-subject 必须是正整数');
  const picked = [opt.range != null, opt.all, opt.message != null, opt.messageFile != null].filter(Boolean).length;
  if (picked > 1) usage('--range / --all / --message / --message-file 只能选一个');
  return opt;
}

function git(opt, args) {
  return execFileSync('git', ['-C', opt.repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// 读 commit-msg 钩子给的临时文件：去掉 git 的 `#` 注释行与尾部空行
function readMessageFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    usage(`读不到消息文件 ${file}: ${e.message}`);
  }
  const lines = text.split(/\r?\n/).filter((l) => !l.startsWith('#'));
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  return lines.join('\n');
}

function checkSubject(subject, maxSubject = 72) {
  const errors = [];
  const header = subject.trim();
  if (/^Merge /.test(header)) return null; // git 自动生成，不检查
  const m = HEADER_RE.exec(header);
  if (!m) {
    const typeHint = header.includes(':') ? '' : `；缺少 "type: " 前缀`;
    errors.push(`不符合 type(scope): subject 格式${typeHint}（type ∈ ${TYPES.join('|')}）`);
    return errors;
  }
  const body = m[4].trim();
  if (!body) errors.push('subject 不能为空');
  if (/[。.]$/.test(body)) errors.push('subject 结尾不要加句号（。 或 .）');
  if (VAGUE.has(body.toLowerCase())) errors.push(`subject「${body}」是空话，请写清改了什么`);
  const len = [...header].length;
  if (len > maxSubject) errors.push(`首行 ${len} 个字符，超过 ${maxSubject}（把细节移到 body）`);
  return errors;
}

function fail(header, errors) {
  const short = header.length > 60 ? `${[...header].slice(0, 59).join('')}…` : header;
  console.log(`  ✗ ${short}`);
  for (const e of errors) console.log(`      - ${e}`);
}

function main() {
  const opt = parseArgs(process.argv.slice(2));

  // 单条模式（commit-msg 钩子）
  if (opt.message != null || opt.messageFile != null) {
    const text = opt.message != null ? opt.message : readMessageFile(opt.messageFile);
    const lines = text.split(/\r?\n/);
    const first = lines.find((l) => l.trim() !== '');
    if (!first) {
      console.log('  ✗ 提交信息为空');
      process.exit(1);
    }
    const errors = checkSubject(first, opt.maxSubject);
    if (errors && errors.length) {
      console.log('提交信息不符合约定式提交：');
      fail(first, errors);
      console.log('\n格式：type(scope): subject    例：fix(cli): --sex 缺失时报错而不是默认男命');
      console.log(`type 取值：${TYPES.join(' | ')}`);
      console.log('规范见 docs/git-workflow.md');
      process.exit(1);
    }
    console.log(`  ✓ 提交信息符合约定式提交：${first.trim()}`);
    process.exit(0);
  }

  // 范围模式
  let revArgs;
  let label;
  if (opt.range) {
    revArgs = [opt.range];
    label = opt.range;
  } else if (opt.all) {
    revArgs = ['--all'];
    label = '全部 refs 的历史';
  } else {
    let tag = null;
    try {
      tag = git(opt, ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*']).trim();
    } catch {
      tag = null;
    }
    if (tag) {
      revArgs = [`${tag}..HEAD`];
      label = `${tag}..HEAD`;
    } else {
      revArgs = ['HEAD'];
      label = 'HEAD 全历史（尚无发布 tag）';
    }
  }

  let raw;
  try {
    raw = git(opt, ['log', '--no-merges', '--format=%H%x00%s', ...revArgs]);
  } catch (e) {
    console.error(`check-commits: git log ${label} 失败：${String(e.stderr || e.message).trim()}`);
    process.exit(2);
  }
  const rows = raw.split('\n').filter(Boolean).map((line) => {
    const idx = line.indexOf('\0');
    return { hash: line.slice(0, idx), subject: line.slice(idx + 1) };
  });

  console.log(`检查范围：${label}（${rows.length} 条提交）`);
  const bad = [];
  for (const r of rows) {
    const errors = checkSubject(r.subject, opt.maxSubject);
    if (errors && errors.length) bad.push({ ...r, errors });
  }

  if (bad.length === 0) {
    console.log(`  ✓ ${rows.length} 条提交信息均符合约定式提交`);
    process.exit(0);
  }

  for (const b of bad) {
    console.log(`  ✗ ${b.hash.slice(0, 7)}  ${b.subject}`);
    for (const e of b.errors) console.log(`      - ${e}`);
  }
  console.log(`\n  ${bad.length}/${rows.length} 条不合规；规范见 docs/git-workflow.md`);
  process.exit(1);
}

main();
