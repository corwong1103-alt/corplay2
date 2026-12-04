// One request consumes windowMs units. Time replenishes limit units per ms.
export function createRateLimiter({limit,windowMs,maxEntries=2048,now=()=>performance.now()}) {
  const entries = new Map();
  const capacity = limit*windowMs;
  let nextPrune = 0;
  return principal=>{
    const time = now()*limit;
    if (time>=nextPrune || (!entries.has(principal)&&entries.size>=maxEntries)) {
      for (const [key,until] of entries) if (until<=time) entries.delete(key);
      nextPrune = time+windowMs;
    }
    const previous = entries.get(principal);
    if (previous===undefined && entries.size>=maxEntries) {
      const earliest = Math.min(...entries.values());
      return Math.max(1,Math.ceil((earliest-time)/limit));
    }
    const next = Math.max(previous??time,time)+windowMs;
    if (next-time>capacity) return Math.ceil((next-time-capacity)/limit);
    entries.set(principal,next);
    return 0;
  };
}
