import { fuzzyPairs } from './fuzzy.js'

function key(market) {
  const title = market.title.normalize('NFC').toLowerCase().trim()
  return title.replace(/\s+/g, ' ').replace(/ *\?$/, '')
}

export function match(kalshi, polymarket, fuzzy = false) {
  if (fuzzy) return fuzzyPairs(kalshi, polymarket, key)
  const byTitle = new Map()
  for (const market of polymarket) {
    const title = key(market)
    if (!byTitle.has(title)) byTitle.set(title, [])
    byTitle.get(title).push(market)
  }

  const pairs = []
  for (const k of kalshi) {
    const matches = byTitle.get(key(k)) ?? []
    for (const p of matches) pairs.push({ k, p })
  }
  return pairs
}
