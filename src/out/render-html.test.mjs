// src/out/render-html.test.mjs
// 自测：单文件 HTML 渲染（无外链、四柱/运程/解读/caveats、转义、确定性）
import { render } from './render-html.js';
import { prov } from '../util/prov.js';
import { assert, eq, done } from '../util/assert.js';

const M = (y, m, d, h, mi, s = 0) => ({ y, m, d, h, mi, s });

// 固定样例盘：1990-01-01 23:00 男 · 己巳 / 丙子 / 丁卯 / 庚子
function fixture() {
  return {
    meta: {
      engine: 'bazi-offline', version: '0.1.0', jieqiSource: 'lunar-js',
      rysl: 'zipingzhenquan', refYear: 2026,
      caveats: [
        'D3：lunar-js 口径下 2024 立春为 16:27:07，与站点 App 记录的 16:26:53 相差约 14 秒；需要逐例对齐时改用 jieqiSource=wz。',
        'D6：格局采用序判据（透干 > 藏干、本气 > 中气 > 余气），不引入五行能量百分比。'
      ]
    },
    input: {
      mode: 'solar', solar: M(1990, 1, 1, 23, 0), lunar: null, pillars: null,
      sex: 'male', lng: 120, tzOffsetMin: 480, truesolar: true, lateZi: false,
      jieqiSource: 'lunar-js', rysl: 'zipingzhenquan', refYear: 2026
    },
    resolved: {
      civil: M(1990, 1, 1, 23, 0),
      trueSolar: M(1990, 1, 1, 23, 0),
      offsetSec: 0,
      steps: [{ name: 'longitude', deltaSec: 0, note: '按 D9 跳过经度修正', skipped: 'lng==std' }],
      jieqi: {
        prev: { name: '大雪', at: M(1989, 12, 7, 11, 20, 57) },
        next: { name: '小寒', at: M(1990, 1, 5, 22, 33, 14) }
      }
    },
    pillars: [
      {
        pos: 'year', gz: '己巳', gan: '己', zhi: '巳', ss: '食神',
        cg: ['丙', '戊', '庚'], cgss: ['劫财', '伤官', '正财'],
        changSheng: '帝旺', ziZuo: '帝旺', kongWang: '戌亥', nayin: '大林木', shensha: ['驿马']
      },
      {
        pos: 'month', gz: '丙子', gan: '丙', zhi: '子', ss: '劫财',
        cg: ['癸'], cgss: ['七杀'], changSheng: '绝', ziZuo: '胎',
        kongWang: '戌亥', nayin: '涧下水', shensha: ['天乙贵人', '桃花']
      },
      {
        pos: 'day', gz: '丁卯', gan: '丁', zhi: '卯', ss: '日主',
        cg: ['乙'], cgss: ['偏印'], changSheng: '病', ziZuo: '病',
        kongWang: '戌亥', nayin: '炉中火', shensha: ['将星']
      },
      {
        pos: 'hour', gz: '庚子', gan: '庚', zhi: '子', ss: '正财',
        cg: ['癸'], cgss: ['七杀'], changSheng: '绝', ziZuo: '死',
        kongWang: '戌亥', nayin: '壁上土', shensha: ['天乙贵人', '桃花']
      }
    ],
    yun: {
      direction: 'backward',
      start: { y: 1998, m: 6, d: 12, h: 8, mi: 0, s: 0, basis: '三天一年' },
      jiaoYun: '1998-06-12 08:00',
      dayun: [
        { startAge: 8, endAge: 18, gz: '乙亥', ss: '偏印', ssZhi: '正官' },
        { startAge: 18, endAge: 28, gz: '甲戌', ss: '正印', ssZhi: '伤官' },
        { startAge: 28, endAge: 38, gz: '癸酉', ss: '七杀', ssZhi: '偏财' },
        { startAge: 38, endAge: 48, gz: '壬申', ss: '正官', ssZhi: '正财' },
        { startAge: 48, endAge: 58, gz: '辛未', ss: '偏财', ssZhi: '食神' }
      ],
      xiaoyun: [{ year: 2026, gz: '丙午' }],
      caveats: ['起运秒数未规范化（站点 qiyunarr 曾出现 60 分），本站不对齐逐秒。']
    },
    extras: {
      taiyuan: { gz: '丁卯', nayin: '炉中火' },
      taixi: { gz: '壬戌', nayin: '大海水' },
      minggong: { gz: '甲申', nayin: '泉中水' },
      shenggong: { gz: '丙午', nayin: '天河水' },
      minggua: '坎（东四命）',
      chengGu: { weight: '四两一钱', poem: '此命推来福不轻，自成自立显门庭。' },
      rysl: { value: '癸水司令', school: '子平真诠', source: '《子平真诠》分日诀：子：壬十日，癸二十日。' },
      jieqiText: '出生于大雪后 25 天 11 小时 39 分（小寒前 4 天 11 小时）'
    },
    reading: {
      geju: {
        name: '七杀格', path: ['月令子', '本气癸', '七杀', '藏而不透'],
        basis: 'order-based', rule: 'GJ-01 月令本气', source: '子平真诠·论用神', confidence: 0.62
      },
      tiaohou: { yongshen: ['甲', '庚'], tou: ['甲', '庚'], cang: ['癸'], source: '穷通宝鉴·论丁生子月' },
      relations: {
        items: [{ kind: '相刑', pair: '子卯', positions: [1, 2], source: '渊海子平·三刑' }],
        summary: { gan: [], zhi: ['子卯相刑'] }
      },
      sixKin: [
        { kind: '亲属', gong: '年柱', shishen: '食神', kin: ['祖上', '父辈'] },
        { kind: '社会', gong: '时柱', shishen: '正财', kin: ['下属'] }
      ],
      guji: [{
        book: '穷通宝鉴', section: '论丁生子月',
        text: '丁火生子月，先甲后庚。\n甲木引丁，庚金劈甲。',
        hits: [{ term: '甲', inChart: '透' }, { term: '庚', inChart: '透' }]
      }],
      notes: [
        {
          text: '丁火生子月，癸水七杀当令，身弱喜印比，忌财官。',
          rule: 'SS-七杀格', source: '子平真诠·论用神', basis: '月令本气癸水为七杀，藏而不透'
        },
        {
          text: '用神取甲木引丁、庚金劈甲，忌见壬癸透干。',
          rule: 'TH-调候', source: '穷通宝鉴·论丁生子月', basis: '丁生子月，先甲后庚'
        }
      ],
      order: ['格局', '用神', '喜忌', '十神落宫', '大运流年', '断语']
    }
  };
}

const html = render(fixture());

assert(html.indexOf('<!DOCTYPE html>') === 0, '以 <!DOCTYPE html> 开头');
assert(html.indexOf('<html lang="zh-CN">') > -1 && html.trim().endsWith('</html>'), 'HTML 结构完整');
assert(html.indexOf('<style>') > -1 && html.indexOf('</style>') > -1, '样式内联在 <style> 中');
assert(/<link\b/i.test(html) === false, '无 <link> 标签');
assert(/<script\b/i.test(html) === false, '无 <script> 标签');
assert(/\bsrc\s*=/i.test(html) === false, '无 src 属性');
assert(/\bhref\s*=/i.test(html) === false, '无 href 属性');
assert(/https?:/i.test(html) === false, '无 http/https 外链');
assert(/url\s*\(/i.test(html) === false, '无 CSS url()');
assert(/@import/i.test(html) === false, '无 @import');
assert(html.indexOf('fonts.') === -1, '无字体 CDN');

assert(html.indexOf('四柱') > -1, '含「四柱」');
assert(html.indexOf('大运') > -1, '含「大运」');
assert(html.indexOf('解读') > -1, '含「解读」');
assert(html.indexOf('注意') > -1, '含 caveats 段');
for (const gz of ['己巳', '丙子', '丁卯', '庚子']) {
  assert(html.indexOf(gz) > -1, `含四柱字符 ${gz}`);
}
assert(html.indexOf('SS-七杀格') > -1 && html.indexOf('子平真诠·论用神') > -1, '断语显示 rule 与 source');
assert(html.indexOf('TH-调候') > -1 && html.indexOf('穷通宝鉴·论丁生子月') > -1, '第二条断语也有 rule 与 source');
assert(html.indexOf('D3：') > -1 && html.indexOf('D6：') > -1, 'caveats 全部输出');
assert(html.indexOf('现行') > -1, '按参考年标注现行大运');
assert(html.indexOf('癸酉') > -1, '大运干支输出');
assert(html.indexOf('穷通宝鉴') > -1, '古籍出处输出');

// 结构平衡（单文件无外链的粗检）
for (const [open, close] of [['<section', '</section>'], ['<table', '</table>'], ['<div', '</div>'],
  ['<tr', '</tr>'], ['<td', '</td>'], ['<ul', '</ul>'], ['<ol', '</ol>'], ['<li', '</li>']]) {
  const a = (html.match(new RegExp(open, 'g')) || []).length;
  const b = (html.match(new RegExp(close, 'g')) || []).length;
  assert(a === b && a > 0, `${open}> 与 ${close}> 数量一致（${a}/${b}）`);
}

assert(render(fixture()) === html, '两次渲染结果一致');

// XSS：断语/神煞中的标签必须转义，不得生成可执行/可加载结构
const evil = fixture();
evil.reading.notes[0].text = '<img src=x onerror=alert(1)> 与 <script>alert(2)</script>';
evil.pillars[0].shensha = ['<b>恶意</b>'];
evil.extras.minggua = '"><svg onload=alert(3)>';
const evilHtml = render(evil);
assert(evilHtml.indexOf('<img') === -1 && evilHtml.indexOf('<script') === -1, '不产生注入标签');
assert(evilHtml.indexOf('<svg') === -1, '属性注入被转义');
assert(evilHtml.indexOf('&lt;img') > -1, '转义为实体文本');
assert(evilHtml.indexOf('&lt;b&gt;') > -1, '神煞内容也转义');

// 退化：只有四柱
const minimal = render({ pillars: [{ gz: '甲子' }, { gz: '乙丑' }, { gz: '丙寅' }, { gz: '丁卯' }] });
assert(minimal.indexOf('注意') > -1 && minimal.indexOf('未计算') > -1, '最小盘明确标注未计算');
assert(minimal.indexOf('解读未生成') > -1, '缺 reading 时诚实留白');
assert(/<link\b|<script\b|\bsrc\s*=|\bhref\s*=/i.test(minimal) === false, '最小盘同样无外链');

// prov 包装字段只显示取值
const provChart = fixture();
provChart.pillars[0].ss = prov('食神', { rule: 'SS-十神', source: '渊海子平·十神' });
const provHtml = render(provChart);
assert(provHtml.indexOf('食神') > -1 && provHtml.indexOf('[object Object]') === -1, 'prov 字段解包后显示');

// 异常
let threw = '';
try { render('chart'); } catch (e) { threw = e.message; }
assert(threw.indexOf('E_CHART') === 0, '非对象输入抛 E_CHART');

// 标签页名
assert(/<title>[^<]*己巳/.test(html), '<title> 含四柱');

console.log('\n── HTML 概览（前 3 行）──');
console.log(html.split('\n').slice(0, 3).join('\n'));
console.log(`总长约 ${html.length} 字符，样式 ${(html.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1].length} 字符`);

done('render-html');
