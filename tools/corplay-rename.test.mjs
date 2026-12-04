import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {callTool as legacy} from '../gateway/service.mjs';
import {SYNTHETIC_CASES} from '../gateway/synthetic-cases.mjs';
// Freeze the historical four-tool surface while testing rename compatibility.
for (const module of ['ZIWEI','DIVINATION','KNOWLEDGE']) {
 process.env['CORPLAY_ENABLE_RESEARCH_'+module]='0';
}
const {callTool,toolDefinitions,PRODUCT_VERSION,ENGINE_VERSION}=await import('../gateway/product.mjs');
const base=SYNTHETIC_CASES['synthetic-2020-male-001'];
assert.equal(PRODUCT_VERSION,'3.0.0');
assert.equal(ENGINE_VERSION,'1.3.6');
assert.deepEqual(toolDefinitions().map(x=>x.name).sort(),['corplay_analyze','corplay_evidence','corplay_paipan','corplay_report']);
for(const cmd of ['paipan','analyze','evidence','report']){
 const args=cmd==='evidence'?{rule_ids:['BZ-RULE-000013']}:base;
 const expected=legacy('wenzhen_'+cmd,args);
 assert.deepEqual(callTool('corplay_'+cmd,['analyze','report'].includes(cmd)?{...args,delivery:{view:'legacy'}}:args),cmd==='report'?{...expected,markdown:expected.markdown.replace(/^# Wenzhen /,'# corplay ')}:expected);
 assert.deepEqual(callTool('wenzhen_'+cmd,args),legacy('wenzhen_'+cmd,args));
}
const chart=callTool('corplay_paipan',base);
assert.equal(chart.engine.fingerprint,'a048c26e2152538590cf1cee38672a4718aeb9c6b5518213aa05eeebb2854cbb');
assert.equal(createHash('sha256').update(JSON.stringify(chart.facts)).digest('hex'),'39791d12d23c738ee95fb09242c17e15017061195e0a6ea4ba9b2d63f47a747c');
assert.throws(()=>callTool('corplay_unknown',{}),e=>e.code==='E_NOT_SUPPORTED');
assert.throws(()=>callTool('corplay_paipan',{...base,time_precision:'unknown'}));
console.log('corplay public IDs, explicit legacy aliases, unchanged engine/facts, negative inputs PASS');
