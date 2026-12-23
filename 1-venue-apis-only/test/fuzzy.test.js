import test from 'node:test'
import assert from 'node:assert/strict'
import { match } from '../match.js'
import { preview } from '../print.js'

test('fuzzy review excludes exact matches and rejects changed numbers and timing', () => {
  const k = [{title: 'Will Bayern Munich win the 2026-27 DFB Pokal?'}]
  const p = [
    k[0],
    {title: 'Will Bayern Munich win the 2026-27 German DFB Pokal?'},
    {title: 'Will Bayern Munich win the 2026-27 DFB-Pokal?'},
    {title: 'Will Bayern Munich win the 2027-28 DFB Pokal?'},
    {title: 'Will Bayern Munich win before the 2026-27 DFB Pokal?'}
  ]
  assert.deepEqual(match(k,p), [{k:k[0], p:p[0]}])
  const fuzzy = match(k,p,true)
  assert.deepEqual(fuzzy.map(row => row.p), [p[2],p[1]])
  assert.equal(fuzzy[0].score, 1)
  assert.ok(fuzzy[1].score < 1)
})

test('preview prints both titles and IDs for only the first ten candidates', t => {
  const lines = []
  t.mock.method(console, 'log', (...args) => lines.push(args.join(' ')))
  const pairs = Array.from({length: 12}, (_, i) => ({
    k: { id: 'K' + i, title: 'First title' },
    p: { id: 'P' + i, title: 'Second title' },
    score: 0.9
  }))
  preview(pairs)
  assert.equal(lines.filter(line => line.startsWith('K ')).length, 10)
  assert.equal(lines.filter(line => line.startsWith('P ')).length, 10)
  assert.match(lines.at(-3), /Kalshi K9 Polymarket P9/)
  assert.ok(lines.every(line => line.length <= 116))
})
