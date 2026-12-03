import { zhiWx, WX } from '../../src/core/derive.js';
import {
  HEXAGRAM_NAMES, TRIGRAMS, NAJIA, PALACE_ELEMENTS, PALACE_ORDER,
  PALACE_DERIVATION, SIX_GODS, SIX_GOD_START_BY_DAY_STEM,
} from './reference-data.mjs';

const reference = 'https://github.com/qilaidev/metaphysics-engine/tree/0536f4e12ea8dbc3f81263e7f5d9170109789e84/backend';
const byName = new Map(TRIGRAMS.map(g => [g.name, g]));
const byLines = new Map(TRIGRAMS.map(g => [g.lines.join(''), g]));
const palaceByLines = new Map();
const elements = { Wood:'木', Fire:'火', Earth:'土', Metal:'金', Water:'水' };
for (const name of PALACE_ORDER) {
  const trigram = byName.get(name);
  const lines = [...trigram.lines, ...trigram.lines];
  for (const step of PALACE_DERIVATION) {
    for (const position of step.flip) lines[position - 1] ^= 1;
    const key = lines.join('');
    if (palaceByLines.has(key)) throw new Error('Duplicate eight-palace entry.');
    palaceByLines.set(key, {
      name: trigram.cn, stage: step.cn, element: elements[PALACE_ELEMENTS[name]],
      shi: step.shiYao, ying: ((step.shiYao + 2) % 6) + 1,
    });
  }
}

function figure(lines) {
  const lower = byLines.get(lines.slice(0,3).join(''));
  const upper = byLines.get(lines.slice(3).join(''));
  const named = HEXAGRAM_NAMES[upper.name+'-'+lower.name];
  return { name:named.cn, sequence:named.sequence, upper:upper.cn, lower:lower.cn, lines };
}

function reject(message) {
  throw Object.assign(new Error(message),{code:'E_DIVINATION_INPUT'});
}

function inputKeys(input, keys) {
  const allowed = new Set(['system','method','question','cast_datetime',...keys]);
  if (Object.keys(input).some(key => !allowed.has(key)) ||
      (input.question !== undefined && (typeof input.question !== 'string' || input.question.length > 500)) ||
      (input.cast_datetime !== undefined && (typeof input.cast_datetime !== 'string' || input.cast_datetime.length > 40))) {
    reject('Invalid input metadata or unsupported field.');
  }
}

function makeResult(input, lines, movingPositions, sources) {
  return {
    api_version:'corplay.divination.research.v1',
    scope:'research_calculation',
    input,
    original:figure(lines),
    changed:movingPositions.length ? figure(lines.map((line,index)=>movingPositions.includes(index+1) ? 1-line : line)) : null,
    moving_positions:movingPositions,
    sources,
    interpretation_status:'insufficient_evidence',
  };
}

function najia(lines, index, palace) {
  const outer = index >= 3;
  const trigram = byLines.get((outer ? lines.slice(3) : lines.slice(0,3)).join(''));
  const assignment = NAJIA[trigram.name];
  const branch = assignment.branches[index];
  const element = zhiWx(branch);
  const distance = (WX.indexOf(element)-WX.indexOf(palace.element)+5)%5;
  return {
    ganzhi:(outer ? assignment.outerStem : assignment.innerStem)+branch,
    element,
    relative:['兄弟','子孙','妻财','官鬼','父母'][distance],
  };
}

function liuyao(input) {
  inputKeys(input,['lines','day_stem']);
  const {lines, day_stem:stem} = input;
  if (!Array.isArray(lines) || lines.length !== 6 ||
      Array.from(lines).some(line => ![6,7,8,9].includes(line))) {
    reject('Supply six line values from bottom to top.');
  }
  const hasDayStem = stem !== undefined;
  if (hasDayStem && !Object.hasOwn(SIX_GOD_START_BY_DAY_STEM,stem)) {
    reject('Supply a valid day stem to calculate the six spirits.');
  }
  const bits = lines.map(line => line % 2);
  const moving = lines.flatMap((line,index) => [6,9].includes(line) ? [index+1] : []);
  const result = makeResult(input,bits,moving,[reference]);
  const palace = palaceByLines.get(bits.join(''));
  return {
    ...result,
    palace,
    ...(!hasDayStem ? {six_spirit_status:'missing_day_stem'} : {}),
    lines:lines.map((value,index) => ({
      position:index+1,
      supplied_value:value,
      original:najia(bits,index,palace),
      changed:moving.includes(index+1) ? najia(result.changed.lines,index,palace) : null,
      six_spirit:hasDayStem ? SIX_GODS[(SIX_GOD_START_BY_DAY_STEM[stem]+index)%6].cn : null,
    })),
  };
}

function meihua(input) {
  inputKeys(input,['count','hour_number']);
  const { count, hour_number:hour } = input;
  if (!Number.isSafeInteger(count) || count < 1 || count > Number.MAX_SAFE_INTEGER-12 ||
      !Number.isInteger(hour) || hour < 1 || hour > 12) {
    reject('Supply the observed positive count and hour number 1–12.');
  }
  const upper = TRIGRAMS[(count-1)%8];
  const lower = TRIGRAMS[(hour-1)%8];
  const moving = (count+hour-1)%6+1;
  const result = makeResult(input,[...lower.lines,...upper.lines],[moving],[
    reference,'https://zh.wikisource.org/w/index.php?oldid=13881655#物數占例',
  ]);
  // 互卦起例（卷一·互卦起例）：「互卦只用八卦…去了初爻及第六爻，以中間四爻分作兩卦」——
  // 二三四爻為下互，三四五爻為上互；互卦只记三画卦名，不取六十四卦名。
  const mutualLines = [
    byLines.get(result.original.lines.slice(1,4).join('')),
    byLines.get(result.original.lines.slice(2,5).join('')),
  ];
  // 體用（卷一觀梅/牡丹占斷曰用法归纳）：动爻所在之卦为用，另一卦（静卦）为体；
  // 卷一未立体用总诀，此归纳与占例句「右兌金為體，離火克之」（初爻动在下離→用離克上兌体）一致。
  const bodyIsUpper = moving <= 3;
  const body = (bodyIsUpper ? upper : lower).cn;
  const use = (bodyIsUpper ? lower : upper).cn;
  return {
    ...result,
    mutual:{
      lower_mutual:{name:mutualLines[0].cn, lines:mutualLines[0].lines},
      upper_mutual:{name:mutualLines[1].cn, lines:mutualLines[1].lines},
      quote:'MH-HUGUA-01',
    },
    body_use:{ body, use, moving_position:moving, quote:'MH-GUANMEI-01' },
  };
}

export function castDivination(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) reject('Input object required.');
  if (input.system === 'liuyao' && input.method === 'supplied_lines') return liuyao(input);
  if (input.system === 'meihua' && input.method === 'object_count') return meihua(input);
  if (input.system === 'yijing' && input.method === 'hexagram_number') {
    inputKeys(input,['sequence']);
    const pair = Object.entries(HEXAGRAM_NAMES).find(([,entry])=>entry.sequence===input.sequence);
    if (!pair) reject('Supply a received hexagram sequence from 1 to 64.');
    const [upper,lower] = pair[0].split('-').map(key=>byName.get(key));
    return makeResult(input,[...lower.lines,...upper.lines],[],[reference]);
  }
  reject('Unsupported system or casting method.');
}
