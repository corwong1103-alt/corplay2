// 本地安装模式的两客户端验收器。
// 只校验回执结构与「与当前发布内容一致」，不启动 Agent、不读凭据、不访问网络。
// 真实客户端身份与用户回执仍由人（ChatGPT 审查）核对链接后确认。
const MCP_TOOLS = ['corplay_paipan', 'corplay_analyze', 'corplay_evidence', 'corplay_report'];
const hex64 = (x) => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
const hex40 = (x) => typeof x === 'string' && /^[a-f0-9]{40}$/.test(x);
const text = (x) => typeof x === 'string' && x.trim().length > 0;
const proof = (x) => typeof x === 'string' && /^https:\/\/github\.com\/corwong1103-alt\/bazi-offline\/(?:issues|pull|actions)\//.test(x);
const absPath = (x) => typeof x === 'string' && (x.startsWith('/') || /^[A-Za-z]:[\\/]/.test(x)) && !x.includes('..');

/**
 * @param {{tests?: object[]}} clients 回执文件
 * @param {{case_id:string,engine_fingerprint:string,fact_digest:string,package_version:string,package_sha256:string,commit_sha:string}} expected 当前发布内容
 */
export function assessClients(clients, expected) {
  const rows = (clients?.tests || []).map((t) => {
    const failures = [];
    const check = (ok, reason) => { if (!ok) failures.push(reason); };
    const type = t?.client_type;
    check(t?.status === 'ACTUAL_PASS', 'not an actual successful Agent record');
    check(text(t?.agent), 'missing client identity');
    check(text(t?.agent_version), 'missing client version');
    check(type === 'mcp-stdio' || type === 'cli', 'client_type must be mcp-stdio or cli');
    check(text(t?.os), 'missing operating system');
    check(text(t?.runtime), 'missing runtime (e.g. node version)');
    check(t?.started_by_user === true, 'user-controlled startup acknowledgement missing');
    check(t?.case_id === expected.case_id, 'different or missing synthetic case');
    check(t?.engine_fingerprint === expected.engine_fingerprint, 'not the current engine fingerprint');
    check(t?.fact_digest === expected.fact_digest, 'facts differ from the current frozen synthetic case');
    check(t?.package_version === expected.package_version, 'package version does not match the current release candidate');
    check(hex64(t?.installed_package_sha256) && t.installed_package_sha256 === expected.package_sha256, 'installed package SHA256 missing or different');
    check(t?.commit_sha === expected.commit_sha, 'source commit is not the current pinned commit');
    check(absPath(t?.install_path), 'install_path must be an absolute path without traversal');
    check(/mcp-stdio\.mjs/.test(String(t?.mcp_command || '')) && String(t?.mcp_command || '').includes(String(t?.install_path || '\u0000')),
      'mcp_command must point at mcp-stdio.mjs inside install_path');
    if (type === 'cli') {
      check(t?.transport === 'cli', 'CLI record must declare transport=cli');
      check(t?.tool_call_completed === true, 'CLI tool call completion missing');
    } else if (type === 'mcp-stdio') {
      check(t?.transport === 'stdio', 'MCP record must declare transport=stdio');
      check(text(t?.stdio_session_id), 'independent user-started stdio session evidence missing');
      check(Array.isArray(t?.discovered_tools) && MCP_TOOLS.every((n) => t.discovered_tools.includes(n)), 'four-tool discovery incomplete');
      check(t?.tool_call_completed === true, 'tool call completion missing');
    }
    check(proof(t?.evidence_url) && proof(t?.user_ack_url), 'GitHub evidence and user acknowledgement links required');
    return { agent: String(t?.agent || '').trim(), status: t?.status, client_type: type, install_path: t?.install_path, stdio_session_id:t?.stdio_session_id, pass: failures.length === 0, failures };
  });

  const passing = rows.filter((r) => r.pass);
  const mcp = passing.filter((r) => r.client_type === 'mcp-stdio');
  const identity = (agent) => {
    const key=agent.toLowerCase().replace(/[\s_-]+/g,'');
    if(['codex','codexcli','openaicodex','chatgptcodex'].includes(key))return 'codex';
    if(['claude','claudecode','anthropicclaudecode'].includes(key))return 'claude-code';
    return key;
  };
  const identities = new Set(mcp.map((r) => identity(r.agent)));
  const sessions = new Set(mcp.map(r=>r.stdio_session_id));
  // CLI-only 记录允许存在于文件里，但不计入 MCP 客户端数量。
  const pass = identities.size >= 2 && sessions.size >= 2;
  return {
    pass,
    actual_clients: identities.size,
    mcp_clients: mcp.length,
    cli_only_records: passing.filter((r) => r.client_type === 'cli').length,
    rows,
    reason: pass
      ? 'Two distinct user-started local MCP stdio clients match the current package/fingerprint/facts; reviewer must inspect the linked evidence.'
      : 'Two distinct, user-started local MCP stdio clients with independent stdio sessions (a shared verified installation is allowed), matching the current package hash, engine fingerprint and frozen facts, are required. CLI-only or SDK fixtures do not count as MCP clients.',
    human_review_required: true,
  };
}
