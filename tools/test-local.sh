#!/usr/bin/env bash
# Local macOS/Linux engineering checks. Run from a clean committed checkout.
set -euo pipefail
cd "$(dirname "$0")/.."
expected_node=v22.23.5
if [ "$(node --version)" != "$expected_node" ]; then
  printf 'Package reproduction requires Node %s on PATH.\n' "$expected_node" >&2
  exit 2
fi

printf 'Local checks on %s %s with Node %s\n' "$(uname -s)" "$(uname -m)" "$expected_node"
git rev-parse HEAD
bash tools/ci.sh
node tools/accept.js
node gateway/paipan.test.mjs
node gateway/mcp-stdio.test.mjs
node gateway/boundary-reference.test.mjs
node gateway/qiyun-minute-boundary.test.mjs
node gateway/public-reference.test.mjs
node gateway/rule-decisions.test.mjs
node gateway/reading-knowledge.test.mjs
node gateway/reading-reasoning.test.mjs
node gateway/reading-retrieval.test.mjs
node gateway/divination-chain.test.mjs
node gateway/reading-pattern.test.mjs
node gateway/compare-domains.test.mjs
node tools/knowledge-audit.test.mjs
node tools/duplicate-adjudication.test.mjs
node tools/same-source-dossier.test.mjs
node --test knowledge/rules.test.mjs knowledge/search.test.mjs knowledge/intake.test.mjs systems/yijing/cast.test.mjs systems/qimen/cast.test.mjs systems/liuren/cast.test.mjs
node gateway/schools.test.mjs
node --test gateway/worker-pool.test.mjs gateway/server.test.mjs gateway/oauth.test.mjs gateway/metrics.test.mjs gateway/protocol-negative.test.mjs web/server.test.mjs gateway/evidence-pack.test.mjs
node tools/run-public-multisystem.mjs > /dev/null
printf 'Public synthetic CLI and MCP multisystem workflow PASS.\n'
(cd systems/ziwei && npm test)
printf 'Completed local checks. See suite output for skips and coverage.\n'
