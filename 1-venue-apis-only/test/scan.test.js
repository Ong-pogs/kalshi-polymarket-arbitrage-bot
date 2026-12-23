import test from 'node:test'
import assert from 'node:assert/strict'
import { match } from '../match.js'
import { report } from '../print.js'
import { lists, prices, pages, slim } from '../venues.js'
import { kalshiAsk, polyAsk, check, rateFor } from '../price.js'

test('saved pages, open markets and missing books', async () => {
  const data = await lists('--demo')
  assert.equal(data.k.markets.length, 15)
  assert.equal(data.p.markets.length, 10)
  assert.equal((await pages(false,true,1)).limited, true)
  const pairs = match(data.k.markets, data.p.markets)
  assert.equal(pairs.length, 6)
  const { rows, missing } = await prices(pairs,data)
  assert.equal(missing, 2)
  assert.equal(rows.length, 7)
  const hits = rows.filter(r => r.passes)
  assert.equal(hits.length, 1)
  const [hit] = hits
  assert.equal(hit.k.id, 'KXFRENCHPRES-27-SLEC')
  assert.equal(hit.p.id, '679054')
  assert.equal(hit.kYes, false)
  assert.equal(hit.size, 68882)
  assert.equal(hit.yes, 0.001)
  assert.equal(hit.no, 0.998)
})

test('duplicates and distinct thresholds', () => {
  const k = [{title:'Over 1.5?'}]
  const p = [{title:'over  1.5'}, ...k, {title:'Over 15?'}]
  assert.equal(match(k,p).length, 2)
})

test('outcome order and fee sources', () => {
  const m = {active:true,closed:false,enableOrderBook:true,outcomes:'["No","Yes"]',positionIds:'["a","b"]'}
  assert.equal(slim(m,false).yesToken,'b')
  assert.deepEqual(rateFor(m), {rate:0.05,assumed:true})
  assert.equal(rateFor({feesEnabled:false}).rate,0)
  assert.equal(rateFor({feeSchedule:{rate:0.01}}).rate,0.01)
})

test('best levels and size', () => {
  const k = kalshiAsk([['0.2','20'],['0.5','4.8']])
  const p = polyAsk({asks:[{price:'0.6',size:10},{price:'0.4',size:2.9},{price:'0.5',size:5}]})
  const row = check({p:{rate:0.05}},k,p,2,false)
  assert.equal(row.yes,0.4)
  assert.equal(row.no,0.5)
  assert.equal(row.size,2)
  assert.equal(row.fees,0.047)
  assert.ok(row.passes)
  assert.equal(polyAsk({asks:[{price:0.1,size:0.2},{price:0.2,size:3}]}),undefined)
})

test('round up once for the order and reject equality', () => {
  const row = check({p:{rate:0}}, {p:0.5,count:1}, {p:0.48,count:2},1,true)
  assert.equal(row.fees,0.02)
  assert.equal(row.passes,false)
})

test('ten distinct closest pairs, cheapest last, on a narrow screen', async t => {
  const data = await lists('--demo')
  const pairs = match(data.k.markets, data.p.markets)
  const { rows } = await prices(pairs, data)
  const sample = rows.find(row => !row.passes)
  const cases = Array.from({ length: 12 }, (_, i) => ({
    ...sample, left: -i / 100, k: { id: 'K'.repeat(60) + i, title: 'Market ' + i }
  }))
  cases.push({ ...cases[0], left: -0.01, kYes: !sample.kYes })
  const lines = []
  t.mock.method(console, 'log', (...args) => lines.push(args.join(' ')))
  report({ rows: cases, missing: 0 }, data.books.readAt)
  assert.ok(lines.includes('No checked pair passed.'))
  assert.ok(lines.every(line => line.length <= 116))
  const titles = lines.filter(line => line.startsWith('Market '))
  assert.equal(titles.length, 10)
  assert.equal(titles[0], 'Market 9')
  assert.equal(titles.at(-1), 'Market 0')
})
