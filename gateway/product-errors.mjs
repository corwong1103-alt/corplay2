import {errorEnvelope as legacyEnvelope} from './errors.mjs';
const codes=new Set(['E_INVALID_CURSOR','E_RESEARCH_OPT_IN','E_RESEARCH_FACT_MISMATCH','E_RESPONSE_BUDGET','E_INPUT_READ','E_EMPTY_INPUT','E_ZIWEI_INPUT','E_DIVINATION_INPUT','E_KNOWLEDGE_QUERY','E_KNOWLEDGE_INDEX']);
export function errorEnvelope(error){
 if(!codes.has(error?.code))return legacyEnvelope(error);
 return {api_version:'corplay.error.v2',status:'error',error:{code:error.code,message:error.code==='E_INVALID_CURSOR'?'游标损坏或与命例、视图、页大小、版本不匹配；从第一页重新读取。':'请求未完成；请核对输入、显式研究许可和读取预算。',retryable:false}};
}
