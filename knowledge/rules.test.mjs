import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRule } from './rules.mjs';

const eq = (id, fact) => ({id,fact,operator:'equals',expected:true});
const rule = {
  rule_id:'TEST-01',system:'ziwei',school:'fixture',
  required_conditions:[eq('required','required')],
  supporting_conditions:[eq('support','support')],
  breaking_conditions:[eq('break','break')],
  exceptions:[eq('exception','exception')],
  rescue_conditions:[eq('rescue','rescue')],
};

test('condition evaluation preserves fail, unknown, applicability and selected source scope', () => {
  const base = {required:true,break:false,exception:false};
  assert.equal(evaluateRule(rule,base,{system:'bazi',school:'fixture'}).result,'not_applicable');
  const read = facts => evaluateRule(rule,facts,{system:'ziwei',school:'fixture'});
  assert.equal(read({...base,required:false}).result,'fail');
  assert.equal(read({...base,required:undefined}).result,'unknown');
  assert.equal(read({...base,exception:true}).result,'not_applicable');
  assert.equal(read({...base,break:true,rescue:false}).result,'fail');
  assert.equal(read({...base,break:true}).result,'unknown');
  assert.equal(read({...base,break:true,rescue:true}).result,'conflict');
  const pass = read(base);
  assert.equal(pass.result,'pass');
  assert.equal(pass.checks.find(check=>check.id==='support').result,'unknown');
});

test('logical groups, typed comparisons and rule dependencies preserve unknown', async () => {
  const {evaluateRuleSet} = await import('./rules.mjs');
  const context = {system:'ziwei',school:'fixture'};
  const leaf = (id,fact,operator,expected) => ({id,fact,operator,expected});
  const root = {...rule,required_conditions:[
    {id:'scope',operator:'all',conditions:[
      leaf('minimum','count','at_least',2),
      {id:'either',operator:'any',conditions:[
        leaf('branch','branch','one_of',['子','午']),
        {id:'not-excluded',operator:'not',conditions:[eq('excluded','excluded')]},
      ]},
    ]},
  ]};
  const dependent = {...rule,rule_id:'TEST-02',dependencies:['TEST-01']};
  const facts = {required:true,break:false,exception:false,count:2,branch:'卯',excluded:false};
  assert.equal(evaluateRuleSet([dependent,root],facts,context).get(dependent.rule_id).result,'pass');
  assert.equal(evaluateRuleSet([dependent,root],{...facts,count:'2'},context).get(dependent.rule_id).result,'unknown');
  assert.equal(evaluateRuleSet([dependent,root],{...facts,count:1},context).get(dependent.rule_id).result,'fail');
  assert.equal(evaluateRuleSet([dependent,root],{...facts,excluded:undefined},context).get(dependent.rule_id).result,'unknown');
  assert.throws(()=>evaluateRuleSet([dependent],facts,context),{code:'E_RULE_CONFIG'});
  assert.throws(()=>evaluateRuleSet([dependent,{...root,dependencies:['TEST-02']}],facts,context),{code:'E_RULE_CONFIG'});
});
