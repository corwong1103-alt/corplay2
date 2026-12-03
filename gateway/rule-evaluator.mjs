// Frozen approved registry only. A matched decision authorizes only its stated scope,
// never the complete prose card or a life-event prediction.
const POS=['年柱','月柱','日柱','时柱'];
export const REVIEW_CONFLICTS={
 'BZ-RULE-000050':'卡片元数据为 page_verified，但正文注明未经二次视觉逐字核验；复核前隔离正式应用。'
};
const check=(id,result,reason)=>({id,result,reason});
const definitions={
 'BZ-RULE-000003':{scope:'definition_only',claim:'五行相生顺序为木生火、火生土、土生金、金生水、水生木；相生关系不等于现实中的有利结果。'},
 'BZ-RULE-000012':{scope:'lookup_only',claim:'十二长生按阳顺阴逆、土随火的表定口径查读；不以生旺死绝单独断定吉凶。'},
 'BZ-RULE-000013':{scope:'definition_only',claim:'十神以日干为参照，按阴阳和五行生克标注；名称不单独推出吉凶。'},
 'BZ-RULE-000018':{scope:'calculation_method_only',claim:'大运按年干阴阳及性别定顺逆，以相邻节折算起运；分钟节气判定及秒级折算的限制见命盘，不推导吉凶。'},
 'BZ-RULE-000019':{scope:'lookup_only',claim:'藏干列出地支中的人元；来源歌诀顺序不作为权重，不单靠藏干判定用神或人生事件。'}
};
const structural={
 'BZ-RULE-000006':{field:'zhi',pairs:['子丑','寅亥','卯戌','辰酉','巳申','午未'],label:'六合'},
 'BZ-RULE-000008':{field:'zhi',pairs:['子未','丑午','寅巳','卯辰','申亥','酉戌','子午','丑未','寅申','卯酉','辰戌','巳亥'],label:'六害或六冲'},
 'BZ-RULE-000009':{field:'gan',pairs:['甲己','乙庚','丙辛','丁壬','戊癸'],label:'天干五合'}
};
export function evaluateRules(chart,lock,conflicts={groups:[]}) {
 const school=chart.input.analysis_school||'all',pillars=chart.facts.pillars;
 return lock.rules.map(rule=>{
  const checks=[
   check('approved_registry',rule.status==='approved'&&rule.evidence_level==='page_verified'&&!!rule.source_sha256&&!!rule.card_blob_sha&&rule.pages.length>0?'pass':'fail','批准注册表、页级来源与冻结卡片版本必须齐全'),
   check('school',school==='all'||rule.systems.includes(school)?'pass':'fail','请求流派必须属于卡片标注流派；all 仅并列展示，不合并体系'),
   check('review_consistency',REVIEW_CONFLICTS[rule.rule_id]?'fail':'pass',REVIEW_CONFLICTS[rule.rule_id]||'本次冻结审计未登记证据等级冲突'),
   check('registry_exclusions',rule.exclusions.length?'unknown':'pass',rule.exclusions.length?'注册表排除条件尚未全部机器编码':'注册表未列排除条件；正文限制仍由本次窄范围策略约束')
  ];
  let condition_result='insufficient_evidence',reason='完整自然语言条件及正文限制尚未全部机器编码；不得由十神、数量或单项关系直接推出旺衰、格局、喜忌或人生事件。',scope='none',claim=null,facts_paths=[];
  if(checks.some(c=>c.result==='fail')) {
   condition_result='excluded';reason=checks.filter(c=>c.result==='fail').map(c=>c.reason).join('；');
  } else if(!checks.some(c=>c.result==='unknown')&&definitions[rule.rule_id]) {
   const d=definitions[rule.rule_id];
   const permitted=rule.uses.includes(d.scope==='calculation_method_only'?'interpretation':'definition');
   checks.push(check('permitted_scope',permitted?'pass':'fail','注册表须允许本次定义、查表或起运方法用途'));
   if(permitted) {condition_result='matched';scope=d.scope;claim=d.claim;reason='只应用所列定义/查表/计算方法；不声称整张卡片的综合判断已成立。';facts_paths=rule.rule_id==='BZ-RULE-000018'?['/facts/yun']:['/facts/pillars'];}
   else {condition_result='excluded';reason='批准用途不允许此范围应用';}
  } else if(!checks.some(c=>c.result==='unknown')&&structural[rule.rule_id]&&rule.uses.includes('definition')) {
   const s=structural[rule.rule_id],matches=[];
   for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
    const pair=pillars[i][s.field]+pillars[j][s.field];
    if(s.pairs.some(p=>p===pair||p===pair[1]+pair[0]))matches.push(POS[i]+pillars[i][s.field]+'与'+POS[j]+pillars[j][s.field]);
   }
   checks.push(check('natal_pair_presence',matches.length?'pass':'fail','只检查本命四柱，不扩展到未指定岁运'));
   condition_result=matches.length?'matched':'not_matched';scope='structure_only';
   reason=matches.length?'命中结构定义；未判断合化、力量、合绊、救应与吉凶。':'本命四柱未出现该组配对；不能解释为未来不存在。';
   if(matches.length)claim=matches.join('；')+'存在'+s.label+'配对。只标注结构，不自动合化、不推断现实事件。';
   facts_paths=['/facts/pillars'];
  } else {
   checks.push(check('full_conditions_encoded','unknown','缺少批准的完整条件或可靠的旺衰、调候、格局与排除条件评价器'));
  }
  return {...rule,conflict_groups:conflicts.groups.filter(g=>g.rule_ids.includes(rule.rule_id)).map(g=>g.id),condition_result,reason,checks,scope,claim,facts_paths,
   condition_basis:reason,claim_strength:'traditional_conditional',
   limitations:['本次决定仅授权 scope 指定范围，未授权卡片全部结论。','不同流派并列保留来源；未求共同吉凶。']};
 });
}
