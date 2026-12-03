#!/usr/bin/env node
// tools/topic-index.test.mjs —— 主题索引与主题浏览门禁
//
// 验收：
//   1) 主题目录 29 个主题；
//   2) 主题取段返回原文、locator、prov，逐字 quote 命中；
//   3) system 过滤生效；
//   4) corplay_knowledge({topic}) 走主题分支（不触发词法检索）。
import { topicCatalog, topicEntries } from '../gateway/classic-search.mjs';
import { knowledgeResearchCall, knowledgeResearchEnabled } from '../gateway/knowledge-research.mjs';

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

const cat = topicCatalog();
ok(cat.length === 29, `主题目录 29 条（实际 ${cat.length}）`);
ok(cat.every((t) => t.topic && t.entries > 0), '每个主题都有条目');

const e = topicEntries('六爻用神');
ok(e.length === 4, `六爻用神 4 段（实际 ${e.length}）`);
ok(e.every((x) => x.text.includes(x.quote)), 'quote 逐字在原文中');
ok(e.every((x) => x.locator && x.prov && x.prov.rule === 'CS-主题索引'), '每条带 locator/prov');
ok(e.every((x) => x.book === '增删卜易'), '六爻用神经文来自增删卜易');

ok(topicEntries('六爻用神', { system: 'liuyao' }).length === 4, 'system=liuyao 过滤保留');
ok(topicEntries('六爻用神', { system: 'meihua' }).length === 0, 'system=meihua 过滤为空');
ok(topicEntries('不存在的主题').length === 0, '未知主题返回 []');

if (knowledgeResearchEnabled) {
  const r = knowledgeResearchCall({ topic: '六爻用神' });
  ok(r.topic_index && r.topic_index.status === 'ok' && r.topic_index.entries.length === 4, 'corplay_knowledge topic 分支返回条目');
  const list = knowledgeResearchCall({ topic: 'list' });
  ok(list.topics && list.topics.catalog.length === 29, 'topic=list 返回目录');
} else {
  console.log('SKIP: node:sqlite 不可用，跳过 knowledge 分支');
}

console.log(`\n[topic-index] ${process.exitCode ? '失败' : '全部通过'}`);
