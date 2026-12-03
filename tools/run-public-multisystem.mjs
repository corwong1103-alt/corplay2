import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { routeIntent } from '../gateway/capabilities.mjs';
import { SYNTHETIC_CASES } from '../gateway/synthetic-cases.mjs';

const root = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../',import.meta.url));
const env = {
  ...process.env,
  CORPLAY_ENABLE_RESEARCH_ZIWEI:'1',
  CORPLAY_ENABLE_RESEARCH_DIVINATION:'1',
  CORPLAY_ENABLE_RESEARCH_KNOWLEDGE:'1',
};
function run(command,query,flags=[]) {
  return JSON.parse(execFileSync(process.execPath,['bin/corplay.mjs',command,...flags],{
    cwd:root,env,input:JSON.stringify(query),encoding:'utf8',
  }));
}
const prompts = {
  bazi:'一个男孩 2020 年 9 月 10 日晚上十点出生，请用八字看事业，采用渊海子平，东八区民用时间。',
  ziwei:'公历 2024 年 6 月 4 日酉时，男。用紫微看看财运，闰月按上下半月处理。',
  hecan:'请把八字和紫微的命盘放在一起比较事业。男，公历 2020 年 1 月 15 日零点，东八区民用时，闰月按上下半月处理。',
  yijing:'可以给我读一下周易第 64 卦的卦辞吗？',
  liuyao:'我摇了六爻，从下往上是九、七、七、七、七、七，甲日，想问功名。',
  meihua:'我数到八盆花，卯时，帮我起一卦问合作。',
  qimen:'请按东八区 2024 年 5 月 21 日中午十二点用奇门起局，查生门与三奇。',
  daliuren:'今天按壬子日，月将是申，我在卯时起大六壬，看看四课三传是怎么来的。',
  xiaoliuren:'用小六壬查失物，农历三月初五的辰时。',
};
const routes=Object.fromEntries(Object.entries(prompts).map(([system,prompt])=>{
  const route=routeIntent(prompt);
  assert.equal(route.status,'routed',prompt);
  assert.equal(route.system,system,prompt);
  return [system,{prompt,...route}];
}));
const birth = {...SYNTHETIC_CASES['synthetic-2020-male-001'],birth_datetime:'2020-09-10T22:00:00',analysis_school:'渊海子平'};
const knowledgeInput = {term:'生旺活法',school:'渊海子平',limit:4};
const knowledge = run('knowledge',knowledgeInput);
assert.ok(knowledge.items.some(row=>row.id==='BZ-RULE-000021'));
const chart = run('paipan',birth);
const analysisRequest={...birth,question:'想看事业'};
const analysis=run(routes.bazi.tool.slice(8),analysisRequest);
const section = 'yuanhai-stage-counterexample';
const fragments = [];
let cursor, identity;
do {
  const page=run('analyze',{...analysisRequest,delivery:{view:'reasoning',section,page_size:1,...(cursor&&{cursor})}});
  if(identity) assert.deepEqual(page.identity,identity);
  identity=page.identity;
  fragments.push(...page.items);
  cursor=page.pagination.next_cursor;
}while(cursor);
const reasoning=JSON.parse(fragments.map(item=>item.data).join(''));
const fullReport=run('report',analysisRequest,['--full']);
assert.deepEqual(fullReport.identity,identity);
assert.equal(chart.facts.pillars[3].ss,'伤官');
assert.equal(reasoning.id,section);
assert.equal(reasoning.checks.find(check=>check.id==='overall_strength').result,'unknown');
const comparisonInput = {birth:SYNTHETIC_CASES['synthetic-2020-male-001'],question:'想看事业',reference_date:'2026-06-15',leap_month_policy:'split'};
const comparison = run(routes.hecan.tool.slice(8),comparisonInput);
assert.equal(comparison.comparison.status,'insufficient_evidence');
assert.equal(comparison.comparison.question_scope.ziwei_evidence.status,'research_only');
const ziweiInput = {calendar:'solar',date:'2024-06-04',time_index:9,question:'想看财运',sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'};
const ziwei = run(routes.ziwei.tool.slice(8),ziweiInput);
assert.equal(ziwei.rule_checks[0].applicability,'unknown');
const inputs = [
  {system:'yijing',method:'hexagram_number',sequence:64},
  {system:'liuyao',method:'supplied_lines',lines:[9,7,7,7,7,7],day_stem:'甲',question:'想问功名'},
  {system:'meihua',method:'object_count',count:8,hour_number:4,question:'问合作'},
  {system:'qimen',method:'chaibu_rotating',cast_datetime:'2024-05-21T12:00:00',jieqi_source:'lunar-js',question:'查生门与三奇'},
  {system:'daliuren',method:'supplied_calendar',month_general:'申',day_ganzhi:'壬子',hour_branch:'卯'},
  {system:'xiaoliuren',method:'yuxia_month_day_hour',lunar_month:3,lunar_day:5,hour_branch:'辰',question:'查失物'},
];
const divination = inputs.map(input=>run(routes[input.system].tool.slice(8),{...input,...routes[input.system].args}));
for (const result of divination) {
  assert.equal(result.report.status,'insufficient_evidence');
  assert.ok(result.report.sections[0].origins[0].url.startsWith('https://'));
  assert.ok(result.report.sections[0].facts_paths.every(path=>Object.hasOwn(result,path.slice(1))));
}
assert.equal(divination[0].original.sequence,64);
assert.equal(divination[1].changed.sequence,44);
assert.equal(divination[2].changed.sequence,27);
assert.equal(divination[3].ju,2);
assert.deepEqual(divination[4].transmissions.branches,['巳','戌','卯']);
assert.equal(divination[5].steps[2].position,'小吉');
const comparisons = [
  ['knowledge',knowledgeInput,knowledge], ['paipan',birth,chart], ['analyze',analysisRequest,analysis],
  ['compare',comparisonInput,comparison], ['ziwei',ziweiInput,ziwei],
  ...inputs.map((input,index)=>['divination',input,divination[index]]),
];
const requests = [
  {method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'public-sample',version:'1'}}},
  ...comparisons.map(([name,args])=>({method:'tools/call',params:{name:'corplay_'+name,arguments:args}})),
];
const frames = requests.map((message,id)=>JSON.stringify({jsonrpc:'2.0',id,...message})).join('\n')+'\n';
const mcp = execFileSync(process.execPath,['gateway/mcp-stdio.mjs'],{
  cwd:root,env,input:frames,encoding:'utf8',stdio:['pipe','pipe','pipe'],
}).trim().split('\n').map(JSON.parse);
assert.equal(mcp.length,requests.length);
for(const [index,[name,,value]] of comparisons.entries()) {
  const reply=mcp[index+1];
  assert.equal(reply.id,index+1);
  assert.equal(reply.result.isError,false);
  assert.deepEqual(reply.result.structuredContent,value,name);
}
console.log(JSON.stringify({
  status:'PASS_SCOPED',
  mcp_stdio_cli_cases:comparisons.length,
  registered_agent_client:'NOT_RUN',
  natural_language_routes:routes,
  knowledge:knowledge.items,
  bazi:{pillars:chart.facts.pillars,identity,question_scope:analysis.knowledge_retrieval.question_scope,reasoning,report_markdown:fullReport.markdown},
  comparison,ziwei,divination,
},null,2));
