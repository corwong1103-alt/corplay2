import {createRequire,isBuiltin} from 'node:module';

const require = createRequire(import.meta.url);
const stagedTerms = new Set(['比肩','劫财','正印','偏印','正官','七杀','正财','偏财','食神','伤官']);

const readingDomains = [
  ['事业','career',/事[業业]|工作|[職职][業业]/], ['财运','wealth',/[財财][運运]/],
  ['父母','parents',/父母/], ['性格','personality',/性格/], ['婚恋','marriage',/婚[戀恋姻]/], ['子女','children',/子女/],
];

const structuralTopics = [
  ['旺衰与通根','strength',/旺[衰弱]|通根|(?:木|火|土|金|水|日主)的根|出生季[節节]|月令|得令/,
    ['地支藏遁歌','五行四时','十神定义']],
  ['调候与喜忌','useful',/[調调]候|扶抑|喜忌|用神/,['调候']],
];

export function matchReadingDomains(question) {
  return question?.trim() ? readingDomains.filter(([, , pattern])=>pattern.test(question)) : [];
}

// deep=true 附加每张已批卡的结构化元数据（标题/用途/上限强度/条件/排除/页锚），
// 全部来自调用方传入的冻结 knowledge-lock，不含卡片正文；供 evidence_pack 消费。
export function lookupReadingKnowledge(chart, {deep=false, lock=null, question}={}) {
  const supported = isBuiltin('node:sqlite');
  if (!supported) return {status:'INDEX_UNAVAILABLE',index_version:null,topics:[]};
  const {searchKnowledge} = require('../knowledge/search.mjs');
  const pillars = chart.facts.pillars;
  const features = [
    [pillars[1].cgss?.[0],'/facts/pillars/1/cgss/0'],
    ...pillars.map(({ss},i)=>[ss,'/facts/pillars/'+i+'/ss']),
  ];
  const terms = new Map();
  for (const [term,path] of features) {
    if (!stagedTerms.has(term)) continue;
    const paths = terms.get(term) ?? [];
    paths.push(path);
    terms.set(term,paths);
  }
  const school = chart.input.analysis_school;
  const scope = {system:'bazi',review_status:'approved_card',...(school && school!=='all' ? {school} : {})};
  const byId = deep && lock ? new Map(lock.rules.map(rule=>[rule.rule_id,rule])) : null;
  let indexVersion = null;
  const topics = Array.from(terms,([term,facts_paths])=>{
    // The strict report uses only the included approved-card allowlist. A user
    // research cache never changes which sources the report can promote.
    const page = searchKnowledge({...scope,term,limit:4});
    indexVersion = page.index_version;
    const topic = {term,facts_paths,rule_ids:[...new Set(page.items.map(item=>item.id))],rules:[]};
    if (byId) {
      topic.rules = topic.rule_ids.map(id=>{
        const rule = byId.get(id);
        return rule ? {
          rule_id:id, title:rule.title, uses:rule.uses, max_claim_strength:rule.max_claim_strength,
          conditions:rule.conditions, exclusions:rule.exclusions, pages:rule.pages, source_id:rule.source_id,
        } : null;
      }).filter(Boolean);
    }
    return topic;
  });
  let question_scope;
  if (question?.trim()) {
    const matched = [...matchReadingDomains(question), ...structuralTopics.filter(([, , pattern])=>pattern.test(question))];
    if (matched.length!==1) question_scope={status:matched.length ? 'ambiguous' : 'no_matching_topic',domains:matched.map(([domain])=>domain),rule_ids:[]};
    else {
      const [[domain,section,,searchTerms]]=matched;
      const pages = searchTerms
        ? searchTerms.map(term=>searchKnowledge({...scope,term,limit:20}))
        : [searchKnowledge({...scope,domain,limit:20})];
      indexVersion ??= pages[0].index_version;
      const rule_ids = [...new Set(pages.flatMap(page=>page.items.map(item=>item.id)))];
      question_scope={status:rule_ids.length ? 'catalogue_matches' : 'no_approved_cards',domain,section,rule_ids};
    }
  }
  return {status:'APPROVED_CATALOG_LOOKUP',index_version:indexVersion,topics,...(question_scope ? {question_scope} : {})};
}
