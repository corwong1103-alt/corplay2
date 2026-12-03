// src/out/render-json.test.mjs
// 自测：JSON 渲染（字段顺序、可回读、确定性、异常）
import { render } from './render-json.js';
import { assert, eq, done } from '../util/assert.js';

const M = (y, m, d, h, mi, s = 0) => ({ y, m, d, h, mi, s });

// 固定样例盘：1990-01-01 23:00 男 · 己巳 / 丙子 / 丁卯 / 庚子（黄金集 T0002 四柱）
function fixture() {
  return {
    meta: {
      engine: 'bazi-offline',
      version: '0.1.0',
      jieqiSource: 'lunar-js',
      rysl: 'zipingzhenquan',
      refYear: 2026,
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
        changSheng: '帝旺', ziZuo: '帝旺', kongWang: '戌亥',
        nayin: { value: '大林木', rule: 'NY-60', source: '三命通会·纳音', basis: '戊辰己巳大林木' },
        shensha: ['驿马']
      },
      {
        pos: 'month', gz: '丙子', gan: '丙', zhi: '子', ss: '劫财',
        cg: ['癸'], cgss: ['七杀'],
        changSheng: '绝', ziZuo: '胎', kongWang: '戌亥',
        nayin: '涧下水', shensha: ['天乙贵人', '桃花']
      },
      {
        pos: 'day', gz: '丁卯', gan: '丁', zhi: '卯', ss: '日主',
        cg: ['乙'], cgss: ['偏印'],
        changSheng: '病', ziZuo: '病', kongWang: '戌亥',
        nayin: '炉中火', shensha: ['将星']
      },
      {
        pos: 'hour', gz: '庚子', gan: '庚', zhi: '子', ss: '正财',
        cg: ['癸'], cgss: ['七杀'],
        changSheng: '绝', ziZuo: '死', kongWang: '戌亥',
        nayin: '壁上土', shensha: ['天乙贵人', '桃花']
      }
    ],
    yun: {
      direction: 'backward',
      start: { y: 1998, m: 6, d: 12, h: 8, mi: 0, s: 0, basis: '三天一年' },
      jiaoYun: '1998-06-12 08:00',
      dayun: [
        { startAge: 8, endAge: 18, gz: '乙亥', ss: '偏印', ssZhi: '正官' },
        { startAge: 18, endAge: 28, gz: '甲戌', ss: '正印', ssZhi: '伤官' },
        { startAge: 28, endAge: 38, gz: '癸酉', ss: '七杀', ssZhi: '偏财' }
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
        basis: 'order-based',
        rule: 'GJ-01 月令本气',
        source: '子平真诠·论用神',
        confidence: 0.62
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
      guji: [],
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

const chart = fixture();
const json = render(chart);
let parsed = null;
try { parsed = JSON.parse(json); } catch (e) { parsed = { error: e.message }; }

assert(typeof json === 'string' && json.length > 500, 'render 返回非空字符串');
assert(!parsed.error, 'JSON.parse 可回读');
assert(Array.isArray(parsed.pillars) && parsed.pillars.length === 4, 'pillars 长度为 4');
eq(parsed.pillars.map((p) => p.gz), ['己巳', '丙子', '丁卯', '庚子'], '四柱字符串顺序正确');

// 顶层字段顺序稳定
eq(Object.keys(parsed), ['meta', 'input', 'resolved', 'pillars', 'yun', 'extras', 'reading'], '顶层字段顺序固定');
// 柱对象字段顺序稳定
eq(Object.keys(parsed.pillars[0]).slice(0, 6), ['pos', 'gz', 'gan', 'zhi', 'ss', 'cg'], '柱对象字段顺序固定');
// 出处对象按 value/rule/source/basis
eq(Object.keys(parsed.pillars[0].nayin), ['value', 'rule', 'source', 'basis'], 'prov 对象字段顺序固定');
// 断语对象按 text/rule/source/basis
eq(Object.keys(parsed.reading.notes[0]), ['text', 'rule', 'source', 'basis'], '断语字段顺序固定');
// 数组字段未丢
eq(parsed.reading.notes.length, 2, '断语条数保持');
eq(parsed.yun.dayun[1].gz, '甲戌', '大运值保持');
eq(parsed.pillars[0].shensha, ['驿马'], '神煞数组保持');

// 确定性：两次渲染逐字节相同（避免打印整份 JSON，用布尔断言）
assert(render(fixture()) === json, '两次渲染结果一致');

// 未登记字段按字典序追加，且不丢
const extra = fixture();
extra.zeta = { b: 1, a: 2 };
const p2 = JSON.parse(render(extra));
eq(Object.keys(p2).slice(-1), ['zeta'], '未知顶层字段排在已知字段之后');
eq(Object.keys(p2.zeta), ['a', 'b'], '未知对象键按字典序');
assert(!/undefined/.test(render(extra)), '输出不含 undefined');
assert(/^\{\n  "meta": \{/.test(json), '输出以 meta 开头、缩进 2 空格');

// 异常输入
let threw = '';
try { render(null); } catch (e) { threw = e.message; }
assert(threw.indexOf('E_CHART') === 0, 'null 输入抛 E_CHART');
threw = '';
try { render({ meta: {} }); } catch (e) { threw = e.message; }
assert(threw.indexOf('E_CHART') === 0, '缺 pillars 抛 E_CHART');

done('render-json');
