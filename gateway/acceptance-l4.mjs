// Machine L4 audit, including boundaries explicitly allowed to reject with a stable code.
import {fileURLToPath} from 'node:url';
import {paipan} from './paipan.mjs';
import {normalize} from '../src/input/normalize.js';
import {parseDateArg} from '../bin/bazi.js';
import {shiShen,kongWang} from '../src/core/derive.js';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
export function auditL4(adapter=paipan) {
 const base=SYNTHETIC_CASES['synthetic-2020-male-001'],rows=[];
 const errorCode=e=>e?.code||/^E_[A-Z_]+/.exec(e?.message||'')?.[0];
 function reject(id,fn) {try{fn();rows.push({id,pass:false,reason:'invalid input accepted'});}catch(e){rows.push({id,pass:/^E_/.test(errorCode(e)||''),error_code:errorCode(e)||'UNSTRUCTURED_ERROR'});}}
 for(const date of ['1900-01-01T00:00:00','2100-12-31T23:59:59']) {
  try {const c=adapter({...base,birth_datetime:date});rows.push({id:'range-'+date.slice(0,10),pass:c.facts?.pillars?.length===4&&c.facts?.yun?.dayun?.length===12,behavior:'computed'});}
  catch(e){const code=errorCode(e);rows.push({id:'range-'+date.slice(0,10),pass:!!code&&!['E_INTERNAL','E_ENGINE_CALCULATION'].includes(code),behavior:'explicit_unsupported',error_code:code});}
 }
 for(const [id,patch] of [
  ['invalid-leap-day',{birth_datetime:'2023-02-29T00:00:00'}],
  ['invalid-month',{birth_datetime:'2024-13-01T00:00:00'}],
  ['invalid-hour',{birth_datetime:'2024-01-01T24:00:00'}],
  ['invalid-minute',{birth_datetime:'2024-01-01T00:60:00'}],
  ['invalid-second',{birth_datetime:'2024-01-01T00:00:60'}],
  ['missing-sex',{sex:undefined}],['invalid-sex',{sex:'x'}],
  ['unknown-hour',{time_precision:'unknown'}],
  ['date-only-api',{birth_datetime:'2024-01-01'}],
  ['unsupported-timezone',{timezone_offset_minutes:0}],
  ['nonexistent-lunar-leap',{calendar:'lunar',birth_datetime:'2023-01-01T00:00:00',lunar_is_leap:true}],
  ['missing-lunar-leap-flag',{calendar:'lunar'}]
 ]) reject(id,()=>adapter({...base,...patch}));
 for(const date of ['2020-01-15','lunar:2023-02-01'])reject('date-only-cli-'+date,()=>parseDateArg(date));
 reject('date-only-core',()=>normalize({sex:'male',solar:'2020-01-15'}));
 reject('object-missing-hour',()=>normalize({sex:'male',solar:{y:2020,m:1,d:15}}));
 for(const flag of ['unknowhour','unknownhour','unknownHour'])reject(flag,()=>normalize({sex:'male',solar:{y:2020,m:1,d:15,h:0},[flag]:true}));
 reject('invalid-gan',()=>shiShen('甲','?'));
 reject('invalid-gz-parity',()=>kongWang('甲丑'));
 return {layer:'L4',pass:rows.every(r=>r.pass),total:rows.length,rows};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const r=auditL4();console.log(JSON.stringify(r));process.exit(r.pass?0:1);}
