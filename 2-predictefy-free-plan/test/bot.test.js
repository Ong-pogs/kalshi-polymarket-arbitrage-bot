import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { savedData } from '../saved.js'
import { scan, watch } from '../run.js'
import { match } from '../match.js'
import { bestAsk, cents, price, rates } from '../price.js'
import { printer, results } from '../print.js'

function setup() {
  const lines = []
  const data = savedData()
  const [first, second] = data.pages[0].data
  return { ...data, first, second, lines, write: line => lines.push(line) }
}

function passing(data) {
  const [k, p] = data.second.markets
  const yes = data.books[k.outcomes[0].outcomeId]
  const no = data.books[p.outcomes[1].outcomeId]
  yes.asks = [{ price: 0.4, size: 11 }, { price: 0.021, size: 40.9 }]
  no.asks = [{ price: 0.901, size: 31.9 }]
}

test('saved data 2026-12-23T13:48:56Z, two pages and covered test orders', async t => {
  const data = setup()
  data.directory = await mkdtemp('.test-')
  t.after(() => rm(data.directory, { recursive: true }))
  const result = await scan(data)
  const saved = JSON.parse(await readFile(data.directory + '/last-run.json'))
  assert.deepEqual(saved.counts, { groups: 5, both: 4, same: 2, different: 1, unknown: 1, read: 2 })
  assert.equal(saved.pairs.length, 4)
  assert.equal(saved.reads.length, 10)
  assert.equal(saved.credits, 64)
  assert.equal(result.rows.length, 4)
  assert.ok(result.rows.every(r => !r.pass))
  assert.equal(result.rows[0].size, 20)
  assert.ok(data.lines.some(l => l.includes('No pair passes')))
  assert.ok(data.lines.some(l => l.includes('Order flow test')))
  assert.ok(data.lines.every(l => l.length <= 116))
  assert.deepEqual(saved.orders.map(o => o.request.size), [1, 1])
  assert.deepEqual(saved.orders.map(o => o.reply.filledSize), [0, 0])
  assert.equal(saved.orders[0].request.marketId, 'KXFRENCHPRES-27-RGLU')
})

test('only open identity matches qualify, including reversed bare IDs', () => {
  const { first, second } = setup()
  const [k, p] = first.markets
  first.markets.push(second.markets[1])
  const link = first.rawMatches[0]
  link.marketAId = p.marketId
  link.marketBId = k.marketId
  assert.deepEqual(match(first).map(m => m.same), [true, false])
  link.relation = 'related'
  assert.equal(match(first)[0].same, false)
  link.relation = 'identity'
  link.matchQuality.verdict = 'likely_equivalent'
  assert.equal(match(first)[0].same, false)
  k.status = 'closed'
  assert.deepEqual(match(first), [])
})

test('fresh asks only, including the 30 second boundary', () => {
  const data = setup()
  const book = Object.values(data.books)[0]
  assert.equal(bestAsk(book, data.now() + 30000).price, 0.03)
  assert.equal(bestAsk(book, data.now() + 30001), null)
  assert.equal(bestAsk({ ...book, asks: [] }, data.now()), null)
})

test('fees use whole size, multiplier, cent ceiling and per-market rate', () => {
  const k = { venue: 'kalshi', price: 0.5, size: 4.8 }
  const p = { venue: 'polymarket', price: 0.49, size: 10 }
  const fees = rates(2, { feeSchedule: { rate: 0.02 } })
  assert.equal(price(p, k, fees).fee, (0.14 + 4 * 0.02 * 0.49 * 0.51) / 4)
  assert.equal(price(k, p, rates(1, { feesEnabled: false })).fee, 0.07 / 4)
  assert.deepEqual(rates(1, {}), { multiplier: 1, rate: 0.05, assumed: true })
  assert.equal(cents(0.07), 0.07)
  assert.equal(cents(0.071), 0.08)
  k.size = 1
  p.price = 0.48
  const freePoly = rates(1, { feesEnabled: false })
  assert.equal(price(k, p, freePoly).pass, false)
  p.price = 0.479
  assert.equal(price(k, p, freePoly).pass, true)
  p.size = 0.99
  assert.equal(price(k, p, freePoly), null)
})

test('exact Kalshi cent boundaries across the full cent price range', () => {
  const p = { venue: 'polymarket', price: 0.5, size: 10000 }
  for (let i = 1; i < 100; i++) {
    const k = { venue: 'kalshi', price: i / 100, size: 10000 }
    const result = price(k, p, rates(1, { feesEnabled: false }))
    assert.equal(Math.round(result.fee * 1e6), 7 * i * (100 - i))
  }
})

test('passing pair uses best asks and capped IOC test orders', async () => {
  const data = setup()
  passing(data)
  const { rows, orders } = await scan(data)
  assert.equal(rows[0].size, 31)
  assert.equal(rows[0].pass, true)
  const [a, b] = orders.map(o => o.request)
  assert.deepEqual([a.price, b.price], [0.03, 0.91])
  assert.ok([a, b].every(o => o.size === 25 && o.side === 'buy' && o.tif === 'IOC'))
  assert.notEqual(a.idempotencyKey, b.idempotencyKey)
  assert.equal(data.lines.filter(l => l.includes('French presidential')).length, 1)
})

test('no coverage means no test orders, limit uses stored priority', async () => {
  const data = setup()
  data.maxPairs = 1
  const result = await scan(data)
  assert.equal(result.reads.length, 4)
  assert.equal(result.orders.length, 0)
  assert.equal(result.rows[0].yes.marketId, data.first.markets[0].marketId)
})

test('both passing directions print with unknown rate disclosed', async () => {
  const data = setup()
  passing(data)
  const other = data.second.markets[1].outcomes[0]
  data.books[other.outcomeId].asks = [{ price: 0.005, size: 100 }]
  const get = data.fetchFees
  data.fetchFees = async url => url.includes('/markets/') ? {} : get(url)
  const result = await scan(data)
  assert.equal(result.rows.filter(r => r.pass).length, 2)
  assert.equal(data.lines.filter(l => l.startsWith('* Will')).length, 2)
  assert.ok(data.lines.some(l => l.includes('rate assumed at 0.05')))
})

test('refreshed prices and depth determine test order limits and size', async () => {
  const data = setup()
  passing(data)
  const id = data.second.markets[0].outcomes[0].outcomeId
  const read = data.client.kalshi.fetchOrderBook
  let hits = 0
  data.client.kalshi.fetchOrderBook = args => {
    if (args.outcomeId === id && ++hits === 2) {
      data.books[id].asks = [{ price: 0.031, size: 3.7 }]
    }
    return read(args)
  }
  const result = await scan(data)
  assert.equal(result.orders[0].request.price, 0.04)
  assert.deepEqual(result.orders.map(o => o.request.size), [3, 3])
})

test('second refusal is clear and first refusal stops the second request', async () => {
  for (const index of [0, 1]) {
    const data = setup()
    passing(data)
    const original = data.client.placePaperOrder
    let sent = 0
    data.client.placePaperOrder = req => {
      if (sent++ === index) throw { status: 422, code: 'ORDER_REJECTED', message: 'Price outside the allowed range' }
      return original(req)
    }
    await scan(data)
    assert.equal(sent, index + 1)
    assert.ok(data.lines.some(l => l.includes(index ? 'Second test order refused' : 'Second not sent')))
    assert.ok(data.lines.every(l => !/paper/i.test(l)))
  }
})

test('a first leg without a live order book moves on to the next pair', async () => {
  const data = setup()
  passing(data)
  const original = data.client.placePaperOrder
  const sent = []
  data.client.placePaperOrder = req => {
    sent.push(req.outcomeId)
    if (sent.length === 1) throw { status: 409, code: 'PAPER_NO_LIVE_BOOK', message: 'paper orders need a live book' }
    return original(req)
  }
  const { orders } = await scan(data)
  assert.equal(sent.length, 3)
  assert.ok(!sent.slice(1).includes(sent[0]))
  assert.equal(data.lines.filter(l => l.includes('Skipping, no live order book')).length, 1)
  assert.ok(data.lines.every(l => !l.includes('Second not sent') && !/paper/i.test(l)))
  assert.deepEqual(orders.map(o => Boolean(o.reply.error)), [true, false, false])
  const label = data.lines.findIndex(l => l.includes('Order flow test'))
  assert.ok(label > data.lines.findIndex(l => l.includes('Skipping, no live order book')))
  assert.ok(data.lines[label + 1].startsWith('Test order, TEST balance'))
})

test('a second leg without a live order book moves on to the next pair', async () => {
  const data = setup()
  passing(data)
  const original = data.client.placePaperOrder
  const sent = []
  data.client.placePaperOrder = req => {
    sent.push(req.outcomeId)
    if (sent.length === 2) throw { status: 409, code: 'PAPER_NO_LIVE_BOOK', message: 'paper orders need a live book' }
    return original(req)
  }
  const { orders } = await scan(data)
  assert.equal(sent.length, 4)
  assert.ok(!sent.slice(2).includes(sent[1]))
  assert.equal(data.lines.filter(l => l.includes('Skipping, no live order book')).length, 1)
  assert.ok(data.lines.every(l => !/refused/i.test(l) && !/paper/i.test(l)))
  assert.deepEqual(orders.map(o => Boolean(o.reply.error)), [false, true, false, false])
  assert.equal(data.lines.filter(l => l.startsWith('Test order, TEST balance')).length, 2)
})

test('watch refreshes after ten minutes, caches fees, never orders', async () => {
  const data = setup()
  const initial = data.now()
  let minutes = 0, pages = 0, reads = 0, fees = 0
  data.now = () => initial + minutes * 60000
  data.wait = async delay => {
    assert.equal(delay, 60000)
    minutes++
    passing(data)
    for (const book of Object.values(data.books)) book.asOf = new Date(data.now()).toISOString()
  }
  const router = data.client.router.fetchMatchedMarketClusters
  data.client.router.fetchMatchedMarketClusters = args => { pages++; return router(args) }
  const read = data.client.kalshi.fetchOrderBook
  data.client.kalshi.fetchOrderBook = args => { reads++; return read(args) }
  const get = data.fetchFees
  data.fetchFees = url => { fees++; return get(url) }
  data.client.placePaperOrder = () => assert.fail()
  await watch({ ...data, passes: 11 })
  assert.deepEqual([pages, reads, fees], [4, 44, 3])
  assert.equal(data.lines.length, 11)
  assert.ok(data.lines[1].startsWith(new Date(initial + 60000).toISOString()))
})

test('retries with increasing delays, stops on access and credit errors', async () => {
  const data = setup()
  const delays = []
  data.wait = async ms => delays.push(ms)
  data.client.router.fetchMatchedMarketClusters = async () => { throw { status: 429 } }
  await assert.rejects(scan(data), { status: 429 })
  assert.deepEqual(delays, [500, 1000, 2000])
  for (const status of [401, 402, 403]) {
    data.client.router.fetchMatchedMarketClusters = async () => { throw { status, retryable: true } }
    await assert.rejects(scan(data), { status })
  }
  assert.equal(delays.length, 3)
})

test('ten closest in reverse cost order and bounded output', async () => {
  const data = setup()
  const { rows } = await scan(data)
  const lines = []
  results(printer(line => lines.push(line)), Array.from({ length: 12 }, (_, i) =>
    ({ ...rows[0], title: 'Title ' + i + ' ' + 'x'.repeat(200) })))
  const titles = lines.filter(l => l.startsWith('Title'))
  assert.equal(titles.length, 10)
  assert.ok(titles[0].startsWith('Title 9 '))
  assert.ok(titles[9].startsWith('Title 0 '))
  assert.ok(lines.every(l => l.length <= 116))
})

test('a page too large for verdicts is read again in halves', async () => {
  const data = setup()
  const all = data.pages.flatMap(page => page.data)
  const requests = []
  data.client.router.fetchMatchedMarketClusters = async ({ offset, limit }) => {
    requests.push(limit)
    const slice = all.slice(offset, offset + limit)
    const page = { offset, limit, total: all.length, hasMore: offset + limit < all.length }
    if (limit <= 2) return Object.assign(slice, { page, meta: {} })
    const blank = slice.map(group => ({ ...group, rawMatches: group.rawMatches?.map(m =>
      ({ ...m, matchQuality: { verdict: 'unavailable' } })) }))
    return Object.assign(blank, { page, meta: { matchQualityTruncated: true } })
  }
  const { counts } = await scan(data)
  assert.deepEqual({ ...counts, read: undefined },
    { groups: 5, both: 4, same: 2, different: 1, unknown: 1, read: undefined })
  assert.ok(requests[0] <= 200)
  assert.ok(requests.includes(2))
})

function withoutVerdicts(slice) {
  return slice.map(group => ({ ...group, rawMatches: group.rawMatches?.map(m =>
    ({ ...m, matchQuality: { verdict: 'unavailable' } })) }))
}

test('a page that comes back without any verdict is read again', async () => {
  const data = setup()
  const all = data.pages.flatMap(page => page.data)
  const waits = []
  let requests = 0
  data.wait = async ms => { waits.push(ms) }
  data.client.router.fetchMatchedMarketClusters = async ({ offset, limit }) => {
    requests++
    const slice = all.slice(offset, offset + limit)
    const page = { offset, limit, total: all.length, hasMore: offset + limit < all.length }
    return Object.assign(requests < 3 ? withoutVerdicts(slice) : slice, { page, meta: {} })
  }
  const { counts } = await scan(data)
  assert.deepEqual({ ...counts, read: undefined },
    { groups: 5, both: 4, same: 2, different: 1, unknown: 1, read: undefined })
  assert.equal(requests, 3)
  assert.equal(waits.length, 2)
})

test('a page that never gets verdicts is given up and counted once', async () => {
  const data = setup()
  const all = data.pages.flatMap(page => page.data)
  let requests = 0
  data.wait = async () => {}
  data.client.router.fetchMatchedMarketClusters = async ({ offset, limit }) => {
    requests++
    const slice = all.slice(offset, offset + limit)
    const page = { offset, limit, total: all.length, hasMore: offset + limit < all.length }
    return Object.assign(withoutVerdicts(slice), { page, meta: {} })
  }
  const { counts } = await scan(data)
  assert.deepEqual({ ...counts, read: undefined },
    { groups: 5, both: 4, same: 0, different: 0, unknown: 4, read: undefined })
  assert.ok(requests > 1 && requests <= 6)
})

test('a second read with other groups does not replace the first', async () => {
  const data = setup()
  const all = data.pages.flatMap(page => page.data)
  let requests = 0
  data.wait = async () => {}
  data.client.router.fetchMatchedMarketClusters = async ({ offset, limit }) => {
    requests++
    const slice = requests === 1 ? withoutVerdicts(all.slice(offset, offset + limit)) : all.slice(1, 4)
    return Object.assign(slice, { page: { offset, limit, total: all.length, hasMore: false }, meta: {} })
  }
  const { counts } = await scan(data)
  assert.ok(requests > 1)
  assert.equal(counts.groups, 5)
  assert.equal(counts.same, 0)
})
