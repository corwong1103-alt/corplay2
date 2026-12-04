#!/usr/bin/env node
// corplay CLI：与 MCP stdio 共用同一 service.callTool，不复制任何算法。
// 用法：
//   corplay paipan   [--in req.json] [--pretty]
//   corplay analyze  [--in req.json] [--pretty]
//   corplay report   [--in req.json] [--pretty]
//   corplay evidence [--in req.json | --term WORD | --topic TOPIC | --question TEXT | --body-id ID] [--pretty]
//   corplay --version
// 输入也可以直接走 stdin（管道）。成功输出 JSON 到 stdout；失败输出错误 JSON 并以 1 退出。
import { readFileSync } from 'node:fs';
import {exportReading, exportEvidencePack, verifyEvidencePack} from '../gateway/reading-export.mjs';
import { callTool, toolDefinitions, productCapabilities } from '../gateway/product.mjs';
import { verifyDivinationReferences } from '../gateway/divination-research.mjs';
import { errorEnvelope } from '../gateway/product-errors.mjs';
import { fingerprint } from '../gateway/version.mjs';
import { PRODUCT_VERSION, ENGINE_VERSION, CLI_ADAPTER_VERSION, MCP_ADAPTER_VERSION } from '../gateway/product.mjs';

const TOOLS = new Map(toolDefinitions().map(({name}) => [name.slice('corplay_'.length), name]));
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };

if (argv.includes('--version') || argv.length === 0) {
  process.stdout.write(JSON.stringify({ name: 'corplay', product_version: PRODUCT_VERSION, engine_version: ENGINE_VERSION, cli_adapter_version: CLI_ADAPTER_VERSION, mcp_adapter_version: MCP_ADAPTER_VERSION, engine_fingerprint: fingerprint(), tools: [...TOOLS.keys()] }) + '\n');
  process.exit(argv.length === 0 ? 2 : 0);
}

if (argv.length===1 && argv[0]==='--capabilities') {
  process.stdout.write(JSON.stringify(productCapabilities(),null,2)+'\n');
  process.exit(0);
}

const cmd = argv[0];
if (cmd === 'serve') {
  try {
    const valid = argv.length === 1 || (argv.length === 3 && argv[1] === '--port' && /^\d{1,5}$/.test(argv[2]));
    if (!valid) throw new Error('用法: corplay serve [--port 0-65535]');
    const {startWeb} = await import('../web/server.mjs');
    const {url} = await startWeb(argv.length === 1 ? 0 : Number(argv[2]));
    process.stdout.write(url+'\n');
  } catch (error) {
    process.stderr.write(error.message+'\n');
    process.exitCode = 1;
  }
} else if (cmd === 'knowledge-index') {
  try {
    const hasSegments = argv.length===5 && argv[3]==='--segments';
    if (argv[1]!=='--out' || (argv.length!==3 && !hasSegments)) throw new Error('用法: corplay knowledge-index --out /绝对路径/index.sqlite [--segments FILE.jsonl]');
    const {buildKnowledgeIndex} = await import('../knowledge/search.mjs');
    const segments = hasSegments
      ? readFileSync(argv[4],'utf8').split('\n').filter(line=>line.trim()).map(line=>JSON.parse(line))
      : [];
    process.stdout.write(JSON.stringify(buildKnowledgeIndex(argv[2],{segments}))+'\n');
  } catch (error) {
    process.stderr.write(error.message+'\n');
    process.exitCode = 1;
  }
} else {
  runTool();
}

function runTool() {
  if (!TOOLS.has(cmd) && cmd!=='verify-evidence') {
    process.stderr.write('用法: corplay <' + [...TOOLS.keys()].join('|') + '> [--in file] [--pretty] 或 corplay serve [--port PORT]\n');
    process.exit(2);
  }

  let input = '';
  const file = opt('in');
  try {
    const evidenceFlags = {term:'term',topic:'topic',question:'question','body-id':'body_id'};
    const supplied = Object.keys(evidenceFlags).filter(flag=>cmd==='evidence' && argv.includes('--'+flag));
    if (supplied.length) {
      const [flag] = supplied;
      if (supplied.length!==1 || argv.includes('--in') || !opt(flag) ||
          argv.filter(arg=>arg==='--'+flag).length!==1) {
        process.stdout.write(JSON.stringify(errorEnvelope({code:'E_SCHEMA'}))+'\n');
        process.exit(1);
      }
      input = JSON.stringify({[evidenceFlags[flag]]:opt(flag)});
    } else {
      input = file ? readFileSync(file, 'utf8') : readFileSync(0, 'utf8');
    }
  } catch (e) {
    process.stdout.write(JSON.stringify(errorEnvelope({ code: 'E_INPUT_READ' })) + '\n');
    process.exit(1);
  }
  if (!input.trim()) {
    process.stdout.write(JSON.stringify(errorEnvelope({ code: 'E_EMPTY_INPUT' })) + '\n');
    process.exit(1);
  }

  let args;
  try { args = JSON.parse(input); }
  catch {
    process.stdout.write(JSON.stringify(errorEnvelope({ code: 'E_INVALID_JSON' })) + '\n');
    process.exit(1);
  }

  try {
    const full=cmd==='report'&&(argv.includes('--full')||argv.includes('--markdown'));
    if (cmd==='verify-evidence') {
      const verification = args?.kind==='divination_references'
        ? verifyDivinationReferences(callTool('corplay_divination',args.request),args.receipt)
        : verifyEvidencePack(args);
      process.stdout.write(JSON.stringify(verification)+'\n');
      process.exitCode = verification.valid ? 0 : 1;
      return;
    }
    const evidence = cmd==='report' && argv.includes('--evidence-pack');
    if (evidence && full) throw Object.assign(new Error('Conflicting output options'),{code:'E_SCHEMA'});
    const value = evidence ? exportEvidencePack(args) : full ? exportReading(args) : callTool(TOOLS.get(cmd), args);
    if(full&&argv.includes('--markdown')){process.stdout.write(value.markdown+'\n');process.exit(0);}
    process.stdout.write(JSON.stringify(value, null, argv.includes('--pretty') ? 2 : 0) + '\n');
  } catch (e) {
    process.stdout.write(JSON.stringify(errorEnvelope(e)) + '\n');
    process.exit(1);
  }
}
