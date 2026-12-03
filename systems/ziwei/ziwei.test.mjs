import test from 'node:test';
import assert from 'node:assert/strict';
import { castZiwei } from './ziwei.mjs';

const birth = { calendar:'solar', date:'1979-08-21', time_index:8, sex:'male', leap_month_policy:'split', reference_date:'2026-06-15' };
test('fixed chart and year snapshot', () => {
  const result = castZiwei(birth);
  assert.equal(result.chart.earthlyBranchOfSoulPalace,'子');
  assert.equal(result.chart.earthlyBranchOfBodyPalace,'辰');
  assert.equal(result.chart.palaces.find(p=>p.isBodyPalace).name,'官禄');
  assert.equal(new Set(result.chart.palaces.map(p=>p.earthlyBranch)).size,12);
  assert.equal(result.chart.palaces.flatMap(p=>p.majorStars).length,14);
  assert.equal(result.timing.yearly.heavenlyStem+result.timing.yearly.earthlyBranch,'丙午');
  assert.equal(result.soul_trine_and_opposition.length,4);
  assert.equal(result.traditional_review,'NOT_RUN');
});
test('solar and leap lunar inputs identify the same chart', () => {
  const solar = castZiwei({...birth,date:'2023-04-06'});
  const lunar = castZiwei({...birth,calendar:'lunar', date:'2023-02-16', is_leap_month:true});
  assert.deepEqual(solar.chart.palaces,lunar.chart.palaces);
  const lateSolar = castZiwei({...birth,date:'2023-04-06',time_index:12});
  const lateLunar = castZiwei({...birth,calendar:'lunar',date:'2023-02-16',time_index:12,is_leap_month:true});
  assert.deepEqual(lateSolar.chart.palaces,lateLunar.chart.palaces);
  assert.equal(lateLunar.chart.rawDates.lunarDate.lunarDay,17);
  assert.notDeepEqual(lateLunar.chart.palaces, lunar.chart.palaces);
});
test('reject unsupported and ambiguous civil inputs', () => {
  for (const patch of [{date:'2023-02-29'}, {time_index:13}, {timezone_offset_minutes:480}, {calendar:'lunar'}, {calendar:'lunar',date:'2023-12-30',is_leap_month:true}, {reference_date:'2026-02-30'}]) {
    assert.throws(()=>castZiwei({...birth,...patch}),{code:'E_ZIWEI_INPUT'});
  }
});

test('opt-in CLI uses the same chart and keeps default discovery compatible', async () => {
  const { execFileSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const cli = fileURLToPath(new URL('../../bin/corplay.mjs', import.meta.url));
  const env = {...process.env,CORPLAY_ENABLE_RESEARCH_ZIWEI:'1'};
  const cliValue = JSON.parse(execFileSync(process.execPath,[cli,'ziwei'],{input:JSON.stringify(birth),env}));
  const standalone = castZiwei(birth);
  assert.equal(cliValue.facts.earthlyBranchOfSoulPalace,standalone.chart.earthlyBranchOfSoulPalace);
  assert.equal(cliValue.palaces.length,12);
  assert.equal(cliValue.palace,null);
  const cell = JSON.parse(execFileSync(process.execPath,[cli,'ziwei'],{input:JSON.stringify({...birth,palace_index:2}),env}));
  assert.deepEqual(cell.palace,JSON.parse(JSON.stringify(standalone.chart.palaces[2])));
  const legacy = JSON.parse(execFileSync(process.execPath,[cli,'--version'],{env:{...env,CORPLAY_ENABLE_RESEARCH_ZIWEI:'0'}}));
  assert.ok(!legacy.tools.includes('ziwei'));
});

test('opt-in MCP lists and executes the same bounded palace request', async () => {
  const { execFileSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const server = fileURLToPath(new URL('../../gateway/mcp-stdio.mjs', import.meta.url));
  const cli = fileURLToPath(new URL('../../bin/corplay.mjs', import.meta.url));
  const env = {...process.env,CORPLAY_ENABLE_RESEARCH_ZIWEI:'1'};
  const request = {...birth,palace_index:2};
  const commands = [
    ['initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'ziwei-test',version:'1'}}],
    ['tools/list',{}],
    ['tools/call',{name:'corplay_ziwei',arguments:request}],
  ];
  const input = commands.map(([method,params],id)=>JSON.stringify({jsonrpc:'2.0',id,method,params})).join('\n')+'\n';
  const replies = execFileSync(process.execPath,[server],{input,encoding:'utf8',env}).trim().split('\n').map(JSON.parse);
  assert.equal(replies[1].result.tools.find(t=>t.name==='corplay_ziwei').inputSchema.properties.time_index.type,'integer');
  const cliValue = JSON.parse(execFileSync(process.execPath,[cli,'ziwei'],{input:JSON.stringify(request),env}));
  assert.deepEqual(replies[2].result.structuredContent,cliValue);
  assert.ok(Buffer.byteLength(JSON.stringify(replies[2]))<16384);
});

test('shared birth request keeps calendar conventions and facts separate', async () => {
  const { execFileSync, spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const { SYNTHETIC_CASES } = await import('../../gateway/synthetic-cases.mjs');
  const cli = fileURLToPath(new URL('../../bin/corplay.mjs', import.meta.url));
  const env = {...process.env,CORPLAY_ENABLE_RESEARCH_ZIWEI:'1'};
  const birth = {...SYNTHETIC_CASES['synthetic-2020-male-001'],birth_datetime:'2020-09-10T22:00:00'};
  const request = {birth,reference_date:'2026-06-15',leap_month_policy:'split'};
  const run = args => JSON.parse(execFileSync(process.execPath,[cli,'compare'],{input:JSON.stringify(args),env}));
  const result = run(request);
  assert.deepEqual(result.bazi.pillars.map(p=>p.gz),['庚子','乙酉','丙辰','己亥']);
  const expected = castZiwei({date:'2020-09-10',calendar:'solar',time_index:11,sex:'male',reference_date:request.reference_date,leap_month_policy:'split'});
  assert.equal(result.ziwei.facts.earthlyBranchOfSoulPalace,expected.chart.earthlyBranchOfSoulPalace);
  assert.equal(result.comparison.status,'insufficient_evidence');
  assert.notEqual(result.bazi.year_boundary,result.ziwei.year_boundary);
  const rejected = spawnSync(process.execPath,[cli,'compare'],{input:JSON.stringify({...request,birth:{...birth,true_solar_time:'on'}}),env});
  assert.equal(rejected.status,1);
  assert.equal(JSON.parse(rejected.stdout).error.code,'E_ZIWEI_INPUT');
});
