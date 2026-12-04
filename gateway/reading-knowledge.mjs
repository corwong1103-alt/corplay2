import { searchClassics, termsOf } from './classic-search.mjs';
import { pickLines } from '../src/read/retrieve.js';
import { readJson } from '../src/util/data.js';

const source = 'rules/09-朱鹊桥-解释判据.json';
let recordsByKey;

function lookup() {
  if (!recordsByKey) {
    recordsByKey = new Map();
    for (const record of readJson(source).records) {
      if (!recordsByKey.has(record.key)) recordsByKey.set(record.key, record);
    }
  }
  return recordsByKey;
}

// The brief supplies the full ranked match set. Rehydrate only the selected
// natal or timing scope, preserving the source's original line numbers.
export function knowledgeRule(id) {
  return lookup().get(id);
}

export function knowledgeRecords(brief, selector) {
  if (!brief?.ok) throw Object.assign(new Error('No Zhu Qiao retrieval result'), { code: 'E_KNOWLEDGE_UNAVAILABLE' });
  const scope = selector === 'natal'
    ? brief.natal
    : [...brief.dayun, ...brief.liunian].find((entry, index) => {
      const key = entry.step.kind === 'dayun' ? 'dayun-' + (index + 1) : 'liunian-' + entry.step.year;
      return key === selector;
    });
  if (!scope) throw Object.assign(new Error('Unknown knowledge scope'), { code: 'E_SCHEMA' });

  const facts = { ...brief.facts, age: scope.step.age };
  return scope.allKeys.map(({ key }) => {
    const record = lookup().get(key);
    return {
      id: key,
      status: 'research_only',
      school: '朱鹊桥',
      scope: scope.step,
      title: record.title,
      locator: { book: record.book, book_page: record.book_page, pdf_page: record.pdf_page, anchor: record.anchor },
      lines: pickLines(record, facts, Number.MAX_SAFE_INTEGER).lines,
    };
  });
}

const schoolBooks = {'渊海子平':['yuanhai'], '五行大义':['wuxing-dayi']};

export function researchSectionEvidence(chart, brief, question, questionScope) {
  const school = chart.input.analysis_school ?? 'all';
  const section = questionScope?.section ?? (question?.trim() ? 'limitations' : 'strength');
  const citations = [];
  let unavailable = false;
  const bookIds = schoolBooks[school];
  if ((school==='all' || bookIds) && question?.trim() && termsOf(question).length) {
    try {
      for (const hit of searchClassics({
        question, chart:{pillars:chart.facts.pillars}, system:'bazi', bookIds, limit:2,
      })) {
        citations.push({id:hit.id,source_id:hit.source_id,source:hit.book,
          locator:hit.locator,relevance:hit.prov.relevance,excerpt:[...hit.text].slice(0,140).join(''),
          excerpt_truncated:[...hit.text].length>140});
      }
    } catch {
      unavailable = true;
    }
  }
  if ((!question?.trim() || section==='strength') && ['all','朱鹊桥'].includes(school)) {
    const candidate = brief?.natal?.candidates?.find(entry=>entry.says?.length);
    if (candidate) {
      const rule = knowledgeRule(candidate.key);
      citations.push({id:rule.key,source_id:rule.source_id,source:rule.book,
        locator:{book_page:rule.book_page,pdf_page:rule.pdf_page,anchor:rule.anchor,line:candidate.saysIdx[0]},
        relevance:'natal_candidate',excerpt:[...candidate.says[0]].slice(0,140).join(''),
        excerpt_truncated:[...candidate.says[0]].length>140});
    }
  }
  return {section,status:citations.length ? 'hit' : unavailable ? 'unavailable' : 'no_match',citations};
}
