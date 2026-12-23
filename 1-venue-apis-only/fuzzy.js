function describe(market, key) {
  const title = key(market)
  const text = title.normalize('NFD').replace(/\p{M}/gu, '').replace(/(\d),(?=\d{3}\b)/g, '$1')
  const tokens = text.match(/\d+(?:\.\d+)?|[\p{L}]+/gu) ?? []
  const words = new Set(tokens.filter(w => !['a', 'an', 'the', 'will'].includes(w)))
  const numbers = tokens.filter(w => /^\d/.test(w)).join(' ')
  const limits = tokens.filter(w => /^(not|never|no|before|after|above|below|over|under|by)$/.test(w)).join(' ')
  return { market, title, words, numbers, limits }
}

export function fuzzyPairs(kalshi, polymarket, key) {
  const index = new Map()
  for (const market of polymarket) {
    const p = describe(market, key)
    for (const word of p.words) {
      if (!index.has(word)) index.set(word, [])
      index.get(word).push(p)
    }
  }

  const pairs = []
  for (const market of kalshi) {
    const k = describe(market, key)
    const candidates = new Set()
    for (const word of k.words) {
      const bucket = index.get(word)
      if (!bucket || bucket.length > 200 || /^\d/.test(word)) continue
      for (const p of bucket) candidates.add(p)
    }
    for (const p of candidates) {
      if (k.title === p.title || k.numbers !== p.numbers || k.limits !== p.limits) continue
      let shared = 0
      for (const word of k.words) if (p.words.has(word)) shared++
      const score = 2 * shared / (k.words.size + p.words.size)
      if (shared >= 3 && score >= 0.8) pairs.push({ k: market, p: p.market, score })
    }
  }
  return pairs.sort((a,b) => b.score - a.score)
}
