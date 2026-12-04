import {officerResearchText} from './classical-links.mjs';
// V8 layered reading. Calendar/core and legacy service remain frozen.
import {readFileSync} from 'node:fs';
import {cast} from '../src/index.js';
import {normalizePaipanRequest,paipan} from './paipan.mjs';
import {callTool as legacyCall} from './service.mjs';
import {scopedGeju,domainConditions,shenSupportReasoning,liangSeasonalReasoning,yuanhaiReasoning,strengthSeasonal,changShengMonth,rootsPeersObservation,zhengGuanPattern,qiShaPattern,caiShiPattern,sealMonthResearch,tiaohouLookup,integratedBazi,xijiConditional,zhuqiaoStrength,zhuqiaoTimeline,gejuConditionRecord,qiyunCaliber,suiyunBinglin,deLingCandidates,deDiCandidates,deShiCandidates,zhiHuaCandidates,shangGuanPatternCandidates,yinShouCandidates} from './reading-conditions.mjs';
import {timingRecords} from './reading-timeline.mjs';
import {knowledgeRecords,researchSectionEvidence} from './reading-knowledge.mjs';
import {lookupReadingKnowledge} from './reading-retrieval.mjs';
import {searchClassics} from './classic-search.mjs';
import {decisionBrief} from './decision-brief.mjs';
import {hash,page} from './reading-pages.mjs';
const lock=JSON.parse(readFileSync(new URL('./knowledge-lock.json',import.meta.url)));
const positions=['年柱','月柱','日柱','时柱'];
const fileNames=['reading.mjs','reading-pages.mjs','reading-timeline.mjs','reading-conditions.mjs','reading-knowledge.mjs','product.mjs','reading-response.schema.json','reading-retrieval.mjs','classical-links.mjs','classic-search.mjs','decision-brief.mjs','../data/quotes/yuanhai-officer.json','../knowledge/search.mjs','../docs/knowledge/MIGRATION-INVENTORY.jsonl','../data/classics/qiongtong.json','../data/classics/catalog.json','../data/quotes/geju-conditions.json'];
export const ANALYSIS_ID=hash(fileNames.map(n=>[n,readFileSync(new URL(n,import.meta.url),'utf8')]));
const bad=code=>{throw Object.assign(new Error(code),{code});};
function options(args){
 if(!args||typeof args!=='object'||Array.isArray(args))bad('E_SCHEMA');
 const {delivery={},analysis_mode='strict',question,...request}=args;
 if(question!==undefined&&(typeof question!=='string'||question.length>500))bad('E_SCHEMA');
 if(!delivery||typeof delivery!=='object'||Array.isArray(delivery)||Object.keys(delivery).some(k=>!['view','section','page_size','cursor'].includes(k)))bad('E_SCHEMA');
 if(!['strict','research'].includes(analysis_mode))bad('E_SCHEMA');
 const view=delivery.view??'summary';
 if(!['summary','sections','claims','timeline','audit','reasoning','research','knowledge','evidence_pack','legacy'].includes(view))bad('E_SCHEMA');
 if(delivery.section!==undefined&&typeof delivery.section!=='string')bad('E_SCHEMA');
 if(view==='summary'&&(delivery.cursor!==undefined||delivery.section!==undefined||delivery.page_size!==undefined))bad('E_SCHEMA');
 if(['research','knowledge'].includes(view)&&analysis_mode!=='research')bad('E_RESEARCH_OPT_IN');
 normalizePaipanRequest(request);
 if(view==='knowledge'&&![undefined,'all','朱鹊桥'].includes(request.analysis_school))bad('E_SCHEMA');
 return {request,delivery,analysis_mode,view,question};
}
const valueText=x=>x===undefined?'未提供':typeof x==='object'?JSON.stringify(x):String(x);
const located=(p,names)=>p.flatMap((x,i)=>{const out=[];if(names.includes(x.ss))out.push(positions[i]+'天干'+x.gan+'为'+x.ss);(x.cgss||[]).forEach((s,j)=>{if(names.includes(s))out.push(positions[i]+'地支'+x.zhi+'藏'+(x.cg||[])[j]+'为'+s);});return out;});
function evidenceOf(rule){return {rule_id:rule.rule_id,title:rule.title,systems:rule.systems,source_id:rule.source_id,source_sha256:rule.source_sha256,pages:rule.pages,card_blob_sha:rule.card_blob_sha,knowledge_commit:lock.commit};}
const cite=id=>evidenceOf(lock.rules.find(rule=>rule.rule_id===id));

function reasoningRecords(chart,timeline,mode){
 const zg=zhengGuanPattern(chart,cite);
 const qs=qiShaPattern(chart,cite);
 const cai=caiShiPattern(chart,cite);
 const sg=shangGuanPatternCandidates(chart,cite);
 const ys=yinShouCandidates(chart,cite);
 const primary=zg[0]||qs[0]||cai[0]||sg[0]||ys[0]||null;
 const patternName=(primary&&primary.pattern)||null;
 const formed=!!(primary&&((primary.formation&&primary.formation.result==='pass')||(primary.checks||[]).some(c=>c.id==='formation'&&c.result==='pass')));
 return [
  ...shenSupportReasoning(chart,cite), ...liangSeasonalReasoning(chart,cite),
  ...yuanhaiReasoning(chart,timeline,cite), ...strengthSeasonal(chart,cite),
  ...changShengMonth(chart,cite), ...rootsPeersObservation(chart,cite),
  ...zg.map(record=>{
   const classical=mode==='research' ? officerResearchText(record) : undefined;
   return classical ? {...record,classical} : record;
  }), ...qs, ...cai,
  ...(mode==='research' ? sealMonthResearch(chart,cite) : []),
  ...tiaohouLookup(chart,cite), ...xijiConditional(chart,cite), ...integratedBazi(chart,timeline,cite),
  ...zhuqiaoStrength(chart,cite), ...zhuqiaoTimeline(chart,timeline), ...gejuConditionRecord(chart,patternName,formed), ...qiyunCaliber(chart), ...suiyunBinglin(chart,timeline),
  ...deLingCandidates(chart,cite), ...deDiCandidates(chart,cite),
  ...deShiCandidates(chart,cite), ...zhiHuaCandidates(chart,cite),
  ...sg, ...ys,
 ];
}

export function readingDomainEvidence(chart) {
 return domainConditions(chart).map(record=>({...record,citations:[cite(record.rule_id)]}));
}

function model(request,mode,knowledgeScope,view,question){
 const chart=paipan(request), facts=chart.facts,p=facts.pillars;
 const audit=legacyCall('wenzhen_analyze',request);
 const retrieval=lookupReadingKnowledge(chart,{question});
 const scoped=scopedGeju(chart);
 const approved=[...(audit.analysis||[]),...scoped];
 const claims=p.map((x,i)=>({id:'pillar-'+i,kind:'calculated_fact',domain:'命盘',text:positions[i]+'为'+x.gz+'，天干十神为'+x.ss+'，藏干'+(x.cg||[]).join('、')+'，对应十神'+(x.cgss||[]).join('、')+'。',facts:['pillars.'+i],value:x,conditions:[{name:'frozen_core_fact',result:'pass'}],citations:[]}));
 for(const r of approved){claims.push({id:r.rule_id,kind:'approved_limited',domain:'结构',text:r.claim+'（'+r.scope+'）',facts:['pillars'],conditions:scoped.find(x=>x.rule_id===r.rule_id)?.checks||audit.rule_evaluations.find(x=>x.rule_id===r.rule_id)?.checks||[],citations:[evidenceOf(lock.rules.find(x=>x.rule_id===r.rule_id))],decision:r});}
 const reviews=readingDomainEvidence(chart);
 const sections=[];const section=(id,title,text,claim_ids=[])=>sections.push({id,title,text,claim_ids,status:['overview','ten-gods','timeline'].includes(id)?'calculated_facts':id==='structure'?'approved_limited':id==='advice'?'general_practical_context':'insufficient_evidence'});
 section('overview','命局概述',(request.calendar==='lunar'?'农历（'+(request.lunar_is_leap?'闰月':'非闰月')+'）':'公历')+'输入'+request.birth_datetime+'，'+(request.sex==='male'?'男命':'女命')+'。本盘采用固定东八区，'+(request.true_solar_time==='on'?'启用':'不启用')+'真太阳时。晚子时选项为'+request.late_zi+'：'+(request.late_zi==='on'?'23:00至24:00日柱按当日':'23:00起日柱进次日')+'；时干仍依引擎既定口径。四柱为'+p.map(x=>x.gz).join('、')+'，以日干'+p[2].gan+'为观察中心。月令为'+p[1].zhi+'。这是干支和十神的计算结果；十神名称不等于现实人格或命运。',claims.slice(0,4).map(x=>x.id));
 section('ten-gods','十神与藏干',claims.slice(0,4).map(x=>x.text).join('\n')+'\n天干为明见、藏干为支内所藏，不能把出现次数直接当作旺衰分数；日柱天干的“元男／元女”是日主标记。',claims.slice(0,4).map(x=>x.id));
 const structure=approved.filter(r=>['BZ-RULE-000006','BZ-RULE-000008','BZ-RULE-000009'].includes(r.rule_id));
 section('structure','命盘结构',structure.length?structure.map(r=>r.claim).join('\n'):'在当前所选流派和已编码规则内，没有可正式陈述的合冲结构判断；这不等于命盘没有其他关系。',structure.map(x=>x.rule_id));
 section('strength','旺衰与格局','月令'+p[1].zhi+'的主气十神为'+(p[1].cgss||[])[0]+'。已批准卡片没有提供完整、无冲突的旺衰与格局可执行条件，不能据此定身旺身弱或成格。旧朱鹊桥三判准及取格顺序可在研究视图核对，仍属未审核候选，不能与沈氏月令取格混算。窄范围补充：按所选流派及来源覆盖列出已核对的盘面观察，逐条件证据可在 reasoning 视图复核。');
 section('useful','调候与喜忌','以日干'+p[2].gan+'、月支'+p[1].zhi+'可以检索旧调候表，但调候用神、扶抑用神和格局用神不是同一概念。'+(()=>{const t=tiaohouLookup(chart,id=>evidenceOf(lock.rules.find(rule=>rule.rule_id===id)))[0];return t&&t.yongshen_candidates.length?'调候表定候选「'+t.yongshen_candidates.join('、')+'」（lookup_only，成立与否待透藏旺衰证据）。':'调候表未覆盖该干支组合（缺口如实标注）。'})()+'当前没有同时满足审核、条件和反证核验的正式取用结论；不将某五行直接标作人生喜忌。研究结果单列，不能作为已经核准的建议。');
 const domains=[
 ['personality','性格',['比肩','劫财','食神','伤官'],'不能从十神落位直接断定人格，应与实际行为经验核对'],
 ['parents','父母',['正印','偏印','正财','偏财'],'星与宫位须按同一体系核验；现有批准条件不足以判断父母关系或亲属遭遇'],
 ['siblings','兄弟姐妹',['比肩','劫财'],'同类十神出现不等于兄弟姐妹数量、性别或助力，现有批准条件不足以判断手足关系'],
 ['marriage','婚恋',['正官','七杀','正财','偏财'],'性别和日支已明确，但配偶星、宫位、合冲须按同一流派核验，不能据单星断结婚或离婚'],
 ['children','子女',['食神','伤官'],'食伤出现与否不能证明子女数量、性别、生育能力或具体生育年份'],
 ['career','事业',['正官','七杀','正印','偏印','食神','伤官'],'官杀、印星、食伤只是传统分析入口，尚不足以认定职业、职位、成功或失业'],
 ['wealth','财运',['正财','偏财','比肩','劫财'],'财星落位不能等同收入、资产或投资收益；未核准喜忌前不作财富等级判断']];
 for(const [id,title,names,limit] of domains){const locations=located(p,names);section(id,title,'本盘可核对的相关十神落位：'+(locations.length?locations.join('；'):'四柱天干及所列藏干未见这些十神')+'。\n'+limit+'。');}
 section('health','健康相关传统解读','本盘日主为'+p[2].gan+'，传统五行关联不构成医学证据。现有规则没有获准的个体健康推断条件，因此不推断疾病、寿命或器官风险；身体不适应按实际症状就医。');
 const timeline=timingRecords(chart,request);
 const dates=timeline.filter(r=>r.kind==='solar_term_year');
 section('timeline','大运与流年','参考公历年为'+request.ref_year+'。以下时刻为引擎计算显示值；节气判断按分钟，起运秒值尚无独立复核。区间左含右不含；同一年跨交运日可涉及两步运，不按整年归为一步。\n十二步大运：\n'+timeline.filter(r=>r.kind==='calculated_timing').map(r=>'第'+(r.index+1)+'步 '+r.gz+'：'+r.start_inclusive+' 起，'+(r.end_exclusive?'至 '+r.end_exclusive+' 前':'后续换运界未列')+'；天干十神'+r.ss+'、地支十神'+r.ssZhi+'。').join('\n')+'\n逐年：\n'+dates.map(r=>r.year+'立春年为'+r.gz+'：'+r.start_inclusive+' 至 '+r.end_exclusive+'；重叠大运'+(r.dayun_overlaps.map(d=>d.gz+'（'+d.overlap_start+'至'+d.overlap_end+'）').join('、')||'尚未进入所列大运')+'。').join('\n')+'\n节气表至2100年；跨出表界的立春年不外推。具体干支结构和完整时间记录详见 timeline 分页；这里只陈述计算结构，不能从某年合冲直接推断人生事件。起运秒值仍缺独立复核。');
 section('advice','实际建议','可先核对出生时刻、性别、真太阳时和晚子时选项；这些会影响命盘。若希望进一步传统研读，应逐条核验旺衰、格局和取用所属流派，再考虑领域推论。当前报告可用于理解盘面和整理问题，不据此作医疗、投资或婚姻决定。');
 section('limitations','重要局限','本报告为确定性离线阅读版：排盘计算不等于人生预测，定义和合冲结构不等于吉凶。适用固定东八区与已列时间选项，历史时区和夏令时不在支持范围；起运秒值与可选附加盘仍保留各自验证状态。旺衰、格局、调候和领域推论证据尚未完整审核，人工传统专业复核尚未进行。');
 for(const review of reviews){const target=sections.find(s=>s.id===review.domain);if(target){target.text+='\n'+review.text;target.claim_ids.push(review.id);}}
 if(scoped.length){const target=sections.find(s=>s.id==='strength');target.text+='\n'+scoped[0].claim;target.claim_ids.push(scoped[0].rule_id);}
 const reasoning = ['reasoning','evidence_pack'].includes(view) ? reasoningRecords(chart,timeline,mode) : [];
 const observed = view==='summary'||view==='sections'
  ? [...strengthSeasonal(chart,cite), ...changShengMonth(chart,cite), ...rootsPeersObservation(chart,cite)]
  : [];
 const observations = observed.map(record=>({
  id:record.id, school:record.school, status:record.status, text:record.interpretation,
  facts_paths:record.facts_paths, rule_ids:record.citations.map(citation=>citation.rule_id),
 }));
 if (observations.length) {
  const strength = sections.find(section=>section.id==='strength');
  strength.reasoning_ids = observations.map(record=>record.id);
  strength.text += '\n'+observations.map(record=>'【'+record.school+'】'+record.text).join('\n');
 }
 // 检索→正文贯通：把本盘命中的已批卡按领域标注进章节文本；判定状态来自逐卡决策，
 // 只陈述「检索命中+判定状态」，不把命中升级为完整解读。
 const decisionById=new Map(audit.rule_evaluations.map(d=>[d.rule_id,d.condition_result]));
 const ruleById=new Map(lock.rules.map(r=>[r.rule_id,r]));
 const sectionByRule={'BZ-RULE-000022':'career','BZ-RULE-000023':'career','BZ-RULE-000024':'parents','BZ-RULE-000025':'wealth','BZ-RULE-000026':'personality'};
 const sectionHits=new Map();
 for(const topic of retrieval.topics){
  const monthTopic=topic.facts_paths.includes('/facts/pillars/1/cgss/0');
  for(const id of topic.rule_ids){
   if(!ruleById.has(id))continue;
   const adds=[sectionByRule[id]];
   if(monthTopic)adds.push('strength'); // 月令主气主题同时作为格局/旺衰章检索依据
   for(const sec of adds){
    if(!sec)continue;
    if(!sectionHits.has(sec))sectionHits.set(sec,new Map());
    sectionHits.get(sec).set(id,decisionById.get(id)??'not_evaluated');
   }
  }
 }
 for(const [secId,hits] of sectionHits){
  const target=sections.find(s=>s.id===secId);
  if(!target)continue;
  target.text+='\n检索命中已批卡：'+[...hits].map(([id,res])=>{
   const rule=ruleById.get(id);
   return id+'《'+rule.title+'》判定'+res+'（'+rule.pages.join('/')+'）';
  }).join('；')+'。检索按本盘十神与月令主气查已批目录；判定状态是逐卡条件结论，不代表完整解读成立。';
  target.retrieval_ids=[...hits.keys()];
 }
 let research=[];
 let knowledge=[];
 if(mode==='research'){
  const legacy=cast({...normalizePaipanRequest(request),caliber:'zhuqiao'});
  if(JSON.stringify(legacy.pillars)!==JSON.stringify(p))bad('E_RESEARCH_FACT_MISMATCH');
  if(knowledgeScope!==undefined) knowledge=knowledgeRecords(legacy.reading?.brief,knowledgeScope);
  if(['sections','claims','evidence_pack'].includes(view)){
   const evidence=researchSectionEvidence(chart,legacy.reading?.brief,question,retrieval.question_scope);
   const target=sections.find(section=>section.id===evidence.section);
   target.research_evidence={status:evidence.status,citations:evidence.citations};
   if(!evidence.citations.length){
    target.text+='\n研究证据缺口（'+evidence.status+'）：当前问题及流派下未取得可引用的研究材料。';
   }
   for(const citation of evidence.citations){
    const id='research-source-'+citation.id;
    const locator=typeof citation.locator==='string' ? citation.locator : 'PDF '+citation.locator.pdf_page+'，判据第 '+citation.locator.line+' 行';
    const excerpt=citation.excerpt+(citation.excerpt_truncated ? '…' : '');
    const text='研究候选 '+citation.id+'《'+citation.source+'》（'+locator+'）：「'+excerpt+'」。'
     +(citation.relevance==='natal_candidate' ? '本命检索已匹配候选，仍需复核行内条件与反例。' : '词法或盘面定位命中，适用条件与反例待复核。');
    target.text+='\n'+text;
    target.claim_ids.push(id);
    claims.push({id,kind:'research_only',domain:target.id,text,facts:['pillars'],
     conditions:[{name:'applicability_and_counterevidence',result:'pending_review'}],citations:[citation]});
   }
  }
  for(const [name,result] of Object.entries(legacy.reading||{}))research.push({id:'legacy-'+name,status:'research_only',school:name==='tiaohou'?'穷通宝鉴':name==='strength'?'朱鹊桥':'legacy_mixed_unreviewed',warning:'未经现行规则卡审核；仅供条件、原始出处和缺口研究，不进入正式结论。',result});
 }
 return {chart,claims:[...claims,...reviews],sections,timeline,research,audit,knowledge,reasoning,observations,retrieval,question};
}
function evidenceRecords(m) {
 return [
  {id:'facts',kind:'calculated_facts',facts:m.chart.facts,caveats:m.chart.caveats},
  ...m.claims.map(claim=>({...claim,id:'claim-'+claim.id})),
  ...m.audit.rule_evaluations.map(decision=>({
   id:'decision-'+decision.rule_id,kind:'rule_evaluation',decision,
   citations:[cite(decision.rule_id)],
  })),
  ...m.reasoning.map(record=>({...record,id:'observation-'+record.id,kind:'source_bound_observation'})),
  ...m.timeline.map(record=>({...record,id:'timing-'+record.id})),
  {id:'knowledge-retrieval',kind:'knowledge_retrieval',result:m.retrieval},
  {id:'knowledge-retrieval-deep',kind:'knowledge_retrieval_deep',result:lookupReadingKnowledge(m.chart,{deep:true,lock,question:m.question}),
   note:'deep 记录附每张命中已批卡的结构化元数据（标题/条件/排除/页锚）；不含卡片正文。'},
  {id:'decision-brief',kind:'decision_support',result:decisionBrief(m.chart,m.reasoning,{timeline:m.timeline,gejuName:(scopedGeju(m.chart).map(x=>x.name).filter(Boolean)[0]||null)})},
  {id:'classic-passages',kind:'classic_passages',
   result: m.question ? searchClassics({question:m.question,chart:{pillars:(m.chart.facts.pillars||[]).map(p=>p.gz),dayGan:(m.chart.facts.pillars[2]||{}).gan,monthZhi:(m.chart.facts.pillars[1]||{}).zhi,geju:(scopedGeju(m.chart).map(x=>x.name).filter(Boolean)[0]||null)},system:'bazi',limit:6}) : [],
   note:'按问题与四柱从 8 部公版古籍检索的原文段（逐条 locator/prov）；仅证据，不生成断语；无 question 时不检索。'},
  {id:'coverage',kind:'limitations',unresolved:m.audit.unresolved,human_review:'NOT_RUN'},
  ...m.research,
 ];
}

export function readingCall(name,args){
 const {request,delivery,analysis_mode,view,question}=options(args);
 if(view==='legacy'){const r=legacyCall('wenzhen_'+name,request);return name==='report'?{...r,markdown:r.markdown.replace(/^# Wenzhen /,'# corplay ')}:r;}
 const m=model(request,analysis_mode,view==='knowledge'?(delivery.section??'natal'):undefined,view,question);
 const identity={facts_sha256:hash(JSON.stringify(m.chart.facts)),core_fingerprint:m.chart.engine.fingerprint,approved_lock_sha256:hash(lock),analysis_sha256:ANALYSIS_ID,knowledge_commit:lock.commit,input_sha256:hash(question===undefined ? request : {...request,question}),mode:analysis_mode};
 const common={api_version:'corplay.'+name+'.v2',status:'RULE_COVERAGE_PARTIAL',truncated:false,identity,school:request.analysis_school||'all',analysis_mode,scope:{facts:'computed',traditional:'limited_to_reviewed_conditions',research:'unreviewed_separate',human_review:'NOT_RUN',scientific_prediction:false}};
 const requestedSection=m.retrieval.question_scope?.section;
 const outline=m.sections.map(({id,title,status})=>({id,title,status}));
 if(view==='summary'){
  return {...common,view,observations:m.observations,knowledge_retrieval:m.retrieval,summary:m.sections[0].text+'\n已核对四柱十神、藏干和有限结构。旺衰、格局、喜忌及人生领域判断仍有证据缺口，不能称作完整专业解读。',sections:outline,available_views:['sections','claims','timeline','audit','reasoning','evidence_pack',...(analysis_mode==='research'?['research','knowledge']:[])],read_more:{delivery:{view:'sections',page_size:2,...(requestedSection ? {section:requestedSection} : {})},instruction:'用同一请求获取章节分页，将 next_cursor 原样填入 delivery.cursor，直到 complete=true；研究视图必须显式 analysis_mode=research。'}};
 }
 let records={sections:m.sections,claims:m.claims,timeline:m.timeline,audit:[{id:'technical-audit',result:m.audit}],research:m.research,knowledge:m.knowledge}[view];
 if(view==='reasoning')records=m.reasoning;
 if(view==='evidence_pack')records=evidenceRecords(m);
 if(view!=='knowledge'&&delivery.section!==undefined){if(!['sections','reasoning','evidence_pack'].includes(view)||!records.some(r=>r.id===delivery.section))bad('E_SCHEMA');records=records.filter(r=>r.id===delivery.section);}
 const result={...common,view,...page(records,identity,{view,section:delivery.section??null},delivery)};
 if(Buffer.byteLength(JSON.stringify({isError:false,content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result}))>16384)bad('E_RESPONSE_BUDGET');
 return result;
}
