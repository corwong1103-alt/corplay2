import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {callTool} from '../gateway/product.mjs';
import {cast} from '../src/index.js';
import {normalizePaipanRequest} from '../gateway/paipan.mjs';
const out='v8-evidence';mkdirSync(out,{recursive:true});
const input={api_version:'wenzhen.paipan.v1',calendar:'solar',birth_datetime:'2020-06-15T12:30:00',time_precision:'second',sex:'male',timezone_offset_minutes:480,longitude:120,true_solar_time:'off',late_zi:'off',jieqi_source:'lunar-js',ref_year:2026};
const records=[];
for(const [id,overrides] of [['synthetic-2020-male',{}],['synthetic-1990-female',{birth_datetime:'1990-02-04T23:30:00',sex:'female',late_zi:'on'}]]){
 const request={...input,...overrides};const values={};for(const tool of ['paipan','analyze','report']){const v=callTool('corplay_'+tool,['analyze','report'].includes(tool)?{...request,delivery:{view:'legacy'}}:request);values[tool]=v;writeFileSync(out+'/'+id+'-before-'+tool+'.json',JSON.stringify(v,null,2));if(v.markdown)writeFileSync(out+'/'+id+'-before.md',v.markdown);}
 const internal={};for(const caliber of ['wenzhen','zhuqiao']){try{const c=cast({...normalizePaipanRequest(request),caliber});internal[caliber]={reading_keys:Object.keys(c.reading||{}),strength:c.reading?.strength,fortune_count:c.reading?.fortune?.length,analysis:c.reading?.analysis};}catch(e){internal[caliber]={error:e.message};}}
 records.push({id,request,bytes:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,{compact:Buffer.byteLength(JSON.stringify(v)),pretty:Buffer.byteLength(JSON.stringify(v,null,2)),mcp_result:Buffer.byteLength(JSON.stringify({isError:false,content:[{type:'text',text:JSON.stringify(v)}],structuredContent:v}))}])),internal});
}
const candidates=JSON.parse(readFileSync('data/rules/09-朱鹊桥-解释判据.json','utf8'));
writeFileSync(out+'/candidate-inventory.json',JSON.stringify({kind:Array.isArray(candidates)?'array':typeof candidates,keys:Object.keys(candidates),sample:Array.isArray(candidates)?candidates.slice(0,2):Object.fromEntries(Object.entries(candidates).map(([k,v])=>[k,Array.isArray(v)?{count:v.length,sample:v.slice(0,2)}:v]))},null,2));
writeFileSync(out+'/baseline.json',JSON.stringify(records,null,2));console.log(JSON.stringify(records.map(({internal,...r})=>({...r,internal_keys:Object.fromEntries(Object.entries(internal).map(([k,v])=>[k,v.reading_keys]))})),null,2));
