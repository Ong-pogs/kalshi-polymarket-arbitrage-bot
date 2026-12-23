import { readFile, mkdir, writeFile, rename } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { rateFor, listed, kalshiAsk, polyAsk, check } from './price.js'

const base = 'https://external-api-read.kalshi.com/trade-api/v2'
const events = 'https://gamma-api.polymarket.com/events/keyset?closed=false&limit=100'
const book = 'https://clob.polymarket.com/book?token_id='
const cache = '.runtime/markets.json'
const read = async path => JSON.parse(await readFile(path, 'utf8'))
const fixture = name => read('test/fixtures/' + name + '.json')
const stop = new AbortController()

async function get(venue, url, optional = false) {
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(60000)])
  try {
    const response = await fetch(url, { signal, redirect: 'error' })
    if (optional && response.status === 404) return
    if (!response.ok) throw new Error(venue + ' HTTP ' + response.status)
    return await response.json()
  } catch (error) {
    if (stop.signal.aborted) throw stop.signal.reason
    const failure = error.message.startsWith(venue) ? error : new Error(venue + ' read failed. ' + (error.cause?.code ?? error.name))
    stop.abort(failure)
    throw failure
  }
}

function array(value) {
  try {
    const a = typeof value === 'string' ? JSON.parse(value) : value
    if (Array.isArray(a)) return a
  } catch {}
  return []
}

const quote = x => +x > 0 && +x < 1 ? +x : 1

export function slim(m, kalshi) {
  if (kalshi) {
    if (m.status !== 'active') return
    return { id: m.ticker, title: m.title, yes: quote(m.yes_ask_dollars), no: quote(m.no_ask_dollars) }
  }
  if (m.active !== true || m.closed !== false || m.enableOrderBook !== true) return
  const outcomes = array(m.outcomes)
  const tokens = array(m.clobTokenIds ?? m.positionIds)
  if (outcomes.length !== 2 || !outcomes.includes('Yes') || !outcomes.includes('No')) return
  return {
    id: m.id, title: m.question, yes: quote(m.bestAsk), no: quote(1 - m.bestBid),
    yesToken: tokens[outcomes.indexOf('Yes')], noToken: tokens[outcomes.indexOf('No')],
    ...rateFor(m)
  }
}

export async function pages(kalshi, demo, limit = 300) {
  const venue = kalshi ? 'Kalshi' : 'Polymarket'
  const name = kalshi ? 'kalshi-markets' : 'polymarket-events'
  const url = kalshi ? base + '/markets?status=open&limit=1000&mve_filter=exclude' : events
  const markets = new Map()
  let cursor
  for (let i = 1; i <= limit; i++) {
    const suffix = cursor ? (kalshi ? '&cursor=' : '&after_cursor=') + encodeURIComponent(cursor) : ''
    const page = demo ? await fixture(name + '-page-' + i) : await get(venue, url + suffix)
    const items = kalshi ? page.markets : page.events.flatMap(e => e.markets ?? [])
    for (const item of items) {
      const m = slim(item, kalshi)
      if (m?.id && m.title?.trim()) markets.set(m.id, m)
    }
    if (i % 20 === 0) console.error(venue, i, 'pages read')
    cursor = kalshi ? page.cursor : page.next_cursor
    if (!cursor || i === limit) break
    if (!demo) await wait(1000, undefined, { signal: stop.signal }).catch(() => { throw stop.signal.reason })
  }
  return { markets: [...markets.values()], limited: Boolean(cursor), readAt: new Date().toISOString() }
}

export async function lists(mode) {
  if (mode === '--saved') return read(cache)
  const demo = mode === '--demo'
  const [k, p] = await Promise.all([pages(true, demo), pages(false, demo)])
  if (demo) {
    const books = await fixture('order-books')
    k.readAt = p.readAt = books.readAt
    return { k, p, books, series: await fixture('kalshi-series') }
  }
  await mkdir('.runtime', { recursive: true })
  await writeFile(cache + '.tmp', JSON.stringify({ k, p }))
  await rename(cache + '.tmp', cache)
  return { k, p }
}

export async function prices(pairs, { books, series }) {
  const rows = []
  const multipliers = new Map()
  let missing = 0
  async function request(venue, url) {
    await wait(250)
    return get(venue, url, true)
  }
  for (const pair of pairs.sort((a,b) => listed(a) - listed(b)).slice(0, 60)) {
    const { k, p } = pair
    const key = k.id.split('-')[0]
    const before = rows.length
    const data = books ? books.kalshi[k.id] :
      await request('Kalshi', base + '/markets/' + encodeURIComponent(k.id) + '/orderbook?depth=10')
    const bids = data?.orderbook_fp
    if (bids) {
      if (!multipliers.has(key)) {
        const info = books ? series[key] : await request('Kalshi', base + '/series/' + encodeURIComponent(key))
        multipliers.set(key, info?.series?.fee_multiplier)
      }
      for (const kYes of [true, false]) {
        const ka = kalshiAsk(kYes ? bids.no_dollars : bids.yes_dollars)
        const token = kYes ? p.noToken : p.yesToken
        if (!ka || !token) continue
        const pb = books ? books.polymarket[token] : await request('Polymarket', book + encodeURIComponent(token))
        const row = check(pair, ka, polyAsk(pb), multipliers.get(key), kYes)
        if (row) rows.push(row)
      }
    }
    if (rows.length === before) missing++
  }
  return { rows, missing }
}
