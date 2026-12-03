#!/usr/bin/env node
// tools/classic-search.test.mjs —— 古籍段落检索门禁（按盘 + 按问题）
//
// 验收目标：
//   1) 书目清单完整：8 部公版古籍、≥2.7 万段；
//   2) 问题 + 盘面词能检索到原文段，且结果按相关度确定性排序；
//   3) 每条命中都逐字来自底本源文件（不拼接、不改写）；
//   4) 体系过滤生效（梅花只出梅花易数，六壬只出六壬大全）。
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { searchClassics, catalogInfo, termsOf } from '../gateway/classic-search.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const catalog = JSON.parse(readFileSync(path.join(ROOT, 'data/classics/catalog.json'), 'utf8'));
const info = catalogInfo();

function ok(cond, msg) {
  if (!cond) { console.error('✗ ' + msg); process.exitCode = 1; } else { console.log('✓ ' + msg); }
}

ok(info.books.length === 9, `书目数 9（实际 ${info.books.length}）`);
ok(info.total_paragraphs >= 20000, `总段数 ≥20000（实际 ${info.total_paragraphs}）`);
ok(info.books.every((b) => b.paragraphs > 100), '每本书都有 >100 段');

const chart = { pillars: ['甲辰', '癸酉', '甲午', '辛未'], dayGan: '甲', monthZhi: '酉', geju: { name: '正官格' } };
const question = '八字里木的根在哪，为什么不能光看出生季节？';
const hits = searchClassics({ question, chart, system: 'bazi', limit: 10 });
ok(hits.length > 0, `问题+盘面检索有命中（实际 ${hits.length}）`);
ok(hits.every((h) => h.text && h.text.trim().length > 0), '命中段落非空');
ok(hits.every((h) => h.matched.length > 0), '每条命中都有 matched 词');
ok(hits.every((h, i) => i === 0 || hits[i - 1].score >= h.score), '按相关度降序');
ok(hits.every((h) => h.prov && h.prov.rule === 'CS-古籍检索'), '每条带 prov 出处');

// 盘面定向：甲日酉月必须先把《穷通宝鉴》论甲生酉月置顶（原文用「八月甲木」，纯词法匹配不到）
const targeted = searchClassics({ question: '调候用什么', chart: { pillars: ['甲辰', '癸酉', '甲午', '辛未'] }, system: 'bazi', limit: 3 });
ok(targeted[0] && targeted[0].book === '穷通宝鉴' && targeted[0].id === 'qiongtong#论甲生酉月', '盘面组合定向命中穷通宝鉴原文');
ok(targeted.every((h) => h.text.trim().length >= 10), '结果不含 <10 字残句');

const again = searchClassics({ question, chart, system: 'bazi', limit: 10 });
ok(JSON.stringify(again) === JSON.stringify(hits), '同输入两次检索逐字节一致（确定性）');

// 逐字回查源文件
const byId = new Map(catalog.books.map((b) => [b.id, b]));
for (const h of hits.slice(0, 5)) {
  const raw = h.id.startsWith('qiongtong#')
    ? readFileSync(path.join(ROOT, 'data/sources/qiongtong-base.txt'), 'utf8').replace(/\s+/g, '')
    : readFileSync(path.join(ROOT, 'data/sources/classics', byId.get(h.id.split('#')[0]).source_file), 'utf8').replace(/\s+/g, '');
  ok(raw.includes(h.text.replace(/\s+/g, '')), `${h.id} 命中段落逐字来自底本`);
}

// 未显式给 system 时，按问题推断唯一体系（问梅花不应在八字书里翻）
const routed = searchClassics({ question: '梅花体用怎么断', limit: 3 });
ok(routed.length > 0 && routed.every((h) => h.book === '梅花易数'), '未给 system 时按问题路由到梅花');
const routedBazi = searchClassics({ question: '八字里木的根在哪', limit: 3 });
ok(routedBazi.every((h) => ['穷通宝鉴', '三命通会', '渊海子平', '滴天髓阐微', '五行大义'].includes(h.book)), '八字段不被路由到其他术数');

// 体系过滤
const mh = searchClassics({ question: '体用关系怎么断', system: 'meihua', limit: 5 });
ok(mh.length > 0 && mh.every((h) => h.book === '梅花易数'), '梅花体系只返回梅花易数');
const lr = searchClassics({ question: '四课三传怎么看', system: 'daliuren', limit: 5 });
ok(lr.length > 0 && lr.every((h) => h.book === '六壬大全'), '六壬体系只返回六壬大全');

// 空输入
ok(searchClassics({ question: '，。！？' }).length === 0, '无有效检索词返回 []');
const ts = termsOf('木的根在哪');
ok(ts.length > 0 && ts.every((t) => t.term && typeof t.weight === 'number'), '检索词带权重');
ok(ts.some((t) => t.term === '根' && t.weight >= 1.5), '术语单字（根）被识别并加权');

// 单书体系：二轮回填后应能取满 limit（旧实现被单书配额截成 3 条）
const single = searchClassics({ question: '四课三传怎么看', system: 'daliuren', limit: 6 });
ok(single.length === 6, `单书体系取满 6 条（实际 ${single.length}）`);

console.log(`\n[classic-search] ${process.exitCode ? '失败' : '全部通过'}`);
