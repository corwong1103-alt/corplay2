#!/usr/bin/env node
// tools/knowledge-classics.test.mjs —— corplay_knowledge 的古籍取证分支
//
// 验收：
//   1) 不传 question/pillars 时返回形状不变（不破坏既有元数据检索）；
//   2) 传 question + pillars 时追加 classics.hits，且每条带 locator/prov；
//   3) 同输入两次结果一致（确定性）；
//   4) system 过滤生效。
import { knowledgeResearchEnabled, knowledgeResearchDefinition, knowledgeResearchCall } from '../gateway/knowledge-research.mjs';

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

if (!knowledgeResearchEnabled) {
  console.log('SKIP: 当前 Node 不提供 node:sqlite（知识检索未启用）');
  process.exit(0);
}

const def = knowledgeResearchDefinition();
ok(def.inputSchema.properties.question && def.inputSchema.properties.pillars, 'schema 暴露 question/pillars');
ok(def.inputSchema.additionalProperties === false, 'schema 仍禁止未知字段');

const base = knowledgeResearchCall({ term: '正官', limit: 2 });
ok(base && typeof base === 'object' && !('classics' in base), '只传 term 时返回形状不变');

const args = { question: '八字里木的根在哪，为什么不能光看出生季节？', pillars: ['甲辰', '癸酉', '甲午', '辛未'], system: 'bazi', limit: 3 };
const withClassics = knowledgeResearchCall({ ...args });
ok(Array.isArray(withClassics.classics?.hits), 'clsssics.hits 是数组');
ok(withClassics.classics.hits.length > 0, `命中古籍段落（${withClassics.classics.hits.length}）`);
ok(withClassics.classics.hits.every((h) => h.locator && h.prov && h.prov.rule === 'CS-古籍检索'), '每条带 locator/prov');
ok(withClassics.classics.status === 'hit', 'status=hit');

const again = knowledgeResearchCall({ ...args });
ok(JSON.stringify(again) === JSON.stringify(withClassics), '同输入两次结果一致（确定性）');

const mh = knowledgeResearchCall({ question: '体用关系怎么断', system: 'meihua', limit: 3 });
ok(mh.classics.hits.length > 0 && mh.classics.hits.every((h) => h.book === '梅花易数'), 'system 过滤生效');

console.log(`\n[knowledge-classics] ${process.exitCode ? '失败' : '全部通过'}`);
