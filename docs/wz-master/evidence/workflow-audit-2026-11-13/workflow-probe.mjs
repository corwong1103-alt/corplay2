import fs from 'node:fs';
import {Session} from 'node:inspector/promises';
const {callTool,toolDefinitions}=await import('./gateway/product.mjs');
const {cast}=await import('./src/index.js');
const {normalizePaipanRequest}=await import('./gateway/paipan.mjs');
const {retrieveAll}=await import('./src/read/retrieve.js');
const {exportReading}=await import('./gateway/reading-export.mjs');
const base={api_version:'wenzhen.paipan.v1',calendar:'solar',birth_datetime:'2020-06-15T12:30:00',time_precision:'second',sex:'male',timezone_offset_minutes:480,longitude:120,true_solar_time:'off',late_zi:'off',jieqi_source:'lunar-js',ref_year:2026};
const session=new Session();session.connect();await session.post('Profiler.enable');await session.post('Profiler.startPreciseCoverage',{callCount:true,detailed:true});
const cover=async()=>{const {result}=await session.post('Profiler.takePreciseCoverage');return result.filter(x=>x.url.endsWith('/src/read/retrieve.js')).flatMap(x=>x.functions.filter(f=>['retrieveAll','retrieveFor','db'].includes(f.functionName)).map(f=>({name:f.functionName,calls:f.ranges[0].count})));};
await cover();
const strict=callTool('corplay_analyze',base);const strictCalls=await cover();
const researchSummary=callTool('corplay_analyze',{...base,analysis_mode:'research'});const researchCalls=await cover();
function collect(name,request,view,mode='strict'){const chunks=new Map();let cursor,calls=0;do{const r=callTool(name,{...request,analysis_mode:mode,delivery:{view,page_size:3,...(cursor?{cursor}:{})}});calls++;for(const item of r.items){if(!chunks.has(item.record_id))chunks.set(item.record_id,[]);chunks.get(item.record_id).push(item);}cursor=r.pagination.next_cursor;}while(cursor);return {calls,records:[...chunks.values()].map(ps=>JSON.parse(ps.sort((a,b)=>a.part-b.part).map(p=>p.data).join('')))};}
const research=collect('corplay_analyze',base,'research','research');await cover();
const old=cast(normalizePaipanRequest(base));await cover();
const direct=retrieveAll(old,null,null);const directCalls=await cover();
const strictSections=collect('corplay_report',base,'sections').records;
const researchSections=collect('corplay_report',base,'sections','research').records;
const rule=callTool('corplay_evidence',{rule_ids:['BZ-RULE-000022']});
const corpus=callTool('corplay_evidence',{corpus_ids:['WZ-CLS-001563']});
let query;try{query=callTool('corplay_evidence',{question:'正官 事业',topics:['正官'],chart:{pillars:old.pillars}});}catch(e){query={error:e.code,message:e.message};}
const brief=research.records.find(x=>x.id==='legacy-brief')?.result;
const report={
source_commit:'82a03f1683b17f962022d35d307c6236a88b16b2',runtime:process.version,synthetic_request:base,
tool_inputs:toolDefinitions().map(t=>({name:t.name,properties:Object.keys(t.inputSchema.properties)})),
strict:{status:strict.status,retrieval_function_coverage:strictCalls,available_views:strict.available_views},
research:{status:researchSummary.status,retrieval_function_coverage:researchCalls,record_ids:research.records.map(x=>x.id),brief_ok:brief?.ok,natal_matched:brief?.natal?.matched,natal_selected:brief?.natal?.selected,dayun_steps:brief?.dayun?.length,liunian_years:brief?.liunian?.length},
direct_natal_retrieval_without_strength:{ok:direct.ok,matched:direct.natal?.matched,selected:direct.natal?.selected,function_coverage:directCalls},
original_wenzhen_cast:{caliber:old.input.caliber,strength:old.reading.strength,brief:old.reading.brief},
sections:{count:strictSections.length,strict_equals_research:JSON.stringify(strictSections)===JSON.stringify(researchSections),career:strictSections.find(x=>x.id==='career'),strength:strictSections.find(x=>x.id==='strength')},
evidence:{rule_fields:Object.keys(rule.evidence[0]),contains_body:Object.hasOwn(rule.evidence[0],'body'),contains_quote:Object.hasOwn(rule.evidence[0],'quote'),corpus_fields:Object.keys(corpus.navigation[0]),corpus_contains_body:Object.hasOwn(corpus.navigation[0],'body'),query_attempt:query},
candidate_first:brief?.natal?.candidates?.[0],
limitations:['Cloud source-level diagnostic, not an actual Codex/ZCode MCP client test.','No runtime source modifications; profiler only.','No live KB server request; server capabilities established from source.']
};
fs.writeFileSync('workflow-probe-result.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
await session.post('Profiler.stopPreciseCoverage');session.disconnect();
