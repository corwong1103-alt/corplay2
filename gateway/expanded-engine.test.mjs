import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paipan } from './paipan.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';
import lunar from '../vendor/lunar.js';
const { Solar }=lunar;
const base=SYNTHETIC_CASES['synthetic-2020-male-001'];
const golden=JSON.parse(readFileSync(new URL('../tests/golden.json',import.meta.url)));
const pad=x=>String(x).padStart(2,'0');
for(const c of golden.cases) {
 let date=c.solar?.replace(' ','T');
 if(c.mode==='lunar'){const l=c.lunar;date=l.y+'-'+pad(l.m)+'-'+pad(l.d)+'T'+pad(l.h)+':'+pad(l.mi)+':'+pad(l.s||0);}
 if(date.length===16)date+=':00';
 const request={...base,calendar:c.mode,birth_datetime:date,sex:c.sex,longitude:c.lng,true_solar_time:c.truesolar?'on':'off',late_zi:c.lateZi?'on':'off',jieqi_source:'wz',...(c.mode==='lunar'?{lunar_is_leap:c.lunar.isLeap}:{})};
 assert.equal(paipan(request).facts.pillars.map(p=>p.gz).join('/'),c.expect.pillars,c.id);
}
const G='甲乙丙丁戊己庚辛壬癸',Z='子丑寅卯辰巳午未申酉戌亥';
const gz=i=>G[(i+600)%10]+Z[(i+600)%12];
const idx=s=>Array.from({length:60},(_,i)=>gz(i)).indexOf(s);
let properties=0;
for(const y of [1901,1949,1988,2000,2020,2024,2090])for(const sex of ['male','female']){
 const r={...base,birth_datetime:y+'-06-15T12:34:56',sex};
 const p=paipan(r),other=paipan({...r,sex:sex==='male'?'female':'male'});
 assert.deepEqual(p.facts.pillars.map(x=>x.gz),other.facts.pillars.map(x=>x.gz),'sex does not change four gz; sex-specific shensha may differ');
 assert.notEqual(p.facts.yun.direction,other.facts.yun.direction);
 const ec=Solar.fromYmdHms(y,6,15,12,34,56).getLunar().getEightChar();
 assert.equal(p.facts.pillars.map(x=>x.gz).join('/'),[ec.getYear(),ec.getMonth(),ec.getDay(),ec.getTime()].join('/'),'upstream cross-check away from disputed boundaries');
 p.facts.yun.dayun.forEach((d,i)=>{assert.equal(d.gz,gz(idx(p.facts.pillars[1].gz)+(p.facts.yun.direction==='forward'?1:-1)*(i+1)));assert.equal(d.startAge,p.facts.yun.dayun[0].startAge+i*10);});
 assert.equal(JSON.stringify(p),JSON.stringify(paipan(r)));
 properties++;
}
for(const patch of [{birth_datetime:'1900-01-01T00:00:00'},{birth_datetime:'2100-12-31T00:00:00'},{calendar:'lunar',lunar_is_leap:true,birth_datetime:'2023-01-01T00:00:00'},{birth_datetime:'2023-02-29T00:00:00'},{time_precision:'unknown'},{timezone_offset_minutes:540}]) assert.throws(()=>paipan({...base,...patch}));
console.log('frozen observed golden 20/20; '+properties+' cross-year/sex property cases PASS; upstream shares calendar dependency, not independent empirical oracle');
