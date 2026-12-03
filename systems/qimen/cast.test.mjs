import test from 'node:test';
import assert from 'node:assert/strict';
import { castQimen } from './cast.mjs';

const input = cast_datetime => ({system:'qimen',method:'chaibu_rotating',cast_datetime,jieqi_source:'lunar-js'});
test('2024 Xiaoman follows its futou and three-yuan table', () => {
  for (const [date,yuan,ju,futou] of [
    ['05-21','中元',2,'甲申'],['05-25','下元',8,'己丑'],
    ['05-30','上元',5,'甲午'],['06-04','中元',2,'己亥'],
  ]) {
    const chart = castQimen(input('2024-'+date+'T12:00:00'));
    assert.deepEqual([chart.term.name,chart.yuan,chart.ju,chart.futou],['小满',yuan,ju,futou]);
    assert.equal(chart.palaces.length,9);
    assert.equal(new Set(chart.palaces.map(p=>p.earth_stem)).size,9);
    assert.equal(chart.palaces.find(p=>p.index===chart.chief_star.palace).star,chart.chief_star.name);
    assert.equal(chart.palaces.find(p=>p.index===chart.chief_gate.palace).gate,chart.chief_gate.name);
  }
});
test('Zi boundary changes the calculation day while preserving civil instant', () => {
  const before = castQimen(input('2024-05-24T22:59:00'));
  const after = castQimen(input('2024-05-24T23:00:00'));
  const midnight = castQimen(input('2024-05-25T00:00:00'));
  assert.notEqual(before.day_ganzhi,after.day_ganzhi);
  assert.equal(after.day_ganzhi,midnight.day_ganzhi);
  assert.equal(after.hour_ganzhi,midnight.hour_ganzhi);
  assert.throws(()=>castQimen(input('2024-02-31T00:00:00')),{code:'E_DIVINATION_INPUT'});
});
