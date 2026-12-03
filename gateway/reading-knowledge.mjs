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
