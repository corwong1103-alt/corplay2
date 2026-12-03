import assert from 'node:assert/strict';
import {callTool} from './service.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const r=callTool('wenzhen_report',SYNTHETIC_CASES['synthetic-2020-male-001']);
assert.equal(r.knowledge_conflicts?.matrix_status,'in-progress','conflict index must retain its source review status');
assert.equal(r.knowledge_conflicts.commit,'7f380123ae9ab92e002347bfdaca406c07c9d0b9');
assert.equal(r.knowledge_conflicts.matrix_blob_sha,'5535d7aba000da342cf4da41f2cc264642e223c1');
for(const id of ['C-001','C-002','C-003','C-004','C-005','C-006']){
 const group=r.knowledge_conflicts.groups.find(x=>x.id===id);
 assert.ok(group&&group.applied===false&&group.supports_formal_claim===false,'matrix navigation must not become an approved calculation');
 assert.ok(r.markdown.includes(id));
}
assert.ok(!r.analysis.some(x=>['BZ-RULE-000002','BZ-RULE-000043','BZ-RULE-000044'].includes(x.rule_id)));
assert.ok(r.rule_evaluations.find(x=>x.rule_id==='BZ-RULE-000052').conflict_groups.includes('C-006'));
assert.deepEqual(callTool('wenzhen_evidence',{rule_ids:['BZ-RULE-000013']}).knowledge_conflicts,r.knowledge_conflicts);
console.log('frozen in-progress conflict navigation is isolated from approved applied rules PASS');
