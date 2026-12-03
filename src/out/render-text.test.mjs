// src/out/render-text.test.mjs
// 自测：终端文本渲染（四柱横排、80 列、caveats 与出处、异常与退化）
import { render } from './render-text.js';
import { prov } from '../util/prov.js';
import { assert, eq, done } from '../util/assert.js';

const M = (y, m, d, h, mi, s = 0) => ({ y, m, d, h, mi, s });

// 同一固定样例盘：1990-01-01 23:00 男 · 己巳 / 丙子 / 丁卯 / 庚子
function fixture() {
  return {
    meta: {
      engine: 'bazi-offline', version: '0.1.0', jieqiSource: 'lunar-js',
      rysl: 'zipingzhenquan', refYear: 2026,
      caveats: [
        'D3：lunar-js 口径下 2024 立春为 16:27:07，与站点 App 记录的 16:26:53 相差约 14 秒；需要逐例对齐时改用 jieqiSource=wz。',
        'D5：起运按三天折一年，秒级数值不与站点记录对齐，只承诺折算公式与量级。'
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
      steps: [
        { name: 'longitude', deltaSec: 0, note: '经度等于标准经线 120.0°，按 D9 跳过经度修正', skipped: 'lng==std' },
        { name: 'eqtime', deltaSec: 0, note: '经度特判同时跳过均时差' }
      ],
      jieqi: {
        prev: { name: '大雪', at: M(1989, 12, 7, 11, 20, 57) },
        next: { name: '小寒', at: M(1990, 1, 5, 22, 33, 14) }
      }
    },
    pillars: [
      {
        pos: 'year', gz: '己巳', gan: '己', zhi: '巳', ss: '食神',
        cg: ['丙', '戊', '庚'], cgss: ['劫财', '伤官', '正财'],
        changSheng: '帝旺', ziZuo: '帝旺', kongWang: '戌亥', nayin: '大林木',
        shensha: ['驿马']
      },
      {
        pos: 'month', gz: '丙子', gan: '丙', zhi: '子', ss: '劫财',
        cg: ['癸'], cgss: ['七杀'],
        changSheng: '绝', ziZuo: '胎', kongWang: '戌亥', nayin: '涧下水',
        shensha: ['天乙贵人', '桃花']
      },
      {
        pos: 'day', gz: '丁卯', gan: '丁', zhi: '卯', ss: '日主',
        cg: ['乙'], cgss: ['偏印'],
        changSheng: '病', ziZuo: '病', kongWang: '戌亥', nayin: '炉中火',
        shensha: ['将星']
      },
      {
        pos: 'hour', gz: '庚子', gan: '庚', zhi: '子', ss: '正财',
        cg: ['癸'], cgss: ['七杀'],
        changSheng: '绝', ziZuo: '死', kongWang: '戌亥', nayin: '壁上土',
        shensha: ['天乙贵人', '桃花']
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
        { startAge: 48, endAge: 58, gz: '辛未', ss: '偏财', ssZhi: '食神' },
        { startAge: 58, endAge: 68, gz: '庚午', ss: '正财', ssZhi: '比肩' }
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
        name: '七杀格',
        path: ['月令子', '本气癸', '七杀', '藏而不透'],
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
        book: '穷通宝鉴', section: '论丙生子月',
        text: '十一月冬至阳生，弱中生旺，先壬，戊佐之。',
        hits: [{ term: '壬', inChart: '透' }, { term: '戊', inChart: '透' }]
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

// 独立实现显示宽度（不依赖被测模块内部函数）
function width(str) {
  let w = 0;
  for (const ch of String(str)) {
    const c = ch.codePointAt(0);
    const wide = (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf)
      || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff)
      || (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60)
      || (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f300 && c <= 0x1faff)
      || (c >= 0x20000 && c <= 0x3fffd);
    w += wide ? 2 : 1;
  }
  return w;
}

const text = render(fixture());

assert(typeof text === 'string' && text.length > 400, 'render 返回非空字符串');
for (const gz of ['己巳', '丙子', '丁卯', '庚子']) {
  assert(text.indexOf(gz) > -1, `含四柱字符串 ${gz}`);
}
assert(text.indexOf('大运') > -1, '含「大运」段落');
assert(text.indexOf('乙亥') > -1, '含大运干支 乙亥');
for (const row of ['藏干', '副星', '星运', '空亡', '纳音', '神煞']) {
  assert(text.indexOf(row) > -1, `含竖排行「${row}」`);
}
assert(text.indexOf('大林木') > -1 && text.indexOf('丁卯') > -1, '纳音与日柱行可读');
assert(text.indexOf('注意') > -1 && text.indexOf('D3：') > -1, '末尾打印 caveats');
assert(text.indexOf('关键出处') > -1 && text.indexOf('穷通宝鉴·论丁生子月') > -1, '末尾打印关键出处');
assert(text.indexOf('SS-七杀格') > -1 && text.indexOf('子平真诠·论用神') > -1, '断语带规则与出处');
assert(text.indexOf('\u001b') === -1, '不含 ANSI 控制符');
assert(render(fixture()) === text, '两次渲染结果一致');

// 80 列内：逐行测量
const over = text.split('\n').filter((l) => width(l) > 80);
assert(over.length === 0, `所有行 ≤ 80 列（越界 ${over.length} 行${over[0] ? '：' + over[0] : ''}）`);

// 列首对齐：四柱表 10 行业务行的首个内容字符应落在同一显示列（8 字标签 + 2 空格 = 10）
const tableRows = text.split('\n').filter((l) => /^(主星|天干|地支|藏干|副星|星运|自坐|空亡|纳音|神煞)/.test(l));
assert(tableRows.length === 10, '四柱表 10 行齐全');
const offsets = tableRows.map((l) => {
  let w = 0;
  for (const ch of l) {
    if (ch !== ' ' && w >= 8) return w;
    w += width(ch);
  }
  return -1;
});
assert(offsets.every((o) => o === 10), `四柱列首对齐（偏移 ${JSON.stringify([...new Set(offsets)])}）`);
assert(text.split('\n').every((l) => !/^[。，、；：）】》]/.test(l.trim())), '无行首孤标点');

// 长内容压力：长神煞 + 长断语仍不得越界
const longChart = fixture();
longChart.pillars[1].shensha = ['天乙贵人', '太极贵人', '文昌贵人', '华盖', '金舆'];
longChart.reading.notes[0].text = '丁火生子月，癸水七杀当令，身弱喜印比而忌财官；'
  + '若见甲木透干则杀印相生，若见庚金透干则劈甲引丁，二者取舍须看岁运是否引动，不可执一而论。'.repeat(2);
const longText = render(longChart);
const over2 = longText.split('\n').filter((l) => width(l) > 80);
assert(over2.length === 0, `长内容折行后仍 ≤ 80 列（越界 ${over2.length} 行）`);
assert(longText.indexOf('天乙贵人') > -1, '长神煞未被丢弃');

// 退化：只有四柱、没有 yun/reading/meta
const minimal = { pillars: [{ gz: '甲子' }, { gz: '乙丑' }, { gz: '丙寅' }, { gz: '丁卯' }] };
const minText = render(minimal);
assert(minText.indexOf('八字排盘') === 0, '最小盘可渲染');
assert(minText.indexOf('大运') > -1 && minText.indexOf('未计算') > -1, '缺大运时明确标注未计算');
assert(minText.indexOf('注意') > -1, '最小盘仍输出注意段');
assert(minText.indexOf('解读') > -1 && minText.indexOf('未生成') > -1, '缺解读时诚实留白');
assert(minText.split('\n').every((l) => width(l) <= 80), '最小盘不越界');

// prov 包装的字段只显示取值，不出现 [object Object]
const provChart = fixture();
provChart.pillars[0].ss = prov('食神', { rule: 'SS-十神', source: '渊海子平·十神' });
provChart.pillars[0].nayin = prov('大林木', { rule: 'NY-60', source: '三命通会·纳音' });
const provText = render(provChart);
assert(provText.indexOf('食神') > -1 && provText.indexOf('[object Object]') === -1, 'prov 字段解包后显示');
assert(provText.indexOf('三命通会·纳音') > -1, 'prov 的 source 进入关键出处');

// 异常
let threw = '';
try { render(undefined); } catch (e) { threw = e.message; }
assert(threw.indexOf('E_CHART') === 0, '无参调用抛 E_CHART');

console.log('\n── 预览（前 26 行）──');
text.split('\n').slice(0, 26).forEach((l) => console.log('|' + l));

done('render-text');
