// 本地 stdio 回执的合成正/负例。只验证结构与一致性逻辑，不代表任何真实 Agent 已被启动。
import assert from 'node:assert/strict';
import { assessClients } from './client-verifier.mjs';

const expected = {
  case_id: 'synthetic-2020-male-001',
  engine_fingerprint: 'a'.repeat(64),
  fact_digest: 'b'.repeat(64),
  package_version: '2.0.0',
  package_sha256: 'd'.repeat(64),
  commit_sha: 'c'.repeat(40),
};
const URL_ = 'https://github.com/corwong1103-alt/bazi-offline/issues/6#issuecomment-1';
const make = () => ({
  tests: [
    {
      agent: 'fixture-a', stdio_session_id:'user-observed-session-a', agent_version: '1.0', client_type: 'mcp-stdio', os: 'macOS 15', runtime: 'node 22.0',
      status: 'ACTUAL_PASS', started_by_user: true, transport: 'stdio',
      install_path: '/Users/fixture/.local/share/corplay/corplay-2.0.0',
      mcp_command: 'node /Users/fixture/.local/share/corplay/corplay-2.0.0/gateway/mcp-stdio.mjs',
      discovered_tools: ['corplay_paipan', 'corplay_analyze', 'corplay_evidence', 'corplay_report'],
      tool_call_completed: true, case_id: expected.case_id, commit_sha: expected.commit_sha,
      engine_fingerprint: expected.engine_fingerprint, fact_digest: expected.fact_digest,
      package_version: expected.package_version, installed_package_sha256: expected.package_sha256,
      evidence_url: URL_, user_ack_url: URL_,
    },
    {
      agent: 'fixture-b', stdio_session_id:'user-observed-session-b', agent_version: '2.0', client_type: 'mcp-stdio', os: 'Linux', runtime: 'node 22.0',
      status: 'ACTUAL_PASS', started_by_user: true, transport: 'stdio',
      install_path: '/home/fixture/corplay/corplay-2.0.0',
      mcp_command: 'node /home/fixture/corplay/corplay-2.0.0/gateway/mcp-stdio.mjs',
      discovered_tools: ['corplay_paipan', 'corplay_analyze', 'corplay_evidence', 'corplay_report'],
      tool_call_completed: true, case_id: expected.case_id, commit_sha: expected.commit_sha,
      engine_fingerprint: expected.engine_fingerprint, fact_digest: expected.fact_digest,
      package_version: expected.package_version, installed_package_sha256: expected.package_sha256,
      evidence_url: URL_, user_ack_url: URL_,
    },
  ],
});

assert.equal(assessClients(make(), expected).pass, true, 'two distinct local stdio clients must pass');
assert.equal(assessClients(make(), expected).actual_clients, 2);
const shared = make();
shared.tests[1].install_path = shared.tests[0].install_path;
shared.tests[1].mcp_command = shared.tests[0].mcp_command;
assert.equal(assessClients(shared, expected).pass, true, 'distinct Agent stdio sessions may share one verified runtime');

const negatives = [
  ['shared subprocess', x=>{x.tests[1].stdio_session_id=x.tests[0].stdio_session_id;}],
  ['missing session evidence', x=>{delete x.tests[1].stdio_session_id;}],
  ['same Codex family aliases', x=>{x.tests[0].agent='Codex';x.tests[1].agent='Codex CLI';}],
  ['same Claude family aliases', x=>{x.tests[0].agent='Claude';x.tests[1].agent='Claude Code';}],
  ['same agent twice', (x) => { x.tests[1].agent = ' FIXTURE-A '; }],
  ['different fingerprint', (x) => { x.tests[1].engine_fingerprint = 'e'.repeat(64); }],
  ['different facts', (x) => { x.tests[1].fact_digest = 'f'.repeat(64); }],
  ['missing package hash', (x) => { delete x.tests[1].installed_package_sha256; }],
  ['old package version', (x) => { x.tests[1].package_version = '1.9.9'; }],
  ['missing user ack', (x) => { x.tests[1].user_ack_url = null; }],
  ['missing tool discovery', (x) => { x.tests[1].discovered_tools = []; }],
  ['fake evidence host', (x) => { x.tests[1].evidence_url = 'https://untrusted.invalid/x'; }],
  ['simulated status', (x) => { x.tests[1].status = 'SIMULATED_PASS'; }],
  ['user did not start it', (x) => { x.tests[1].started_by_user = false; }],
  ['wrong commit', (x) => { x.tests[1].commit_sha = '9'.repeat(40); }],
  ['mcp command outside install path', (x) => { x.tests[1].mcp_command = 'node /opt/other/mcp-stdio.mjs'; }],
  ['mcp record without stdio transport', (x) => { x.tests[1].transport = 'streamable-http'; }],
  ['one client is CLI-only', (x) => { Object.assign(x.tests[1], { client_type: 'cli', transport: 'cli', discovered_tools: [] }); }],
  ['path traversal in install_path', (x) => { x.tests[1].install_path = '/home/fixture/../../etc'; }],
];
for (const [name, mutate] of negatives) {
  const x = make();
  mutate(x);
  assert.equal(assessClients(x, expected).pass, false, name + ' must not pass');
}

// CLI 记录可以存在，但不能顶替第二个 MCP 客户端。
const cliExtra = make();
cliExtra.tests.push({ ...make().tests[0], agent: 'fixture-c', client_type: 'cli', transport: 'cli', discovered_tools: [] });
const r2 = assessClients(cliExtra, expected);
assert.equal(r2.pass, true, 'extra CLI records do not break two valid MCP clients');
assert.equal(r2.cli_only_records, 1);

console.log('client verifier (local stdio): positive + ' + negatives.length + ' negative fixtures PASS; no actual client claimed');
