function ask(price, size) {
  const p = Number(price)
  const count = Math.floor(Number(size))
  if (p > 0 && p < 1 && Number.isSafeInteger(count) && count > 0) {
    return { p, count }
  }
}

export function kalshiAsk(bids) {
  const [bid, size] = bids?.at(-1) ?? []
  return ask((1 - Number(bid)).toFixed(8), size)
}

export function polyAsk(book) {
  let lowest
  for (const level of book?.asks ?? []) {
    if (+level.size > 0 && +level.price > 0 && (!lowest || +level.price < +lowest.price)) {
      lowest = level
    }
  }
  return ask(lowest?.price, lowest?.size)
}

export function rateFor(m) {
  const rate = m.feeSchedule?.rate
  if (m.feesEnabled === false) return { rate: 0 }
  if (rate != null && rate !== '' && Number.isFinite(+rate) && +rate >= 0) return { rate: +rate }
  return { rate: 0.05, assumed: true }
}

// Integer arithmetic keeps exact cent boundaries and strict comparisons intact.
const unit = 100000000n
const fixed = x => BigInt(Math.round(x * Number(unit)))
const up = (x, divisor) => (x + divisor - 1n) / divisor

export function check(pair, kAsk, pAsk, multiplier, kYes) {
  if (!kAsk || !pAsk || !Number.isFinite(multiplier) || multiplier < 0) return
  const size = Math.min(kAsk.count, pAsk.count)
  if (size < 1) return
  const c = BigInt(size)
  const k = fixed(kAsk.p)
  const p = fixed(pAsk.p)
  const scale = unit ** 3n
  const trade = 7n * c * k * (unit - k) * fixed(multiplier)
  const micros = up(trade * 10000n, scale)
  const cents = up(micros, 10000n)
  const poly = c * fixed(pair.p.rate) * p * (unit - p)
  const fees = cents * (scale / 100n) + poly
  const total = c * scale
  const left = (unit - k - p) * c * unit ** 2n - fees
  return {
    ...pair, kYes, size, yes: kYes ? kAsk.p : pAsk.p, no: kYes ? pAsk.p : kAsk.p,
    sum: Number(k + p) / Number(unit), fees: Number(fees) / Number(total),
    left: Number(left) / Number(total), passes: left > 0n
  }
}

export function listed({ k, p }) {
  return Math.min(k.yes + p.no, k.no + p.yes)
}
