import {loadTable} from '../src/cal/jieqi.js';
import {yearGZ} from '../src/cal/gz.js';
import {computeRelations} from '../src/core/relations.js';
import {parse,fmt} from '../src/util/moment.js';
const at=t=>t?fmt(t):null;
const relation=(pillars,gz)=>computeRelations(pillars,[gz]).items.filter(r=>r.positions.includes(4)).map(r=>({kind:r.kind,pair:r.pair,positions:r.positions,source:r.source,prov:r.prov,status:'calculated_structure_not_event_prediction'}));
export function timingRecords(chart,request){
 const {pillars,yun}=chart.facts;
 const steps=yun.dayun.map((d,i)=>({id:'dayun-'+i,kind:'calculated_timing',index:i,...d,start_inclusive:at(d.startAt),end_exclusive:at(yun.dayun[i+1]?.startAt),boundary_status:i===yun.dayun.length-1?'no_next_step_in_output':'computed_not_independently_verified',relations:relation(pillars,d.gz),interpretation:'原引擎时间与结构，不作吉凶评分；起运秒值缺独立外部复核。'}));
 const table=loadTable(request.jieqi_source);
 const years=[];
 for(let y=request.ref_year;y<=Math.min(request.ref_year+9,2099);y++){
 const start=table.years[y]?.find(r=>r[0]==='立春')?.[1],end=table.years[y+1]?.find(r=>r[0]==='立春')?.[1];if(!start||!end)continue;
 const begin=fmt(parse(start)),finish=fmt(parse(end)),gz=yearGZ(y,true);
 const overlaps=steps.filter(d=>d.start_inclusive&&d.start_inclusive<finish&&(d.end_exclusive===null||d.end_exclusive>begin)).map(d=>({dayun_id:d.id,gz:d.gz,overlap_start:d.start_inclusive>begin?d.start_inclusive:begin,overlap_end:d.end_exclusive&&d.end_exclusive<finish?d.end_exclusive:finish,boundary_verified:false}));
 years.push({id:'year-'+y,kind:'solar_term_year',year:y,gz,start_inclusive:begin,end_exclusive:finish,boundary_precision:'minute',calendar_note:'立春至次年立春，不等于1月1日至12月31日；固定UTC+08节气表口径。',relations:relation(pillars,gz),dayun_overlaps:overlaps,interpretation:'只说明时间重叠和干支结构；岁运同干支不自动判凶。'});
 }
 return [...steps,...years];
}
