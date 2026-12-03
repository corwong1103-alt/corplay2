import { WenzhenToolError } from './paipan.mjs';
const GAN='甲乙丙丁戊己庚辛壬癸',ZHI='子丑寅卯辰巳午未申酉戌亥';
const text=x=>typeof x==='string'&&x.length>0;
const gz=x=>typeof x==='string'&&x.length===2&&GAN.includes(x[0])&&ZHI.includes(x[1])&&GAN.indexOf(x[0])%2===ZHI.indexOf(x[1])%2;
const moment=x=>x&&Number.isInteger(x.y)&&['m','d','h','mi','s'].every(k=>Number.isInteger(x[k]))&&x.m>=1&&x.m<=12&&x.d>=1&&x.d<=31&&x.h>=0&&x.h<=23&&x.mi>=0&&x.mi<=59&&x.s>=0&&x.s<=59;
const prov=x=>x&&['rule','source','basis'].every(k=>text(x[k]));
export function assertComplete(f) {
 const positions=['year','month','day','hour'];
 const bad=()=>{throw new WenzhenToolError('E_INCOMPLETE_CHART','核心字段或来源不完整');};
 if(!f||f.pillars?.length!==4||!f.pillars.every((p,i)=>p.pos===positions[i]&&gz(p.gz)&&p.gan===p.gz[0]&&p.zhi===p.gz[1]&&['ss','changSheng','ziZuo','nayin','kongWang'].every(k=>text(p[k]))&&Array.isArray(p.cg)&&p.cg.length>0&&p.cg.every(x=>GAN.includes(x))&&Array.isArray(p.cgss)&&p.cgss.length===p.cg.length&&p.cgss.every(text)&&Array.isArray(p.shensha))) bad();
 const y=f.yun;
 if(!y||!['forward','backward'].includes(y.direction)||!moment(y.start)||!text(y.jiaoYun)||y.dayun?.length!==12||!y.dayun.every(d=>gz(d.gz)&&Number.isInteger(d.startAge)&&d.endAge===d.startAge+10&&moment(d.startAt)&&text(d.ss)&&text(d.ssZhi))) bad();
 if(!f.provenance||!positions.every(k=>prov(f.provenance[k]))||!['direction','start','jiaoYun','dayun','xiaoyun'].every(k=>prov(f.provenance.yun?.[k])))bad();
 return f;
}
