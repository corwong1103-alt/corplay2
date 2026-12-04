// corplay public adapter. Legacy schemas and deterministic core remain unchanged.
import {callTool as legacyCall,toolDefinitions as legacyDefinitions} from './service.mjs';
import {readFileSync} from 'node:fs';
const readingOutput=JSON.parse(readFileSync(new URL('./reading-response.schema.json',import.meta.url)));
import {readingCall} from './reading.mjs';
import {ziweiResearchAvailable,ziweiResearchDefinition,ziweiResearchCall,compareResearchDefinition,compareResearchCall} from './ziwei-research.mjs';
import {divinationResearchEnabled,divinationResearchDefinition,divinationResearchCall} from './divination-research.mjs';
import {knowledgeResearchEnabled,knowledgeResearchDefinition,knowledgeResearchCall,evidenceDefinition,isKnowledgeEvidence,knowledgeEvidence} from './knowledge-research.mjs';
import {ENGINE} from '../src/index.js';
export const PRODUCT_NAME='corplay';
export const PRODUCT_VERSION='3.0.0';
export const ENGINE_VERSION=ENGINE.version;
export const MCP_ADAPTER_VERSION='3.0.0';
export const CLI_ADAPTER_VERSION='3.0.0';
const commands=['paipan','analyze','evidence','report'];

/**
 * @typedef {object} BirthRequestFields
 * @property {'wenzhen.paipan.v1'} api_version
 * @property {string} birth_datetime 固定东八区墙钟，格式 YYYY-MM-DDTHH:mm:ss。
 * @property {'minute'|'second'} time_precision
 * @property {'male'|'female'} sex
 * @property {480} timezone_offset_minutes
 * @property {number} longitude
 * @property {'on'|'off'} true_solar_time
 * @property {'on'|'off'} late_zi
 * @property {'lunar-js'|'wz'} jieqi_source
 * @property {number} ref_year
 * @property {'zipingzhenquan'|'sanmingtonghui'|'yuanhaiziping'|'shenfengtongkao'|'xingpinghuihai'|'wanyuwu'} [rysl]
 * @property {'渊海子平'|'五行大义'|'朱鹊桥'|'子平真诠'|'梁湘润'|'all'|'李顺祥'|'沈氏子平真诠'} [analysis_school]
 */

/**
 * @typedef {BirthRequestFields & (
 *   {calendar:'solar',lunar_is_leap?:never} |
 *   {calendar:'lunar',lunar_is_leap:boolean}
 * )} PaipanRequest
 */

/**
 * @typedef {object} ReadingDelivery
 * @property {'summary'|'sections'|'claims'|'timeline'|'audit'|'reasoning'|'research'|'knowledge'|'evidence_pack'|'legacy'} [view]
 * @property {string} [section]
 * @property {1|2|3} [page_size]
 * @property {string} [cursor] 前一页返回的原始游标。
 */

/**
 * @typedef {PaipanRequest & {
 *   delivery?:ReadingDelivery, analysis_mode?:'strict'|'research', question?:string
 * }} ReadingRequest
 */

/**
 * @typedef {object} KnowledgeFilters
 * @property {string} [system]
 * @property {string} [school]
 * @property {string} [source_id]
 * @property {string} [review_status]
 * @property {string} [collection]
 * @property {string} [domain]
 * @property {string} [license]
 * @property {string} [index_version]
 * @property {number} [limit]
 * @property {number} [offset]
 */

/**
 * @typedef {{rule_ids:string[]} | {corpus_ids:string[]} |
 *   ({body_id:string} & Pick<KnowledgeFilters,'collection'|'index_version'>) |
 *   (({term:string}|{topic:string}|{question:string}) & KnowledgeFilters)} EvidenceRequest
 */

/**
 * @typedef {object} LegacyEvidenceResult
 * @property {'wenzhen.evidence.v1'} api_version
 * @property {'ok'|'partial'} status
 * @property {string} knowledge_commit
 * @property {object[]} evidence
 * @property {object[]} navigation
 * @property {string[]} limitations
 */

/** @typedef {ReturnType<typeof import('./paipan.mjs').paipan>} PaipanResult */
/** @typedef {ReturnType<typeof readingCall>} ReadingResult */
/** @typedef {LegacyEvidenceResult | ReturnType<typeof knowledgeEvidence>} EvidenceResult */

/**
 * @typedef {object} ToolDefinition
 * @property {string} name
 * @property {string} description
 * @property {Record<string, unknown>} inputSchema
 * @property {Record<string, unknown>} [outputSchema]
 * @property {Record<string, boolean>} [annotations]
 */

function typedBirthInput(tool) {
 const properties = tool.inputSchema.properties;
 const offset = properties.timezone_offset_minutes;
 if (!offset) return tool;
 return {
  ...tool,
  inputSchema: {
   ...tool.inputSchema,
   properties: {
    ...properties,
    timezone_offset_minutes: { ...offset, type: 'integer' },
   },
  },
 };
}
/** @returns {ToolDefinition[]} */
export function toolDefinitions(){const tools=legacyDefinitions().map(typedBirthInput).map(t=>({...t,name:t.name.replace(/^wenzhen_/,'corplay_'),...(/_(analyze|report)$/.test(t.name)?{outputSchema:readingOutput,description:'中文分析短摘要；delivery.view=sections|claims|timeline|audit|reasoning|evidence_pack 分页。research 需显式 analysis_mode=research；逐页读取到 complete=true。',inputSchema:{...t.inputSchema,properties:{...t.inputSchema.properties,question:{type:'string',maxLength:500},analysis_mode:{enum:['strict','research'],default:'strict'},delivery:{type:'object',additionalProperties:false,properties:{view:{enum:['summary','sections','claims','timeline','audit','reasoning','research','knowledge','evidence_pack','legacy'],default:'summary'},section:{type:'string'},page_size:{type:'integer',minimum:1,maximum:3},cursor:{type:'string',maxLength:700}}}}}}:{})}));const evidenceIndex=tools.findIndex(tool=>tool.name==='corplay_evidence');tools[evidenceIndex]=evidenceDefinition(tools[evidenceIndex]);if(ziweiResearchAvailable())tools.push(ziweiResearchDefinition(),compareResearchDefinition(tools.find(tool=>tool.name==='corplay_paipan').inputSchema));if(divinationResearchEnabled)tools.push(divinationResearchDefinition());if(knowledgeResearchEnabled)tools.push(knowledgeResearchDefinition());return tools;}
/**
 * @overload
 * @param {'corplay_paipan'} name
 * @param {PaipanRequest} args
 * @returns {PaipanResult}
 */
/**
 * @overload
 * @param {'corplay_analyze'|'corplay_report'} name
 * @param {ReadingRequest} args
 * @returns {ReadingResult}
 */
/**
 * @overload
 * @param {'corplay_evidence'} name
 * @param {EvidenceRequest} args
 * @returns {EvidenceResult}
 */
/**
 * @overload
 * @param {'corplay_knowledge'} name
 * @param {KnowledgeFilters & {term?:string,topic?:string,question?:string,pillars?:string[]}} args
 * @returns {ReturnType<typeof knowledgeResearchCall>}
 */
/**
 * @overload
 * @param {'corplay_divination'} name
 * @param {Parameters<typeof divinationResearchCall>[0]} args
 * @returns {ReturnType<typeof divinationResearchCall>}
 */
/**
 * @overload
 * @param {'corplay_ziwei'} name
 * @param {Parameters<typeof ziweiResearchCall>[0]} args
 * @returns {ReturnType<typeof ziweiResearchCall>}
 */
/**
 * @overload
 * @param {'corplay_compare'} name
 * @param {Parameters<typeof compareResearchCall>[0]} args
 * @returns {ReturnType<typeof compareResearchCall>}
 */
/**
 * @overload
 * @param {`wenzhen_${'paipan'|'analyze'|'report'|'evidence'}`} name
 * @param {PaipanRequest|EvidenceRequest} args
 * @returns {ReturnType<typeof legacyCall>}
 */
/**
 * @param {string} name
 * @param {object} args
 * @returns {object}
 */
export function callTool(name,args){
 if(name==='corplay_knowledge'&&knowledgeResearchEnabled)return knowledgeResearchCall(args);
 if(name==='corplay_divination'&&divinationResearchEnabled)return divinationResearchCall(args);
 if(name==='corplay_compare'&&ziweiResearchAvailable())return compareResearchCall(args,birth=>legacyCall('wenzhen_paipan',birth));
 if(name==='corplay_ziwei'&&ziweiResearchAvailable())return ziweiResearchCall(args);
 if(typeof name==='string'&&name.startsWith('wenzhen_'))return legacyCall(name,args); // explicit legacy alias, not advertised
 const suffix=typeof name==='string'&&name.startsWith('corplay_')?name.slice(8):'';
 if(!commands.includes(suffix))return legacyCall('__unsupported_corplay_tool__',args);
 if(['analyze','report'].includes(suffix))return readingCall(suffix,args);
 if(suffix==='evidence'&&isKnowledgeEvidence(args))return knowledgeEvidence(args);
 const result=legacyCall('wenzhen_'+suffix,args);
 // Product heading only; facts, provenance, schema IDs and computational fingerprint stay frozen.
 return suffix==='report'?{...result,markdown:result.markdown.replace(/^# Wenzhen /,'# corplay ')}:result;
}

const systemCatalog = [
 ['bazi','八字','corplay_paipan','限定计算及来源条件'],
 ['ziwei','紫微斗数','corplay_ziwei','研究排盘及候选格例'],
 ['compare','八字与紫微合参','corplay_compare','分立结构与条件对照'],
 ['yijing','周易','corplay_divination','通行卦序'],
 ['liuyao','六爻','corplay_divination','给定六爻与纳甲'],
 ['meihua','梅花易数','corplay_divination','物数占例'],
 ['qimen','奇门遁甲','corplay_divination','拆补转盘限定口径'],
 ['daliuren','大六壬','corplay_divination','指定历日、四课与取传'],
 ['xiaoliuren','小六壬','corplay_divination','给定月、日、时顺数'],
 ['qizheng-siyu','七政四余',null,'待历表与算法口径'],
 ['tieban','铁板神数',null,'待底本和算法权利'],
 ['taiyi','太乙',null,'待口径及独立算例'],
 ['date-selection','择日',null,'待通书、规则和适用口径'],
 ['feng-shui','堪舆',null,'待形势与理气的可验输入'],
];

/** @param {ToolDefinition[]} [definitions] */
export function productCapabilities(definitions = toolDefinitions()) {
 const enabled = new Set(definitions.map(definition=>definition.name));
 return {
  product:PRODUCT_NAME,version:PRODUCT_VERSION,engine_version:ENGINE_VERSION,
  systems:systemCatalog.map(([id,label,tool,scope])=>({
   id,label,tool,available:enabled.has(tool),scope,
   status:!tool ? 'RESEARCH_ONLY' : enabled.has(tool) ? 'AVAILABLE_SCOPED' : 'UNAVAILABLE',
  })),
  tools:definitions,professional_review:'NOT_RUN',registered_agent_review:'NOT_RUN',
 };
}
