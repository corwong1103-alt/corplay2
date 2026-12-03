import assert from 'node:assert/strict';
import { normalize } from '../src/input/normalize.js';
const base={mode:'solar',solar:{y:2020,m:1,d:15,h:0,mi:0,s:0},sex:'male'};
for(const flag of ['unknowhour','unknownhour','unknownHour']) {
 assert.throws(()=>normalize({...base,[flag]:true}),/E_UNKNOWN_TIME/,'unknown hour flag cannot silently become midnight');
}
assert.throws(()=>normalize({...base,solar:{y:2020,m:1,d:15}}),/E_UNKNOWN_TIME/);
console.log('unknown time engine regression PASS');
