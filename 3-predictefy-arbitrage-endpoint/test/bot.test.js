import { test } from 'node:test';
import assert from 'node:assert/strict';
import { savedClient, watch } from '../bot.js';
import { scan } from '../arbitrage.js';
import { report } from '../print.js';
import saved from './fixtures/arbitrage-response.json' with { type: 'json' };

const fake = fetchArbitrage => ({ router: { fetchArbitrage } });
const empty = source => Object.assign([], { meta: { source } });

test('one request returns all fixture rows and preserves SDK metadata', async t => {
  const client = await savedClient();
  const fetch = t.mock.method(client.router, 'fetchArbitrage');
  const result = await scan(client);
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments), [[{
    contracts: 100, venues: 'kalshi,polymarket', minEdge: 0, limit: 100,
  }]]);
  assert.deepEqual(result.rows, saved.rows);
  assert.deepEqual(result.page, saved.page);
  const output = report(result);
  assert.ok(output.includes(saved.meta.asOf));
  assert.match(output, /Call time \(ms\) \d+ .*Credits used 15/);
  assert.match(output, /No executable rows returned/);
  assert.match(output, /Kalshi and Polymarket \(1 pair\).*kalshi \$0\.0999 +polymarket \$0\.87.*Other venues \(9 pairs\)/s);
  assert.equal(output.match(/YES venue \/ price/g).length, 2);
  assert.equal(output.match(/resolution_equivalence_unverified/g).length, saved.rows.length);
  assert.match(output, /kalshi \$0\.0999 +polymarket \$0\.87 +\$98\.93 +\$100\.00 +\$1\.07/);
  assert.ok(output.split('\n').every(line => line.length <= 120));
});

test('venue pairing takes priority over status in either direction', async () => {
  const pair = (question, yes, no, executable) => ({
    question, executable, legs: { buyYes: { venue: yes }, buyNo: { venue: no } },
  });
  const rows = [
    pair('Outside', 'gemini', 'kalshi', true),
    pair('Reverse', 'polymarket', 'kalshi', false),
    pair('Forward', 'kalshi', 'polymarket', true),
  ];
  const output = report(await scan(fake(() => rows)));
  assert.match(output, /Kalshi and Polymarket \(2 pairs\).*Forward.*Reverse.*Other venues \(1 pair\).*Outside/s);
  const single = report(await scan(fake(() => rows.slice(1))));
  assert.match(single, /Other venues \(0 pairs\)$/);
});

test('only boolean true comes first, missing values stay unknown', async () => {
  const row = saved.rows[3];
  const rows = [
    { ...row, question: 'Unverified', executable: 'true', reasons: ['book_unavailable'], netEdge: null },
    { ...row, question: 'Verified', executable: true, reasons: [] },
  ];
  const output = report(await scan(fake(() => rows)));
  assert.match(output, /Executable arbitrage.*Verified.*Indicative price discrepancy.*Unverified.*n\/a.*book_unavailable/s);
  assert.doesNotMatch(output, /No executable rows/);
});

test('retry only an empty fallback and count every call', async () => {
  for (const last of [empty('published'), Object.assign([saved.rows[0]], { meta: { source: 'computed-fallback' } })]) {
    const responses = [empty('computed-fallback'), last];
    const delays = [];
    const result = await scan(fake(() => responses.shift()), ms => delays.push(ms));
    assert.deepEqual(delays, [5000]);
    assert.deepEqual(result.rows, [...last]);
    assert.equal(result.credits, 30);
    assert.equal(result.refreshing, false);
  }
});

test('stop after five retries and explain the refresh', async () => {
  const delays = [];
  const result = await scan(fake(() => empty('computed-fallback')), ms => delays.push(ms));
  assert.deepEqual(delays, Array(5).fill(5000));
  assert.equal(result.credits, 90);
  assert.match(report(result), /still refreshing/);
});

test('watch spaces passes one minute apart and recovers from a failed request', async t => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const output = [];
  const client = fake(() => {
    now += 250;
    if (now === 250) throw new Error();
    return empty('published');
  });
  const wait = ms => {
    assert.equal(ms, 59750);
    now += ms;
    if (now === 120000) throw new Error('stop');
  };
  await assert.rejects(watch(client, wait, line => output.push(line)), /stop/);
  assert.match(output[0], /Z UTC$/);
  assert.match(output[1], /Scan failed/);
  assert.match(output[2], /Z UTC$/);
  assert.match(output[3], /No executable rows/);
});
