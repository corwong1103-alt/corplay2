#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, statfsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const nodeVersion = 'v22.23.5';
const minimumFreeBytes = 128 * 1024 * 1024;
const [option, prefix, ...extra] = process.argv.slice(2);
const help = 'Usage: node tools/install-local.mjs --prefix ABSOLUTE_NEW_DIRECTORY [--ziwei|--ziwei-offline]';

function prepareZiwei(stage, source, offline) {
  const installRoot = path.join(stage,'ziwei-dependencies');
  mkdirSync(installRoot);
  for (const name of ['package.json','package-lock.json']) {
    copyFileSync(path.join(source,'systems','ziwei',name),path.join(installRoot,name));
  }
  const bin = path.dirname(process.execPath);
  const npm = path.resolve(bin,process.platform==='win32' ? 'node_modules/npm/bin/npm-cli.js' : '../lib/node_modules/npm/bin/npm-cli.js');
  execFileSync(process.execPath,[npm,'ci','--ignore-scripts','--no-audit','--no-fund',...(offline?['--offline']:[])],
    {cwd:installRoot,stdio:['ignore','ignore','inherit']});
  return path.join(installRoot,'node_modules');
}

function run(script, args = []) {
  return JSON.parse(execFileSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8' }));
}

function requireFreeSpace(directory) {
  const { bsize, bavail } = statfsSync(directory);
  if (bsize * bavail < minimumFreeBytes) throw new Error('At least 128 MiB free space is required.');
}

function install() {
  if (option !== '--prefix' || !prefix || !path.isAbsolute(prefix) || extra.length>1 ||
      extra.some(flag=>!['--ziwei','--ziwei-offline'].includes(flag))) throw new Error(help);
  if (process.version !== nodeVersion) throw new Error('Use checksum-verified Node ' + nodeVersion);
  if (existsSync(prefix)) throw new Error('Choose a new prefix for this source revision.');
  requireFreeSpace(path.dirname(prefix));
  requireFreeSpace(tmpdir());

  const stage = mkdtempSync(path.join(tmpdir(), 'corplay-local-install-'));
  try {
    const archive = path.join(stage, 'corplay.tar.gz');
    const built = run('tools/build-package.mjs', ['--out', archive]);
    const extracted = run('tools/extract-package.mjs', [
      archive, '--sha256', built.sha256, '--out', path.join(stage, 'unpacked'),
    ]);
    const dependencies = extra.length ? prepareZiwei(stage,extracted.root,extra[0]==='--ziwei-offline') : null;
    mkdirSync(prefix, { mode: 0o700 });
    const installed = run(path.join(extracted.root, 'install.mjs'), [
      '--prefix', prefix, '--package-sha256', built.sha256,
    ]);
    if (dependencies) {
      const target = path.join(installed.target,'systems','ziwei','node_modules');
      try { cpSync(dependencies,target,{recursive:true,force:false,errorOnExist:true,verbatimSymlinks:true}); }
      catch (error) {
        throw new Error('核心已安装；紫微依赖复制未完成，可用诊断检查前缀。'+error.message);
      }
    }
    const version = run(path.join(installed.target, 'bin', 'corplay.mjs'), ['--version']);
    if (dependencies && !version.tools.includes('ziwei')) {
      throw new Error('核心已安装；紫微依赖没有通过运行时发现。');
    }
    console.log(JSON.stringify({ ...installed, verified_runtime: version }, null, 2));
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

try {
  install();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
