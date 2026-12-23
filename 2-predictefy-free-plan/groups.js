import { match } from './match.js'

const LIMIT = 100
const ROUNDS = 4

// A page with more than 1,000 pairs gets verdicts for its first 1,000 only, so it is read again in two halves.
async function read(ctx, offset, limit) {
  const page = await ctx.call(5, () => ctx.client.router.fetchMatchedMarketClusters({
    venues: 'kalshi', minVenues: 2, includeRawMatches: true,
    sort: 'similarity', limit, offset
  }))
  const hasMore = page.page?.hasMore
  if (!page.meta?.matchQualityTruncated || limit < 2) return { list: [...page], hasMore }
  const half = Math.ceil(limit / 2)
  const first = await read(ctx, offset, half)
  if (!first.hasMore) return first
  const second = await read(ctx, offset + half, limit - half)
  return { list: [...first.list, ...second.list], hasMore: second.hasMore }
}

// True when a page has pairs and not one of them came back with a verdict.
function blank(list) {
  const pairs = list.flatMap(group => group.rawMatches ?? [])
  return pairs.length > 0 && pairs.every(m => (m.matchQuality?.verdict ?? 'unavailable') === 'unavailable')
}

function sameGroups(a, b) {
  return a.length === b.length && a.every((group, i) => group.clusterId === b[i].clusterId)
}

export async function groups(ctx) {
  const pages = []
  let limited = false
  for (let offset = 0; offset <= 10000; offset += LIMIT) {
    const page = await read(ctx, offset, LIMIT)
    pages.push({ offset, list: page.list })
    if (!page.hasMore) break
    if (offset === 10000) limited = true
  }
  // Now and then a whole page comes back without verdicts. Those pages are read again, four rounds at most.
  for (let round = 0; round < ROUNDS; round++) {
    const missing = pages.filter(page => blank(page.list))
    if (!missing.length) break
    await ctx.wait(5000)
    for (const page of missing) {
      const again = await read(ctx, page.offset, LIMIT)
      if (sameGroups(again.list, page.list)) page.list = again.list
    }
  }
  const counts = { groups: 0, both: 0, same: 0, different: 0, unknown: 0 }
  const pairs = []
  for (const group of pages.flatMap(page => page.list)) {
    counts.groups++
    const matches = match(group)
    if (!matches.length) continue
    counts.both++
    if (matches.some(m => m.same)) counts.same++
    else if (matches.some(m => m.verdict === 'judged_not_equivalent')) counts.different++
    else counts.unknown++
    for (const m of matches) {
      pairs.push({ ...m, clusterId: group.clusterId, title: group.canonicalTitle })
    }
  }
  return { counts, pairs, limited }
}
