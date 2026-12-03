import { readFileSync } from 'node:fs';
import { paipan } from './paipan.mjs';
import { raise } from './errors.mjs';
import {evaluateRules,REVIEW_CONFLICTS} from './rule-evaluator.mjs';
const requestSchema=JSON.parse(readFileSync(new URL('../contracts/v1/paipan.request.schema.json',import.meta.url)));
const lock=JSON.parse(readFileSync(new URL('./knowledge-lock.json',import.meta.url)));
const conflicts=JSON.parse(readFileSync(new URL('./conflict-lock.json',import.meta.url)));
const corpus=JSON.parse(readFileSync(new URL('./corpus-lock.json',import.meta.url)));
const ruleEvidenceSchema={type:'object',additionalProperties:false,required:['rule_ids'],properties:{rule_ids:{type:'array',minItems:1,maxItems:26,uniqueItems:true,items:{type:'string',pattern:'^BZ-RULE-[0-9]{6}$'}}}};
const evidenceSchema={type:'object',additionalProperties:false,properties:{rule_ids:ruleEvidenceSchema.properties.rule_ids,corpus_ids:{type:'array',minItems:1,maxItems:3,uniqueItems:true,items:{type:'string',pattern:'^WZ-CLS-[0-9]{6}$'}}},oneOf:[{required:['rule_ids'],not:{required:['corpus_ids']}},{required:['corpus_ids'],not:{required:['rule_ids']}}]};
export function toolDefinitions() {
 return ['paipan','analyze','report','evidence'].map(name=>({name:'wenzhen_'+name,description:{paipan:'确定性四柱与十二步大运；固定UTC+08，不接受未知时辰。',analyze:'已批准规则的条件化说明；未编码或证据不足的判断明确标记。',report:'完整基础命盘与中文文化参考报告；不预测真实人生。',evidence:'只读查询已批准规则的来源、页码和用途，不提供古籍全文。'}[name],inputSchema:name==='evidence'?evidenceSchema:requestSchema,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}}));
}
function evidence(args) {
 if(args&&Object.keys(args).length===1&&Array.isArray(args.corpus_ids)) {
  if(args.corpus_ids.length<1||args.corpus_ids.length>3||new Set(args.corpus_ids).size!==args.corpus_ids.length)raise('E_SCHEMA');
  const selected=args.corpus_ids.map(id=>corpus.chapters.find(c=>c.corpus_id===id));
  if(selected.some(c=>!c))raise('E_NOT_SUPPORTED');
  return {api_version:'wenzhen.evidence.v1',status:'partial',knowledge_commit:lock.commit,knowledge_conflicts:conflicts,corpus_commit:corpus.commit,evidence:[],navigation:selected,limitations:['未校勘章节只提供元数据导航；不可替代已批准规则的印本页证据。']};
 }
 if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>k!=='rule_ids')||!Array.isArray(args.rule_ids)||args.rule_ids.length<1||args.rule_ids.length>26||new Set(args.rule_ids).size!==args.rule_ids.length) raise('E_SCHEMA');
 const selected=args.rule_ids.map(id=>lock.rules.find(r=>r.rule_id===id));
 if(selected.some(r=>!r||r.status!=='approved'||!r.pages.length||!r.source_sha256)) raise('E_NOT_SUPPORTED');
 const limitations=selected.filter(r=>REVIEW_CONFLICTS[r.rule_id]).map(r=>r.rule_id+'：'+REVIEW_CONFLICTS[r.rule_id]);
 return {api_version:'wenzhen.evidence.v1',status:limitations.length?'partial':'ok',knowledge_commit:lock.commit,knowledge_conflicts:conflicts,evidence:selected.map(r=>({...r,application_status:REVIEW_CONFLICTS[r.rule_id]?'quarantined':'scope_evaluation_required'})),navigation:[],limitations};
}
function analyze(chart) {
 const rule_evaluations=evaluateRules(chart,lock,conflicts);
 const analysis=rule_evaluations.filter(r=>r.condition_result==='matched');
 return {api_version:'wenzhen.analyze.v1',status:'partial',chart,knowledge_commit:lock.commit,knowledge_conflicts:conflicts,analysis,rule_evaluations,unresolved:[
 {capability:'conditional_rules',status:'insufficient_evidence',reason:'逐卡判定见 rule_evaluations；匹配只允许所列 scope，不代表整卡综合判断成立。',rule_ids:rule_evaluations.filter(r=>r.condition_result!=='matched').map(r=>r.rule_id)},
 {capability:'life_prediction',status:'unsupported',reason:'传统规则不构成经科学验证的现实预测。'},
 {capability:'corpus_quotes',status:'insufficient_evidence',reason:'古籍索引仅用于定位，正文未校勘与授权审查，不作为自动正式断语。'}
 ]};
}
function render(result) {
 const c=result.chart, f=c.facts, i=c.input;
 const loc=x=>x ? [x.y,x.m,x.d].join('-')+' '+[x.h,x.mi,x.s].join(':') : '未提供';
 const display=x=>Array.isArray(x)?x.join('、'):String(x??'未提供');
 const pos={year:'年柱',month:'月柱',day:'日柱',hour:'时柱'};
 const e=f.extras||{},resolved=f.resolved||{};
 return ['# Wenzhen 中文命盘报告','','传统命理文化参考，不构成科学验证的预测或现实决策依据。','',
 '## 输入与历法口径',
 '录入：'+i.calendar+' '+i.birth_datetime+'；性别：'+i.sex+'；精度：'+i.time_precision,
 '经度：'+i.longitude+'；真太阳时：'+i.true_solar_time+'；晚子时：'+i.late_zi+'；节气源：'+i.jieqi_source,
 '流派：'+(i.analysis_school||'all（按来源并列，不合并体系）')+'；人元司令：'+(i.rysl||'zipingzhenquan'),
 '参考年：'+i.ref_year+'；固定 UTC+08；不处理历史 IANA/DST；节气以分钟比较。',
 ...(i.calendar==='lunar'?['农历闰月：'+i.lunar_is_leap]:[]),
 '引擎：'+c.engine.version+'；版本指纹：'+c.engine.fingerprint,
 '','## 规范化时间与农历',
 '民用墙钟：'+loc(resolved.civil)+'；计算墙钟：'+loc(resolved.trueSolar)+'；修正秒数：'+display(resolved.offsetSec),
 '农历：'+(resolved.lunar?resolved.lunar.y+'年'+(resolved.lunar.isLeap?'闰':'')+resolved.lunar.m+'月'+resolved.lunar.d+'日':'未提供'),
 '日界实际应用：'+display(resolved.dayBoundary?.applied),
 '前一节气：'+(resolved.jieqi?.prev?.name||'未提供')+' '+loc(resolved.jieqi?.prev?.at)+'；后一节气：'+(resolved.jieqi?.next?.name||'未提供')+' '+loc(resolved.jieqi?.next?.at),
 '','## 四柱明细','四柱：'+f.pillars.map(p=>p.gz).join(' '),
 '| 位置 | 干支 | 天干十神 | 藏干 | 藏干十神 | 长生 | 自坐 | 纳音 | 空亡 | 神煞 |',
 '|---|---|---|---|---|---|---|---|---|---|',
 ...f.pillars.map(p=>'| '+[pos[p.pos],p.gz,p.ss,display(p.cg),display(p.cgss),p.changSheng,p.ziZuo,p.nayin,p.kongWang,display(p.shensha.map(s=>typeof s==='string'?s:s.name||s.id||'未命名'))].join(' | ')+' |'),
 '','## 附加盘与验证状态',
 ...[['taiyuan','胎元'],['taixi','胎息'],['minggong','命宫'],['shenggong','身宫']].map(([key,label])=>'- '+label+'：'+(e[key]?.gz||'未提供')+'；纳音：'+(e[key]?.nayin||'未提供')+'；验证状态：'+(e.status?.[key]||'UNVERIFIED')),
 '人元司令：'+(e.rysl?.value||'未提供')+'；流派：'+(e.rysl?.school||'未提供')+'；验证状态：'+(e.status?.rysl||'UNVERIFIED'),
 '命卦与称骨：未实现，不填补数值。胎息等UNVERIFIED项目不是已验证预测。',
 '','## 起运与十二步大运',
 '方向：'+f.yun.direction+'；计算起运时刻（完整秒级参考尚不足）：'+loc(f.yun.start)+'；交运：'+f.yun.jiaoYun,
 '| 大运 | 起始岁数 | 截止岁数 | 起运时刻 | 天干十神 | 地支十神 |',
 '|---|---:|---:|---|---|---|',
 ...f.yun.dayun.map(d=>'| '+[d.gz,d.startAge,d.endAge,loc(d.startAt),d.ss,d.ssZhi].join(' | ')+' |'),
 '','## 已审核传统定义与结构',
 ...result.analysis.map(a=>'- '+a.claim+' ['+a.rule_id+' / '+a.source_id+' / '+a.pages.join(',')+'；'+a.scope+'；'+a.systems.join('、')+']'),
 '','## 规则逐项判定',
 ...result.rule_evaluations.map(d=>'- '+d.rule_id+' '+d.title+'：'+d.condition_result+'；'+d.reason+'；适用条件：'+d.conditions.join('；')+'；注册表排除条件：'+(d.exclusions.join('；')||'未列出')+'；检查：'+d.checks.map(c=>c.id+'='+c.result).join('，')),
 '','## 证据与流派边界',
 '知识库冻结提交：'+result.knowledge_commit+'；本报告不自动提升候选卡片或未校勘古籍为正式结论。',
 ...result.rule_evaluations.map(d=>'- '+d.rule_id+'：'+d.systems.join('、')+'；'+d.source_id+' '+d.pages.join(',')+'；来源 SHA256 '+d.source_sha256+'；卡片 blob '+d.card_blob_sha),
 '','## 流派冲突导航（非正式断语）',
 '矩阵状态：'+result.knowledge_conflicts.matrix_status+'；冻结blob：'+result.knowledge_conflicts.matrix_blob_sha,
 ...result.knowledge_conflicts.groups.map(g=>'- '+g.id+' '+g.title+'：'+g.source_status+'；'+g.policy+'；applied=false；仅导航，不形成正式判断。'+(g.unapproved_references.length?' 未批准引用仅定位：'+g.unapproved_references.join('、'):'')),
 '','## 限制与未支持',
 ...result.unresolved.map(x=>'- '+x.capability+'：'+x.status+'；'+x.reason),
 '神煞、空亡、长生与十神是传统标签；不单项推断身体、婚姻、职业、财运或其他真实人生事件。',
 ...c.caveats.map(x=>'- '+x)].join('\n')+'\n';
}
export function callTool(name,args) {
 if(name==='wenzhen_evidence') return evidence(args);
 if(!['wenzhen_paipan','wenzhen_analyze','wenzhen_report'].includes(name)) raise('E_NOT_SUPPORTED');
 const chart=paipan(args);
 if(name==='wenzhen_paipan') return chart;
 const result=analyze(chart);
 return name==='wenzhen_analyze'?result:{...result,api_version:'wenzhen.report.v1',format:'markdown',markdown:render(result)};
}
