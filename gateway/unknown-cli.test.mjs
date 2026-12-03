import assert from 'node:assert/strict';
import {parseDateArg} from '../bin/bazi.js';
for(const date of ['2020-01-15','lunar:2023-02-01','lunar:2023-02-01:leap'])
 assert.throws(()=>parseDateArg(date),/E_UNKNOWN_TIME/,'CLI date-only values must not become midnight');
assert.equal(parseDateArg('2020-01-15 00:00').h,0);
console.log('CLI requires an explicitly known hour PASS');
