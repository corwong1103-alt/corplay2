import assert from 'node:assert/strict';
import {callTool} from './service.mjs';
import {SYNTHETIC_CASES} from './synthetic-cases.mjs';
const c=callTool('wenzhen_paipan',SYNTHETIC_CASES['synthetic-2020-male-001']);
for(const k of ['ss','cg','cgss','changSheng','ziZuo','kongWang','nayin','counts']) {
 const p=c.facts.provenance.derive?.[k];
 assert.ok(p?.rule&&p?.source&&p?.basis,'missing derived-field provenance: '+k);
}
console.log('L5 every displayed derived algorithm exposes its existing provenance PASS');
