import {callTool} from './product.mjs';
import {hash} from './reading-pages.mjs';
export function collectReading(args,view,{section}={}){
 const records=new Map();let cursor,identity;
 do{
 const response=callTool('corplay_report',{...args,delivery:{view,page_size:3,...(section!==undefined?{section}:{}),...(cursor?{cursor}:{})}});
 if(identity&&JSON.stringify(identity)!==JSON.stringify(response.identity))throw new Error('Reading identity changed');identity=response.identity;
 for(const item of response.items){
 if(!records.has(item.record_id))records.set(item.record_id,[]);
 const parts=records.get(item.record_id);if(parts.length!==item.part)throw new Error('Duplicate or missing fragment');parts.push(item);
 }
 cursor=response.pagination.next_cursor;
 }while(cursor);
 return {identity,records:[...records.values()].map(parts=>{if(parts.length!==parts[0].parts)throw new Error('Incomplete record');return JSON.parse(parts.map(p=>p.data).join(''));})};
}
export function exportReading(args){
 const {delivery,...request}=args;
 const summary=callTool('corplay_report',request);
 const sections=collectReading(request,'sections');
 return {api_version:'corplay.report.full.v2',status:summary.status,identity:summary.identity,complete:true,sections:sections.records,markdown:'# corplay 中文阅读报告\n\n'+sections.records.map(s=>'## '+s.title+'\n\n'+s.text).join('\n\n')};
}

export function exportEvidencePack(request) {
 const {identity,records}=collectReading(request,'evidence_pack');
 const content={api_version:'corplay.evidence-pack.v1',identity,complete:true,records};
 return {...content,pack_sha256:hash(content)};
}

export function verifyEvidencePack(input) {
 try {
  const {request,pack}=input;
  const {pack_sha256,...content}=pack;
  if (pack_sha256!==hash(content)) return {valid:false,reason:'DIGEST_MISMATCH'};
  const expected=exportEvidencePack(request);
  return pack_sha256===expected.pack_sha256
   ? {valid:true,identity:expected.identity}
   : {valid:false,reason:'SOURCE_OR_INPUT_MISMATCH'};
 } catch {
  return {valid:false,reason:'INVALID_INPUT'};
 }
}
