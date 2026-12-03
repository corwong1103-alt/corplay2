// 安装包端到端测试：构建 → 解压 → 安装 → CLI → MCP stdio → 一致性 → 卸载无残留。
// 全部在临时目录完成，不写用户目录；结束后删除临时目录。
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CASE = {
  api_version: 'wenzhen.paipan.v1', calendar: 'solar', birth_datetime: '2020-01-15T00:00:00',
  time_precision: 'second', sex: 'male', timezone_offset_minutes: 480, longitude: 120,
  true_solar_time: 'off', late_zi: 'off', jieqi_source: 'lunar-js', ref_year: 2026,
};
const tmp = mkdtempSync(path.join(tmpdir(), 'wzh-e2e-'));
try {
  // 1) 构建
  const built = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'tools/build-package.mjs'), '--out', path.join(tmp, 'pkg.tar.gz')], { encoding: 'utf8' }));
  assert.ok(built.packed_bytes > 100_000 && built.packed_bytes < 20_000_000, '包体积应在合理区间');
  assert.match(built.sha256, /^[0-9a-f]{64}$/);

  // 2) 解压
  execFileSync('tar', ['-xzf', path.join(tmp, 'pkg.tar.gz'), '-C', tmp]);
  const pkgDir = path.join(tmp, `corplay-${built.version}`);
  assert.ok(existsSync(path.join(pkgDir, 'SHA256SUMS')));

  // 3) 安装
  const prefix = path.join(tmp, 'prefix');
  const installed = JSON.parse(execFileSync(process.execPath, ['install.mjs', '--prefix', prefix], { cwd: pkgDir, encoding: 'utf8' }));
  assert.equal(installed.installed, true);
  assert.ok(installed.kb > 500 && installed.kb < 20_000, '安装占用应在合理区间');
  const launcher = path.join(prefix, 'bin', 'corplay');
  assert.ok(existsSync(launcher));

  // 4) CLI
  const cli = JSON.parse(execFileSync(launcher, ['paipan'], { input: JSON.stringify(CASE), encoding: 'utf8' }));
  assert.equal(cli.facts.pillars.map((p) => p.gz).join(' '), '己亥 丁丑 丁巳 庚子');

  // 5) MCP stdio（同一安装路径）
  const mcp = spawnSync(process.execPath, [path.join(prefix, `corplay-${built.version}`, 'gateway/mcp-stdio.mjs')], {
    input: [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } } }),
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'corplay_paipan', arguments: CASE } }),
      '',
    ].join('\n'),
    encoding: 'utf8',
    timeout: 30000,
  });
  const msgs = mcp.stdout.trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(msgs.length, 2);
  const viaMcp = msgs[1].result.structuredContent;

  // 6) CLI 与 MCP 必须字段级一致
  assert.deepEqual(viaMcp.facts, cli.facts, 'CLI 与 MCP 的 facts 必须完全相同');
  assert.equal(viaMcp.engine.fingerprint, cli.engine.fingerprint, '指纹必须一致');
  const repoFp = (await import(path.join(ROOT, 'gateway/version.mjs'))).fingerprint();
  assert.equal(cli.engine.fingerprint, repoFp, '安装包指纹必须等于仓库计算指纹');

  // 7) 卸载与残留
  execFileSync(process.execPath, [path.join(prefix, `corplay-${built.version}`, 'uninstall.mjs'), '--prefix', prefix], { encoding: 'utf8' });
  assert.equal(existsSync(path.join(prefix, `corplay-${built.version}`)), false, '版本目录应删除');
  assert.equal(existsSync(path.join(prefix, 'bin', 'corplay')), false, '启动器应删除');
  assert.equal(existsSync(path.join(prefix, 'installed.json')), false, '安装记录应删除');
  const leftover = existsSync(prefix) ? readdirSync(prefix) : [];
  assert.deepEqual(leftover, [], '前缀目录不应有残留');

  console.log(`package e2e: build ${built.packed_kb}KB → install ${installed.kb}KB → CLI+MCP consistent → uninstall clean PASS`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
