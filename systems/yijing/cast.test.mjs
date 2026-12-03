import test from 'node:test';
import assert from 'node:assert/strict';
import { castDivination } from './cast.mjs';

test('all binary figures have a unique received sequence and eight-palace entry', () => {
  const ids = new Set();
  for (let mask=0; mask<64; mask++) {
    const lines = Array.from({length:6},(_,i)=>mask & (1<<i) ? 7 : 8);
    const result = castDivination({system:'liuyao',method:'supplied_lines',lines,day_stem:'甲'});
    ids.add(result.original.sequence);
    assert.ok(result.palace.shi >= 1 && result.palace.shi <= 6);
    assert.equal(Math.abs(result.palace.shi-result.palace.ying),3);
  }
  assert.equal(ids.size,64);
});
test('six lines preserve moving values and use the original palace', () => {
  const result = castDivination({system:'liuyao',method:'supplied_lines',lines:[9,7,7,7,7,7],day_stem:'甲'});
  assert.equal(result.original.sequence,1);
  assert.equal(result.changed.sequence,44);
  assert.deepEqual(result.moving_positions,[1]);
  assert.equal(result.lines[0].original.ganzhi,'甲子');
  assert.equal(result.lines[0].changed.ganzhi,'辛丑');
  assert.equal(result.lines[0].original.relative,'子孙');
  assert.equal(result.lines[0].six_spirit,'青龙');
  assert.equal(result.palace.shi,6);
});
test('object count applies modulo rules and preserves supplied inputs', () => {
  const request = {system:'meihua',method:'object_count',count:8,hour_number:4};
  const result = castDivination(request);
  assert.deepEqual(result.input,request);
  assert.equal(result.original.sequence,24);
  assert.deepEqual(result.moving_positions,[6]);
  assert.equal(result.changed.sequence,27);
  assert.deepEqual(castDivination(request),result);
  assert.throws(()=>castDivination({...request,hour_number:0}),{code:'E_DIVINATION_INPUT'});
});

test('CLI and MCP expose the same explicit six-line calculation', async () => {
  const { execFileSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const input = {system:'liuyao',method:'supplied_lines',lines:[9,7,7,7,7,7],day_stem:'甲'};
  const cli = fileURLToPath(new URL('../../bin/corplay.mjs',import.meta.url));
  const server = fileURLToPath(new URL('../../gateway/mcp-stdio.mjs',import.meta.url));
  const env = {...process.env,CORPLAY_ENABLE_RESEARCH_DIVINATION:'1'};
  const direct = JSON.parse(execFileSync(process.execPath,[cli,'divination'],{input:JSON.stringify(input),env}));
  const {report,...calculation}=direct;
  assert.deepEqual(calculation,castDivination(input));
  assert.equal(report.status,'insufficient_evidence');
  const rpc = [
    {method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'divination-test',version:'1'}}},
    {method:'tools/list',params:{}},
    {method:'tools/call',params:{name:'corplay_divination',arguments:input}},
  ].map((message,id)=>JSON.stringify({jsonrpc:'2.0',id,...message})).join('\n')+'\n';
  const results=execFileSync(process.execPath,[server],{input:rpc,env,encoding:'utf8',stdio:['pipe','pipe','ignore']}).trim().split('\n').map(JSON.parse);
  assert.ok(results[1].result.tools.some(t=>t.name==='corplay_divination'));
  assert.deepEqual(results[2].result.structuredContent,direct);
});

test('public divination entry returns a source-bound structural report', async () => {
  const {callTool} = await import('../../gateway/product.mjs');
  const out = callTool('corplay_divination',{system:'liuyao',method:'supplied_lines',lines:[9,7,7,7,7,7],day_stem:'甲'});
  assert.deepEqual(out.lines.map(line=>line.original.ganzhi),['甲子','甲寅','甲辰','壬午','壬申','壬戌']);
  assert.equal(out.report.status,'insufficient_evidence');
  assert.match(out.report.sections[0].text,/乾为天/);
  assert.match(out.report.sections[0].text,/第1爻/);
  assert.ok(out.report.sections[0].origins.some(source=>source.locator.includes('納甲')));
});
