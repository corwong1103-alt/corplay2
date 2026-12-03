// 安装/卸载安全负例：失败不破坏旧版本、不覆盖外来启动器、用户新增文件受保护、升级可共存。
// 全部在临时目录执行，不触碰用户环境。
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readdirSync, writeFileSync, readFileSync, cpSync, mkdirSync, appendFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const tmp = mkdtempSync(path.join(tmpdir(), 'wzh-safe-'));
const run = (cmd, args, cwd) => spawnSync(process.execPath, [cmd, ...args], { cwd, encoding: 'utf8' });
const build = (out) => JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'tools/build-package.mjs'), '--out', out], { encoding: 'utf8' }));

function regenSums(dir) {
  const files = [];
  (function walk(d, rel) {
    for (const f of readdirSync(d)) {
      const p = path.join(d, f), r = rel ? rel + '/' + f : f;
      if (f === 'SHA256SUMS') continue;
      const st = statSync(p).isDirectory();
      if (st) walk(p, r); else files.push(r);
    }
  })(dir, '');
  files.sort();
  writeFileSync(path.join(dir, 'SHA256SUMS'), files.map((f) => `${createHash('sha256').update(readFileSync(path.join(dir, f))).digest('hex')}  ${f}`).join('\n') + '\n');
}

try {
  const built = build(path.join(tmp, 'pkg.tar.gz'));
  const base = path.join(tmp, 'base');
  execFileSync(process.execPath, [path.join(ROOT,'tools/extract-package.mjs'),path.join(tmp,'pkg.tar.gz'),'--sha256',built.sha256,'--out',base], {encoding:'utf8'});
  const pkg = path.join(base, `corplay-${built.version}`);

  // 1) 路径含空格也能安装并启动
  const prefix1 = path.join(tmp, 'pre fix dir');
  const r1 = run('install.mjs', ['--prefix', prefix1], pkg);
  assert.equal(r1.status, 0, r1.stderr);
  const v1 = spawnSync(process.execPath, [path.join(prefix1, `corplay-${built.version}`, 'bin/corplay.mjs'),'--version'], { encoding: 'utf8' });
  assert.equal(v1.status, 0, '空格路径启动器应可用');
  assert.equal(JSON.parse(v1.stdout).product_version, built.version);

  // 2) 同版本 --force 重装：旧目录备份保留，新安装可用
  const r2 = run('install.mjs', ['--prefix', prefix1, '--force'], pkg);
  assert.equal(r2.status, 0, r2.stderr);
  const backups = readdirSync(prefix1).filter((f) => /^corplay-.*\.backup-/.test(f));
  assert.equal(backups.length, 1, '重装应保留一份备份');

  // 3) 外来启动器不得被覆盖
  const prefix2 = path.join(tmp, 'foreign-prefix');
  mkdirSync(path.join(prefix2, 'bin'), { recursive: true });
  const foreign = path.join(prefix2, 'bin', process.platform==='win32'?'corplay.cmd':'corplay');
  writeFileSync(foreign, '#!/bin/sh\necho other-tool\n');
  const r3 = run('install.mjs', ['--prefix', prefix2], pkg);
  assert.equal(r3.status, 1, '外来启动器应拒绝安装');
  assert.match(readFileSync(foreign, 'utf8'), /other-tool/, '外来启动器内容必须原样保留');
  assert.equal(existsSync(path.join(prefix2, `corplay-${built.version}`)), false, '拒绝时不得留下安装目录');

  // 4) 校验失败：不得产生目标目录
  const broken = path.join(tmp, 'broken');
  cpSync(pkg, broken, { recursive: true });
  appendFileSync(path.join(broken, 'data/rules/09-朱鹊桥-解释判据.json'), '\n');
  const prefix3 = path.join(tmp, 'broken-prefix');
  const r4 = run('install.mjs', ['--prefix', prefix3], broken);
  assert.equal(r4.status, 1, '文件校验失败应拒绝安装');
  assert.equal(existsSync(path.join(prefix3, `corplay-${built.version}`)), false);

  // 5) 用户新增文件：卸载必须拒绝并保留
  const prefix4 = path.join(tmp, 'user-file-prefix');
  const r5 = run('install.mjs', ['--prefix', prefix4], pkg);
  assert.equal(r5.status, 0, r5.stderr);
  const target4 = path.join(prefix4, `corplay-${built.version}`);
  writeFileSync(path.join(target4, 'notes.txt'), 'user data\n');
  const r6 = run('uninstall.mjs', ['--prefix', prefix4], target4);
  assert.equal(r6.status, 2, '存在用户文件时应拒绝卸载');
  assert.equal(existsSync(path.join(target4, 'notes.txt')), true, '用户文件必须保留');
  assert.equal(existsSync(path.join(prefix4, 'bin', process.platform==='win32'?'corplay.cmd':'corplay')), true, '拒绝时启动器也应保留');

  // 6) 移除用户文件后可正常卸载，且无残留
  rmSync(path.join(target4, 'notes.txt'));
  const r7 = run('uninstall.mjs', ['--prefix', prefix4], target4);
  assert.equal(r7.status, 0, r7.stderr);
  assert.equal(existsSync(target4), false);
  assert.equal(existsSync(path.join(prefix4, 'bin', process.platform==='win32'?'corplay.cmd':'corplay')), false);
  assert.deepEqual(existsSync(prefix4) ? readdirSync(prefix4) : [], [], '前缀不应有残留');

  const keepPrefix = path.join(tmp,'retain-extras-prefix');
  assert.equal(run('install.mjs',['--prefix',keepPrefix],pkg).status,0);
  const keepTarget = path.join(keepPrefix,`corplay-${built.version}`);
  writeFileSync(path.join(keepTarget,'user-settings.txt'),'preserved');
  appendFileSync(path.join(keepTarget,'README.md'),'\nLocal notes\n');
  const kept = run('uninstall.mjs',['--prefix',keepPrefix,'--preserve-extras'],keepTarget);
  assert.equal(kept.status,0,kept.stderr);
  assert.equal(JSON.parse(kept.stdout).retained_files,2);
  assert.equal(readFileSync(path.join(keepTarget,'user-settings.txt'),'utf8'),'preserved');
  assert.match(readFileSync(path.join(keepTarget,'README.md'),'utf8'),/Local notes/);
  assert.equal(existsSync(path.join(keepTarget,'bin/corplay.mjs')),false);

  // 7) 升级：旧版本目录保留，启动器指向新版本
  const up = path.join(tmp, 'up');
  cpSync(pkg, up, { recursive: true });
  const pj = JSON.parse(readFileSync(path.join(up, 'package.json'), 'utf8'));
  pj.version = '3.0.1';
  writeFileSync(path.join(up, 'package.json'), JSON.stringify(pj, null, 2) + '\n');
  regenSums(up);
  const prefix5 = path.join(tmp, 'upgrade-prefix');
  assert.equal(run('install.mjs', ['--prefix', prefix5], pkg).status, 0);
  const r8 = run('install.mjs', ['--prefix', prefix5], up);
  assert.equal(r8.status, 0, r8.stderr);
  assert.equal(existsSync(path.join(prefix5, 'corplay-3.0.0')), true, '旧版本目录应保留');
  assert.equal(existsSync(path.join(prefix5, 'corplay-3.0.1')), true, '新版本目录应存在');
  assert.match(readFileSync(path.join(prefix5, 'bin', process.platform==='win32'?'corplay.cmd':'corplay'), 'utf8'), /corplay-3\.0\.1/, '启动器应指向新版本');

  // 8) Real I/O failure after launcher update must preserve old launcher/version/record.
  const prefix6=path.join(tmp,'rollback-prefix');
  assert.equal(run('install.mjs',['--prefix',prefix6],pkg).status,0);
  const launcher6=path.join(prefix6,'bin',process.platform==='win32'?'corplay.cmd':'corplay');
  const beforeLauncher=readFileSync(launcher6,'utf8'),beforeRecord=readFileSync(path.join(prefix6,'installed.json'),'utf8');
  const preload=path.join(tmp,'fail-installed-record.mjs');
  writeFileSync(preload,`import fs from 'node:fs';import path from 'node:path';import {syncBuiltinESMExports} from 'node:module';
const w=fs.writeFileSync,r=fs.renameSync;
fs.writeFileSync=(p,...a)=>{if(path.basename(String(p))==='installed.json')throw new Error('injected installed-record failure');return w(p,...a);};
fs.renameSync=(s,d,...a)=>{if(path.basename(String(d))==='installed.json')throw new Error('injected installed-record failure');return r(s,d,...a);};
syncBuiltinESMExports();`);
  const failed=spawnSync(process.execPath,['--import',pathToFileURL(preload).href,path.join(up,'install.mjs'),'--prefix',prefix6],{encoding:'utf8'});
  assert.equal(failed.status,1,'injected metadata failure must fail');
  assert.equal(readFileSync(launcher6,'utf8'),beforeLauncher,'failed upgrade must restore old launcher');
  assert.equal(readFileSync(path.join(prefix6,'installed.json'),'utf8'),beforeRecord,'old install record must survive');
  assert.ok(existsSync(path.join(prefix6,'corplay-3.0.0')));
  assert.equal(existsSync(path.join(prefix6,'corplay-3.0.1')),false,'failed candidate directory must be removed');
  // 9) Explicit rollback selects retained original runtime; newer directory remains.
  assert.equal(run('install.mjs',['--prefix',prefix5,'--force'],pkg).status,0);
  assert.ok(readFileSync(path.join(prefix5,'bin',process.platform==='win32'?'corplay.cmd':'corplay'),'utf8').includes('corplay-3.0.0'),'explicit rollback selects the original version');
  assert.ok(existsSync(path.join(prefix5,'corplay-3.0.1')));
  console.log('package safety: spaces/reinstall/foreign-launcher/checksum-fail/user-file-conflict/upgrade/injected-failure-rollback/explicit-rollback PASS');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
