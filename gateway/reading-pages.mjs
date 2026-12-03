import {createHash} from 'node:crypto';
function stable(x){if(Array.isArray(x))return x.map(stable);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])]));return x;}
export const hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(stable(x))).digest('hex');
export function splitItems(records){
 const items=[];
 for(const record of records){const serialized=JSON.stringify(record);const chars=Array.from(serialized);const count=Math.ceil(chars.length/512);
 for(let i=0;i<count;i++)items.push({item_id:record.id+':'+i,record_id:record.id,part:i,parts:count,encoding:'json-unicode-fragments',data:chars.slice(i*512,(i+1)*512).join('')});}
 return items;
}
export function page(records,identity,selector,delivery={}){
 const size=delivery.page_size??2;
 if(!Number.isInteger(size)||size<1||size>3)throw Object.assign(new Error('page_size must be 1..3'),{code:'E_SCHEMA'});
 const items=splitItems(records), binding=hash({identity,selector,size});let start=0;
 if(delivery.cursor!==undefined){
 try{if(typeof delivery.cursor!=='string'||delivery.cursor.length>700)throw 0;const c=JSON.parse(Buffer.from(delivery.cursor,'base64url').toString('utf8'));
 if(c.b!==binding||!Number.isInteger(c.i)||c.i<1||c.i>=items.length||c.i%size||c.h!==hash({b:c.b,i:c.i}))throw 0;start=c.i;
 }catch{throw Object.assign(new Error('Malformed, stale or mismatched cursor'),{code:'E_INVALID_CURSOR'});}
 }
 const end=Math.min(start+size,items.length), next=end<items.length?Buffer.from(JSON.stringify({b:binding,i:end,h:hash({b:binding,i:end})})).toString('base64url'):null;
 return {items:items.slice(start,end),pagination:{total:items.length,offset:start,returned:end-start,page_size:size,next_cursor:next,complete:next===null},reassembly:'Group by record_id, sort part, join data, JSON.parse. All fragments required.'};
}
