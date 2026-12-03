// Public synthetic precision-channel diagnostic, never an independent server-second oracle.
import {readFileSync,writeFileSync} from 'node:fs';
import {paipan} from './paipan.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
if(!process.env.GITHUB_ACTIONS||process.argv.length!==2)throw Error('E_CLOUD_SYNTHETIC_ONLY');
const base=SYNTHETIC_CASES['synthetic-2020-male-001'],rows=[];
const fields=d=>[d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds()];
for(const name of ['public-reference-2026-11-12.json','boundary-reference-2026-11-12.json']){
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/'+name,import.meta.url)));
 for(const c of fixture.cases){
  const p=paipan({...base,birth_datetime:c.birth_datetime,sex:c.sex,late_zi:c.late_zi,jieqi_source:'wz'});
  const [y,m,d,h,mi]=c.birth_datetime.match(/\d+/g).map(Number),q=c.qiyunarr;
  const display=new Date(Date.UTC(y,m-1,d,h,mi,0));
  display.setUTCFullYear(display.getUTCFullYear()+q[0]);
  display.setUTCMonth(display.getUTCMonth()+q[1]);
  display.setUTCDate(display.getUTCDate()+q[2]);
  display.setUTCHours(display.getUTCHours()+q[3]);
  const got=p.facts.yun.start,computed=[got.y,got.m,got.d,got.h,got.mi,got.s],shown=fields(display);
  rows.push({id:c.id,engine_computed:computed,frontend_display_fixed_utc8_no_dst:shown,equal:JSON.stringify(computed)===JSON.stringify(shown),note:'Frontend display truncates birth seconds and does not read qiyunarr[4]/[5]; a mismatch is not resolved by changing the engine to truncate verified jiaoyun precision.'});
 }
}
const equal=rows.filter(x=>x.equal).length;
writeFileSync('start-time-diagnostic.json',JSON.stringify({status:'DIAGNOSTIC_ONLY_NOT_ACCEPTANCE',source_evidence:'docs/wz-master/evidence/qiyun-frontend-v15.3.json',total:rows.length,equal,different:rows.length-equal,rows},null,2)+'\n',{mode:0o600});
console.log(JSON.stringify({status:'DIAGNOSTIC_ONLY_NOT_ACCEPTANCE',total:rows.length,equal,different:rows.length-equal}));
