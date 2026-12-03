import { termAt } from '../../src/cal/jieqi.js';
import { dayGZ, gzIndex, gzOfIndex, hourGZ } from '../../src/cal/gz.js';
import { epochDay, fromEpochSec, parse } from '../../src/util/moment.js';
import {
  PALACES, YIQI_ORDER, NINE_STARS, EIGHT_GATES, EIGHT_GODS, XUNSHOU_TO_YI,
  JIEQI_JU, YUAN_BY_FUTOU_BRANCH, YUAN_NAMES,
} from './reference-data.mjs';

const outerRing = [1,8,3,4,9,2,7,6];
const mod = (value,base) => ((value % base)+base)%base;
const lodge = palace => palace === 5 ? 2 : palace;
const ringIndex = palace => outerRing.indexOf(lodge(palace));
const rotate = (palace,offset) => outerRing[mod(ringIndex(palace)+offset,8)];
const fly = (palace,offset) => mod(palace-1+offset,9)+1;

function invalid(message) {
  return Object.assign(new Error(message),{code:'E_DIVINATION_INPUT'});
}

function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key=>!['system','method','cast_datetime','jieqi_source','question'].includes(key)) ||
      input.system !== 'qimen' || input.method !== 'chaibu_rotating' ||
      !['lunar-js','wz'].includes(input.jieqi_source) ||
      typeof input.cast_datetime !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(input.cast_datetime) ||
      (input.question !== undefined && (typeof input.question !== 'string' || input.question.length > 500))) {
    throw invalid('Supply a fixed UTC+08 civil casting time and solar term source.');
  }
  const civil = parse(input.cast_datetime);
  const date = fromEpochSec(Date.UTC(civil.y,civil.m-1,civil.d,civil.h,civil.mi,civil.s)/1000);
  if (civil.y < 1901 || civil.y > 2099 ||
      Object.keys(civil).some(key=>civil[key]!==date[key])) throw invalid('Invalid or unsupported civil time.');
  return civil;
}

export function castQimen(input) {
  const civil = validate(input);
  const term = termAt(civil,input.jieqi_source).prev;
  const effectiveDay = epochDay(civil)+(civil.h===23 ? 1 : 0);
  const day = dayGZ(effectiveDay);
  const futou = dayGZ(effectiveDay-(gzIndex(day)%5));
  const yuan = YUAN_BY_FUTOU_BRANCH[futou[1]];
  const termSpec = JIEQI_JU[term.name];
  const ju = termSpec.ju[yuan];
  const direction = termSpec.yang ? 1 : -1;
  const hour = hourGZ(day[0],Math.floor((civil.h+1)/2)%12);
  const hourIndex = gzIndex(hour);
  const xun = gzOfIndex(hourIndex-hourIndex%10);
  const earth = Object.fromEntries(YIQI_ORDER.map((stem,index)=>[fly(ju,direction*index),stem]));
  const position = stem => Number(Object.keys(earth).find(palace=>earth[palace]===stem));
  const instrument = XUNSHOU_TO_YI[xun];
  const chief = position(instrument);
  const starSeat = lodge(position(hour[0]==='甲' ? instrument : hour[0]));
  const gateSeat = lodge(fly(chief,direction*(hourIndex%10)));
  const starShift = ringIndex(starSeat)-ringIndex(chief);
  const gateShift = ringIndex(gateSeat)-ringIndex(chief);
  const palaces = PALACES.map(palace=>{
    const { index } = palace;
    const middle = index===5;
    const starHome = middle ? 5 : rotate(index,-starShift);
    const gateHome = middle ? null : rotate(index,-gateShift);
    return {
      index,name:palace.cn,earth_stem:earth[index],heaven_stem:earth[starHome],
      star:NINE_STARS[starHome].cn,
      lodged_star:!middle && starHome===2 ? '天禽' : null,
      gate:middle ? null : EIGHT_GATES[gateHome].cn,
      deity:middle ? null : EIGHT_GODS[mod((ringIndex(index)-ringIndex(starSeat))*direction,8)].cn,
    };
  });
  return {
    api_version:'corplay.divination.research.v1',scope:'research_calculation',input,
    conventions:{timezone_offset_minutes:480,day_boundary:'23:00',term_precision:'minute',center_lodge:2},
    term:{name:term.name,at:term.atText},futou,yuan:YUAN_NAMES[yuan],ju,dun:termSpec.yang ? '阳遁' : '阴遁',
    day_ganzhi:day,hour_ganzhi:hour,xunshou:xun,
    chief_star:{name:NINE_STARS[lodge(chief)].cn,palace:starSeat},
    chief_gate:{name:EIGHT_GATES[lodge(chief)].cn,palace:gateSeat},
    palaces,
    sources:['https://github.com/qilaidev/metaphysics-engine/tree/0536f4e12ea8dbc3f81263e7f5d9170109789e84/backend'],
    interpretation_status:'insufficient_evidence',
  };
}
