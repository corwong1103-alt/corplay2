import assert from 'node:assert/strict';
import test from 'node:test';
import { callTool } from './product.mjs';
import { collectReading, exportEvidencePack, verifyEvidencePack } from './reading-export.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

const base = SYNTHETIC_CASES['synthetic-2020-male-001'];

test('the bundle is a complete paginated projection of computed facts and evidence', () => {
  const request = {...base,birth_datetime:'2024-02-20T12:00:00',analysis_school:'五行大义'};
  const pack = exportEvidencePack(request);
  const result = collectReading(request,'evidence_pack');
  assert.deepEqual(pack.records,result.records);
  assert.deepEqual(pack.identity,callTool('corplay_report',request).identity);
  assert.deepEqual(pack.records.find(record=>record.id==='facts').facts,callTool('corplay_paipan',request).facts);
  const observation = pack.records.find(record=>record.id==='observation-wang-seasonal');
  assert.equal(observation.citations[0].rule_id,'BZ-RULE-000001');
  assert.equal(observation.checks.find(check=>check.id==='overall_strength').result,'unknown');
  assert.equal(pack.records.some(record=>record.status==='research_only'),false);
  assert.equal(verifyEvidencePack({request,pack}).valid,true);

  const altered=structuredClone(pack);
  altered.records.find(record=>record.id==='observation-wang-seasonal').citations[0].pages=['pdf:0'];
  assert.equal(verifyEvidencePack({request,pack:altered}).valid,false);
  assert.equal(verifyEvidencePack({request:{...request,analysis_school:'朱鹊桥'},pack}).valid,false);
  assert.equal(verifyEvidencePack({request,pack:{...pack,records:pack.records.slice(0,-1)}}).valid,false);
});

test('a cursor does not carry over to another view', () => {
  const first=callTool('corplay_report',{...base,delivery:{view:'evidence_pack'}});
  assert.ok(first.pagination.next_cursor);
  assert.throws(()=>callTool('corplay_report',{...base,delivery:{view:'sections',cursor:first.pagination.next_cursor}}),
    {code:'E_INVALID_CURSOR'});
});

test('default analysis retrieves scoped topics from actual pillar observations', () => {
  const april={...base,birth_datetime:'2024-02-20T12:00:00'};
  const october={...base,birth_datetime:'2024-10-27T12:00:00'};
  const found=callTool('corplay_analyze',april).knowledge_retrieval;
  const other=callTool('corplay_report',october).knowledge_retrieval;
  assert.match(found.index_version,/^[a-f0-9]{64}$/);
  assert.ok(found.topics.length);
  assert.notDeepEqual(found.topics.map(item=>item.term),other.topics.map(item=>item.term));
  assert.ok(found.topics.every(item=>item.facts_paths.length && item.rule_ids.every(id=>id.startsWith('BZ-RULE-'))));
  const evidence=exportEvidencePack(april).records.find(record=>record.kind==='knowledge_retrieval');
  assert.deepEqual(found,evidence.result);
  const isolated=callTool('corplay_analyze',{...april,analysis_school:'朱鹊桥'}).knowledge_retrieval;
  assert.ok(isolated.topics.every(topic=>topic.rule_ids.length===0));
});

test('research evidence includes the edition comparison for an observed officer path', () => {
  const request={...base,birth_datetime:'2020-09-28T12:00:00',analysis_school:'渊海子平'};
  const research = collectReading({...request,analysis_mode:'research'},'reasoning').records;
  const officer=research.find(record=>record.id==='zhenguan-pattern');
  assert.equal(officer.formation.path,'A');
  assert.equal(officer.classical.status,'research_only');
  assert.deepEqual(officer.classical.quotes.map(record=>record.quote_id),['YH-OFFICER-A','YH-OFFICER-MIX']);
  assert.ok(officer.classical.quotes.every(record=>record.locator.oldid===2593607 && record.paras[0]));
  const strict=collectReading(request,'reasoning').records.find(record=>record.id==='zhenguan-pattern');
  assert.equal(strict.classical,undefined);
});

test('BaZi user questions select scoped catalogue evidence without changing the chart', () => {
  const request={...base,birth_datetime:'2020-09-28T12:00:00',analysis_school:'渊海子平'};
  const career=callTool('corplay_analyze',{...request,question:'我想重点看事业'});
  const wealth=callTool('corplay_analyze',{...request,question:'我想重点看财运'});
  assert.equal(career.identity.facts_sha256,wealth.identity.facts_sha256);
  assert.notEqual(career.identity.input_sha256,wealth.identity.input_sha256);
  assert.equal(career.read_more.delivery.section,'career');
  assert.equal(wealth.read_more.delivery.section,'wealth');
  assert.deepEqual(career.knowledge_retrieval.question_scope.rule_ids,['BZ-RULE-000022','BZ-RULE-000023']);
  assert.deepEqual(wealth.knowledge_retrieval.question_scope.rule_ids,['BZ-RULE-000025']);
  assert.equal(callTool('corplay_analyze',{...request,question:'事业以及财运'}).knowledge_retrieval.question_scope.status,'ambiguous');
  assert.throws(()=>callTool('corplay_analyze',{...request,question:42}),{code:'E_SCHEMA'});
});

test('a focused evidence record matches the whole pack and binds its cursor to the record', () => {
  const request = {...base,birth_datetime:'2024-09-27T14:00:00',question:'木在命盘里的根在哪？'};
  const section = 'observation-roots-peers';
  const result = callTool('corplay_analyze',{...request,delivery:{view:'evidence_pack',section,page_size:1}});
  assert.equal(result.items[0].record_id,section);
  assert.ok(result.pagination.next_cursor);
  assert.throws(()=>callTool('corplay_analyze',{...request,delivery:{
    view:'evidence_pack',section:'facts',page_size:1,cursor:result.pagination.next_cursor,
  }}),{code:'E_INVALID_CURSOR'});
  assert.throws(()=>callTool('corplay_analyze',{...request,delivery:{view:'evidence_pack',section:'nonexistent'}}),
    {code:'E_SCHEMA'});
  const output = collectReading(request,'evidence_pack',{section}).records;
  const all = exportEvidencePack(request).records;
  assert.deepEqual(output,[all.find(record=>record.id===section)]);
});
