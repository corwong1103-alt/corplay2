import { createRequire, isBuiltin } from 'node:module';
import { searchClassics, topicCatalog, topicEntries, termsOf } from './classic-search.mjs';

import { knowledgeRule } from './reading-knowledge.mjs';

const requireHere = createRequire(import.meta.url);
export const knowledgeResearchEnabled = process.env.CORPLAY_ENABLE_RESEARCH_KNOWLEDGE !== '0' && isBuiltin('node:sqlite');
const strings = ['term','system','school','source_id','review_status','collection','domain','license'];

export function knowledgeResearchDefinition() {
  return {
    name:'corplay_knowledge',
    description:'本地规则元数据检索（规则ID/来源/条件摘要）+ 公版古籍段落检索。传 question 与 pillars 时追加 classics（8 部公版古籍按盘按题命中，带 locator/prov）；只做定位与取证，不生成断语。',
    inputSchema:{
      type:'object',
      additionalProperties:false,
      properties:{
        ...Object.fromEntries(strings.map(key=>[key,{type:'string',maxLength:120}])),
        question:{type:'string',maxLength:500},
        topic:{type:'string',maxLength:60},
        pillars:{type:'array',items:{type:'string',minLength:2,maxLength:2},maxItems:4},
        index_version:{type:'string',pattern:'^[a-f0-9]{64}$'},
        limit:{type:'integer',minimum:1,maximum:20},
        offset:{type:'integer',minimum:0,maximum:100000},
      },
    },
  };
}

export function knowledgeResearchCall(args) {
  const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
  const { searchKnowledge } = requireHere('../knowledge/search.mjs');
  // searchKnowledge 只接受元数据检索字段；question/pillars 仅用于古籍分支，不能透传。
  // 只透传非空值：显式 null/undefined 会被 searchKnowledge 判为非法查询。
  const baseArgs = {};
  for (const key of [...strings, 'index_version', 'limit', 'offset']) {
    if (input[key] !== undefined && input[key] !== null && input[key] !== '') baseArgs[key] = input[key];
  }
  let result;
  try {
    result = searchKnowledge(baseArgs, { indexPath: process.env.CORPLAY_KNOWLEDGE_INDEX });
  } catch (e) {
    // 元数据检索失败不阻断古籍取证；把错误如实带回，不吞掉。
    result = { status: 'error', error: { code: e.code || 'E_KNOWLEDGE', message: e.message || String(e) } };
  }
  // 主题浏览：传 topic（或 topic:'list'）时返回该主题的原文段，不触发词法检索
  const topic = typeof input.topic === 'string' ? input.topic.trim() : '';
  if (topic) {
    try {
      if (topic === 'list' || topic === '*') return { ...result, topics: { catalog: topicCatalog(), status: 'ok' } };
      const entries = topicEntries(topic, { system: typeof input.system === 'string' ? input.system : null, limit: Math.min(Number(input.limit) || 20, 20) });
      return { ...result, topic_index: { topic, entries, status: entries.length ? 'ok' : 'no_match' } };
    } catch (e) {
      return { ...result, topic_index: { topic, entries: [], status: 'unavailable', error: e.message || String(e) } };
    }
  }
  const question = typeof input.question === 'string' ? input.question.trim() : '';
  const pillars = Array.isArray(input.pillars) ? input.pillars.filter((x) => typeof x === 'string') : [];
  if (question || pillars.length) {
    try {
      const hits = searchClassics({
        question,
        chart: { pillars },
        system: typeof input.system === 'string' ? input.system : null,
        limit: Math.min(Number(input.limit) || 5, 5),
      });
      return { ...result, classics: { question, hits, catalog: 'data/classics/catalog.json', status: hits.length ? 'hit' : 'no_match' } };
    } catch (e) {
      return { ...result, classics: { question, hits: [], status: 'unavailable', error: e.message || String(e) } };
    }
  }
  return result;
}

const evidenceSelectors = {term:120, topic:60, question:500, body_id:120};
const searchOptions = [...strings.filter(key => key !== 'term'), 'limit', 'offset', 'index_version'];

export function evidenceDefinition(tool) {
  return {
    ...tool,
    description:'查询规则或语料 ID，或使用 term（关键词）、topic（主题）、question（问题）检索本地索引。用 body_id 读取本地可提供的完整规则。',
    inputSchema:{
      type:'object',
      oneOf:[
        tool.inputSchema,
        ...Object.entries(evidenceSelectors).map(([key,maxLength])=>({
          type:'object', additionalProperties:false, required:[key],
          properties:{
            [key]:{type:'string', minLength:1, maxLength},
            ...Object.fromEntries((key==='body_id' ? ['collection','index_version'] : searchOptions)
              .map(option=>[option,knowledgeResearchDefinition().inputSchema.properties[option]])),
          },
        })),
      ],
    },
  };
}

export function isKnowledgeEvidence(args) {
  return args && Object.keys(evidenceSelectors).some(key=>Object.hasOwn(args,key));
}

export function knowledgeEvidence(args) {
  const selectors = Object.keys(evidenceSelectors).filter(key=>Object.hasOwn(args,key));
  const [selector] = selectors;
  const value = args[selector];
  const allowed = selector==='body_id' ? ['collection','index_version'] : searchOptions;
  if (selectors.length!==1 || typeof value!=='string' || !value.trim() ||
      value.length>evidenceSelectors[selector] || value.includes('\0') ||
      Object.keys(args).some(key=>key!==selector && !allowed.includes(key))) {
    throw Object.assign(new Error('Invalid evidence request.'),{code:'E_SCHEMA'});
  }
  if (!isBuiltin('node:sqlite')) {
    throw Object.assign(new Error('Knowledge index unavailable.'),{code:'E_KNOWLEDGE_INDEX'});
  }
  const {searchKnowledge} = requireHere('../knowledge/search.mjs');
  const filters = Object.fromEntries(Object.entries(args).filter(([key])=>key!==selector));
  const search = query=>searchKnowledge({...filters,...query},{indexPath:process.env.CORPLAY_KNOWLEDGE_INDEX});
  const api_version = 'corplay.evidence.knowledge.v1';
  if (selector==='body_id') {
    const {items:[item],index_version} = search({id:value.trim(),limit:1});
    const body = item?.collection==='zhuqiao_legacy' ? knowledgeRule(item.id)
      : item?.collection==='source_segments' ? {original_text:item.original_text,normalized_text:item.normalized_text}
      : undefined;
    return {api_version,index_version,status:body ? 'ok' : item ? 'body_unavailable' : 'no_match',
      item:item??null,body:body??null};
  }
  const candidates = selector==='question'
    ? [...new Set([value.trim().length<=120 ? value.trim() : '', ...termsOf(value,{max:8}).map(hit=>hit.term), ...(value.match(/[A-Za-z0-9_-]{2,120}/g)??[]).slice(0,8)])].filter(Boolean)
    : [value.trim()];
  let result;
  let matched_term = null;
  for (const term of candidates) {
    result = search({term});
    if (result.total) { matched_term=term; break; }
  }
  return {api_version,...result,status:matched_term ? 'ok' : 'no_match',matched_term};
}
