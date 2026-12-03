// Real installed runtime on each CI OS; this is a protocol fixture, never a real Agent receipt.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,existsSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(import.meta.dirname,'..'), tmp=mkdtempSync(path.join(tmpdir(),'wzh-portable-'));
const chartInput={api_version:'wenzhen.paipan.v1',calendar:'solar',birth_datetime:'2020-01-15T00:00:00',time_precision:'second',sex:'male',timezone_offset_minutes:480,longitude:120,true_solar_time:'off',late_zi:'off',jieqi_source:'lunar-js',ref_year:2026};
try {
 const archive=process.argv[2]?path.resolve(process.argv[2]):path.join(tmp,'candidate.tar.gz');
 if(!process.argv[2])execFileSync(process.execPath,[path.join(root,'tools/build-package.mjs'),'--out',archive],{encoding:'utf8'});
 const bytes=readFileSync(archive), digest=createHash('sha256').update(bytes).digest('hex');
 const extracted=JSON.parse(execFileSync(process.execPath,[path.join(root,'tools/extract-package.mjs'),archive,'--sha256',digest,'--out',path.join(tmp,'unpacked')],{encoding:'utf8'}));
 const pkg=extracted.root,prefix=path.join(tmp,'shared prefix');
 const installed=JSON.parse(execFileSync(process.execPath,[path.join(pkg,'install.mjs'),'--prefix',prefix,'--package-sha256',digest],{encoding:'utf8'}));
 const target=installed.target;
 const cli=JSON.parse(execFileSync(process.execPath,[path.join(target,'bin/corplay.mjs'),'paipan'],{input:JSON.stringify(chartInput),encoding:'utf8'}));
 assert.equal(cli.facts.pillars.map(p=>p.gz).join(' '),'己亥 丁丑 丁巳 庚子');
 const cliResults={paipan:cli};
 for(const cmd of ['analyze','report','evidence']){
  const args=cmd==='evidence'?{rule_ids:['BZ-RULE-000013']}:chartInput;
  cliResults[cmd]=JSON.parse(execFileSync(process.execPath,[path.join(target,'bin/corplay.mjs'),cmd],{input:JSON.stringify(args),encoding:'utf8'}));
 }
 assert.equal(cliResults.analyze.identity.facts_sha256,createHash('sha256').update(JSON.stringify(cli.facts)).digest('hex'));
 assert.equal(cliResults.report.identity.facts_sha256,createHash('sha256').update(JSON.stringify(cli.facts)).digest('hex'));
 assert.equal(cliResults.evidence.evidence[0].rule_id,'BZ-RULE-000013');
 assert.ok(cliResults.report.summary.includes('己亥、丁丑、丁巳、庚子'));
 const cliBad=spawnSync(process.execPath,[path.join(target,'bin/corplay.mjs'),'evidence'],{input:'{"rule_ids":["../../etc/passwd"]}',encoding:'utf8'});
 assert.equal(cliBad.status,1,'unapproved/path-traversal evidence request must fail');
 const divinationCases=[
  [{system:'yijing',method:'hexagram_number',sequence:64},'YY-G64'],
  [{system:'qimen',method:'chaibu_rotating',cast_datetime:'2024-05-21T12:00:00',jieqi_source:'lunar-js'},'QM-JIUGONG-01'],
  [{system:'xiaoliuren',method:'yuxia_month_day_hour',lunar_month:3,lunar_day:5,hour_branch:'辰'},'YX-LI-01'],
 ];
 for(const [input,expectedQuote] of divinationCases){
  const cast=JSON.parse(execFileSync(process.execPath,[path.join(target,'bin/corplay.mjs'),'divination'],
    {input:JSON.stringify(input),encoding:'utf8'}));
  const classical=cast.report.sections.find(section=>section.id==='classical');
  assert.ok(classical.quotes.some(quote=>quote.quote_id===expectedQuote),input.system+' packaged quote');
 }
 assert.ok(existsSync(path.join(target,'data','quotes','ziwei-verses.json')),'Ziwei excerpts must be sealed in the core archive');
 const query={system:'ziwei',term:'羊陀夹忌'};
 const knowledge=JSON.parse(execFileSync(process.execPath,[path.join(target,'bin/corplay.mjs'),'knowledge'],{input:JSON.stringify(query),encoding:'utf8'}));
 assert.equal(knowledge.items[0].id,'ZW-QS-P0004');
 const request=[
 {jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'portable-ci-fixture',version:'1'}}},
 {jsonrpc:'2.0',method:'notifications/initialized'},
 {jsonrpc:'2.0',id:2,method:'tools/list',params:{}},
 {jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'corplay_paipan',arguments:chartInput}},
 {jsonrpc:'2.0',id:4,method:'tools/call',params:{name:'corplay_analyze',arguments:chartInput}},
 {jsonrpc:'2.0',id:5,method:'tools/call',params:{name:'corplay_report',arguments:chartInput}},
 {jsonrpc:'2.0',id:6,method:'tools/call',params:{name:'corplay_evidence',arguments:{rule_ids:['BZ-RULE-000013']}}},
 {jsonrpc:'2.0',id:7,method:'tools/call',params:{name:'nonexistent_tool',arguments:{}}},
 {jsonrpc:'2.0',id:8,method:'tools/call',params:{name:'corplay_knowledge',arguments:query}}
 ].map(x=>JSON.stringify(x)).join('\n')+'\n';
 const sessions=[];
 for(let i=0;i<2;i++){
  const p=spawnSync(process.execPath,[path.join(target,'gateway/mcp-stdio.mjs')],{input:request,encoding:'utf8',timeout:30000});
  assert.equal(p.status,0,p.stderr);
  const startupOnly = p.stderr
   .replace(/^\(node:\d+\) ExperimentalWarning: SQLite is an experimental feature and might change at any time\r?\n/m,'')
   .replace(/^\(Use `node --trace-warnings \.\.\.` to show where the warning was created\)\r?\n/m,'');
  assert.match(startupOnly,/^\[corplay\] stdio ready protocol=2025-06-18 fingerprint=[a-f0-9]{12}\r?\n$/,'stderr contains only the documented startup and Node SQLite diagnostics');
  assert.doesNotMatch(p.stderr,/2020-01-15|己亥|birth_datetime|longitude/);
  const msgs=p.stdout.trim().split('\n').map(l=>JSON.parse(l));
  assert.deepEqual(msgs.find(m=>m.id===2).result.tools.map(t=>t.name).sort(),['corplay_analyze','corplay_divination','corplay_evidence','corplay_knowledge','corplay_paipan','corplay_report']);
  for(const [id,cmd] of [[3,'paipan'],[4,'analyze'],[5,'report'],[6,'evidence']]){
   const response=msgs.find(m=>m.id===id).result;
   assert.equal(response.isError,false,cmd+' installed MCP call must succeed');
   assert.deepEqual(response.structuredContent,cliResults[cmd],cmd+' CLI and MCP must be field-identical');
  }
  assert.equal(msgs.find(m=>m.id===7).result.isError,true,'unknown tool must fail');
  assert.deepEqual(msgs.find(m=>m.id===8).result.structuredContent, knowledge);
  const result=msgs.find(m=>m.id===3).result.structuredContent;
  assert.deepEqual(result.facts,cli.facts);
  assert.equal(result.engine.fingerprint,cli.engine.fingerprint);sessions.push(result);
 }
 assert.deepEqual(sessions[0],sessions[1]);
 const repo=(await import(pathToFileURL(path.join(root,'gateway/version.mjs')).href)).fingerprint();
 assert.equal(cli.engine.fingerprint,repo);
 const source=JSON.parse(readFileSync(path.join(target,'SOURCE.json'),'utf8'));
 const summary={os:process.platform,arch:process.arch,node:process.version,source,product_name:'corplay',...installed,archive_sha256:digest,engine_fingerprint:repo,fact_digest:createHash('sha256').update(JSON.stringify(cli.facts)).digest('hex'),pillars:cli.facts.pillars.map(p=>p.gz),four_tools_discovered:true,four_tools_called_via_cli_and_mcp:true,negative_unknown_tool_and_unapproved_rule:true,independent_protocol_fixture_sessions:2,actual_agent_clients:0,stdout_json_only:true};
 writeFileSync('portable-result.json',JSON.stringify(summary,null,2)+'\n');
 execFileSync(process.execPath,[path.join(target,'uninstall.mjs'),'--prefix',prefix,'--dry-run'],{encoding:'utf8'});
 assert.ok(existsSync(target),'dry-run must preserve runtime');
 execFileSync(process.execPath,[path.join(target,'uninstall.mjs'),'--prefix',prefix],{encoding:'utf8'});
 assert.equal(existsSync(target),false);
 console.log(JSON.stringify(summary));
} finally {rmSync(tmp,{recursive:true,force:true});}
