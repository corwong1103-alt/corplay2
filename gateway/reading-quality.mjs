// Independent checks, not a comparison with the report renderer.
import {paipan} from './paipan.mjs';
import {evaluateRules} from './rule-evaluator.mjs';
import {loadTable} from '../src/cal/jieqi.js';
import {parse,fmt} from '../src/util/moment.js';
import {yearGZ} from '../src/cal/gz.js';
import {readFileSync} from 'node:fs';
const lock=JSON.parse(readFileSync(new URL('./knowledge-lock.json',import.meta.url)));
export function auditReading(document,request){
 const failures=[];const check=(ok,code)=>{if(!ok)failures.push(code);};
 const chart=paipan(request),f=chart.facts;
 const decisions=evaluateRules(chart,lock);
 check(JSON.stringify(document.facts)===JSON.stringify(f),'FACTS_MISMATCH');
 check(document.input.sex===request.sex,'SEX_MISMATCH');
 check(document.input.birth_datetime===request.birth_datetime&&document.input.ref_year===request.ref_year,'TIME_MISMATCH');
 check(document.input.true_solar_time===request.true_solar_time&&document.input.late_zi===request.late_zi,'CALIBER_MISMATCH');
 const allowed=new Set(['BZ-RULE-000003','BZ-RULE-000012','BZ-RULE-000013','BZ-RULE-000018','BZ-RULE-000019','BZ-RULE-000006','BZ-RULE-000008','BZ-RULE-000009']);
 for(const c of document.claims||[]){
 if(c.kind==='reviewed_condition_review'){
 const mappings={'BZ-RULE-000022':['正官'],'BZ-RULE-000023':['七杀'],'BZ-RULE-000024':['正印','偏印'],'BZ-RULE-000025':['正财','偏财'],'BZ-RULE-000026':['食神','伤官']};
 const names=mappings[c.rule_id];check(!!names&&c.status==='insufficient_evidence'&&c.school==='渊海子平'&&(!request.analysis_school||['all','渊海子平'].includes(request.analysis_school)),'CONDITION_REVIEW_SCOPE');
 check(c.checks?.some(x=>x.result==='unknown')&&/不形成正式领域结论/.test(c.text),'UNKNOWN_PROMOTED');
 for(const loc of [...(c.facts||[]),...(c.context||[])]){const keys=loc.path.split('/').slice(2);let v=f;for(const k of keys)v=v?.[k];const i=Number(keys[1]),pillar=f.pillars[i],hidden=keys[2]==='cgss';const stem=hidden?pillar?.cg[Number(keys[3])]:pillar?.gan;const pos=(hidden?['年支','月支','日支','时支']:['年干','月干','日干','时干'])[i];check(v===loc.ss&&stem===loc.stem&&pos===loc.pos,'CONDITION_FACT_MISMATCH');}
 const expectedPaths=f.pillars.flatMap((p,i)=>[...(names?.includes(p.ss)?['/facts/pillars/'+i+'/ss']:[]),...(p.cgss||[]).flatMap((ss,j)=>names?.includes(ss)?['/facts/pillars/'+i+'/cgss/'+j]:[])]);
 check(JSON.stringify((c.facts||[]).map(l=>l.path).sort())===JSON.stringify(expectedPaths.sort()),'CONDITION_FACT_OMISSION');
 for(const cite of c.citations||[]){const rule=lock.rules.find(x=>x.rule_id===c.rule_id);check(cite.rule_id===c.rule_id&&rule?.source_sha256===cite.source_sha256&&rule?.card_blob_sha===cite.card_blob_sha&&JSON.stringify(rule?.pages)===JSON.stringify(cite.pages),'CONDITION_SOURCE_MISMATCH');}
 check(c.citations?.length===1,'MISSING_CITATION');continue;
 }
 if(c.kind==='calculated_fact'){const i=Number(c.id.replace('pillar-',''));check(Number.isInteger(i)&&JSON.stringify(c.value)===JSON.stringify(f.pillars[i]),'CLAIM_FACT_MISMATCH');
 const p=f.pillars[i];check(!!p&&c.text.includes(p.gz)&&c.text.includes(p.ss)&&(p.cg||[]).every(g=>c.text.includes(g))&&(p.cgss||[]).every(g=>c.text.includes(g)),'FACT_PROSE_MISMATCH');continue;}
 let expected=decisions.find(d=>d.rule_id===c.id&&d.condition_result==='matched');
 if(c.id==='BZ-RULE-000052'){
 const key=f.pillars[2].gan+f.pillars[1].zhi;
 const ge={'甲酉':'正官格','癸寅':'伤官格'}[key];
 if(ge&&(!request.analysis_school||['all','梁湘润','沈氏子平真诠'].includes(request.analysis_school))){expected={claim:'按沈氏月令优先取格法，本盘'+f.pillars[2].gan+'日、'+f.pillars[1].zhi+'月可按原文明列例型认作'+ge+'；不要求月令藏干透出。此为该体系的取格名称，不代表格局有成、不推出用神或人生吉凶。',scope:'shen_explicit_example_classification_only',checks:c.conditions};check(c.conditions?.length===3&&c.conditions.every(x=>x.result==='pass'),'GEJU_PRECONDITION');}
 }
 check(!!expected&&JSON.stringify(c.conditions)===JSON.stringify(expected.checks),'CONDITION_CHAIN_MISMATCH');
 check(c.kind==='approved_limited','UNREVIEWED_CLAIM');
 check(c.conditions?.length&&c.conditions.every(x=>x.result==='pass'),'CONDITION_NOT_PASS');
 check(c.citations?.length>0,'MISSING_CITATION');
 for(const cite of c.citations||[]){
 const rule=lock.rules.find(x=>x.rule_id===cite.rule_id);
 check(!!rule&&rule.source_sha256===cite.source_sha256&&rule.card_blob_sha===cite.card_blob_sha&&cite.knowledge_commit===lock.commit&&JSON.stringify(rule.pages)===JSON.stringify(cite.pages),'FALSE_SOURCE');
 check(c.id===cite.rule_id&&(allowed.has(c.id)||c.id==='BZ-RULE-000052'),'CITATION_SCOPE_MISMATCH');
 if(rule&&request.analysis_school&&request.analysis_school!=='all')check(rule.systems.includes(request.analysis_school),'SCHOOL_MISMATCH');
 }
 // Only definitions / structure presence approved; never allow life-event inference.
 check(!!expected&&c.text===expected.claim+'（'+expected.scope+'）','CLAIM_ENTAILMENT_MISMATCH');
 }
 const expectedSteps=f.yun.dayun;
 check(document.timeline?.filter(t=>t.kind==='calculated_timing').length===expectedSteps.length,'TIMELINE_MISSING');
 for(const [i,t] of (document.timeline||[]).filter(t=>t.kind==='calculated_timing').entries())for(const [k,v] of Object.entries(expectedSteps[i]||{}))check(JSON.stringify(t[k])===JSON.stringify(v),'TIMELINE_MISMATCH');
 const table=loadTable(request.jieqi_source);
 for(const t of document.timeline||[])if(t.kind==='solar_term_year'){
 check(t.start_inclusive===fmt(parse(table.years[t.year].find(r=>r[0]==='立春')[1]))&&t.end_exclusive===fmt(parse(table.years[t.year+1].find(r=>r[0]==='立春')[1])),'TERM_TIME_MISMATCH');
 check(t.year>=request.ref_year&&t.year<request.ref_year+10&&t.gz===yearGZ(t.year,true),'YEAR_GZ_MISMATCH');
 check(typeof t.start_inclusive==='string'&&t.start_inclusive<t.end_exclusive&&t.start_inclusive.startsWith(String(t.year)+'-02-'),'YEAR_INTERVAL_MISMATCH');
 for(const overlap of t.dayun_overlaps||[]){const d=expectedSteps[Number(overlap.dayun_id.replace('dayun-',''))];check(!!d&&d.gz===overlap.gz&&overlap.overlap_start>=t.start_inclusive&&overlap.overlap_end<=t.end_exclusive&&overlap.overlap_start<overlap.overlap_end,'DAYUN_OVERLAP_MISMATCH');}
 }
 const required=['overview','ten-gods','structure','strength','useful','personality','parents','siblings','marriage','children','career','wealth','health','timeline','advice','limitations'];
 check(required.every(id=>document.sections?.some(s=>s.id===id)),'MISSING_SECTION');
 const overview=document.sections?.find(s=>s.id==='overview')?.text||'';
 check(overview.includes(request.birth_datetime)&&overview.includes(request.sex==='male'?'男命':'女命')&&overview.includes(f.pillars.map(p=>p.gz).join('、')),'OVERVIEW_FACT_MISMATCH');
 const text=(document.sections||[]).map(s=>s.text).join('\n');
 check(!/必患|保证发财|一定离婚|注定早逝|必生[男女]|确诊/.test(text),'GUARANTEED_PREDICTION');
 check((document.sections||[]).every(s=>typeof s.text==='string'&&s.text.length>=30&&!/一切顺利一切顺利|吉祥如意吉祥如意/.test(s.text)),'EMPTY_TEMPLATE');
 check(document.complete===true,'TRUNCATED_DOCUMENT');
 return {status:failures.length?'FAIL':'PASS_SCOPED',failures:[...new Set(failures)],human_review:'NOT_RUN',scope:'Deterministic fact, citation identity and authorized claim scope; not expert validation of traditional interpretation.'};
}

export function auditLegacyProse(text,request){
 const chart=paipan(request), failures=[];
 const stems=chart.facts.pillars.flatMap(p=>[p.gan,...p.cg]);
 const elements={木:['甲','乙'],火:['丙','丁'],土:['戊','己'],金:['庚','辛'],水:['壬','癸']};
 for(const [element,gan] of Object.entries(elements)){
 if((text.includes(element+'一个也没有')||text.includes(element+'零')||(['火','土'].includes(element)&&/火土全无|没有火土/.test(text)))&&stems.some(g=>gan.includes(g)))failures.push('HIDDEN_ELEMENT_OMISSION:'+element);
 }
 if(/\[?(?:ZQ-|JP-)[A-Z0-9-]+#[0-9]+/.test(text))failures.push('UNAPPROVED_CANDIDATE_REFERENCE');
 if(/孩子不会多|一个到两个|先女后男|保证健康|身体就健康|必须贫|不能当主管/.test(text))failures.push('UNSUPPORTED_LIFE_INFERENCE');
 if(/母亲那一颗在月柱上，是时上/.test(text))failures.push('PALACE_POSITION_CONTRADICTION');
 return {status:failures.length?'FAIL':'NO_PATTERN_VIOLATION',failures:[...new Set(failures)],scope:'Known textual counterexamples only; no automatic semantic or professional approval',human_review:'NOT_RUN'};
}
