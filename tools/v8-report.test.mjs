import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {callTool,PRODUCT_VERSION} from '../gateway/product.mjs';
import {callTool as oldCall} from '../gateway/service.mjs';
import {auditReading,auditLegacyProse} from '../gateway/reading-quality.mjs';
import {loadTable} from '../src/cal/jieqi.js';
import {parse,fmt,addMinutes} from '../src/util/moment.js';
import {scopedGeju} from '../gateway/reading-conditions.mjs';
import {hash} from '../gateway/reading-pages.mjs';
const base={api_version:'wenzhen.paipan.v1',calendar:'solar',birth_datetime:'2020-06-15T12:30:00',time_precision:'second',sex:'male',timezone_offset_minutes:480,longitude:120,true_solar_time:'off',late_zi:'off',jieqi_source:'lunar-js',ref_year:2026};
mkdirSync('v8-evidence',{recursive:true});
const wire=v=>Buffer.byteLength(JSON.stringify({jsonrpc:'2.0',id:99,result:{isError:false,content:[{type:'text',text:JSON.stringify(v)}],structuredContent:v}}));
let maxBytes=0,calls=0;
function collect(req,view,mode='strict',section){
 const parts=[],seen=new Set();let cursor,identity;
 do{const v=callTool('corplay_report',{...req,analysis_mode:mode,delivery:{view,page_size:3,...(section?{section}:{}),...(cursor?{cursor}:{})}});
 maxBytes=Math.max(maxBytes,wire(v));assert.ok(wire(v)<=16384,'16KiB simulated client budget');assert.equal(v.truncated,false);
 identity??=v.identity;assert.deepEqual(v.identity,identity);assert.equal(v.pagination.offset,parts.length);
 for(const p of v.items){assert.ok(!seen.has(p.item_id));seen.add(p.item_id);parts.push(p);}
 cursor=v.pagination.next_cursor;assert.equal(v.pagination.complete,cursor===null);calls++;
 }while(cursor);
 const groups=new Map();for(const p of parts){if(!groups.has(p.record_id))groups.set(p.record_id,[]);groups.get(p.record_id).push(p);}
 return [...groups.values()].map(g=>{assert.equal(g.length,g[0].parts);g.forEach((p,i)=>assert.equal(p.part,i));return JSON.parse(g.map(p=>p.data).join(''));});
}
const term=parse(loadTable('lunar-js').years['1984'].find(r=>r[0]==='立春')[1]);
const boundary=delta=>({...base,birth_datetime:fmt(addMinutes(term,delta)).replace(' ','T')});
let shenCase;for(let d=1;d<=30;d++){const request={...base,birth_datetime:'1984-09-'+String(d).padStart(2,'0')+'T12:00:00',analysis_school:'沈氏子平真诠'};const p=callTool('corplay_paipan',request).facts.pillars;if(p[2].gan==='甲'&&p[1].zhi==='酉'){shenCase=request;break;}}
assert.ok(shenCase,'find public synthetic exact source example');
const cases=[base,boundary(-1),boundary(1),shenCase,{...base,calendar:'lunar',birth_datetime:'2020-04-01T12:30:00',lunar_is_leap:false},{...base,true_solar_time:'on',longitude:113.264},{...base,sex:'female',birth_datetime:'1990-02-04T23:30:00',late_zi:'on'},{...base,birth_datetime:'1990-02-04T23:30:00',late_zi:'off',analysis_school:'梁湘润'},{...base,birth_datetime:'1984-02-04T10:00:00',analysis_school:'朱鹊桥'}];
const summaries=[];
for(const [i,req] of cases.entries()){
 for(const cmd of ['analyze','report']){const v=callTool('corplay_'+cmd,req);assert.ok(wire(v)<=16384);assert.equal(v.view,'summary');assert.equal(v.truncated,false);}
 const facts=callTool('corplay_paipan',req).facts;
 assert.deepEqual(callTool('corplay_paipan',req),oldCall('wenzhen_paipan',req));
 const sections=collect(req,'sections'),claims=collect(req,'claims'),timeline=collect(req,'timeline');
 const doc={input:req,facts,sections,claims,timeline,complete:true};
 assert.ok(sections.find(s=>s.id==='timeline').text.includes('第12步'));
 assert.ok(sections.every(s=>!s.text.includes('。。')),'no doubled punctuation');
 if(req===shenCase)assert.ok(claims.some(c=>c.id==='BZ-RULE-000052'));
 const result=auditReading(doc,req);assert.equal(result.status,'PASS_SCOPED',JSON.stringify(result));
 writeFileSync('v8-evidence/case-'+i+'-after.json',JSON.stringify(doc,null,2));
 writeFileSync('v8-evidence/case-'+i+'-after.md','# corplay 中文阅读报告\n\n'+sections.map(s=>'## '+s.title+'\n\n'+s.text).join('\n\n'));
 const before=oldCall('wenzhen_report',req);writeFileSync('v8-evidence/case-'+i+'-before.md',before.markdown);writeFileSync('v8-evidence/case-'+i+'-before.json',JSON.stringify(before,null,2));
 summaries.push({case:i,input:req,facts_sha256:hash(JSON.stringify(facts)),before_bytes:wire(before),after_summary_bytes:wire(callTool('corplay_report',req)),sections:sections.length,quality:result});
 if(i===0){
 const mutations=[
 ['wrong_condition_position',d=>{const c=d.claims.find(c=>c.kind==='reviewed_condition_review'&&c.facts.length);c.facts[0].pos='错误宫位';}],
 ['wrong_overview',d=>d.sections.find(s=>s.id==='overview').text='甲子、乙丑、丙寅、丁卯，女命，出生1900年。这是一份故意错误的报告，用来证明正文事实校验。'],
 ['wrong_fact_prose',d=>d.claims[0].text='年柱为甲子，藏干错误，十神错误。'],
 ['wrong_pillar',d=>d.facts.pillars[0].gz='甲子'],
 ['wrong_sex',d=>d.input.sex='female'],
 ['missing_hidden_stem',d=>d.facts.pillars[1].cg=[]],
 ['wrong_time',d=>d.input.ref_year=2000],
 ['wrong_caliber',d=>d.input.late_zi='on'],
 ['fake_source',d=>d.claims.find(c=>c.citations.length).citations[0].source_sha256='0'.repeat(64)],
 ['real_source_wrong_claim',d=>d.claims.find(c=>c.citations.length).text='一定成为富翁'],
 ['cross_school',d=>{d.input.analysis_school='梁湘润';d.claims.find(c=>c.citations.length).citations[0].systems=['梁湘润'];}],
 ['unknown_as_pass',d=>d.claims.find(c=>c.citations.length).conditions=[{result:'unknown'}]],
 ['false_exact_time',d=>d.timeline[0].startAt={y:1900,m:1,d:1,h:0,mi:0,s:0}],
 ['health_guarantee',d=>d.sections.find(s=>s.id==='health').text+='必患重病'],
 ['empty_template',d=>d.sections[0].text='吉祥如意吉祥如意'],
 ['truncated',d=>d.complete=false],
 ['missing_section',d=>d.sections.pop()]
 ];
 const negatives=[];for(const [id,mutate] of mutations){const bad=structuredClone(doc);mutate(bad);const check=auditReading(bad,id==='cross_school'?bad.input:req);assert.equal(check.status,'FAIL',id);negatives.push({id,...check});}
 writeFileSync('v8-evidence/negative-quality.json',JSON.stringify(negatives,null,2));
 }
}
const first=callTool('corplay_report',{...base,delivery:{view:'sections',page_size:1}});
for(const args of [
 {...base,delivery:{view:'sections',cursor:'bad'}},
 {...base,sex:'female',delivery:{view:'sections',page_size:1,cursor:first.pagination.next_cursor}},
 {...base,delivery:{view:'claims',page_size:1,cursor:first.pagination.next_cursor}},
 {...base,delivery:{view:'sections',page_size:0}},
 {...base,delivery:{view:'research'}},
 {...base,delivery:{view:'sections',section:'missing'}},
])assert.throws(()=>callTool('corplay_report',args));
const research=collect(base,'research','research');assert.ok(research.some(r=>r.id==='legacy-strength'));assert.ok(research.some(r=>r.id==='legacy-book'));assert.ok(research.every(r=>r.status==='research_only'));
const audit=collect(base,'audit');assert.deepEqual(audit[0].result,oldCall('wenzhen_analyze',base));
const request={...base,delivery:{view:'sections',section:'overview'}};
const cli=spawnSync(process.execPath,['bin/corplay.mjs','report'],{input:JSON.stringify(request),encoding:'utf8'});assert.equal(cli.status,0,cli.stdout);
const messages=[{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'v8-SIMULATED',version:'1'}}},{jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'corplay_report',arguments:request}}];
const mcp=spawnSync(process.execPath,['gateway/mcp-stdio.mjs'],{input:messages.map(x=>JSON.stringify(x)).join('\n')+'\n',encoding:'utf8'});assert.equal(mcp.status,0,mcp.stderr);const msg=JSON.parse(mcp.stdout.trim().split('\n')[1]);assert.deepEqual(msg.result.structuredContent,JSON.parse(cli.stdout));assert.ok(Buffer.byteLength(JSON.stringify(msg))<=16384);

const full=spawnSync(process.execPath,['bin/corplay.mjs','report','--full','--markdown'],{input:JSON.stringify(base),encoding:'utf8'});assert.equal(full.status,0,full.stdout);assert.match(full.stdout,/## 命局概述/);assert.match(full.stdout,/## 大运与流年/);assert.doesNotMatch(full.stdout,/source_sha256|card_blob_sha|rule_evaluations/);
const invalid=spawnSync(process.execPath,['bin/corplay.mjs','report'],{input:JSON.stringify({...base,delivery:{view:'sections',cursor:'bad'}}),encoding:'utf8'});assert.equal(invalid.status,1);assert.equal(JSON.parse(invalid.stdout).error.code,'E_INVALID_CURSOR');

const ordered=Object.fromEntries(Object.entries(base).reverse());
const reordered=callTool('corplay_report',{...ordered,delivery:{view:'sections',page_size:1,cursor:first.pagination.next_cursor}});assert.equal(reordered.pagination.offset,1);
const malformed=Buffer.from(JSON.stringify({b:'0'.repeat(64),i:999999,h:'1'.repeat(64)})).toString('base64url');assert.throws(()=>callTool('corplay_report',{...base,delivery:{view:'sections',cursor:malformed}}),e=>e.code==='E_INVALID_CURSOR');

const historical=[
 ['tests/fixtures/public-reading/戊辰乙卯丙寅癸巳_男.md',{...base,birth_datetime:'1988-03-12T09:30:00',sex:'male'}],
 ['tests/fixtures/public-reading/乙亥甲申甲申壬申_女.md',{...base,birth_datetime:'1995-08-21T15:40:00',sex:'female'}]
].map(([path,request])=>{const result=auditLegacyProse(readFileSync(path,'utf8'),request);assert.equal(result.status,'FAIL');assert.ok(result.failures.some(f=>f.startsWith('HIDDEN_ELEMENT_OMISSION')));return {path,result};});
writeFileSync('v8-evidence/historical-negative-review.json',JSON.stringify(historical,null,2));


for(const [gan,zhi,school,expected] of [['甲','酉','沈氏子平真诠',1],['癸','寅','梁湘润',1],['甲','酉','朱鹊桥',0],['甲','申','沈氏子平真诠',0]]){
 const chart={input:{analysis_school:school},facts:{pillars:[{}, {zhi}, {gan}, {}]}};assert.equal(scopedGeju(chart).length,expected,'source explicit example and school boundaries');
}
writeFileSync('v8-evidence/quality-summary.json',JSON.stringify({product_version:PRODUCT_VERSION,cases:summaries,max_pessimistic_wire_bytes:maxBytes,page_calls:calls,negative_classes:17,low_budget_client:'SIMULATED_16KiB',real_agent_client:'NOT_RUN',human_expert_review:'NOT_RUN'},null,2));console.log(JSON.stringify({cases:cases.length,negative_classes:17,maxBytes,calls,status:'PASS_SCOPED'}));
