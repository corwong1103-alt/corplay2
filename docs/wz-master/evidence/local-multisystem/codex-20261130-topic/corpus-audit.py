from collections import Counter, defaultdict
from csv import DictReader
from hashlib import sha256
import json
from pathlib import Path
import sys

root = Path(sys.argv[1])
manifest = list(DictReader((root/'manifest.csv').open(encoding='utf-8-sig')))
registry = list(DictReader((root/'registry-sources.csv').open(encoding='utf-8-sig')))
registry_by_digest = defaultdict(list)
for entry in registry:
    registry_by_digest[entry['sha256']].append(entry['source_id'])
rows = [json.loads(line) for line in (root/'index.jsonl').read_text().splitlines()]
book_rows = defaultdict(list)
by_digest = defaultdict(list)
by_url = defaultdict(list)
short = []
for row in rows:
    text = (root/row['path']).read_text(encoding='utf-8')
    _,header,rest = text.split('---\n',2)
    fields = dict(line.split(': ',1) for line in header.splitlines() if ': ' in line)
    body = rest.split('\n',1)[1].strip()
    for key in ('corpus_id','book_id','book_title','category','subcategory','volume','chapter_title','chars','source_url','sha256'):
        assert fields[key]==str(row[key]), (row['corpus_id'],key)
    assert sha256(body.encode()).hexdigest()==row['sha256'], row['corpus_id']
    assert len(body)==row['chars'], row['corpus_id']
    assert row['source_url'].startswith('https://www.iwzbz.com/artical/pcbook/v2/'), row['corpus_id']
    if len(body)<30:
        short.append({'id':row['corpus_id'],'chars':len(body)})
    by_digest[row['sha256']].append(row['corpus_id'])
    by_url[row['source_url']].append(row['corpus_id'])
    book_rows[row['book_id']].append(row)

books=[]
for entry in manifest:
    edition=book_rows[entry['book_id']]
    assert len(edition)==int(entry['chapters'])
    assert sum(row['chars'] for row in edition)==int(entry['chars'])
    assert len({str(Path(row['path']).parent) for row in edition})==int(entry['volumes'])
    assert sha256(''.join(row['sha256'] for row in edition).encode()).hexdigest()==entry['sha256']
    assert all(row['book_title']==entry['book_title'] and row['category']==entry['category'] for row in edition)
    assert len(registry_by_digest[entry['sha256']])>=1
    books.append({k:entry[k] for k in ('book_id','book_title','category','subcategory','sha256')} | {
        'volumes':int(entry['volumes']),'chapters':int(entry['chapters']),'chars':int(entry['chars']),
        'registry_ids':registry_by_digest[entry['sha256']],
        'cleaned_chapter_integrity':'PASS',
        'base_edition_and_transcription':'SOURCE_PENDING',
        'distribution_rights':'NOT_VERIFIED',
    })

result={
  'schema':'corplay.corpus.integrity-audit.v1','corpus_commit':sys.argv[2],
  'totals':{'books':len(books),'volumes':sum(x['volumes'] for x in books),'chapters':len(rows),
    'chars':sum(x['chars'] for x in books),'categories':dict(sorted(Counter(x['category'] for x in books).items())),
    'distributed_chunks':0 if not(root/'chunks.jsonl').exists() else None},
  'matching_body_sha256_groups':[group for group in by_digest.values() if len(group)>1],
  'shared_source_url_group_sizes':dict(sorted(Counter(len(group) for group in by_url.values() if len(group)>1).items())),
  'short_chapters':short,'books':books,
}
assert len(books)==len(book_rows)==len(registry)
print(json.dumps(result,ensure_ascii=False,indent=2))
