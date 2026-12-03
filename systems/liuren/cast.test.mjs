import test from 'node:test';
import assert from 'node:assert/strict';
import { castLiuren } from './cast.mjs';

test('Jade Casket sample produces three native steps', () => {
  const result = castLiuren({system:'xiaoliuren',method:'yuxia_month_day_hour',lunar_month:3,lunar_day:5,hour_branch:'辰'});
  assert.deepEqual(result.steps.map(step=>step.position),['速喜','大安','小吉']);
  assert.throws(()=>castLiuren({...result.input,lunar_day:31}),{code:'E_DIVINATION_INPUT'});
});
test('month general rotation and a unique lower control', () => {
  const result = castLiuren({system:'daliuren',method:'supplied_calendar',month_general:'亥',day_ganzhi:'甲子',hour_branch:'卯'});
  assert.equal(result.plates.find(p=>p.earth==='卯').heaven,'亥');
  assert.deepEqual(result.lessons.map(l=>[l.lower,l.upper]),[['甲','戌'],['戌','午'],['子','申'],['申','辰']]);
  assert.deepEqual(result.transmissions.branches,['戌','午','寅']);
  assert.equal(result.transmissions.gate,'重审');
});
test('multiple-control case now resolves through the ZhiNan ladder', () => {
  const multiple = {system:'daliuren',method:'supplied_calendar',month_general:'子',day_ganzhi:'乙卯',hour_branch:'寅'};
  const t = castLiuren(multiple).transmissions;
  assert.equal(t.status,'computed');
  assert.equal(t.gate,'涉害');
  assert.deepEqual(t.branches,['丑','亥','酉']);
  assert.throws(()=>castLiuren({...multiple,day_ganzhi:'甲丑'}),{code:'E_DIVINATION_INPUT'});
});

test('the nine-gate ladder reaches every classical gate on a fixed scan', () => {
  const GANZHI = []; const STEMS=['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  const BRANCHES=['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  for (let i=0;i<60;i++) GANZHI.push(STEMS[i%10]+BRANCHES[i%12]);
  const gates = new Map();
  for (const day of GANZHI) for (const hour of BRANCHES) for (const general of BRANCHES) {
    const t = castLiuren({system:'daliuren',method:'supplied_calendar',month_general:general,day_ganzhi:day,hour_branch:hour}).transmissions;
    const key = t.gate ?? 'unknown';
    if (!gates.has(key)) gates.set(key, {day, hour, general, branches:t.branches});
  }
  const seen = [...gates.keys()].sort();
  for (const gate of ['重审','元首','比用','涉害','蒿矢','弹射','昴星','别责','伏吟有克','伏吟无克','返吟无依','八专']) {
    assert.ok(seen.includes(gate), 'gate reachable: ' + gate + ' (got ' + seen.join(',') + ')');
  }
  for (const [gate, sample] of gates) {
    if (sample.branches) {
      assert.equal(sample.branches.length, 3, gate + ' has three transmissions');
      for (const b of sample.branches) assert.ok(BRANCHES.includes(b), gate + ' branch valid');
    }
  }
});

test('historical four lessons and three transmissions agree with the Liu Ren Da Quan example', () => {
  // 卷八 oldid 854576，L129：四月壬子日申将卯时。取结构样例，不采用断语。
  const input={system:'daliuren',method:'supplied_calendar',month_general:'申',day_ganzhi:'壬子',hour_branch:'卯'};
  const expectedLessons=[['辰','壬'],['酉','辰'],['巳','子'],['戌','巳']];
  const result=castLiuren(input);
  assert.deepEqual(result.lessons.map(({upper,lower})=>[upper,lower]),expectedLessons);
  assert.deepEqual(result.transmissions.branches,['巳','戌','卯']);
  const changed=castLiuren({...input,hour_branch:'辰'});
  assert.notDeepEqual(changed.lessons.map(({upper,lower})=>[upper,lower]),expectedLessons);
  assert.notDeepEqual(changed.transmissions.branches,['巳','戌','卯']);
});
