import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import * as knowledge from './search.mjs';
const {searchKnowledge} = knowledge;

test('short term lookup and scope filters', () => {
  const page = searchKnowledge({term:'正官',system:'bazi',school:'渊海子平',review_status:'approved_card',limit:3});
  assert.ok(page.items.some(item=>item.id==='BZ-RULE-000022'));
  assert.ok(page.items.every(item=>item.school==='渊海子平'&&item.collection==='bazi_kb'));
  assert.equal(searchKnowledge({term:'正官',system:'ziwei'}).total,0);
});
test('FTS query uses exact phrase and rejects cross-source presentation', () => {
  const page=searchKnowledge({term:'紫微天府',system:'ziwei'});
  assert.deepEqual(page.items.map(item=>item.id),['ZW-QS-P0001']);
  assert.equal(page.items[0].review_status,'candidate');
  assert.equal(searchKnowledge({term:'紫微天府',system:'ziwei',review_status:'approved_card'}).total,0);
  assert.doesNotThrow(()=>searchKnowledge({term:'" OR *'}));
});
test('pages enumerate complete filtered data and include provenance', () => {
  const base={system:'bazi',school:'朱鹊桥',collection:'zhuqiao_legacy',limit:7};
  const first=searchKnowledge(base);
  const second=searchKnowledge({...base,offset:first.next_offset});
  assert.ok(first.total>7);
  assert.equal(first.total,second.total);
  assert.equal(new Set([...first.items,...second.items].map(item=>item.id)).size,14);
  assert.ok(first.items.every(item=>item.source_id&&item.locator&&item.review_status==='research_only'));
});

test('domain filtering uses existing condition-review domains', () => {
  const career = searchKnowledge({system:'bazi',school:'渊海子平',domain:'事业',review_status:'approved_card'});
  assert.deepEqual(career.items.map(item=>item.id),['BZ-RULE-000022','BZ-RULE-000023']);
  assert.equal(searchKnowledge({term:'正官',system:'bazi',school:'渊海子平',domain:'财运',review_status:'approved_card'}).total,0);
});

test('indexes all four executable Ziwei pattern definitions as candidates', () => {
  const page = searchKnowledge({system:'ziwei',collection:'ziwei_research'});
  assert.deepEqual(page.items.map(item=>item.id), ['ZW-QS-P0001','ZW-QS-P0002','ZW-QS-P0003','ZW-QS-P0004']);
  assert.ok(page.items.every(item=>item.review_status==='candidate'&&item.source_version&&item.locator));
  assert.equal(searchKnowledge({system:'ziwei',term:'羊陀夹忌'}).items[0]?.id,'ZW-QS-P0004');
});

test('indexes distinct BaZi inventory cards without promoting candidates or exposing their text', () => {
  const base = {system:'bazi',collection:'bazi_kb'};
  const variant = searchKnowledge({...base,term:'地支六合'}).items.find(item=>item.id==='BZ-RULE-000136');
  assert.equal(variant?.review_status,'research_only');
  assert.equal(variant?.license,'metadata_only');
  assert.ok(variant?.locator);
  const ids = new Set();
  for (let offset = 0; offset !== null;) {
    const page = searchKnowledge({...base,limit:20,offset});
    for (const item of page.items) ids.add(item.id);
    offset = page.next_offset;
  }
  assert.equal(ids.size,977);
});


test('versioned on-disk index reproduces search and rejects stale cache', t => {
  const dir=mkdtempSync(join(tmpdir(),'corplay-index-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const filename=join(dir,'knowledge.sqlite');
  const query={term:'羊陀夾忌',system:'ziwei'};
  const expected=searchKnowledge({term:'羊陀夹忌',system:'ziwei'});
  const built=knowledge.buildKnowledgeIndex(filename);
  assert.equal(expected.items[0].id,'ZW-QS-P0004');
  assert.equal(built.version,expected.index_version);
  assert.deepEqual(searchKnowledge(query,{indexPath:filename}),expected);
  assert.throws(()=>knowledge.buildKnowledgeIndex(filename),{code:'EEXIST'});
  const stale=new DatabaseSync(filename);
  stale.exec("UPDATE catalog SET version='stale'");
  stale.close();
  assert.throws(()=>searchKnowledge(query,{indexPath:filename}),{code:'E_KNOWLEDGE_INDEX'});
});

test('relevance ranks exact card title and preserves traditional terminology', () => {
  const page=searchKnowledge({system:'bazi',term:'地支六合',collection:'bazi_kb'});
  assert.equal(page.items[0].id,'BZ-RULE-000006');
  assert.equal(page.items[0].title,'地支六合');
  assert.notEqual(searchKnowledge({term:'乾'}).total,searchKnowledge({term:'干'}).total);
});

test('source segment index preserves text, enforces rights and rejects duplicate evidence IDs', t => {
  const folder=mkdtempSync(join(tmpdir(),'corplay-segments-test-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const segment={
    source_id:'SYNTHETIC-1',source_version:'v1',locator:'合成章/第1段',
    source_url:'https://example.org/synthetic',document_sha256:'a'.repeat(64),
    original_text:'  合成材料論：來源定位保留。  ',ocr_status:'collated',
    license:'CC0-1.0',redistribution:'redistributable',rights_evidence_url:'https://example.org/rights',
  };
  const source={title:'合成材料',system:'ziwei',school:'校勘试验',domain:'命局结构',segment};
  const indexPath=join(folder,'index.sqlite');
  const built=knowledge.buildKnowledgeIndex(indexPath,{segments:[source]});
  const page=searchKnowledge({term:'来源定位',collection:'source_segments'},{indexPath});
  assert.equal(page.index_version,built.version);
  assert.equal(page.items[0].original_text,segment.original_text);
  assert.equal(page.items[0].normalized_text,'合成材料論:來源定位保留。');
  assert.equal(page.items[0].review_status,'research_only');
  assert.throws(()=>searchKnowledge({index_version:'b'.repeat(64)},{indexPath}),{code:'E_KNOWLEDGE_INDEX'});
  assert.throws(()=>knowledge.buildKnowledgeIndex(join(folder,'restricted.sqlite'),{segments:[
    {...source,segment:{...segment,redistribution:'local_research'}},
  ]}),{code:'E_KNOWLEDGE_INDEX'});
  assert.throws(()=>knowledge.buildKnowledgeIndex(join(folder,'duplicate.sqlite'),{segments:[source,source]}),{code:'E_KNOWLEDGE_INDEX'});
});

test('cached rows cannot change under the original index identity', t => {
  const folder=mkdtempSync(join(tmpdir(),'corplay-index-tamper-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const indexPath=join(folder,'index.sqlite');
  knowledge.buildKnowledgeIndex(indexPath);
  const database=new DatabaseSync(indexPath);
  database.exec("UPDATE cards SET payload='{}' WHERE id='BZ-RULE-000006'");
  database.close();
  assert.throws(()=>searchKnowledge({term:'地支六合'},{indexPath}),{code:'E_KNOWLEDGE_INDEX'});
});

test('the included public segment can be rebuilt and gives its edition and licensing evidence', t => {
  const folder=mkdtempSync(join(tmpdir(),'corplay-public-segment-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const indexPath=join(folder,'index.sqlite');
  const publicSeed=JSON.parse(readFileSync(new URL('./public-segments.jsonl',import.meta.url),'utf8'));
  knowledge.buildKnowledgeIndex(indexPath,{segments:[publicSeed]});
  const page=searchKnowledge({term:'日出扶桑',collection:'source_segments'},{indexPath});
  assert.equal(page.total,1);
  assert.equal(page.items[0].source_version,'Wikisource oldid 13706661');
  assert.match(page.items[0].rights_evidence_url,/creativecommons/);
  assert.equal(page.items[0].review_status,'research_only');
});
