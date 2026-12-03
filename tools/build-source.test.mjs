import assert from 'node:assert/strict';
import {buildSource} from './build-source.mjs';
const head='a'.repeat(40), tree='b'.repeat(40), merge='c'.repeat(40);
const git=(...args)=>args[0]==='status'?'':args[1]==='HEAD'?head:tree;
assert.deepEqual(buildSource('.', {GITHUB_SHA:merge,WZH_SOURCE_COMMIT:head},git),{source_commit:head,source_tree:tree});
assert.throws(()=>buildSource('.',{GITHUB_SHA:merge,WZH_SOURCE_COMMIT:merge},git),/differs/);
assert.throws(()=>buildSource('.',{},(...a)=>a[0]==='status'?' M src/index.js':git(...a)),/dirty/);
console.log('source identity: PR merge differs / actual checkout / wrong declaration / dirty checkout PASS');
