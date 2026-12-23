function linkFor(matches, k, p) {
  const kalshi = [String(k.marketId), 'kalshi:' + k.marketId]
  const poly = [String(p.marketId), 'polymarket:' + p.marketId]
  return matches?.find(({ marketAId: a, marketBId: b }) =>
    (kalshi.includes(a) && poly.includes(b)) || (kalshi.includes(b) && poly.includes(a)))
}

export function match(group) {
  const open = group.markets.filter(m => m.status === 'open')
  const kalshi = open.filter(m => m.sourceExchange === 'kalshi')
  const polymarket = open.filter(m => m.sourceExchange === 'polymarket')
  const pairs = []
  for (const k of kalshi) {
    for (const p of polymarket) {
      const link = linkFor(group.rawMatches, k, p)
      const verdict = link?.matchQuality?.verdict ?? 'not_judged'
      const same = link?.relation === 'identity' && verdict === 'judged_equivalent'
      pairs.push({ k, p, verdict, same, relation: link?.relation })
    }
  }
  return pairs
}
