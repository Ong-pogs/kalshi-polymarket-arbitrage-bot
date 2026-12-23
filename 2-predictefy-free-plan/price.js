export function fresh(book, now) {
  const stamp = book?.asOf ?? book?.timestamp ?? book?.datetime
  const time = typeof stamp === 'number' ? stamp : Date.parse(stamp)
  return Number.isFinite(time) && now - time <= 30000
}

export function bestAsk(book, now) {
  if (!fresh(book, now)) return null
  const asks = book.asks.filter(a => Number.isFinite(a.price) && a.price > 0 &&
    a.price <= 1 && Number.isFinite(a.size) && a.size > 0)
  return asks.sort((a, b) => a.price - b.price)[0] ?? null
}

export function rates(multiplier, market) {
  const rate = market?.feesEnabled === false ? 0 : market?.feeSchedule?.rate
  const assumed = !Number.isFinite(rate) || rate < 0
  return { multiplier, rate: assumed ? 0.05 : rate, assumed }
}

// Discard floating point noise at exact rounding boundaries.
function up(value) {
  return Math.ceil(value - 4 * Number.EPSILON * value)
}

export function cents(price) {
  return up(price * 100) / 100
}

export function price(yes, no, fees) {
  if (!yes || !no || !Number.isFinite(fees.multiplier) || fees.multiplier < 0) return null
  const size = Math.floor(Math.min(yes.size, no.size))
  if (size < 1) return null
  const k = yes.venue === 'kalshi' ? yes.price : no.price
  const p = yes.venue === 'polymarket' ? yes.price : no.price
  const complement = Number((1 - k).toFixed(15))
  const trade = 0.07 * size * k * complement * fees.multiplier
  const kalshi = cents(up(trade * 1e6) / 1e6)
  const poly = size * fees.rate * p * (1 - p)
  const fee = (kalshi + poly) / size
  const sum = yes.price + no.price
  const left = Number((1 - sum - fee).toFixed(15))
  return { yes, no, sum, fee, left, size, pass: left > 0, assumed: fees.assumed }
}

export function feeReader(get) {
  const cache = new Map()
  function lookup(url) {
    if (!cache.has(url)) cache.set(url, get(url).catch(() => null))
    return cache.get(url)
  }
  return async ({ k, p }) => {
    const series = encodeURIComponent(k.marketId.split('-')[0])
    const [kalshi, poly] = await Promise.all([
      lookup('https://external-api-read.kalshi.com/trade-api/v2/series/' + series),
      lookup('https://gamma-api.polymarket.com/markets/' + encodeURIComponent(p.marketId))
    ])
    return rates(kalshi?.series?.fee_multiplier, poly)
  }
}
