import assert from 'node:assert/strict';
import {normalize} from '../src/input/normalize.js';
for(const solar of ['2020-01-15','2020-1-15'])assert.throws(()=>normalize({solar,sex:'male'}),/E_UNKNOWN_TIME/,'date-only strings must not silently become midnight');
assert.equal(normalize({solar:'2020-01-15 00:00',sex:'male'}).civil.h,0,'explicit midnight remains supported');
console.log('date-only string unknown-hour rejection PASS');
