import { bestAsk, fresh, price } from './price.js'

function leg(market, side) {
  const outcome = market.outcomes.find(o => o.side === side)
  return {
    venue: market.sourceExchange, marketId: market.marketId, side,
    outcomeId: outcome?.outcomeId, stored: outcome?.price ?? Infinity
  }
}

function directions({ k, p }) {
  return [[leg(k, 'yes'), leg(p, 'no')], [leg(p, 'yes'), leg(k, 'no')]]
}

function priority(pair) {
  return Math.min(...directions(pair).map(([a, b]) => a.stored + b.stored))
}

async function read(ctx, leg) {
  const { venue, marketId, outcomeId, side } = leg
  if (!outcomeId) return null
  const book = await ctx.call(5, () => ctx.client[venue].fetchOrderBook({ outcomeId, limit: 10 }))
  const ask = bestAsk(book, ctx.now())
  const asOf = book?.asOf ?? book?.timestamp ?? book?.datetime
  ctx.reads.push({ venue, marketId, outcomeId, side, asOf, ask })
  return ask && { venue, marketId, outcomeId, side, asOf, price: ask.price, size: ask.size }
}

export async function quote(ctx, legs, fees) {
  const yes = await read(ctx, legs[0])
  const no = await read(ctx, legs[1])
  if (!fresh(yes, ctx.now())) return null
  return price(yes, no, fees)
}

export async function evaluate(ctx, pairs) {
  const work = pairs.filter(pair => pair.same).sort((a, b) => priority(a) - priority(b))
  const rows = []
  for (const pair of work.slice(0, ctx.maxPairs)) {
    const fees = await ctx.fees(pair)
    if (fees.multiplier == null) ctx.missingFees = true
    ctx.readCount++
    for (const legs of directions(pair)) {
      const result = await quote(ctx, legs, fees)
      if (result) rows.push({ ...result, title: pair.title, fees, clusterId: pair.clusterId })
    }
  }
  return rows.sort((a, b) => b.left - a.left)
}
