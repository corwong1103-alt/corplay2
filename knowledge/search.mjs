import { chmodSync, linkSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { intake } from './intake.mjs';
import { toSimplified } from '../src/util/hanzi.js';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { volumeOneCatalog } from '../systems/ziwei/volume-one.mjs';
import { ziweiPatternCatalog } from '../systems/ziwei/patterns.mjs';

const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
// The five reviewed domain cards are located by the same scope used in
// gateway/reading-conditions.mjs. Other cards keep their domain unset.
const reviewedDomains = {
  'BZ-RULE-000022':'事业', 'BZ-RULE-000023':'事业',
  'BZ-RULE-000024':'父母', 'BZ-RULE-000025':'财运', 'BZ-RULE-000026':'性格',
};
const filters = ['system','school','source_id','review_status','collection','domain','license'];
let database;
let version;
let memoryReady = false;
let baseVersion;
const normalize = value => [...value.normalize('NFKC')].map(char => char === '乾' ? char : toSimplified(char)).join('');
const sql = `CREATE TABLE catalog(version TEXT NOT NULL, base_version TEXT NOT NULL);
  CREATE TABLE cards(
    id TEXT NOT NULL, title TEXT NOT NULL, title_norm TEXT NOT NULL, system TEXT NOT NULL,
    school TEXT NOT NULL, source_id TEXT, review_status TEXT NOT NULL, collection TEXT NOT NULL,
    domain TEXT, license TEXT NOT NULL, index_text TEXT NOT NULL, payload TEXT NOT NULL,
    UNIQUE(collection,id,school)
  );
  CREATE VIRTUAL TABLE card_terms USING fts5(index_text, content='cards', content_rowid='rowid', tokenize='trigram');
  CREATE INDEX scope ON cards(system,school,review_status);
  CREATE INDEX source ON cards(source_id,collection);`;

const columns = ['id','title','title_norm',...filters,'index_text','payload'];

function toIndexFields({index_text,...card}) {
  return [card.id,card.title,normalize(card.title),...filters.map(key=>card[key]??null),
    normalize(index_text),JSON.stringify(card)];
}

function catalogDigest(rows) {
  const hash = createHash('sha256').update(sql).update('index-fields-v1');
  for (const row of rows) hash.update(JSON.stringify(row)+'\n');
  return hash.digest('hex');
}

function storedRows(db, baseOnly) {
  const records = db.prepare('SELECT '+columns.join(',')+' FROM cards'
    +(baseOnly ? " WHERE collection!='source_segments'" : '')+' ORDER BY rowid').iterate();
  return (function* () {
    for (const record of records) yield columns.map(key=>record[key]);
  })();
}

function indexError() {
  return Object.assign(new Error('Knowledge index is missing, stale or invalid.'),{code:'E_KNOWLEDGE_INDEX'});
}

function metadata() {
  const lock = read('../gateway/knowledge-lock.json');
  const legacyBytes = readFileSync(new URL('../data/rules/09-朱鹊桥-解释判据.json',import.meta.url));
  const legacy = JSON.parse(legacyBytes).records;
  const legacyVersion = 'catalog-sha256:' + createHash('sha256').update(legacyBytes).digest('hex');
  const approvedIds = new Set(lock.rules.map(rule => rule.rule_id));
  const inventory = readFileSync(new URL('../docs/knowledge/MIGRATION-INVENTORY.jsonl',import.meta.url),'utf8')
    .trim().split('\n').map(line => JSON.parse(line));
  const candidates = inventory.filter(card => card.collection === 'knowledge_base' && !approvedIds.has(card.id));
  return [
    ...lock.rules.flatMap(rule=>(rule.systems.length ? rule.systems : ['unspecified']).map(school=>({
      id:rule.rule_id,title:rule.title,system:'bazi',school,
      source_id:rule.source_id,review_status:'approved_card',collection:'bazi_kb',domain:reviewedDomains[rule.rule_id]??'',license:'metadata_only',
      source_version:lock.commit,locator:rule.pages.join(' '),
      index_text:[rule.title,...rule.conditions,...rule.exclusions].join(' '),
    }))),
    ...candidates.flatMap(card => {
      const title = card.path.split('/').at(-1).slice(card.id.length + 1, -3);
      return (card.schools?.length ? card.schools : ['unspecified']).map(school => ({
        id:card.id,title,system:'bazi',school,source_id:card.path.match(/(?:^|\/)(SRC-\d+)\//)?.[1]??null,
        review_status:'research_only',collection:'bazi_kb',domain:'',license:'metadata_only',
        source_version:card.commit,locator:card.path,index_text:title,
      }));
    }),
    ...legacy.map(rule=>({
      id:rule.key,title:rule.title,system:'bazi',school:'朱鹊桥',
      source_id:rule.source_id,review_status:'research_only',collection:'zhuqiao_legacy',domain:rule.topic??'',license:'metadata_only',
      source_version:legacyVersion,
      locator:[rule.book,rule.pdf_page,rule.anchor?.seq_on_pdf_page].filter(value=>value!=null).join(' / '),
      location:{pdf_page:rule.pdf_page??null,sequence_on_page:rule.anchor?.seq_on_pdf_page??null},
      index_text:[rule.title,rule.topic,...(rule.match?.tags??[])].join(' '),
    })),
    ...volumeOneCatalog().map(rule=>({
      id:rule.rule_id,title:rule.title,system:'ziwei',school:rule.school,
      source_id:rule.source_id,review_status:rule.review_status,collection:'ziwei_volume_one',domain:'命局结构',
      license:rule.license,source_version:rule.source_version,locator:rule.source_locator,url:rule.source_url,
      index_text:rule.title, reason:rule.reason, runtime:rule.runtime,
    })),
    ...ziweiPatternCatalog().map(ziwei=>({
      id:ziwei.rule_id,title:ziwei.title,system:'ziwei',school:ziwei.school,
      source_id:ziwei.source_id,review_status:ziwei.review_status,collection:'ziwei_research',domain:'命局结构',license:ziwei.license,
      source_version:ziwei.source_version,locator:ziwei.source_locator,url:ziwei.source_url,
      index_text:[ziwei.title,ziwei.interpretation].join(' '),
    })),
  ];
}

function populate(db, rows, baseRows = rows) {
  db.exec('BEGIN; '+sql);
  const add = db.prepare('INSERT INTO cards VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  const fields = rows.map(toIndexFields);
  for (const row of fields) add.run(...row);
  const id = catalogDigest(fields);
  db.prepare('INSERT INTO catalog VALUES (?,?)').run(id,catalogDigest(fields.slice(0,baseRows.length)));
  db.exec("INSERT INTO card_terms(card_terms) VALUES ('rebuild'); COMMIT");
  return id;
}

function segmentRows(segments) {
  if (!Array.isArray(segments) || segments.length>5_000) throw indexError();
  const known = new Set();
  return segments.map(entry => {
    if (!entry || ['title','system','school','domain'].some(key=>
      typeof entry[key]!=='string' || !entry[key].trim() || entry[key].length>120) ||
      typeof entry.segment?.original_text!=='string' || entry.segment.original_text.length>1800) throw indexError();
    let input;
    try { input = intake(entry.segment); }
    catch { throw indexError(); }
    if (!input.distributable || known.has(input.segment_id)) throw indexError();
    known.add(input.segment_id);
    const row = {
      id:input.segment_id,title:entry.title,system:entry.system,school:entry.school,domain:entry.domain,
      source_id:input.source_id,review_status:'research_only',collection:'source_segments',license:input.license,
      source_version:input.source_version,locator:input.locator,url:input.source_url,
      document_sha256:input.document_sha256,segment_sha256:input.segment_sha256,ocr_status:input.ocr_status,
      rights_evidence_url:input.rights_evidence_url,redistribution:input.redistribution,
      original_text:input.original_text,normalized_text:input.normalized_text,
      index_text:[entry.title,input.normalized_text].join(' '),
    };
    const {index_text,...publicFields}=row;
    if (Buffer.byteLength(JSON.stringify(publicFields))>12_000) throw indexError();
    return row;
  });
}

export function buildKnowledgeIndex(filename, {segments = []} = {}) {
  if (!isAbsolute(filename)) throw indexError();
  const dir = mkdtempSync(join(dirname(filename),'.corplay-index-'));
  try {
    const staged = join(dir,'index.sqlite');
    const db = new DatabaseSync(staged);
    let id;
    let rows;
    try {
      const base = metadata();
      rows = [...base,...segmentRows(segments)];
      id = populate(db,rows,base);
    }
    finally { db.close(); }
    chmodSync(staged,0o600);
    // Publish only after the build completed. Linking never overwrites an existing index.
    linkSync(staged,filename);
    return {version:id,entries:rows.length,path:filename};
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
}

function openIndex(indexPath) {
  if (!isAbsolute(indexPath)) throw indexError();
  let db;
  try {
    db = new DatabaseSync(indexPath,{readOnly:true});
    baseVersion ??= catalogDigest(metadata().map(toIndexFields));
    const rows = db.prepare('SELECT version,base_version FROM catalog').all();
    if (rows.length !== 1 || rows[0].base_version !== baseVersion ||
        db.prepare('PRAGMA quick_check').get().quick_check !== 'ok' ||
        catalogDigest(storedRows(db,true))!==baseVersion ||
        catalogDigest(storedRows(db,false))!==rows[0].version) {
      throw indexError();
    }
    return {db,indexVersion:rows[0].version};
  } catch {
    db?.close();
    throw indexError();
  }
}

function invalid() {
  return Object.assign(new Error('Invalid knowledge query.'),{code:'E_KNOWLEDGE_QUERY'});
}

export function searchKnowledge(input, {indexPath} = {}) {
  if (!input||typeof input!=='object'||Array.isArray(input)||
      Object.keys(input).some(key=>![...filters,'id','term','limit','offset','index_version'].includes(key))) throw invalid();
  const { term='', limit=10, offset=0, index_version:expectedVersion } = input;
  if ((expectedVersion!==undefined && (typeof expectedVersion!=='string'||!/^[a-f0-9]{64}$/.test(expectedVersion))) ||
      typeof term!=='string'||term.length>120||term.includes('\0')||
      !Number.isInteger(limit)||limit<1||limit>20||!Number.isInteger(offset)||offset<0||offset>100_000) throw invalid();
  const predicates=[];
  const bindings=[];
  for (const key of [...filters,'id']) {
    if (!Object.hasOwn(input,key)) continue;
    if (typeof input[key]!=='string'||!input[key]||input[key].length>120) throw invalid();
    predicates.push(key+'=?');
    bindings.push(input[key]);
  }
  const normalized = normalize(term).trim();
  const fts = [...normalized].length >= 3;
  const phrase = '"' + normalized.replaceAll('"','""') + '"';
  const from = fts
    ? ' FROM cards JOIN (SELECT rowid AS match_id, rank FROM card_terms WHERE card_terms MATCH ?) AS ranked ON cards.rowid=ranked.match_id'
    : ' FROM cards';
  if (fts) bindings.unshift(phrase);
  else if (normalized) {
    predicates.push('instr(index_text,?)>0');
    bindings.push(normalized);
  }
  const where = predicates.length ? ' WHERE '+predicates.join(' AND ') : '';
  const rank = normalized
    ? "CASE WHEN title_norm=? THEN 0 WHEN instr(title_norm,?)>0 THEN 1 ELSE 2 END, CASE review_status WHEN 'approved_card' THEN 0 ELSE 1 END, "
       + (fts ? 'ranked.rank, ' : '')
    : '';
  const orderBindings = normalized ? [normalized,normalized] : [];
  const stored = indexPath ? openIndex(indexPath) : null;
  const db = stored?.db ?? (database ??= new DatabaseSync(':memory:'));
  try {
    if (!indexPath && !memoryReady) {
      version = populate(db,metadata());
      memoryReady = true;
    }
    const current = stored?.indexVersion ?? version;
    if (expectedVersion!==undefined && expectedVersion!==current) throw indexError();
    const total = db.prepare('SELECT COUNT(*) AS n'+from+where).get(...bindings).n;
    const rows = db.prepare('SELECT payload'+from+where+' ORDER BY '+rank+'id,school,cards.rowid LIMIT ? OFFSET ?')
      .all(...bindings,...orderBindings,limit,offset);
    let bytes = 0;
    const items = [];
    for (const row of rows) {
      bytes += Buffer.byteLength(row.payload);
      if (items.length && bytes>12_000) break;
      items.push(JSON.parse(row.payload));
    }
    const next = offset+items.length;
    return {
      api_version:'corplay.knowledge.research.v1',
      index_version:current,
      total,offset,next_offset:next<total ? next : null,
      items,
      scope:items.some(item=>item.collection==='source_segments') ? 'licensed_research_and_metadata' : 'metadata_only',
    };
  } finally {
    if (indexPath) db.close();
  }
}
