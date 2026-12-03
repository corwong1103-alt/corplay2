// Executable L5 coverage ledger. Unknown historical observation dates remain FAIL.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {paipan} from './paipan.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const root=new URL('../',import.meta.url);
const defaultManifest=()=>JSON.parse(readFileSync(new URL('./sample-provenance.json',import.meta.url)));
const defaultDateProof=()=>JSON.parse(readFileSync(new URL('../docs/wz-master/evidence/golden-observation-dates.json',import.meta.url)));
const paths=['data/wenzhen/命宫身宫-144盘.json','data/wenzhen/交运-144盘.json','tests/golden.json','tests/edge.json','gateway/fixtures/public-reference-2026-11-12.json','gateway/fixtures/boundary-reference-2026-11-12.json'];
const validURL=x=>typeof x==='string'&&/^https:\/\//.test(x);
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}(?:$|T|\+)/.test(x)&&Number.isFinite(Date.parse(x.slice(0,10)));
const prov=x=>x&&['rule','source','basis'].every(k=>typeof x[k]==='string'&&x[k].length>0);
export function auditAlgorithms(chart) {
 const p=chart?.facts?.provenance,rows=[];
 for(const k of ['year','month','day','hour','jieqi','dayBoundary','shensha','relations']) rows.push({id:k,pass:!!prov(p?.[k])});
 for(const k of ['direction','start','jiaoYun','dayun','xiaoyun'])rows.push({id:'yun/'+k,pass:!!prov(p?.yun?.[k])});
 for(const k of ['ss','cg','cgss','changSheng','ziZuo','kongWang','nayin','counts'])rows.push({id:'derive/'+k,pass:!!prov(p?.derive?.[k])});
 for(const k of ['taiyuan','taixi','minggong','shenggong','rysl'])rows.push({id:'extras/'+k,pass:!!prov(p?.extras?.[k])});
 // An uncorrected true-solar input may have no steps. Every returned step must carry evidence.
 rows.push({id:'trueSolar',pass:Array.isArray(p?.trueSolar)&&p.trueSolar.every(prov)});
 return {id:'L5-01',pass:rows.every(r=>r.pass),total:rows.length,rows};
}
export function auditReferences(manifest=defaultManifest(),dateProof=defaultDateProof()) {
 const rows=[];
 for(const path of paths) {
  const entry=manifest.entries?.find(e=>e.path===path),raw=readFileSync(new URL(path,root)),data=JSON.parse(raw);
  if(!entry){rows.push({path,pass:false,reason:'missing ledger entry'});continue;}
  const sha=createHash('sha1').update(Buffer.from('blob '+raw.length+'\0')).update(raw).digest('hex');
  const immutable=!entry.blob_sha||entry.blob_sha===sha;
  if(entry.kind==='derived_contract') {rows.push({path,kind:entry.kind,pass:immutable&&validURL(entry.source_url)&&!!entry.metadata_basis,reason:'derived assertions are not independent observations'});continue;}
  for(const [i,c]of data.cases.entries()) {
   const inline=entry.kind==='observed_inline',url=inline?c.source_url:entry.source_url,date=inline?c.captured_at:entry.captured_at;
   const record=path==='tests/golden.json'?dateProof.records?.find(r=>r.id===c.id):null;
   const historicalProof=path!=='tests/golden.json'||(
    dateProof.observation_date===date&&dateProof.source_report_blob_sha===entry.date_proof_report_blob_sha
    &&dateProof.records?.length===data.cases.length&&new Set(dateProof.records.map(r=>r.id)).size===data.cases.length
    &&record?.observed_on===date&&record.reported_pillars===c.expect.pillars&&validURL(record.source_url)
    &&/^[a-f0-9]{40}$/.test(record.source_blob_sha||'')&&/^[a-f0-9]{64}$/.test(record.dated_report_row_sha256||''));
   const pass=immutable&&historicalProof&&validURL(url)&&validDate(date)&&(!inline||/^[a-f0-9]{64}$/.test(c.raw_response_sha256||''));
   rows.push({path,id:c.id||'ordinal-'+(i+1),pass,reason:pass?'frozen source/date present':!immutable?'fixture changed without provenance review':!validDate(date)?'capture date unknown; commit date cannot substitute':!historicalProof?'documented observation date/source proof missing or substituted':'missing source URL/hash'});
  }
 }
 return {id:'L5-02',pass:rows.every(r=>r.pass),total:rows.length,failed:rows.filter(r=>!r.pass).length,rows};
}
export function auditL5() {
 const algorithm=auditAlgorithms(paipan(SYNTHETIC_CASES['synthetic-2020-male-001'])),references=auditReferences();
 return {layer:'L5',pass:algorithm.pass&&references.pass,algorithm,references};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const r=auditL5();console.log(JSON.stringify(r));process.exit(r.pass?0:1);}
