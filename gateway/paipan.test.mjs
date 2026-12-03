import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizePaipanRequest, paipan, WenzhenToolError } from './paipan.mjs';
import { SYNTHETIC_CASES } from './synthetic-cases.mjs';

const reqSchema = JSON.parse(readFileSync(new URL('../contracts/v1/paipan.request.schema.json', import.meta.url)));
const resSchema = JSON.parse(readFileSync(new URL('../contracts/v1/paipan.response.schema.json', import.meta.url)));
const base = SYNTHETIC_CASES['synthetic-2020-male-001'];
assert.equal(reqSchema.additionalProperties, false, 'request rejects unknown fields');
assert.deepEqual(reqSchema.properties.time_precision.enum, ['second','minute']);
assert.deepEqual(resSchema.properties.facts.properties.pillars.minItems, 4);
assert.deepEqual(resSchema.properties.facts.properties.yun.properties.dayun.maxItems, 12);

function expectCode(patch, code) {
  assert.throws(() => paipan({ ...base, ...patch }), (e) =>
    e instanceof WenzhenToolError && e.code === code, `must reject ${code}`);
}
// The reference comes from data/wenzhen/交运-144盘.json and must not be regenerated
// from the same implementation to form its own expected value.
const ref = JSON.parse(readFileSync(new URL('../data/wenzhen/交运-144盘.json', import.meta.url)));
const gold = ref.cases[0];
const a = paipan(base);
const b = paipan(base);
assert.deepEqual(a, b, 'same input => byte-stable structural result');
assert.equal(a.api_version, 'wenzhen.paipan.v1');
assert.equal(a.engine.name, 'bazi-offline');
assert.equal(a.facts.pillars.map(p => p.gz).join(''), gold.bz);
assert.equal(a.facts.yun.jiaoYun, gold.jiaoYun);
assert.equal(a.facts.yun.dayun.length, 12);
assert.ok(a.facts.yun.start.mi >= 0 && a.facts.yun.start.s >= 0, 'preserve seconds');
assert.equal(a.input.birth_datetime, base.birth_datetime);
assert.equal(a.scope.full_product_release, false, 'cannot silently claim production readiness');
const mid = paipan(SYNTHETIC_CASES['synthetic-2020-male-002']);
const midRef = ref.cases.find(c=>c.birth.m === 7 && c.birth.d === 15 && c.birth.h === 2);
assert.ok(midRef);
assert.equal(mid.facts.yun.jiaoYun, midRef.jiaoYun);
assert.equal(mid.facts.pillars.map(p => p.gz).join(''), midRef.bz);

expectCode({time_precision:'unknown'}, 'E_UNSUPPORTED_TIME_PRECISION');
expectCode({timezone_offset_minutes:0}, 'E_UNSUPPORTED_TIMEZONE');
expectCode({api_version:'wenzhen.paipan.v2'}, 'E_UNSUPPORTED_VERSION');
expectCode({birth_datetime:'2020-01-15'}, 'E_INVALID_DATETIME');
expectCode({birth_datetime:'2020-01-15T25:00:00'}, 'E_INVALID_DATETIME');
expectCode({birth_datetime:'2020-01-15T00:00:12',time_precision:'minute'}, 'E_INVALID_PRECISION');
expectCode({birth_datetime:'2020-02-30T00:00:00'}, 'E_INVALID_DATE');
expectCode({lunar_is_leap:false}, 'E_UNKNOWN_FIELD');
expectCode({some_unknown_key:123}, 'E_UNKNOWN_FIELD');
expectCode({sex:null}, 'E_INVALID_FIELD');
expectCode({ref_year:2026.5}, 'E_INVALID_FIELD');
expectCode({longitude:NaN}, 'E_INVALID_FIELD');
expectCode({calendar:'lunar'}, 'E_MISSING_FIELD');
assert.equal(normalizePaipanRequest({...base,time_precision:'minute'}).solar.s, 0);
console.log('wenzhen gateway contract: PASS (2 frozen reference cases + negative requests)');
