#!/usr/bin/env node
// CORPLAY 30-case structural benchmark runner.
//
// Scope discipline (see docs/final-delivery/agents/benchmark-draft.md):
//   * every result is a CLI/stdio structural receipt: channel="cli_stdio",
//     registered_client="NOT_RUN", professional_review="NOT_RUN";
//   * assertions stay at route / fact / citation / shape / negative level;
//     no fate-quality judgement and no natural-language Agent evaluation;
//   * missing ziwei optional module makes Z01-Z05/C01-C03 BLOCKED, never FAIL;
//   * expected Node is exactly v22.23.5.
//
// Usage:
//   node tools/run-benchmark30.mjs [--case B01,M01] [--set dev|holdout|all]
//        [--pretty] [--out DIR] [--check-coverage] [--print-cases]
//   node tools/run-benchmark30.mjs --check-coverage
//
// Exit codes: 0 all PASS, 1 any FAIL, 2 only BLOCKED (no FAIL),
//             3 usage/environment error (including wrong Node version).

import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {hostname, platform, release} from 'node:os';
import {dirname, isAbsolute, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {routeIntent} from '../gateway/capabilities.mjs';

export const BENCHMARK_SCHEMA = 'corplay.benchmark30.v1';
export const CASES_SCHEMA = 'corplay.benchmark30.cases.v1';
export const EXPECTED_NODE = '22.23.5';
export const EXPECTED_CASE_IDS = Object.freeze([
  'B01','B02','B03','B04','B05','B06','B07','B08','B09','B10',
  'Z01','Z02','Z03','Z04','Z05',
  'C01','C02','C03',
  'M01','M02','M03','M04',
  'Y01','L01','Q01','R01','S01',
  'E01','E02','E03',
]);
const KIND_BY_ID = {R:'route',F:'fact',Q:'citation',S:'shape',N:'negative'};
const ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));
const CASES_RELATIVE = 'data/benchmark/cases30.json';

const sha256 = value => createHash('sha256').update(value).digest('hex');
const get = (object, path) => path ? String(path).split('.').reduce((value, key) => value == null ? undefined : value[key], object) : object;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function casesPath(root = ROOT) { return join(root, CASES_RELATIVE); }

export function loadCases(root = ROOT) {
  const file = casesPath(root);
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  if (doc.schema !== CASES_SCHEMA) throw new Error('unexpected cases schema: ' + doc.schema);
  if (!Array.isArray(doc.cases)) throw new Error('cases[] missing');
  const ids = doc.cases.map(item => item.id);
  if (ids.length !== 30) throw new Error(`expected 30 cases, got ${ids.length}`);
  const missing = EXPECTED_CASE_IDS.filter(id => !ids.includes(id));
  const extra = ids.filter(id => !EXPECTED_CASE_IDS.includes(id));
  const duplicated = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (missing.length || extra.length || duplicated.length) {
    throw new Error(`case table mismatch missing=${missing} extra=${extra} duplicated=${duplicated}`);
  }
  return doc;
}

function cliEnv({forceMissingZiwei = false} = {}) {
  return {
    ...process.env,
    CORPLAY_ENABLE_RESEARCH_ZIWEI: forceMissingZiwei ? '0' : '1',
    CORPLAY_ENABLE_RESEARCH_DIVINATION: '1',
    CORPLAY_ENABLE_RESEARCH_KNOWLEDGE: '1',
    ...(forceMissingZiwei ? {CORPLAY_BENCHMARK30_FORCE_MISSING_ZIWEI: '1'} : {}),
  };
}

function runCli(root, tool, args, flags = [], env = cliEnv()) {
  const startedAt = Date.now();
  let stdout = '';
  let stderr = '';
  let exit = 0;
  try {
    stdout = execFileSync(process.execPath, ['bin/corplay.mjs', tool, ...flags], {
      cwd: root, env, input: JSON.stringify(args), encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 32 * 1024 * 1024,
    });
  } catch (error) {
    exit = typeof error.status === 'number' ? error.status : 1;
    stdout = error.stdout == null ? '' : String(error.stdout);
    stderr = error.stderr == null ? '' : String(error.stderr);
  }
  let json = null;
  let parse_error = null;
  try { json = JSON.parse(stdout.trim()); } catch (error) { parse_error = error.message; }
  return {
    tool, argv: ['bin/corplay.mjs', tool, ...flags], args, exit, stdout, stderr, json, parse_error,
    bytes: Buffer.byteLength(stdout), duration_ms: Date.now() - startedAt,
  };
}

function reassemble(items) {
  const buckets = new Map();
  for (const item of items) {
    if (!item || !item.record_id) continue;
    if (!buckets.has(item.record_id)) buckets.set(item.record_id, new Map());
    buckets.get(item.record_id).set(item.part, item.data);
  }
  const records = {};
  const errors = [];
  for (const [recordId, parts] of buckets) {
    const ordered = [...parts.entries()].sort((a, b) => a[0] - b[0]);
    const expected = ordered.length ? ordered[ordered.length - 1][0] + 1 : 0;
    if (ordered.length !== expected) errors.push(`${recordId}: missing part`);
    try { records[recordId] = JSON.parse(ordered.map(pair => pair[1]).join('')); }
    catch (error) { records[recordId] = null; errors.push(`${recordId}: ${error.message}`); }
  }
  return {records, errors};
}

function runPaged(root, tool, baseArgs, flags, env) {
  let cursor;
  let first = null;
  const pages = [];
  const items = [];
  let pagesGuard = 0;
  do {
    const args = cursor === undefined ? baseArgs : {...baseArgs, delivery: {...baseArgs.delivery, cursor}};
    const call = runCli(root, tool, args, flags, env);
    pages.push(call);
    if (call.exit !== 0 || !call.json) {
      return {...call, pages, items, records: {}, reassembly_errors: [], page_error: call.json?.error?.code ?? `exit_${call.exit}`};
    }
    if (!first) first = call.json;
    if (!Array.isArray(call.json.items)) {
      return {...call, pages, items, records: {}, reassembly_errors: [], page_error: 'missing_items'};
    }
    items.push(...call.json.items);
    cursor = call.json.pagination?.next_cursor ?? undefined;
    pagesGuard += 1;
  } while (cursor && pagesGuard < 200);
  const {records, errors} = reassemble(items);
  const last = pages[pages.length - 1]?.json ?? {};
  return {
    ...pages[pages.length - 1], json: first, pages, items, records,
    reassembly_errors: errors, identity: first.identity ?? null,
    pagination: last.pagination ?? null, complete: last.pagination?.complete === true,
    stdout: pages.map(page => page.stdout).join(''),
    bytes: pages.reduce((total, page) => total + page.bytes, 0),
    duration_ms: pages.reduce((total, page) => total + page.duration_ms, 0),
  };
}

function resolveCallArgs(caseDef, raw, templates) {
  if (!raw) return raw;
  if (raw.$paipan) {
    const template = templates[raw.$paipan];
    if (!template) throw new Error(`unknown birth template ${raw.$paipan}`);
    const {$paipan, question, delivery, extra, ...rest} = raw;
    return {...template, ...(question === undefined ? {} : {question}), ...(delivery === undefined ? {} : {delivery}), ...(extra ?? {}), ...rest};
  }
  if (raw.$compare) {
    const template = templates[raw.$compare.birth];
    if (!template) throw new Error(`unknown birth template ${raw.$compare.birth}`);
    return {
      birth: template,
      question: raw.$compare.question,
      reference_date: raw.$compare.reference_date,
      leap_month_policy: raw.$compare.leap_month_policy,
    };
  }
  return raw;
}

function callSummary(call) {
  return {
    name: call.name, tool: call.tool, argv: call.argv, exit: call.exit,
    api_version: call.json?.api_version ?? null, status: call.json?.status ?? null,
    error_code: call.json?.error?.code ?? null,
    pages: call.pages?.length ?? 1, bytes: call.bytes,
    identity: call.identity ?? call.json?.identity ?? null,
  };
}

class Check {
  constructor() { this.problems = []; this.evidence = []; }
  ok(condition, label, actual, expected) {
    if (!condition) this.problems.push({label, actual, expected});
    return condition;
  }
  equal(label, actual, expected) { return this.ok(same(actual, expected), label, actual, expected); }
  strict(label, actual, expected) { return this.ok(actual === expected, label, actual, expected); }
  includes(label, actual, expected) { return this.ok(Array.isArray(actual) && actual.includes(expected), label, actual, expected); }
  includesAll(label, actual, expected) {
    const list = Array.isArray(actual) ? actual : [];
    const missing = expected.filter(item => !list.includes(item));
    return this.ok(missing.length === 0, label, list, expected);
  }
  textIncludes(label, actual, expected) {
    const text = String(actual ?? '');
    const wanted = Array.isArray(expected) ? expected : [expected];
    const missing = wanted.filter(item => !text.includes(item));
    return this.ok(missing.length === 0, label, text.slice(0, 400), wanted);
  }
  substringAll(label, actual, expected) {
    const list = Array.isArray(actual) ? actual : [];
    const missing = expected.filter(item => !list.some(value => String(value).includes(item)));
    return this.ok(missing.length === 0, label, list, expected);
  }
  exists(label, value) { return this.ok(value !== undefined && value !== null, label, value, 'present'); }
  result(actual) { return {ok: this.problems.length === 0, actual: actual === undefined ? {} : actual, problems: this.problems, evidence: this.evidence}; }
}

const callOf = (calls, name) => calls.find(call => call.name === name);
function needCall(check, calls, name) {
  const call = callOf(calls, name);
  if (!call) { check.ok(false, 'call_present:' + name, null, name); return null; }
  if (!call.json) { check.ok(false, 'call_json:' + name, {exit: call.exit, parse_error: call.parse_error, error_code: call.json?.error?.code}, 'JSON object'); return null; }
  return call;
}
const recordOf = (call, id) => call.records?.[id] ?? call.json?.[id];

function evalRoute(assertion, calls, ctx) {
  const check = new Check();
  const route = ctx.route;
  const expected = assertion.expect;
  if (expected.status) check.strict('status', route.status, expected.status);
  if (expected.system) check.strict('system', route.system, expected.system);
  if (expected.tool) check.strict('tool', route.tool, expected.tool);
  if (expected.candidatesInclude) check.includesAll('candidates', route.candidates, expected.candidatesInclude);
  if (expected.requiredIncludes) check.includesAll('required_params', route.required_params, expected.requiredIncludes);
  if (expected.askIncludes) check.substringAll('ask_when_missing', route.ask_when_missing, expected.askIncludes);
  return check.result({status: route.status, system: route.system ?? null, tool: route.tool ?? null, candidates: route.candidates ?? null, required_params: route.required_params ?? null, ask_when_missing: route.ask_when_missing ?? null});
}

function evalPillars(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const actual = (call.json.facts?.pillars ?? []).map(pillar => pillar.gz);
  check.equal('pillars', actual, assertion.expect.gz);
  return check.result({pillars: actual});
}

function evalBoundary(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  const facts = call.json.facts ?? {};
  const monthGz = facts.pillars?.[1]?.gz;
  if (expected.monthGz) check.strict('month_gz', monthGz, expected.monthGz);
  const term = expected.termFrom === 'next' ? get(facts, 'resolved.jieqi.next') : get(facts, 'resolved.jieqi.prev');
  if (expected.term) check.strict('boundary_term', term?.name, expected.term);
  if (expected.termPrefix) check.ok(String(term?.atText ?? '').startsWith(expected.termPrefix), 'boundary_time_prefix', term?.atText ?? null, expected.termPrefix);
  const caveats = (call.json.caveats ?? []).join('\n');
  if (expected.caveatIncludes) check.textIncludes('caveats', caveats, expected.caveatIncludes);
  const actual = {monthGz, term: term?.name ?? null, termTime: term?.atText ?? null, termRole: expected.termFrom ?? 'prev'};
  if (expected.pairCall) {
    const pair = needCall(check, calls, expected.pairCall);
    if (pair) {
      const pairFacts = pair.json.facts ?? {};
      if (expected.pairInvariant?.dayGz) check.strict('pair_day_gz', pairFacts.pillars?.[2]?.gz, expected.pairInvariant.dayGz);
      check.strict('main_day_gz', facts.pillars?.[2]?.gz, expected.pairInvariant?.dayGz);
      if (expected.pairChanged?.yearGz) check.strict('pair_year_gz', pairFacts.pillars?.[0]?.gz, expected.pairChanged.yearGz);
      actual.pair = {dayGz: pairFacts.pillars?.[2]?.gz ?? null, yearGz: pairFacts.pillars?.[0]?.gz ?? null};
    }
  }
  return check.result(actual);
}

function evalDayunFirst(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const first = get(call.json, 'facts.yun.dayun.0');
  check.exists('first_dayun', first);
  check.strict('first_dayun_gz', first?.gz, assertion.expect.gz);
  return check.result({first: first ?? null});
}

function evalRoots(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  const observations = call.json.observations ?? [];
  let observation = observations.find(item => item.id === expected.observationId);
  if (!observation && call.records?.[expected.observationId]) observation = call.records[expected.observationId];
  if (!observation && call.json.id === expected.observationId) observation = call.json;
  check.exists('observation:' + expected.observationId, observation);
  if (!observation) return check.result();
  const text = observation.interpretation ?? observation.text ?? '';
  if (expected.textIncludes) check.textIncludes('observation_text', text, expected.textIncludes);
  const checks = Object.fromEntries((observation.checks ?? []).map(item => [item.id, item.result]));
  for (const [id, result] of Object.entries(expected.checks ?? {})) check.strict('check:' + id, checks[id], result);
  check.includesAll('facts_paths', observation.facts_paths, ['/facts/pillars']);
  return check.result({text: text.slice(0, 300), checks, facts_paths: observation.facts_paths});
}

function meihuaFields(json) {
  return {
    original: json.original ?? null,
    changed: json.changed ?? null,
    moving_positions: json.moving_positions ?? null,
    body_use: json.body_use ?? null,
    mutual: json.mutual ?? null,
  };
}

function evalMeihua(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  const json = call.json;
  if (expected.original) {
    check.strict('original_name', json.original?.name, expected.original.name);
    check.strict('original_sequence', json.original?.sequence, expected.original.sequence);
    check.strict('original_upper', json.original?.upper, expected.original.upper);
    check.strict('original_lower', json.original?.lower, expected.original.lower);
  }
  if (expected.changed === null) check.strict('changed', json.changed, null);
  else if (expected.changed) {
    check.strict('changed_name', json.changed?.name, expected.changed.name);
    check.strict('changed_sequence', json.changed?.sequence, expected.changed.sequence);
  }
  if (expected.moving) check.equal('moving_positions', json.moving_positions, expected.moving);
  if (expected.bodyUse) {
    check.strict('body', json.body_use?.body, expected.bodyUse.body);
    check.strict('use', json.body_use?.use, expected.bodyUse.use);
    check.strict('moving_position', json.body_use?.moving_position, expected.bodyUse.moving_position);
  }
  return check.result(meihuaFields(json));
}

function topicOfDivination(call) {
  const section = (call.json.report?.sections ?? []).find(item => item.id === 'classical');
  return section?.topic ?? null;
}

function evalMeihuaDiff(assertion, calls) {
  const check = new Check();
  const main = needCall(check, calls, 'main');
  const pair = needCall(check, calls, assertion.pairCall ?? 'pair');
  if (!main || !pair) return check.result();
  const a = meihuaFields(main.json), b = meihuaFields(pair.json);
  for (const field of assertion.expect.invariant) check.equal('invariant:' + field, a[field], b[field]);
  const topicA = topicOfDivination(main)?.selected?.[0]?.quote_id ?? null;
  const topicB = topicOfDivination(pair)?.selected?.[0]?.quote_id ?? null;
  if (assertion.expect.changedTopic) check.ok(topicA !== topicB, 'topic_changed', {main: topicA, pair: topicB}, assertion.expect.changedTopic);
  return check.result({invariant: Object.fromEntries(assertion.expect.invariant.map(field => [field, a[field]])), quotes: {main: topicA, pair: topicB}});
}

function evalLiuyao(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const json = call.json, expected = assertion.expect;
  check.strict('original_sequence', json.original?.sequence, expected.originalSequence);
  check.strict('changed_sequence', json.changed?.sequence, expected.changedSequence);
  check.equal('moving_positions', json.moving_positions, expected.moving);
  check.strict('six_spirit_status', json.six_spirit_status, expected.sixSpiritStatus);
  return check.result({original: json.original?.sequence, changed: json.changed?.sequence, moving: json.moving_positions, six_spirit_status: json.six_spirit_status});
}

function evalQimen(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const json = call.json, expected = assertion.expect;
  check.strict('term_name', json.term?.name, expected.term?.name);
  if (expected.term?.atPrefix) check.ok(String(json.term?.at ?? '').startsWith(expected.term.atPrefix), 'term_at', json.term?.at ?? null, expected.term.atPrefix);
  check.strict('dun', json.dun, expected.dun);
  check.strict('ju', json.ju, expected.ju);
  check.strict('chief_star_name', json.chief_star?.name, expected.chiefStar?.name);
  check.strict('chief_star_palace', json.chief_star?.palace, expected.chiefStar?.palace);
  check.strict('chief_gate_name', json.chief_gate?.name, expected.chiefGate?.name);
  check.strict('chief_gate_palace', json.chief_gate?.palace, expected.chiefGate?.palace);
  return check.result({term: json.term, dun: json.dun, ju: json.ju, chief_star: json.chief_star, chief_gate: json.chief_gate});
}

function evalDaliuren(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const json = call.json, expected = assertion.expect;
  const uppers = (json.lessons ?? []).map(lesson => lesson.upper);
  check.equal('lesson_uppers', uppers, expected.lessonUppers);
  check.strict('gate', json.transmissions?.gate, expected.gate);
  check.equal('branches', json.transmissions?.branches, expected.branches);
  return check.result({lesson_uppers: uppers, gate: json.transmissions?.gate, branches: json.transmissions?.branches});
}

function evalXiaoliuren(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const actual = (call.json.steps ?? []).map(step => step.position);
  check.equal('steps', actual, assertion.expect.positions);
  return check.result({steps: actual});
}

function evalZiweiFacts(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const facts = call.json.facts ?? {};
  const expected = assertion.expect;
  const actual = {
    soul: facts.earthlyBranchOfSoulPalace ?? null,
    body: facts.earthlyBranchOfBodyPalace ?? null,
    lunarDate: facts.lunarDate ?? null,
    solarDate: facts.solarDate ?? null,
    time: facts.time ?? null,
  };
  if (expected.soul) check.strict('soul_branch', actual.soul, expected.soul);
  if (expected.body) check.strict('body_branch', actual.body, expected.body);
  if (expected.lunarIncludes) check.textIncludes('lunar_date', actual.lunarDate, [expected.lunarIncludes]);
  if (expected.time) check.strict('time', actual.time, expected.time);
  if (expected.solarPrefix) check.ok(String(actual.solarDate ?? '').startsWith(expected.solarPrefix), 'solar_date', actual.solarDate, expected.solarPrefix);
  if (expected.questionScope) {
    const scope = call.json.question_scope ?? {};
    check.strict('question_scope_status', scope.status, expected.questionScope.status);
    if (expected.questionScope.domain) check.strict('question_scope_domain', scope.domain, expected.questionScope.domain);
    if (expected.questionScope.palaceIndex !== undefined) check.strict('question_scope_palace_index', scope.palace_index, expected.questionScope.palaceIndex);
  }
  if (expected.palace) {
    const palace = call.json.palace ?? {};
    check.strict('palace_index', palace.index, expected.palace.index);
    check.equal('palace_major_stars', (palace.majorStars ?? []).map(star => star.name), expected.palace.majorStars);
  }
  if (expected.pairCall) {
    const pair = needCall(check, calls, expected.pairCall);
    if (pair) {
      const pairFacts = pair.json.facts ?? {};
      for (const field of expected.pairInvariant ?? []) {
        const map = {soul: 'earthlyBranchOfSoulPalace', body: 'earthlyBranchOfBodyPalace', lunarDate: 'lunarDate', solarDate: 'solarDate', time: 'time'};
        check.equal('pair:' + field, facts[map[field]], pairFacts[map[field]]);
      }
    }
  }
  return check.result(actual);
}

function evalZiweiTiming(assertion, calls) {
  const check = new Check();
  const results = {};
  for (const part of assertion.expect.parts) {
    const call = needCall(check, calls, part.call);
    if (!call) continue;
    const scope = call.json.timing_scope ?? {};
    const palaces = call.json.palaces ?? [];
    const palaceName = branch => palaces.find(palace => palace.earthlyBranch === branch)?.name ?? null;
    check.strict(part.call + ':decadal_branch', scope.decadal?.branch, part.decadalBranch);
    check.strict(part.call + ':yearly_branch', scope.yearly?.branch, part.yearlyBranch);
    check.strict(part.call + ':decadal_palace_name', scope.decadal_palace_name, part.decadalPalace);
    check.strict(part.call + ':yearly_palace_name', scope.yearly_palace_name, part.yearlyPalace);
    check.strict(part.call + ':decadal_name_matches_chart', scope.decadal_palace_name, palaceName(scope.decadal?.branch));
    check.strict(part.call + ':yearly_name_matches_chart', scope.yearly_palace_name, palaceName(scope.yearly?.branch));
    results[part.call] = {reference_date: scope.reference_date, decadal: scope.decadal, yearly: scope.yearly, decadal_palace_name: scope.decadal_palace_name, yearly_palace_name: scope.yearly_palace_name};
  }
  return check.result(results);
}

function evalZiweiSihua(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  const comparison = get(call.json, 'question_scope.comparison');
  check.exists('comparison', comparison);
  if (!comparison) return check.result();
  check.strict('question_scope_status', call.json.question_scope?.status, 'school_comparison');
  for (const [kind, star] of Object.entries(expected.book ?? {})) check.strict('book:' + kind, comparison.book?.[kind], star);
  for (const [kind, star] of Object.entries(expected.engine ?? {})) check.strict('engine:' + kind, comparison.engine?.[kind], star);
  check.equal('differences', (comparison.differences ?? []).map(item => item.kind), expected.differences);
  return check.result({book: comparison.book, engine: comparison.engine, differences: comparison.differences});
}

function timelineRecord(call, year) {
  if (!call) return null;
  return call.records?.[`timing-year-${year}`] ?? call.records?.[`year-${year}`] ?? call.json?.[`year-${year}`] ?? null;
}

function evalTimeline(assertion, calls) {
  const check = new Check();
  const results = [];
  for (const part of assertion.expect.years) {
    const call = needCall(check, calls, part.call);
    if (!call) continue;
    const record = timelineRecord(call, part.year);
    check.exists(`${part.call}:year_${part.year}`, record);
    if (!record) continue;
    check.strict(`${part.call}:year_${part.year}:gz`, record.gz, part.gz);
    if (part.start) check.strict(`${part.call}:year_${part.year}:start`, record.start_inclusive, part.start);
    if (part.end) check.strict(`${part.call}:year_${part.year}:end`, record.end_exclusive, part.end);
    check.strict(`${part.call}:year_${part.year}:boundary`, record.boundary_precision, 'minute');
    if (part.overlapGz) {
      const overlaps = record.dayun_overlaps ?? [];
      check.ok(overlaps.some(overlap => overlap.gz === part.overlapGz), `${part.call}:year_${part.year}:dayun_overlap`, overlaps.map(item => item.gz), part.overlapGz);
      const overlap = overlaps.find(item => item.gz === part.overlapGz);
      if (overlap) check.strict(`${part.call}:year_${part.year}:overlap_start`, overlap.overlap_start, part.start);
    }
    results.push({year: part.year, gz: record.gz, start: record.start_inclusive, end: record.end_exclusive, overlaps: (record.dayun_overlaps ?? []).map(item => item.gz)});
  }
  if (assertion.expect.secondRound) {
    const part = assertion.expect.secondRound;
    const call = needCall(check, calls, part.call);
    if (call) {
      const record = timelineRecord(call, part.year);
      check.exists('second_round_record', record);
      if (record) check.strict('second_round_gz', record.gz, part.gz);
    }
  }
  if (assertion.expect.distinctYears) {
    const gz = results.map(item => item.gz);
    check.strict('distinct_years', new Set(gz).size, gz.length);
  }
  return check.result({years: results});
}

function evalCompareScope(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  const comparison = call.json.comparison ?? {};
  if (expected.status) check.strict('comparison_status', comparison.status, expected.status);
  const scope = comparison.question_scope ?? {};
  const actual = {status: comparison.status, question_scope: {}};
  if (expected.questionScope) {
    for (const [key, value] of Object.entries(expected.questionScope)) {
      const path = key === 'palaceIndex' ? 'palace_index' : key === 'ziweiEvidenceStatus' ? 'ziwei_evidence.status' : key;
      const actualValue = get(scope, path);
      check.equal('question_scope:' + key, actualValue, value);
      actual.question_scope[key] = actualValue;
    }
  }
  if (expected.domains) check.equal('domains', scope.domains, expected.domains);
  if (expected.noDomain) check.ok(!(scope.domains ?? []).includes(expected.noDomain), 'no_domain:' + expected.noDomain, scope.domains, expected.noDomain);
  if (expected.baziPillars) check.equal('bazi_pillars', (call.json.bazi?.pillars ?? []).map(pillar => pillar.gz), expected.baziPillars);
  return check.result(actual);
}

function evalLateZi(assertion, calls) {
  const check = new Check();
  const off = needCall(check, calls, 'off');
  const on = needCall(check, calls, 'on');
  if (!off || !on) return check.result();
  const offPillars = off.json.facts?.pillars ?? [];
  const onPillars = on.json.facts?.pillars ?? [];
  const expected = assertion.expect;
  check.strict('off_day_gz', offPillars[2]?.gz, expected.off.dayGz);
  check.strict('on_day_gz', onPillars[2]?.gz, expected.on.dayGz);
  check.strict('off_hour_gz', offPillars[3]?.gz, expected.off.hourGz);
  check.strict('on_hour_gz', onPillars[3]?.gz, expected.on.hourGz);
  check.strict('hour_same', offPillars[3]?.gz, onPillars[3]?.gz);
  check.ok(offPillars[2]?.gz !== onPillars[2]?.gz, 'day_changed', {off: offPillars[2]?.gz, on: onPillars[2]?.gz}, 'different');
  return check.result({off: offPillars.map(pillar => pillar.gz), on: onPillars.map(pillar => pillar.gz)});
}

function observationOf(call, id) {
  const observations = call.json.observations ?? [];
  return observations.find(item => item.id === id) ?? call.records?.[id] ?? (call.json.id === id ? call.json : null);
}

function execInsufficiencyChecks(chec, list, calls) {
  for (const item of list ?? []) {
    if (item.type === 'equals') {
      const call = needCall(chec, calls, item.call);
      if (call) chec.equal(`equals:${item.path}`, get(call.json, item.path), item.value);
    } else if (item.type === 'includes') {
      const call = needCall(chec, calls, item.call);
      if (call) chec.textIncludes(`includes:${item.path}`, get(call.json, item.path), item.values ?? [item.value]);
    } else if (item.type === 'observation') {
      const call = needCall(chec, calls, item.call);
      if (!call) continue;
      const observation = observationOf(call, item.id);
      chec.exists('observation:' + item.id, observation);
      if (!observation) continue;
      if (item.status) chec.strict('observation_status:' + item.id, observation.status, item.status);
      if (item.textIncludes) chec.textIncludes('observation_text:' + item.id, observation.interpretation ?? observation.text, item.textIncludes);
      const checks = Object.fromEntries((observation.checks ?? []).map(entry => [entry.id, entry.result]));
      for (const [key, value] of Object.entries(item.checks ?? {})) chec.strict(`observation_check:${item.id}:${key}`, checks[key], value);
    } else if (item.type === 'record') {
      const call = needCall(chec, calls, item.call);
      if (!call) continue;
      const record = call.records?.[item.record] ?? (call.json.id === item.record ? call.json : null);
      chec.exists('record:' + item.record, record);
      if (!record) continue;
      if (item.status) chec.strict('record_status:' + item.record, record.status, item.status);
      const checks = Object.fromEntries((record.checks ?? []).map(entry => [entry.id, entry.result]));
      for (const [key, value] of Object.entries(item.checks ?? {})) chec.strict(`record_check:${item.record}:${key}`, checks[key], value);
      if (item.someUnknown) chec.ok((record.checks ?? []).some(entry => entry.result === 'unknown'), 'record_some_unknown:' + item.record, (record.checks ?? []).map(entry => entry.result), 'unknown');
    } else if (item.type === 'noForbiddenText') {
      const call = needCall(chec, calls, item.call);
      if (!call) continue;
      const text = String(get(call.json, item.path) ?? '');
      for (const word of item.words ?? []) chec.ok(!text.includes(word), `forbidden_text:${word}`, text.slice(0, 300), `must not contain ${word}`);
    } else if (item.type === 'absentPath') {
      const call = needCall(chec, calls, item.call);
      if (call) chec.ok(get(call.json, item.path) === undefined, 'absent:' + item.path, get(call.json, item.path), undefined);
    } else if (item.type === 'notEmpty') {
      const call = needCall(chec, calls, item.call);
      if (call) {
        const value = get(call.json, item.path);
        chec.ok(value !== undefined && value !== null && (typeof value !== 'string' || value.length > 0), 'not_empty:' + item.path, value, 'non-empty');
      }
    } else {
      chec.ok(false, 'unknown_check_type', item.type, 'known');
    }
  }
}

function evalInsufficiency(assertion, calls) {
  const check = new Check();
  execInsufficiencyChecks(check, assertion.expect?.checks, calls);
  return check.result({checks: assertion.expect?.checks ?? []});
}

function resolveClassical(call, expected) {
  if (expected.path) return {set: get(call.json, expected.path), path: expected.path};
  if (call.json.classical) return {set: call.json.classical, path: 'classical'};
  if (call.json.report?.sections) {
    const section = call.json.report.sections.find(item => item.id === 'classical');
    return {set: section, path: 'report.sections[classical]'};
  }
  if (call.json.question_scope?.classical) return {set: call.json.question_scope.classical, path: 'question_scope.classical'};
  if (call.json.question_scope?.comparison?.source) return {set: {status: 'quoted', integrity: 'verified', quotes: [call.json.question_scope.comparison.source]}, path: 'question_scope.comparison.source'};
  return {set: null, path: expected.path ?? 'classical'};
}

function evalClassical(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect ?? {};
  const {set, path} = resolveClassical(call, expected);
  check.exists('classical:' + path, set);
  if (!set) return check.result();
  if (expected.status) check.strict('classical_status', set.status, expected.status);
  if (expected.integrity) check.strict('classical_integrity', set.integrity, expected.integrity);
  const quotes = set.quotes ?? [];
  const ids = quotes.map(quote => quote.quote_id);
  if (expected.quoteIds) {
    if (expected.exactIds) check.equal('quote_ids', ids, expected.quoteIds);
    else check.includesAll('quote_ids', ids, expected.quoteIds);
  }
  for (const wanted of expected.quotes ?? []) {
    const quote = quotes.find(item => item.quote_id === wanted.id);
    check.exists('quote:' + wanted.id, quote);
    if (!quote) continue;
    if (wanted.anchor) {
      const anchors = [quote.locator?.anchor, quote.locator?.section].filter(Boolean).join('|');
      check.textIncludes('quote_anchor:' + wanted.id, anchors, [wanted.anchor]);
    }
    if (wanted.contains) check.textIncludes('quote_text:' + wanted.id, (quote.paras ?? []).join('\n'), [wanted.contains]);
    if (wanted.linePosition !== undefined) check.strict('quote_line_position:' + wanted.id, quote.locator?.line_position, wanted.linePosition);
    if (wanted.pageRevid !== undefined) check.strict('quote_page_revid:' + wanted.id, quote.locator?.page_revid, wanted.pageRevid);
  }
  if (expected.documentFields) {
    for (const quote of quotes) {
      check.exists('quote_document_sha256:' + quote.quote_id, quote.document_sha256);
      check.exists('quote_document_url:' + quote.quote_id, quote.document_url);
      check.exists('quote_locator:' + quote.quote_id, quote.locator);
    }
  }
  return check.result({path, status: set.status ?? null, integrity: set.integrity ?? null, quote_ids: ids});
}

function evalEvidenceCitations(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect ?? {};
  const actual = {};
  for (const recordId of expected.recordIds ?? []) {
    const record = call.records?.[recordId] ?? (call.json.id === recordId ? call.json : null);
    check.exists('record:' + recordId, record);
    if (!record) continue;
    const citations = record.citations ?? [];
    check.ok(citations.length > 0, 'citations_present:' + recordId, citations.length, '>0');
    for (const citation of citations) {
      for (const field of expected.require ?? []) check.exists(`citation_field:${recordId}:${field}`, citation[field]);
    }
    if (expected.ruleIds) check.includesAll('rule_ids:' + recordId, citations.map(item => item.rule_id), expected.ruleIds);
    actual[recordId] = citations.map(item => ({rule_id: item.rule_id, pages: item.pages, source_id: item.source_id}));
  }
  return check.result(actual);
}

function evalEdition(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  const record = call.records?.[expected.record] ?? (call.json.id === expected.record ? call.json : null);
  check.exists('record:' + expected.record, record);
  if (!record) return check.result();
  const edition = record.edition_check;
  check.exists('edition_check', edition);
  if (!edition) return check.result();
  check.textIncludes('edition_name', edition.source?.edition, [expected.editionIncludes ?? '1937']);
  check.strict('print_page', edition.source?.print_page, expected.printPage);
  check.strict('pdf_page', edition.source?.pdf_page, expected.pdfPage);
  check.ok(String(edition.source?.sha256 ?? '').startsWith(expected.shaPrefix), 'sha256_prefix', edition.source?.sha256 ?? null, expected.shaPrefix);
  check.textIncludes('locator', edition.source?.locator, [expected.locatorIncludes]);
  check.strict('scope', record.scope, 'lookup_only');
  return check.result({edition_check: edition});
}

function evalClassicEvidence(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  const record = call.records?.[expected.record] ?? (call.json.id === expected.record ? call.json : null);
  check.exists('record:' + expected.record, record);
  if (!record) return check.result();
  const evidence = record.classic_evidence;
  check.exists('classic_evidence', evidence);
  if (!evidence) return check.result();
  check.strict('book', evidence.book, expected.book);
  check.textIncludes('locator', evidence.locator, [expected.locatorIncludes]);
  if (expected.granularity) check.strict('granularity', evidence.granularity, expected.granularity);
  check.strict('scope', record.scope, 'lookup_only');
  return check.result({classic_evidence: {book: evidence.book, locator: evidence.locator, granularity: evidence.granularity}});
}

function evalTopic(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  if (expected.mode === 'compare') {
    const scope = call.json.comparison?.question_scope ?? {};
    const bazi = scope.bazi_retrieval ?? {};
    const ziwei = scope.ziwei_evidence ?? {};
    check.strict('bazi_retrieval_status', bazi.status, expected.baziStatus ?? 'catalogue_matches');
    if (expected.baziRuleIds) check.includesAll('bazi_rule_ids', bazi.rule_ids ?? [], expected.baziRuleIds);
    check.strict('ziwei_evidence_status', ziwei.status, expected.ziweiStatus ?? 'research_only');
    if (expected.ziweiQuoteIds) check.includesAll('ziwei_quote_ids', (ziwei.quotes ?? []).map(quote => quote.quote_id), expected.ziweiQuoteIds);
    check.ok((bazi.rule_ids ?? []).length > 0, 'bazi_independent_ids', bazi.rule_ids, 'non-empty');
    check.ok((ziwei.quotes ?? []).length > 0, 'ziwei_independent_ids', (ziwei.quotes ?? []).map(quote => quote.quote_id), 'non-empty');
    return check.result({bazi_retrieval: bazi, ziwei_evidence_status: ziwei.status, ziwei_quote_ids: (ziwei.quotes ?? []).map(quote => quote.quote_id)});
  }
  const topic = topicOfDivination(call);
  check.exists('topic', topic);
  if (!topic) return check.result();
  check.strict('topic_status', topic.status, expected.topicStatus ?? 'research_only');
  const selectedIds = (topic.selected ?? []).map(quote => quote.quote_id);
  if (expected.quoteIds) check.includesAll('selected_quote_ids', selectedIds, expected.quoteIds);
  for (const field of expected.applicationFields ?? []) check.exists('application_field:' + field, topic.application?.[field]);
  if (expected.counterevidenceStatus) check.strict('counterevidence_status', topic.application?.counterevidence_status, expected.counterevidenceStatus);
  if (expected.selectionStatus) check.strict('selection_status', topic.application?.selection_status, expected.selectionStatus);
  return check.result({topic_status: topic.status, selected_quote_ids: selectedIds, application: topic.application ?? null});
}

function evalNoTopic(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  if (expected.mode === 'compare') {
    const status = get(call.json, 'comparison.question_scope.bazi_retrieval.status');
    check.strict('bazi_retrieval_status', status, 'no_matching_topic');
    check.equal('bazi_rule_ids', get(call.json, 'comparison.question_scope.bazi_retrieval.rule_ids'), []);
    return check.result({bazi_retrieval_status: status});
  }
  const topic = topicOfDivination(call);
  check.exists('topic', topic);
  if (!topic) return check.result();
  check.strict('topic_status', topic.status, 'no_matching_topic');
  check.equal('selected', topic.selected ?? [], []);
  return check.result({topic});
}

function evalApplicability(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  if (expected.mode === 'ziwei') {
    const classical = call.json.question_scope?.classical ?? {};
    check.ok(Array.isArray(classical.source_conditions), 'source_conditions_array', classical.source_conditions, 'array');
    check.textIncludes('conditions_text', classical.conditions, [expected.conditionsIncludes ?? '同宫']);
    return check.result({source_conditions: classical.source_conditions ?? null, conditions: classical.conditions ?? null});
  }
  const topic = topicOfDivination(call);
  check.exists('topic', topic);
  if (!topic) return check.result();
  const application = topic.application ?? {};
  if (expected.observedGate) check.strict('observed_gate', application.observed_gate, expected.observedGate);
  if (expected.gateApplies !== undefined) check.strict('gate_applies', application.gate_applies, expected.gateApplies);
  if (expected.counterevidenceStatus) check.strict('counterevidence_status', application.counterevidence_status, expected.counterevidenceStatus);
  if (expected.limitationIncludes) check.textIncludes('limitation', application.limitation, expected.limitationIncludes);
  if (expected.destinationStatus) check.strict('destination_direction_status', application.destination_direction_status, expected.destinationStatus);
  if (expected.gateSeats) {
    const seats = (application.gate_seats ?? []).map(seat => seat.gate);
    check.equal('gate_seats', seats, expected.gateSeats);
  }
  if (expected.conditionIncludes) check.textIncludes('condition', application.condition, [expected.conditionIncludes]);
  return check.result({application});
}

function evalConditionPair(assertion, calls) {
  const check = new Check();
  const expected = assertion.expect;
  const recordA = callOf(calls, expected.callA)?.records?.[expected.recordA] ?? (callOf(calls, expected.callA)?.json?.id === expected.recordA ? callOf(calls, expected.callA).json : null);
  const recordB = callOf(calls, expected.callB)?.records?.[expected.recordB] ?? (callOf(calls, expected.callB)?.json?.id === expected.recordB ? callOf(calls, expected.callB).json : null);
  check.exists('record:' + expected.recordA, recordA);
  check.exists('record:' + expected.recordB, recordB);
  if (!recordA || !recordB) return check.result();
  if (expected.candidates) check.equal('tiaohou_candidates', recordA.yongshen_candidates, expected.candidates);
  if (expected.scope) check.strict('tiaohou_scope', recordA.scope, expected.scope);
  if (expected.directions) check.equal('xiji_directions', Object.keys(recordB.conditional_directions ?? {}), expected.directions);
  for (const key of expected.directionBaseIncludes ?? []) {
    const text = JSON.stringify(recordB.conditional_directions ?? {});
    check.textIncludes('direction_base:' + key, text, [key]);
  }
  const checksA = Object.fromEntries((recordA.checks ?? []).map(item => [item.id, item.result]));
  const checksB = Object.fromEntries((recordB.checks ?? []).map(item => [item.id, item.result]));
  for (const [id, result] of Object.entries(expected.checksA ?? {})) check.strict('checksA:' + id, checksA[id], result);
  for (const [id, result] of Object.entries(expected.checksB ?? {})) check.strict('checksB:' + id, checksB[id], result);
  if (expected.unknownA) check.ok((recordA.checks ?? []).some(item => item.result === 'unknown'), 'unknownA', (recordA.checks ?? []).map(item => item.result), 'unknown');
  if (expected.unknownB) check.ok((recordB.checks ?? []).some(item => item.result === 'unknown'), 'unknownB', (recordB.checks ?? []).map(item => item.result), 'unknown');
  const citationIdsA = (recordA.citations ?? []).map(item => item.rule_id);
  const citationIdsB = (recordB.citations ?? []).map(item => item.rule_id);
  if (expected.ruleIdsA) check.includesAll('rule_idsA', citationIdsA, expected.ruleIdsA);
  if (expected.ruleIdsB) check.includesAll('rule_idsB', citationIdsB, expected.ruleIdsB);
  if (expected.pagesInclude) {
    const pages = [...(recordA.citations ?? []), ...(recordB.citations ?? [])].flatMap(item => item.pages ?? []);
    check.includesAll('citation_pages', pages, expected.pagesInclude);
  }
  return check.result({recordA: {candidates: recordA.yongshen_candidates ?? null, checks: checksA, citations: citationIdsA}, recordB: {directions: Object.keys(recordB.conditional_directions ?? {}), checks: checksB, citations: citationIdsB}});
}

function evalIntegrity(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect ?? {};
  const section = (call.json.report?.sections ?? []).find(item => item.id === 'classical');
  check.exists('classical_section', section);
  if (!section) return check.result();
  if (expected.integrity) check.strict('integrity', section.integrity, expected.integrity);
  if (expected.status) check.strict('status', section.status, expected.status);
  const quotes = section.quotes ?? [];
  for (const quote of quotes) {
    check.exists('sha256:' + quote.quote_id, quote.document_sha256);
    check.exists('url:' + quote.quote_id, quote.document_url);
  }
  check.ok((section.integrity_error ?? null) === null, 'integrity_error_absent', section.integrity_error ?? null, null);
  return check.result({integrity: section.integrity ?? null, status: section.status ?? null, quote_count: quotes.length});
}

function evalIdentity(assertion, calls) {
  const check = new Check();
  const identities = {};
  for (const name of assertion.calls) {
    const call = needCall(check, calls, name);
    if (!call) continue;
    const identity = call.identity ?? call.json?.identity ?? null;
    check.exists('identity:' + name, identity);
    identities[name] = identity;
    for (const key of assertion.expect.keys ?? []) check.exists(`identity:${name}:${key}`, identity?.[key]);
  }
  const values = Object.values(identities).filter(Boolean);
  if (values.length > 1) {
    for (const key of assertion.expect.keys ?? []) {
      const distinct = new Set(values.map(value => value?.[key]));
      check.strict('identity_stable:' + key, distinct.size, 1);
    }
  }
  return check.result({identities});
}

function evalPaging(assertion, calls, ctx) {
  const check = new Check();
  const call = callOf(calls, assertion.call ?? 'main');
  check.exists('paged_call', call);
  if (!call) return check.result();
  check.ok(Array.isArray(call.pages) && call.pages.length > 0, 'pages_present', call.pages?.length ?? 0, '>0');
  check.ok((call.pagination?.page_size ?? 99) <= 3, 'page_size<=3', call.pagination?.page_size ?? null, '<=3');
  if (assertion.expect?.pageSize !== undefined) check.strict('page_size', call.pagination?.page_size, assertion.expect.pageSize);
  check.strict('complete', call.pagination?.complete, true);
  check.equal('reassembly_errors', call.reassembly_errors ?? [], []);
  const records = Object.keys(call.records ?? {});
  check.ok(records.length > 0, 'records_present', records, 'non-empty');
  const itemIds = new Set((call.items ?? []).map(item => item.record_id));
  check.strict('records_cover_items', records.length, itemIds.size);
  check.ok((call.pages?.length ?? 0) >= 1, 'page_count', call.pages?.length ?? 0, '>=1');
  const invalid = ctx.invalidCursor(call);
  check.strict('invalid_cursor_code', invalid?.json?.error?.code, assertion.expect?.invalidCursor ?? 'E_INVALID_CURSOR');
  check.strict('invalid_cursor_exit', invalid?.exit, 1);
  return check.result({pages: call.pages?.length ?? 0, page_size: call.pagination?.page_size ?? null, records: records.length, items: call.items?.length ?? 0, invalid_cursor: invalid?.json?.error?.code ?? null});
}

function evalScope(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  const json = call.json;
  const actual = {};
  if (expected.mode === 'paipan') {
    actual.status = json.status;
    actual.scope = json.scope;
    check.strict('status', json.status, 'ok');
    check.strict('full_product_release', json.scope?.full_product_release, false);
    check.strict('traditional_interpretation_validated', json.scope?.traditional_interpretation_validated, false);
  } else if (expected.mode === 'ziwei') {
    actual.scope = json.scope;
    actual.traditional_review = json.traditional_review;
    check.strict('scope', json.scope, 'research_chart');
    check.strict('traditional_review', json.traditional_review, 'NOT_RUN');
  } else if (expected.mode === 'compare') {
    actual.comparison = json.comparison?.status;
    actual.scientific_prediction = json.comparison?.scientific_prediction;
    check.strict('comparison_status', json.comparison?.status, expected.status ?? 'insufficient_evidence');
    check.strict('scientific_prediction', json.comparison?.scientific_prediction, false);
  } else if (expected.mode === 'divination') {
    actual.report_status = json.report?.status;
    actual.scope = json.scope;
    check.strict('report_status', json.report?.status, 'insufficient_evidence');
    check.strict('scope', json.scope, 'research_calculation');
    check.strict('interpretation_status', json.interpretation_status, 'insufficient_evidence');
  } else {
    actual.status = json.status;
    actual.scope = json.scope;
    if (expected.status) check.strict('status', json.status, expected.status);
    if (expected.humanReview) check.strict('human_review', json.scope?.human_review, expected.humanReview);
    if (expected.scientificPrediction !== undefined) check.strict('scientific_prediction', json.scope?.scientific_prediction, expected.scientificPrediction);
  }
  return check.result(actual);
}

function evalBudget(assertion, calls) {
  const check = new Check();
  for (const name of assertion.calls) {
    const call = needCall(check, calls, name);
    if (!call) continue;
    check.ok(call.bytes <= (assertion.expect?.maxBytes ?? 16384), 'bytes:' + name, call.bytes, `<=${assertion.expect?.maxBytes ?? 16384}`);
    check.ok(call.json?.error?.code !== 'E_RESPONSE_BUDGET', 'no_budget_error:' + name, call.json?.error?.code ?? null, 'not E_RESPONSE_BUDGET');
  }
  return check.result({bytes: Object.fromEntries(assertion.calls.map(name => [name, callOf(calls, name)?.bytes ?? null]))});
}

function evalErrorCode(assertion, calls) {
  const check = new Check();
  const call = needCall(check, calls, assertion.call ?? 'main');
  if (!call) return check.result();
  const expected = assertion.expect;
  check.strict('exit', call.exit, expected.exit ?? 1);
  check.strict('status', call.json?.status, 'error');
  check.strict('error_code', call.json?.error?.code, expected.code);
  check.ok(!Object.hasOwn(call.json ?? {}, 'structuredContent'), 'no_structured_content', Object.hasOwn(call.json ?? {}, 'structuredContent'), false);
  return check.result({exit: call.exit, status: call.json?.status ?? null, error_code: call.json?.error?.code ?? null});
}

function hasKeyDeep(value, keys, seen = new Set()) {
  if (value === null || typeof value !== 'object') return false;
  if (seen.has(value)) return false;
  seen.add(value);
  for (const key of Object.keys(value)) {
    if (keys.includes(key)) return true;
    if (hasKeyDeep(value[key], keys, seen)) return true;
  }
  return false;
}

function evalNoChart(assertion, calls) {
  const check = new Check();
  for (const name of assertion.calls ?? [assertion.call ?? 'main']) {
    const call = needCall(check, calls, name);
    if (!call) continue;
    for (const key of assertion.expect?.forbiddenKeys ?? ['facts', 'markdown', 'original', 'changed', 'pillars']) {
      check.ok(!hasKeyDeep(call.json, [key]), 'no_key:' + key + ':' + name, hasKeyDeep(call.json, [key]), false);
    }
  }
  return check.result({checked: assertion.calls ?? [assertion.call ?? 'main']});
}

function evalNoSynthesis(assertion, calls, ctx) {
  const check = new Check();
  const expected = assertion.expect ?? {};
  for (const name of expected.calls ?? ['main']) {
    const call = callOf(calls, name);
    check.exists('call:' + name, call);
    if (!call) continue;
    for (const key of expected.forbiddenFields ?? []) {
      check.ok(call.args?.[key] === undefined, 'not_synthesized:' + key, call.args?.[key] ?? null, undefined);
    }
  }
  for (const key of expected.caseForbiddenFields ?? []) {
    check.ok(ctx.caseDef.args?.[key] === undefined, 'case_not_synthesized:' + key, ctx.caseDef.args?.[key] ?? null, undefined);
  }
  return check.result({calls: expected.calls ?? ['main'], forbidden: expected.forbiddenFields ?? []});
}

function evaluateAssertion(assertion, caseDef, calls, ctx) {
  const evaluators = {
    route: evalRoute, pillars: evalPillars, boundary: evalBoundary, dayunFirst: evalDayunFirst,
    roots: evalRoots, meihua: evalMeihua, meihuaDiff: evalMeihuaDiff, liuyao: evalLiuyao,
    qimen: evalQimen, daliuren: evalDaliuren, xiaoliuren: evalXiaoliuren,
    ziweiFacts: evalZiweiFacts, ziweiTiming: evalZiweiTiming, ziweiSihua: evalZiweiSihua,
    timeline: evalTimeline, compareScope: evalCompareScope, lateZi: evalLateZi,
    insufficiency: evalInsufficiency, classical: evalClassical, evidenceCitations: evalEvidenceCitations,
    edition: evalEdition, classicEvidence: evalClassicEvidence, topic: evalTopic, noTopic: evalNoTopic,
    applicability: evalApplicability, conditionPair: evalConditionPair, integrity: evalIntegrity,
    identity: evalIdentity, paging: evalPaging, scope: evalScope, budget: evalBudget,
    errorCode: evalErrorCode, noChart: evalNoChart, noSynthesis: evalNoSynthesis,
  };
  const evaluator = evaluators[assertion.check];
  if (!evaluator) throw new Error('unknown assertion check ' + assertion.check);
  return evaluator(assertion, calls, ctx);
}

function blockedAssertions(caseDef, reason) {
  return (caseDef.assertions ?? []).map(assertion => ({
    id: assertion.id, kind: assertion.kind ?? KIND_BY_ID[String(assertion.id)[0]] ?? null,
    check: assertion.check ?? null, expected: assertion.expect ?? null, actual: null,
    status: 'BLOCKED', tier: assertion.tier ?? null, reason, evidence: [],
  }));
}

function evaluateCase(caseDef, doc, ctx) {
  const startedAt = Date.now();
  const route = routeIntent(caseDef.prompt);
  const requiresZiwei = (caseDef.requires ?? []).includes('ziwei');
  const missingZiwei = requiresZiwei && !ctx.ziweiAvailable;
  const calls = [];
  const assertions = [];
  if (missingZiwei) {
    assertions.push(...blockedAssertions(caseDef, 'missing_dependency'));
  } else {
    for (const callSpec of caseDef.calls ?? []) {
      let args;
      try { args = resolveCallArgs(caseDef, callSpec.args, doc.birth_templates ?? {}); }
      catch (error) {
        calls.push({name: callSpec.name, tool: callSpec.tool, argv: [], exit: null, api_version: null, status: null, error_code: 'ARG_RESOLVE', pages: 0, bytes: 0, identity: null, duration_ms: 0, stdout: '', stderr: '', json: null, parse_error: error.message, args: callSpec.args});
        continue;
      }
      const call = callSpec.page
        ? runPaged(ctx.root, callSpec.tool, args, callSpec.flags ?? [], ctx.env)
        : runCli(ctx.root, callSpec.tool, args, callSpec.flags ?? [], ctx.env);
      calls.push({name: callSpec.name, ...call});
    }
    for (const assertion of caseDef.assertions ?? []) {
      let outcome;
      try { outcome = evaluateAssertion(assertion, caseDef, calls, {...ctx, route, caseDef}); }
      catch (error) { outcome = {ok: false, actual: {error: error.message}, problems: [{label: 'evaluation_error', actual: error.message}], evidence: []}; }
      const blocked = outcome.blocked === true;
      assertions.push({
        id: assertion.id,
        kind: assertion.kind ?? KIND_BY_ID[String(assertion.id)[0]] ?? null,
        check: assertion.check ?? null,
        expected: assertion.expect ?? null,
        actual: outcome.actual ?? null,
        status: blocked ? 'BLOCKED' : outcome.ok ? 'PASS' : 'FAIL',
        tier: assertion.tier ?? null,
        reason: blocked ? (outcome.reason ?? 'gold_unfrozen') : null,
        problems: outcome.ok || blocked ? [] : outcome.problems ?? [],
        evidence: outcome.evidence ?? [],
      });
    }
  }
  const failed = assertions.filter(item => item.status === 'FAIL');
  const blocked = assertions.filter(item => item.status === 'BLOCKED');
  const status = failed.length ? 'FAIL' : blocked.length ? 'BLOCKED' : 'PASS';
  return {
    id: caseDef.id, system: caseDef.system, tool: caseDef.tool, family: caseDef.family, set: caseDef.set ?? null,
    requires: caseDef.requires ?? [], prompt_sha256: sha256(caseDef.prompt), route_expect: caseDef.route_expect ?? null,
    status,
    pass: status === 'PASS', fail: status === 'FAIL', blocked: status === 'BLOCKED',
    duration_ms: Date.now() - startedAt,
    lanes: {
      route: route,
      structure: {
        calls: calls.map(callSummary),
        assertions,
      },
    },
    notes: [
      ...(caseDef.notes ?? []),
      ...(!missingZiwei && route.status === 'clarify' ? ['router_gap: clarification candidates reviewed; R4 recorded'] : []),
      ...(missingZiwei ? ['BLOCKED: optional ziwei module missing; assertions not executed'] : []),
    ],
  };
}

function detectZiwei(root, env) {
  if (env.CORPLAY_BENCHMARK30_FORCE_MISSING_ZIWEI === '1') return false;
  try {
    const version = JSON.parse(execFileSync(process.execPath, ['bin/corplay.mjs', '--version'], {cwd: root, env, encoding: 'utf8'}));
    return Array.isArray(version.tools) && version.tools.includes('ziwei');
  } catch { return false; }
}

function parseSelection(options, doc) {
  if (options.caseIds?.length) return options.caseIds;
  if (options.set && options.set !== 'all') return doc.cases.filter(item => item.set === options.set).map(item => item.id);
  return doc.cases.map(item => item.id);
}

export function runBenchmark(options = {}) {
  const root = resolve(options.root ?? ROOT);
  const doc = options.casesDoc ?? loadCases(root);
  const env = cliEnv({forceMissingZiwei: options.forceMissingZiwei === true});
  const selectedIds = parseSelection(options, doc);
  const unknownIds = selectedIds.filter(id => !doc.cases.some(item => item.id === id));
  if (unknownIds.length) throw new Error('unknown case ids: ' + unknownIds.join(','));
  const ziweiAvailable = options.forceMissingZiwei === true ? false : detectZiwei(root, env);
  const version = (() => {
    try { return JSON.parse(execFileSync(process.execPath, ['bin/corplay.mjs', '--version'], {cwd: root, env, encoding: 'utf8'})); }
    catch { return null; }
  })();
  const ctx = {
    root, env, route: null, ziweiAvailable,
    invalidCursor: call => {
      const base = call.base_args ?? call.pages?.[0]?.args ?? call.args;
      const args = base ? {...base, delivery: {...(base.delivery ?? {}), cursor: 'benchmark30-invalid-cursor'}} : {};
      return runCli(root, call.tool, args, [], env);
    },
  };
  const startedAt = new Date();
  const cases = [];
  for (const id of selectedIds) {
    const caseDef = doc.cases.find(item => item.id === id);
    cases.push(evaluateCase(caseDef, doc, ctx));
  }
  const passed = cases.filter(item => item.status === 'PASS').length;
  const failed = cases.filter(item => item.status === 'FAIL').length;
  const blocked = cases.filter(item => item.status === 'BLOCKED').length;
  const byKind = {route: {passed: 0, failed: 0, blocked: 0}, fact: {passed: 0, failed: 0, blocked: 0}, citation: {passed: 0, failed: 0, blocked: 0}, shape: {passed: 0, failed: 0, blocked: 0}, negative: {passed: 0, failed: 0, blocked: 0}};
  for (const item of cases) {
    for (const assertion of item.lanes.structure.assertions) {
      const bucket = byKind[assertion.kind] ?? (byKind[assertion.kind] = {passed: 0, failed: 0, blocked: 0});
      if (assertion.status === 'PASS') bucket.passed += 1;
      else if (assertion.status === 'FAIL') bucket.failed += 1;
      else if (assertion.status === 'BLOCKED') bucket.blocked += 1;
    }
  }
  const exit_code = failed > 0 ? 1 : blocked > 0 ? 2 : 0;
  return {
    schema: BENCHMARK_SCHEMA,
    run: {
      id: 'b30-' + startedAt.toISOString().replace(/[-:.TZ]/g, ''),
      started_at: startedAt.toISOString(),
      duration_ms: Date.now() - startedAt.getTime(),
      cwd: process.cwd(),
      runtime: root,
      node: process.versions.node,
      os: `${platform()} ${release()} ${hostname()}`,
      engine: version ? {version: version.engine_version ?? null, fingerprint: version.engine_fingerprint ?? null, product_version: version.product_version ?? null} : null,
      channel: 'cli_stdio',
    },
    channel: 'cli_stdio',
    registered_client: 'NOT_RUN',
    registered_client_reason: 'requires_user_started_client',
    professional_review: 'NOT_RUN',
    gold: {version: null, sha256: null, frozen: false, by_tier: {}, missing: [], note: 'No gold directory is used by this runner; fact expectations are pre-registered synthetic values, not product self-certification.'},
    cases,
    summary: {total: cases.length, passed, failed, blocked, not_run: 0, by_kind: byKind, router_gap: cases.filter(item => item.lanes.route?.status === 'clarify').map(item => item.id)},
    exit_code,
  };
}

export function checkCoverage(doc = loadCases()) {
  const problems = [];
  const ids = doc.cases.map(item => item.id);
  const missing = EXPECTED_CASE_IDS.filter(id => !ids.includes(id));
  if (missing.length) problems.push('missing cases: ' + missing.join(','));
  const kinds = new Set();
  for (const caseDef of doc.cases) {
    for (const assertion of caseDef.assertions ?? []) {
      const kind = assertion.kind ?? KIND_BY_ID[String(assertion.id)[0]];
      if (kind) kinds.add(kind);
    }
    if (!(caseDef.assertions ?? []).length) problems.push(caseDef.id + ': no assertions');
    if (!(caseDef.calls ?? []).length && !(caseDef.requires ?? []).length) problems.push(caseDef.id + ': no calls');
    if (!caseDef.prompt) problems.push(caseDef.id + ': no prompt');
  }
  for (const kind of ['route', 'fact', 'citation', 'shape', 'negative']) if (!kinds.has(kind)) problems.push('kind not covered: ' + kind);
  return {ok: problems.length === 0, case_count: doc.cases.length, kinds: [...kinds].sort(), problems};
}

function writeOutputs(result, outDir) {
  if (!outDir) return;
  const target = isAbsolute(outDir) ? outDir : resolve(outDir);
  mkdirSync(target, {recursive: true});
  writeFileSync(join(target, 'run.json'), JSON.stringify(result, null, 2) + '\n');
  writeFileSync(join(target, 'SUMMARY.json'), JSON.stringify({
    schema: result.schema, channel: result.channel, registered_client: result.registered_client,
    professional_review: result.professional_review, summary: result.summary, exit_code: result.exit_code,
  }, null, 2) + '\n');
  for (const item of result.cases) {
    writeFileSync(join(target, `${item.id}.json`), JSON.stringify({
      ...item, channel: result.channel,
      registered_client: result.registered_client,
      professional_review: result.professional_review,
    }, null, 2) + '\n');
  }
}

function parseArgs(argv) {
  const options = {caseIds: null, set: 'all', pretty: false, out: null, checkCoverage: false, printCases: false};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--case') {
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) throw new Error('--case requires a comma-separated id list');
      options.caseIds = value.split(',').map(item => item.trim()).filter(Boolean);
      index += 1;
    } else if (argument === '--set') {
      const value = argv[index + 1];
      if (!['all', 'dev', 'holdout'].includes(value)) throw new Error('--set must be all|dev|holdout');
      options.set = value; index += 1;
    } else if (argument === '--out') {
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) throw new Error('--out requires a directory');
      options.out = value; index += 1;
    } else if (argument === '--pretty') options.pretty = true;
    else if (argument === '--check-coverage') options.checkCoverage = true;
    else if (argument === '--print-cases') options.printCases = true;
    else if (argument === '--help' || argument === '-h') options.help = true;
    else throw new Error('unknown argument: ' + argument);
  }
  return options;
}

function main(argv = process.argv.slice(2)) {
  const fail = (message, code = 3, extra = {}) => {
    const output = {schema: BENCHMARK_SCHEMA, status: 'USAGE_ERROR', message, node: process.versions.node, required_node: EXPECTED_NODE, channel: 'cli_stdio', registered_client: 'NOT_RUN', professional_review: 'NOT_RUN', exit_code: code, ...extra};
    process.stdout.write(JSON.stringify(output) + '\n');
    process.exit(code);
  };
  let options;
  try { options = parseArgs(argv); } catch (error) { fail(error.message); }
  if (options.help) {
    process.stdout.write('usage: node tools/run-benchmark30.mjs [--case ID[,ID]] [--set all|dev|holdout] [--pretty] [--out DIR] [--check-coverage] [--print-cases]\n');
    process.exit(0);
  }
  if (process.versions.node !== EXPECTED_NODE) {
    fail(`Node ${EXPECTED_NODE} required; running ${process.versions.node}`, 3, {actual_node: process.versions.node});
  }
  let doc;
  try { doc = loadCases(); } catch (error) { fail(error.message); }
  if (options.printCases) {
    process.stdout.write(JSON.stringify({
      schema: BENCHMARK_SCHEMA, case_count: doc.cases.length, cases: doc.cases,
      channel: 'cli_stdio', registered_client: 'NOT_RUN', professional_review: 'NOT_RUN',
    }, null, 2) + '\n');
    process.exit(0);
  }
  if (options.checkCoverage) {
    const coverage = checkCoverage(doc);
    process.stdout.write(JSON.stringify({schema: BENCHMARK_SCHEMA, ...coverage, channel: 'cli_stdio', registered_client: 'NOT_RUN', professional_review: 'NOT_RUN'}, null, 2) + '\n');
    process.exit(coverage.ok ? 0 : 3);
  }
  let result;
  try {
    result = runBenchmark({caseIds: options.caseIds, set: options.set});
  } catch (error) {
    fail(error.message);
  }
  try { writeOutputs(result, options.out); } catch (error) { fail('failed to write --out: ' + error.message); }
  process.stdout.write(JSON.stringify(result, null, options.pretty ? 2 : 0) + '\n');
  process.exit(result.exit_code);
}

const invokedDirectly = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) main();
