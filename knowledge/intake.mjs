import { createHash } from 'node:crypto';

const required = ['source_id','source_version','locator','source_url','document_sha256','original_text','ocr_status','license','redistribution'];
const ocrStates = ['uncollated','transcribed','collated'];
const distribution = ['metadata_only','local_research','redistributable'];

function sourceLink(value) {
  try {
    const url=new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password;
  } catch {
    return false;
  }
}

export function intake(input) {
  if (!input||typeof input!=='object'||Array.isArray(input)||
      Object.keys(input).some(key=>![...required,'rights_evidence_url'].includes(key))||
      required.some(key=>typeof input[key]!=='string'||!input[key].trim())||
      !sourceLink(input.source_url)||!/^\p{ASCII_Hex_Digit}{64}$/u.test(input.document_sha256)||
      !ocrStates.includes(input.ocr_status)||!distribution.includes(input.redistribution)) {
    throw new Error('Invalid corpus segment metadata.');
  }
  const { source_id, source_version, locator, original_text } = input;
  const distributable = input.redistribution==='redistributable';
  if ((distributable && input.license==='UNKNOWN') ||
      ((distributable||input.rights_evidence_url!==undefined)&&!sourceLink(input.rights_evidence_url))) {
    throw new Error('Source rights evidence required.');
  }
  const hash = value => createHash('sha256').update(value).digest('hex');
  const normalized = original_text.normalize('NFKC').replace(/\r\n?/g,'\n')
    .split('\n').map(line=>line.replace(/[^\S\n]+/g,' ').trim()).join('\n').trim();
  return {
    ...input,
    segment_id:hash(JSON.stringify([source_id,source_version,locator])),
    segment_sha256:hash(original_text),
    normalized_text:normalized,
    distributable,
  };
}
