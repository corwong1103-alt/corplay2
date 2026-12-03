// 出处包装：任何由规则/流派/古籍得出的值都必须带 rule + source + basis
export function prov(value, meta) {
  if (!meta || !meta.rule || !meta.source) {
    throw new Error('E_PROV: 缺少 rule/source → ' + JSON.stringify(meta));
  }
  return { value, rule: meta.rule, source: meta.source, basis: meta.basis || '' };
}
export function plain(x) { return x && typeof x === 'object' && 'value' in x ? x.value : x; }
export function isProv(x) { return !!(x && typeof x === 'object' && 'rule' in x && 'source' in x); }
