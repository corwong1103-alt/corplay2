const groups = ['required_conditions','supporting_conditions','breaking_conditions','exceptions','rescue_conditions'];

function configError(message) {
  return Object.assign(new Error(message),{code:'E_RULE_CONFIG'});
}

function matchesLeaf(operator, observed, expected) {
  switch (operator) {
    case 'equals':
      return Object.is(observed,expected);
    case 'one_of':
      if (!Array.isArray(expected) || !expected.length) throw configError('Invalid set condition.');
      return expected.includes(observed);
    case 'at_least':
    case 'at_most':
      if (!Number.isFinite(expected)) throw configError('Invalid numeric threshold.');
      if (!Number.isFinite(observed)) return undefined;
      return operator==='at_least' ? observed>=expected : observed<=expected;
    case 'exists':
      if (typeof expected!=='boolean') throw configError('Invalid existence expectation.');
      return (observed!==null)===expected;
    default:
      throw configError('Unsupported condition operator.');
  }
}

function evaluateCondition(condition, group, facts, depth = 0) {
  if (depth>16) throw configError('Condition nesting exceeds the depth limit.');
  const {id,fact,operator,expected,conditions} = condition;
  if (['all','any','not'].includes(operator)) {
    if (!Array.isArray(conditions) || !conditions.length || (operator==='not' && conditions.length!==1)) {
      throw configError('Invalid logical condition.');
    }
    const children = conditions.map(child=>evaluateCondition(child,group,facts,depth+1));
    const verdicts = children.map(child=>child.result);
    let result;
    if (operator==='not') result = {unknown:'unknown',pass:'fail',fail:'pass'}[verdicts[0]];
    else if (operator==='all') result = verdicts.includes('fail') ? 'fail' : verdicts.includes('unknown') ? 'unknown' : 'pass';
    else result = verdicts.includes('pass') ? 'pass' : verdicts.includes('unknown') ? 'unknown' : 'fail';
    return {id,group,operator,result,children};
  }
  const observed = Object.hasOwn(facts,fact) ? facts[fact] : undefined;
  const match = matchesLeaf(operator,observed,expected);
  return {
    id,group,fact,...(observed===undefined ? {} : {observed}),
    result:observed===undefined || match===undefined ? 'unknown' : match ? 'pass' : 'fail',
  };
}

// Source review and publication scope are independent of condition verdicts.
export function evaluateRule(rule, facts, {system,school,decisions = new Map()}) {
  if (system!==rule.system || school!==rule.school) return {result:'not_applicable',checks:[]};
  const dependencies = (rule.dependencies ?? []).map(id=>{
    const state = decisions.get(id)?.result;
    return {id,group:'dependencies',result:['pass','fail'].includes(state) ? state : 'unknown'};
  });
  const checks = [...dependencies,...groups.flatMap(group=>
    rule[group].map(condition=>evaluateCondition(condition,group,facts)))];
  const has = (group,result) => checks.some(check=>check.group===group && check.result===result);
  let result = 'pass';
  if (has('exceptions','pass')) result = 'not_applicable';
  else if (has('required_conditions','fail') || has('dependencies','fail')) result = 'fail';
  else if (has('required_conditions','unknown') || has('exceptions','unknown') || has('dependencies','unknown')) result = 'unknown';
  else if (has('breaking_conditions','pass')) {
    if (has('rescue_conditions','pass')) result = 'conflict';
    else result = has('rescue_conditions','unknown') ? 'unknown' : 'fail';
  } else if (has('breaking_conditions','unknown')) result = 'unknown';
  return {result,checks};
}

export function evaluateRuleSet(rules, facts, context) {
  const byId = new Map(rules.map(rule=>[rule.rule_id,rule]));
  if (byId.size!==rules.length) throw configError('Repeated rule ID.');
  const indegree = new Map();
  const dependents = new Map();
  const ready = [];
  for (const rule of rules) {
    const ids = [...new Set(rule.dependencies ?? [])];
    indegree.set(rule.rule_id,ids.length);
    if (!ids.length) ready.push(rule);
    for (const id of ids) {
      const dependency = byId.get(id);
      if (!dependency || dependency.system!==rule.system || dependency.school!==rule.school) {
        throw configError('Missing or cross-scope rule dependency.');
      }
      const consumers = dependents.get(id) ?? [];
      consumers.push(rule);
      dependents.set(id,consumers);
    }
  }
  const decisions = new Map();
  for (const rule of ready) {
    decisions.set(rule.rule_id,evaluateRule(rule,facts,{...context,decisions}));
    for (const consumer of dependents.get(rule.rule_id) ?? []) {
      const remaining = indegree.get(consumer.rule_id)-1;
      indegree.set(consumer.rule_id,remaining);
      if (!remaining) ready.push(consumer);
    }
  }
  if (decisions.size!==rules.length) throw configError('Cyclic rule dependencies.');
  return decisions;
}
