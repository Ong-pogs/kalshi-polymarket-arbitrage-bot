import { setTimeout as sleep } from 'node:timers/promises'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { groups } from './groups.js'
import { evaluate } from './books.js'
import { testOrders } from './orders.js'
import { feeReader } from './price.js'
import * as print from './print.js'

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw Error('Fee lookup failed')
  return response.json()
}

function context({ client, now = Date.now, wait = sleep, write = console.log, clean = String,
  maxPairs = 25, fetchFees = get, saved }) {
  const ctx = {
    client, now, wait, maxPairs, saved, clean, log: print.printer(write, clean),
    fees: feeReader(fetchFees), time: () => new Date(now()).toISOString(),
    orders: [], reads: [], readCount: 0, credits: 0,
    fatal: e => [401, 402, 403].includes(e.status)
  }
  ctx.call = async (cost, operation) => {
    for (let attempt = 0; ; attempt++) {
      ctx.credits += cost
      try {
        return await operation()
      } catch (e) {
        if (ctx.fatal(e) || attempt === 3 || !(e.status === 429 || e.retryable)) throw e
        await wait(500 * 2 ** attempt)
      }
    }
  }
  return ctx
}

export async function scan(options) {
  const ctx = context(options)
  const { log, orders, reads, saved } = ctx
  const time = ctx.time()
  const { counts, pairs, limited } = await groups(ctx)
  print.counts(log, counts)
  log((saved ? 'Saved data ' : 'Scan ') + time)
  if (limited) log('Stopped at group offset 10000.')
  const rows = await evaluate(ctx, pairs)
  counts.read = ctx.readCount
  log('Pairs read ' + counts.read)
  if (ctx.missingFees) log('Excluded quotes with unavailable Kalshi fees.')
  print.results(log, rows)
  try {
    await testOrders(ctx, rows)
  } finally {
    log('Predictefy credits used ' + ctx.credits)
    const result = { time, saved, counts, limited, pairs, reads, rows, orders, credits: ctx.credits }
    if (options.directory) {
      await mkdir(options.directory, { recursive: true })
      const file = join(options.directory, 'last-run.json')
      await writeFile(file, JSON.stringify(result, (_, v) => typeof v === 'string' ? ctx.clean(v) : v, 2))
    }
  }
  return { counts, pairs, rows, orders, reads, credits: ctx.credits }
}

export async function watch(options) {
  const ctx = context(options)
  ctx.log('Watch started ' + (ctx.saved ? 'on saved data ' : '') + ctx.time())
  let refresh = -Infinity
  let pairs
  for (let i = 0; i < (options.passes ?? Infinity); i++) {
    const start = ctx.now()
    if (start >= refresh) {
      pairs = (await groups(ctx)).pairs
      refresh = start + 600000
    }
    ctx.reads.length = 0
    const rows = await evaluate(ctx, pairs)
    for (const row of rows) {
      if (row.pass) print.alert(ctx.log, ctx.time(), row)
    }
    if (i + 1 === options.passes) break
    await ctx.wait(Math.max(0, start + 60000 - ctx.now()))
  }
}
