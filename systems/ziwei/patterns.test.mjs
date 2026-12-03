import test from 'node:test';
import assert from 'node:assert/strict';
import { castZiwei } from './ziwei.mjs';
import { ziweiPatternChecks } from './patterns.mjs';

const birth = {calendar:'solar',date:'2024-06-04',time_index:9,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'};
test('Zi Fu source example keeps unencoded exclusions unknown', () => {
  const [rule] = ziweiPatternChecks(castZiwei(birth).chart);
  assert.equal(rule.source.version,'Wikisource oldid 2268626');
  assert.equal(rule.applicability,'unknown');
  assert.equal(rule.review_status,'candidate');
  assert.deepEqual(rule.checks.map(c=>c.result),['pass','pass','pass','unknown']);
});
test('negative chart cannot be promoted through an unknown exclusion', () => {
  const [rule] = ziweiPatternChecks(castZiwei({...birth,time_index:8}).chart);
  assert.equal(rule.applicability,'fail');
  assert.ok(rule.checks.some(c=>c.result==='fail'));
});
test('ShiZhongYinYu keeps candidate status with recorded observations', () => {
  // 巨门@子命宫，三方会太阳禄/太阴科，同会火星铃星 → 破格要素并存。
  const broken = ziweiPatternChecks(castZiwei({calendar:'solar',date:'1970-03-15',time_index:3,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'}).chart);
  const p2 = broken.find(r => r.rule_id === 'ZW-QS-P0002');
  assert.ok(p2, 'second rule present');
  assert.equal(p2.pattern, '石中隐玉格');
  assert.equal(p2.review_status, 'candidate');
  assert.equal(p2.applicability, 'fail');
  assert.equal(p2.status, 'pattern_broken_observation');
  assert.ok(p2.observations.some(o => o.kind === 'auspicious'));
  assert.ok(p2.observations.some(o => o.kind === 'affliction' && o.star === '火星'));
  assert.ok(p2.source.url.includes('oldid=1963110'));

  // 巨门@午命宫，会太阳禄，三方四正无羊陀火铃化忌 → 名目成立，吉凶不推。
  const clean = ziweiPatternChecks(castZiwei({calendar:'solar',date:'1970-07-01',time_index:0,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'}).chart);
  const p2c = clean.find(r => r.rule_id === 'ZW-QS-P0002');
  assert.equal(p2c.applicability, 'pass');
  assert.equal(p2c.status, 'conditional_guidance');
  assert.deepEqual(p2c.observations.filter(o => o.kind === 'affliction'), []);

  // 非巨门子午 → 不出第二条规则。
  const other = ziweiPatternChecks(castZiwei({calendar:'solar',date:'2024-06-04',time_index:9,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'}).chart);
  assert.ok(!other.some(r => r.rule_id === 'ZW-QS-P0002'));
  // 吉凶断语永不进入解释或观察字段（limitations 中的禁用声明引用除外）。
  for (const record of [...broken, ...clean]) {
    const text = (record.interpretation ?? '') + JSON.stringify(record.observations ?? []);
    assert.ok(!text.includes('男盗女娼') && !text.includes('终身福厚'));
  }
});
test('volume-3 pattern examples fire as candidate structural records', () => {
  // 在合成命盘补足左辅，覆盖双星同时成立的路径。
  const chart = castZiwei({...birth,date:'1970-08-15',time_index:0}).chart;
  chart.palaces.find(p => p.earthlyBranch === chart.earthlyBranchOfSoulPalace).minorStars.push({name:'左辅'});
  const ziFu = ziweiPatternChecks(chart);
  const p3 = ziFu.find(r => r.rule_id === 'ZW-QS-P0003');
  assert.ok(p3, 'P0003 present');
  assert.equal(p3.pattern, '紫府得辅弼');
  assert.equal(p3.status, 'conditional_guidance');
  assert.ok(p3.observations.some(o => o.kind === 'fu_bi_in_triad' && o.stars.includes('右弼')));
  assert.ok(p3.source.url.includes('oldid=2268626'));
  // 庚年命申，命宫化忌且羊陀分邻 → 羊陀夹忌结构（卷三原例形状）。
  const jia = ziweiPatternChecks(castZiwei({calendar:'solar',date:'1970-03-01',time_index:6,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'}).chart);
  const p4 = jia.find(r => r.rule_id === 'ZW-QS-P0004');
  assert.ok(p4, 'P0004 present');
  assert.equal(p4.pattern, '羊陀夹忌');
  assert.ok(p4.observations.some(o => o.kind === 'yang_tuo_neighbors' && o.qing_yang && o.tuo_luo));
  // 无关盘不出链；断语词不入解释。
  const other = ziweiPatternChecks(castZiwei({calendar:'solar',date:'2024-06-04',time_index:9,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'}).chart);
  assert.ok(!other.some(r => ['ZW-QS-P0003','ZW-QS-P0004'].includes(r.rule_id)));
  for (const record of [...ziFu, ...jia]) {
    assert.ok(!(record.interpretation ?? '').match(/富贵|孤贫|刑克/));
  }
});

test('volume-3 structure follows branch identity and requires two distinct stars', () => {
  const chart = castZiwei({...birth,date:'1970-08-15',time_index:0}).chart;
  const rule = chart => ziweiPatternChecks(chart).find(r => r.rule_id === 'ZW-QS-P0003');
  assert.equal(rule(chart), undefined, 'a single assistant star cannot satisfy the pair');

  const original = chart.palaces.find(p => p.earthlyBranch === chart.earthlyBranchOfSoulPalace);
  original.minorStars.push({name:'左辅'});
  assert.ok(rule(chart));
  const shuffled = {...chart,palaces:[...chart.palaces.slice(5).reverse(),...chart.palaces.slice(0,5)]};
  assert.deepEqual(rule(shuffled)?.observations,rule(chart)?.observations);
});

test('Qing Yang and Tuo Luo must occupy opposite neighbors', () => {
  const chart = castZiwei({...birth,date:'1970-03-01',time_index:6}).chart;
  const rule = chart => ziweiPatternChecks(chart).find(r => r.rule_id === 'ZW-QS-P0004');
  assert.ok(rule(chart));
  const wei = chart.palaces.find(p => p.earthlyBranch === '未');
  const you = chart.palaces.find(p => p.earthlyBranch === '酉');
  you.minorStars.push(wei.minorStars.splice(wei.minorStars.findIndex(s => s.name === '陀罗'),1)[0]);
  assert.equal(rule(chart),undefined);
});

test('edition metadata covers all 49 table entries and runtime conditions retain provenance', async () => {
  const {volumeOneCatalog, volumeOneChecks} = await import('./volume-one.mjs');
  const catalog = volumeOneCatalog();
  assert.equal(catalog.length,49);
  assert.equal(new Set(catalog.map(rule=>rule.rule_id)).size,49);
  assert.deepEqual(Object.fromEntries(['定贵局','定富局','定贫贱局','定杂局'].map(section=>
    [section,catalog.filter(rule=>rule.table===section).length])),{'定贵局':27,'定富局':6,'定贫贱局':8,'定杂局':8});
  assert.equal(catalog.filter(rule=>rule.runtime).length,11);
  assert.equal(new Set(catalog.map(rule=>rule.table_line)).size,49);
  assert.ok(catalog.every(rule=>rule.table_quote.length>0));
  const quoted=catalog.filter(rule=>rule.annotation_quote);
  assert.equal(quoted.length,11,'eleven annotation-referred entries carry pinned quotes');
  const g20=catalog.find(rule=>rule.rule_id==='ZW-QS-V1-G20');
  assert.equal(g20.runtime,false);
  assert.ok(g20.reason.includes('影印本'),'ZiFu ChaoYuan conflict documented');
  const fake = {earthlyBranchOfSoulPalace:'酉',palaces:[
    {earthlyBranch:'酉',name:'命宫',majorStars:[]},
    {earthlyBranch:'卯',name:'官禄',majorStars:[{name:'太阳'}]},
  ]};
  const result = volumeOneChecks(fake);
  assert.equal(result.find(rule=>rule.pattern==='日出扶桑')?.applicability,'pass');
  assert.equal(result.find(rule=>rule.pattern==='日出扶桑')?.review_status,'candidate');
  assert.match(result.find(rule=>rule.pattern==='日出扶桑').source.version,/13706661/);
  fake.palaces[1].name='田宅';
  assert.equal(volumeOneChecks(fake).some(rule=>rule.pattern==='日出扶桑'),false);
  fake.palaces[0]={earthlyBranch:'午',name:'命宫',majorStars:[{name:'太阳'},{name:'天府'}]};
  fake.earthlyBranchOfSoulPalace='午';
  assert.equal(volumeOneChecks(fake).some(rule=>rule.pattern==='金灿光辉'),false);
  fake.palaces[0].majorStars.pop();
  assert.equal(volumeOneChecks(fake).find(rule=>rule.pattern==='金灿光辉')?.applicability,'pass');
});

test('Chou sun-moon and Mao jiju soul charts fire the two new verse-backed entries', async () => {
  const {castZiwei} = await import('./ziwei.mjs');
  const {volumeOneChecks} = await import('./volume-one.mjs');
  const chou = castZiwei({calendar:'solar',date:'1970-04-28',time_index:3,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'}).chart;
  const r1 = volumeOneChecks(chou);
  const rul = r1.find(x=>x.rule_id==='ZW-QS-V1-G14');
  assert.ok(rul, 'riyue tonglin fires');
  assert.equal(rul.applicability,'pass');
  assert.deepEqual(rul.matches[0].branch,'丑');
  assert.ok(!r1.some(x=>x.rule_id==='ZW-QS-V1-G24'), 'mao-only entry stays silent');
  const mao = castZiwei({calendar:'solar',date:'1970-03-22',time_index:0,sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'}).chart;
  const r2 = volumeOneChecks(mao);
  const juji = r2.find(x=>x.rule_id==='ZW-QS-V1-G24');
  assert.ok(juji, 'juji jumao fires');
  assert.deepEqual(juji.matches[0].branch,'卯');
  assert.ok(!r2.some(x=>x.rule_id==='ZW-QS-V1-G14'));
  // 命宫外同结构不触发（财帛宫丑日月不算命宫立命）。
  const shifted = JSON.parse(JSON.stringify(chou));
  const soulIdx = shifted.palaces.findIndex(p=>p.earthlyBranch===shifted.earthlyBranchOfSoulPalace);
  const chouIdx = shifted.palaces.findIndex(p=>p.earthlyBranch==='丑');
  shifted.earthlyBranchOfSoulPalace = shifted.palaces[soulIdx===chouIdx ? (chouIdx+1)%12 : chouIdx===soulIdx? (chouIdx+1)%12 : chouIdx].earthlyBranch;
  const r3 = volumeOneChecks(shifted);
  assert.ok(!r3.some(x=>x.rule_id==='ZW-QS-V1-G14' && x.matches.some(m=>m.palace!=='命宫')), 'non-soul palace does not qualify');
});

test('Ziwei volume-one palace conditions preserve exclusions and match real synthetic charts', async () => {
  const {castZiwei} = await import('./ziwei.mjs');
  const base={calendar:'solar',sex:'male',leap_month_policy:'split',reference_date:'2026-06-15'};
  const cases=[
    {id:'ZW-QS-V1-G06',line:826,date:'1970-05-14',time:10,negative:9,palace:'命宫'},
    {id:'ZW-QS-V1-F05',line:815,date:'1970-01-04',time:8,negative:7,palace:'田宅'},
  ];
  for(const entry of cases){
    const yes=castZiwei({...base,date:entry.date,time_index:entry.time});
    const no=castZiwei({...base,date:entry.date,time_index:entry.negative});
    const rule=yes.rule_checks.find(rule=>rule.rule_id===entry.id);
    assert.equal(rule.source.line,entry.line);
    assert.equal(rule.matches[0].palace,entry.palace);
    assert.equal(rule.review_status,'candidate');
    assert.ok(rule.matches[0].checks.some(check=>check.id==='edition_scope'&&check.result==='unknown'));
    assert.ok(!no.rule_checks.some(rule=>rule.rule_id===entry.id));
  }
});
