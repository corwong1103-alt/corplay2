import { createRequire, isBuiltin } from 'node:module';
import { searchClassics, topicCatalog, topicEntries } from './classic-search.mjs';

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
