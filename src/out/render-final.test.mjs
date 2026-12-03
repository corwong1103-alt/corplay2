// src/out/render-final.test.mjs —— 成品合成自测（node src/out/render-final.test.mjs）
//
// 核心：成品里**不许出现内部判据 key、书名、页码**；[推断] 要保留可见。
import { cast } from '../index.js';
import { renderFinal } from './render-final.js';
import { BANNED } from './banned.js';
import { assert, eq, done } from '../util/assert.js';

const base = {
  mode: 'solar', solar: '1993-05-12 02:00', lunar: null, pillars: null,
  sex: 'male', lng: 120, tzOffsetMin: 480, truesolar: false, lateZi: false,
  jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026, caliber: 'zhuqiao',
};
const c = cast(base);

const md = `【命局概述】
你是一个测试样本，这句挂了判据 [ZQ-V5-SHISHEN-12]。
这一句挂了行级判据 [ZQ-V5-SHISHEN-12#3]。
这一句是推断出来的 [推断]。

【性格】
正派、心地好 [ZQ-V5-SHISHEN-12]。

【父母】
妈妈能帮衬你 [ZQ-V1-LIUQIN-01]。

【兄弟】
朋友是资源 [ZQ-V4X-SHISHEN-17]。

【感情】
感情慢热 [ZQ-V2-HUNYIN-19-R]。

【子女】
孩子晚年靠得住 [推断]。

【事业】
适合靠专业 [ZQ-V4X-YONGSHEN-07-R]。

【财运】
钱要攒 [ZQ-V5-SHISHEN-18-R]。

【健康】
肝和心偏弱 [JP-FUPAN-SHEN-01]。

【一生走势】
前头顺 [ZQ-CJ-PAN-05]。

【这几年】
2026 年有机会 [推断]。

【给你的建议】
考个证 [ZQ-V4X-YINPI-04]。

【本报告依据】
- ZQ-V5-SHISHEN-12
- ZQ-V1-LIUQIN-01
`;

const html = renderFinal(c, md);

// ── 1. 基本结构 ──────────────────────────────────────────────────
assert(html.includes('<!doctype html>'), '输出完整 HTML');
assert(html.includes('癸'), '含四柱');
assert(html.includes('命盘'), '含命盘表');
assert(html.includes('解读'), '含解读区');

// ── 2. 内部 key 不得出现（P0 隐私/术语外泄回归）──────────────────
for (const k of ['ZQ-V5-SHISHEN-12', 'ZQ-V1-LIUQIN-01', 'JP-FUPAN-SHEN-01', '【本报告依据】', 'ZQ-V5-SHISHEN-12#3']) {
  assert(!html.includes(k), `成品不得出现内部标记：${k}`);
}

// ── 3. 书名与页码不得出现 ────────────────────────────────────────
for (const w of ['鹊桥命理', '子平精粹', '书P', 'P41-42']) {
  assert(!html.includes(w), `成品不得出现出处：${w}`);
}

// ── 4. [推断] 要保留且可见 ───────────────────────────────────────
assert(html.includes('class="infer"'), '[推断] 应渲染成可见标签');
assert(html.includes('推断'), '[推断] 文字保留');

// ── 5. 正文内容保留 ──────────────────────────────────────────────
assert(html.includes('正派'), '正文内容保留');
assert(html.includes('命局概述'), '板块标题保留');

// ── 6. 单文件：无外链 ────────────────────────────────────────────
assert(!/src="http|href="http|<script/.test(html), '无外链、无脚本');

// ── 7. 空输入不崩 ────────────────────────────────────────────────
const empty = renderFinal(c, '');
assert(empty.includes('<!doctype html>'), '空解读稿也能出命盘');
assert(empty.includes('癸'), '空解读稿仍含四柱');

// ── 8. 禁词门禁（N-1）────────────────────────────────────────────
// 成品里的**解读文字**不得含任一禁用词；词表唯一真源是 src/out/banned.js。
// 命盘 <table> 由引擎渲染：行标签（天干/地支/藏干…）与十神取值是排盘结构，
// 不是「解读文字」，故排除（spec 005 S5-02 要求这些行标签必须出现）。
// 本断言能抓住的回归：页脚「依据古籍判据写成」这类软性出处引用（曾漏进成品）。
const proseHtml = html.replace(/<table>[\s\S]*?<\/table>/g, '');
for (const w of BANNED) {
  assert(!proseHtml.includes(w), `成品文字不得出现禁用词：${w}`);
}

// ── 9. 标题层级不随稿件 #/##/### 深浅漂移（N-2）──────────────────
// 【】章节恒 <h3>；报告标题（一级）恒 <h2>。模型把章节写成 ## 还是 ### 都得一个样。
for (const sec of ['##', '###']) {
  const mdH = `# 甲子 乙丑 丙寅 丁卯 · 男 解读报告\n${sec} 【性格】\n正文\n`;
  const out = renderFinal(c, mdH);
  assert(out.includes('<h2>甲子 乙丑 丙寅 丁卯 · 男 解读报告</h2>'), `报告标题应为 h2（章节写成 ${sec}）`);
  assert(out.includes('<h3>【性格】</h3>'), `【】章节应为 h3（章节写成 ${sec}）`);
  assert(!/<h4>|<h5>/.test(out), `不应出现 h4/h5（章节写成 ${sec}）`);
}

// ── 10. 依据段：折叠附录，不进正文（HB-17）──────────────────────
assert(html.includes('<details>') && html.includes('<summary>依据附录'), '依据段应渲染成 <details> 折叠附录');
assert(!/<details[^>]*\bopen\b/.test(html), '依据附录默认折叠（不加 open）');
// 附录文案本身也不许出现「出处类」字样：不列书名/页码/判据编号，
// 也不写「按交付规范……」这种元话术（成品是给读者看的，不是给流程看的）。
assert(!/书名|页码|判据编号|交付规范/.test(html), '成品（含折叠附录文案）不出现出处类字样与流程元话术');

// ── 11. 判据编号清洗：全角 ＃ / 全角方括号不得漏网（H1）──────────────
// 旧 inline() 只认 ASCII `#`，把 [ZQ-…#2]（全角井号）原样漏进成品。
// 本用例覆盖：半角、全角 ＃、全角方括号 ［］、半全角混排、未闭合方括号、JP 前缀。
const leakMd = [
  '【性格】',
  '全角井号 [ZQ-CJ-STRENGTH-04-R＃2]，全角方括号 ［ZQ-X-1］，裸写 [ZQ-X-2] 与 [JP-FUPAN-SHEN-01#4]。',
  '半全角混排 ［ＺＱ-X-3] 与未闭合 [ZQ-X-4 也不行。',
  '这句是推断 [推断]。',
  '',
  '【本报告依据】',
  '- ZQ-V5-SHISHEN-12#1',
].join('\n');
const leakHtml = renderFinal(c, leakMd);
const leakHits = leakHtml.match(/(?:ZQ|JP)-[A-Za-z0-9-]*/g) || [];
assert(leakHits.length === 0, `成品不得残留 ZQ-/JP-（H1），实际残留：${leakHits.slice(0, 3).join(' / ')}`);
assert(leakHtml.includes('class="infer"'), '[推断] 仍要渲染成徽标（清洗不许误伤正文）');
assert(!leakHtml.includes('【本报告依据】'), '依据段标题不进成品');

done('render-final');
