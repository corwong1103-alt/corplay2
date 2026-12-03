import assert from 'node:assert/strict';
import { paipan } from './paipan.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';
const request=SYNTHETIC_CASES['synthetic-2020-male-001'];
const result=paipan(request);
assert.equal(result.input.api_version,request.api_version,'response input must satisfy the request schema');
assert.equal(JSON.stringify(result),JSON.stringify(paipan(request)));
console.log('contract regression PASS');
