import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {paipan} from './paipan.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/boundary-reference-2026-11-12.json',import.meta.url)));
const rows=[],base=SYNTHETIC_CASES['synthetic-2020-male-001'];
for(const c of fixture.cases){
 assert.ok(c.captured_at&&c.source_url&&c.raw_response_sha256);
 const request={...base,birth_datetime:c.birth_datetime,sex:c.sex,late_zi:c.late_zi,jieqi_source:'wz'};
 let p;try{p=paipan(request);}catch(e){rows.push({id:c.id,pass:false,error_code:e.code});continue;}
 const checks={
  pillars:p.facts.pillars.map(x=>x.gz).join('')===c.pillars,
  dayun12:JSON.stringify(p.facts.yun.dayun.map(x=>x.gz))===JSON.stringify(c.dayun),
  jiaoyun:p.facts.yun.jiaoYun===c.jiaoyun,
  start_age:JSON.stringify([p.facts.yun.start.age.y,p.facts.yun.start.age.m,p.facts.yun.start.age.d])===JSON.stringify(c.qiyunarr.slice(0,3))
 };
 rows.push({id:c.id,pass:Object.values(checks).every(Boolean),checks,...(Object.values(checks).every(Boolean)?{}:{expected:{pillars:c.pillars,dayun:c.dayun,jiaoyun:c.jiaoyun,start_age:c.qiyunarr.slice(0,3)},actual:{pillars:p.facts.pillars.map(x=>x.gz).join(''),dayun:p.facts.yun.dayun.map(x=>x.gz),jiaoyun:p.facts.yun.jiaoYun,start_age:p.facts.yun.start.age}})});
}
const pass=rows.filter(x=>x.pass).length;
writeFileSync('boundary-reference-parity.json',JSON.stringify({reference:'boundary-reference-2026-11-12',total:rows.length,pass,fail:rows.length-pass,rows},null,2)+'\n');
console.log(JSON.stringify({public_reference_pass:pass,total:rows.length,failed:rows.filter(x=>!x.pass).map(x=>({id:x.id,checks:x.checks,error_code:x.error_code}))}));
assert.equal(pass,rows.length,'all frozen key fields must match; never lower threshold or remove failing cases');
