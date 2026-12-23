import { randomUUID } from 'node:crypto'
import { quote } from './books.js'
import { cents } from './price.js'
import { order } from './print.js'

export function sendTestOrder(client, request) {
  return client.placePaperOrder(request)
}

async function covered(ctx, leg) {
  const market = await ctx.call(1, () => ctx.client[leg.venue].fetchMarket({ marketId: leg.marketId }))
  return market.outcomes.find(o => o.outcomeId === leg.outcomeId)?.coverage != null
}

async function send(ctx, leg, size) {
  const { venue, marketId, outcomeId, side } = leg
  const request = { venue, marketId, outcomeId, side: 'buy', price: cents(leg.price),
    size, tif: 'IOC', idempotencyKey: randomUUID() }
  let reply, noBook = false
  try {
    reply = await ctx.call(0, () => sendTestOrder(ctx.client, request))
  } catch (error) {
    reply = { error: error.message }
    noBook = error.code === 'PAPER_NO_LIVE_BOOK'
    if (noBook) reply.error = 'No live order book for this contract.'
    if (error.code === 'SCOPE_MISSING') reply.error = 'Key may not trade.'
    if (ctx.fatal(error)) ctx.stop = error
  }
  ctx.orders.push({ request, side, reply })
  return { request, side, reply, noBook, ok: !reply.error && reply.status !== 'rejected' }
}

export async function testOrders(ctx, rows) {
  const noBook = new Set()
  for (const row of rows) {
    if (noBook.has(row.yes.outcomeId) || noBook.has(row.no.outcomeId)) continue
    const yes = await covered(ctx, row.yes)
    const no = await covered(ctx, row.no)
    if (!yes || !no) {
      ctx.log('Skipping, no live coverage on both sides for ' + row.yes.marketId + ' / ' + row.no.marketId)
      continue
    }
    const fresh = await quote(ctx, [row.yes, row.no], row.fees)
    if (!fresh) {
      ctx.log('Skipping, fresh asks unavailable.')
      continue
    }
    const size = fresh.pass ? Math.min(25, fresh.size) : 1
    const first = await send(ctx, fresh.yes, size)
    // The test engine fills against a live order book. Without one for the first side, try the next pair.
    if (first.noBook) {
      noBook.add(fresh.yes.outcomeId)
      ctx.log('Skipping, no live order book for ' + row.yes.marketId + ' / ' + row.no.marketId)
      continue
    }
    const second = first.ok ? await send(ctx, fresh.no, size) : null
    // The same holds for the second side: try the next pair, and show only a pair that has both books.
    if (second?.noBook) {
      noBook.add(fresh.no.outcomeId)
      ctx.log('Skipping, no live order book for ' + row.yes.marketId + ' / ' + row.no.marketId)
      continue
    }
    if (!fresh.pass) ctx.log('Order flow test, not an opportunity')
    order(ctx.log, first.request, first.side, first.reply)
    if (!first.ok) ctx.log('First test order refused. Second not sent.')
    else {
      order(ctx.log, second.request, second.side, second.reply)
      if (!second.ok) ctx.log('First test order accepted. Second test order refused.')
    }
    if (ctx.stop) throw ctx.stop
    return
  }
  ctx.log('No pair with coverage and fresh asks on both sides. No test orders sent.')
}
