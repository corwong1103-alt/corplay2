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
export function toolDefinitions(){const tools=legacyDefinitions().map(typedBirthInput).map(t=>({...t,name:t.name.replace(/^wenzhen_/,'corplay_'),...(/_(analyze|report)$/.test(t.name)?{outputSchema:readingOutput,description:'中文分析短摘要；delivery.view=sections|claims|timeline|audit|reasoning|evidence_pack 分页。research 需显式 analysis_mode=research；逐页读取到 complete=true。',inputSchema:{...t.inputSchema,properties:{...t.inputSchema.properties,question:{type:'string',maxLength:500},analysis_mode:{enum:['strict','research'],default:'strict'},delivery:{type:'object',additionalProperties:false,properties:{view:{enum:['summary','sections','claims','timeline','audit','reasoning','research','knowledge','evidence_pack','legacy'],default:'summary'},section:{type:'string'},page_size:{type:'integer',minimum:1,maximum:3},cursor:{type:'string',maxLength:700}}}}}}:{})}));const evidenceIndex=tools.findIndex(tool=>tool.name==='corplay_evidence');tools[evidenceIndex]=evidenceDefinition(tools[evidenceIndex]);if(ziweiResearchAvailable())tools.push(ziweiResearchDefinition(),compareResearchDefinition(tools.find(tool=>tool.name==='corplay_paipan').inputSchema));if(divinationResearchEnabled)tools.push(divinationResearchDefinition());if(knowledgeResearchEnabled)tools.push(knowledgeResearchDefinition());return tools;}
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
