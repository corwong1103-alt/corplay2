import {readFileSync} from 'node:fs';

const entries = JSON.parse(readFileSync(new URL('./volume-one.json',import.meta.url),'utf8'));
const version = 'Wikisource oldid 13706661';
const url = 'https://zh.wikisource.org/w/index.php?oldid=13706661';
const branches = [...'子丑寅卯辰巳午未申酉戌亥'];
const school = '紫微斗數全書卷一格表';

function sourceFor(entry) {
  return {
    source_id:'ZW-QS-WIKISOURCE-13706661',
    version,title:'紫微斗數全書',
    locator:'卷一・'+entry.table+'・第'+entry.index+'条',
    line:entry.table_line,
    url:url+'#'+entry.table,
    license_status:'bibliographic_reference_only',
    document_sha256:'619818cc77128ed58e44e4a73d638cdaea59be6b5aa1b0a6ab7fc8192f50520e',
  };
}

export function volumeOneCatalog() {
  return entries.map(({rule_id,table,index,title,status,runtime,reason,annotation_quote,annotation_locator,table_line,table_quote}) => {
    const source = sourceFor({table,index,table_line});
    return {rule_id,table,title,school,runtime,review_status:status,reason,
      ...(annotation_quote ? {annotation_quote,annotation_locator} : {}),
      source_id:source.source_id,source_version:version,source_locator:source.locator,table_line,table_quote,
      source_url:source.url,license:source.license_status};
  });
}

export function volumeOneChecks(chart) {
  const palaces = new Map(chart.palaces.map((palace,index)=>[palace.earthlyBranch,{palace,index}]));
  const names = palace => palace?.majorStars?.map(star=>star.name) ?? [];
  const label = palace => palace.earthlyBranch===chart.earthlyBranchOfSoulPalace ? '命宫' : palace.name;
  return entries.flatMap(entry => {
    if (!entry.runtime) return [];
    const {criterion} = entry;
    const matches = [];
    for (const {palace,index} of palaces.values()) {
      const major = names(palace);
      if (!criterion.palaces.includes(label(palace)) ||
          (criterion.branch && palace.earthlyBranch!==criterion.branch) ||
          (criterion.star && !major.includes(criterion.star)) || (criterion.sole_major && major.length!==1)) continue;
      if (criterion.stars_all && !criterion.stars_all.every(name=>major.includes(name))) continue;
      if (criterion.minor_all && !criterion.minor_all.every(name=>palace.minorStars?.some(star=>star.name===name))) continue;
      const paths = ['/chart/palaces/'+index];
      const checks = [{id:'palace_and_star',result:'pass',paths:[...paths]}];
      if (criterion.minor_all) checks.push({id:'required_minor_stars',result:'pass',paths:[...paths]});
      if (criterion.neighbors) {
        const position = branches.indexOf(palace.earthlyBranch);
        if (position<0) continue;
        const adjacent = [11,1].map(offset=>palaces.get(branches[(position+offset)%12]));
        const [first,second] = criterion.neighbors;
        const [left,right] = adjacent.map(item=>names(item?.palace));
        if (!(left.includes(first)&&right.includes(second) || left.includes(second)&&right.includes(first))) continue;
        checks.push({id:'opposite_neighbors',result:'pass',paths:adjacent.map(item=>'/chart/palaces/'+item.index)});
      }
      if (entry.reason) checks.push({id:'edition_scope',result:'unknown',reason:entry.reason});
      matches.push({palace:label(palace),branch:palace.earthlyBranch,checks});
    }
    if (!matches.length) return [];
    return [{
      rule_id:entry.rule_id,system:'ziwei',school,pattern:entry.title,review_status:'candidate',
      applicability:'pass',status:'conditional_guidance',matches,source:sourceFor(entry),
      limitations:['仅核对固定电子版的盘面结构条件；影印本、其他版本与专业解释仍待核。'],
    }];
  });
}
