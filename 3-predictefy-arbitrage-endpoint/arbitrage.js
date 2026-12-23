import { setTimeout as sleep } from 'node:timers/promises';

const query = { contracts: 100, venues: 'kalshi,polymarket', minEdge: 0, limit: 100 };

export async function scan(client, wait = sleep) {
  const times = [];
  while (true) {
    const start = performance.now();
    const result = await client.router.fetchArbitrage(query);
    times.push(Math.round(performance.now() - start));

    const rows = [...result];
    const { meta, page } = result;
    const refreshing = meta?.source === 'computed-fallback' && rows.length === 0;
    if (!refreshing || times.length === 6) {
      return { rows, meta, page, times, refreshing, credits: times.length * 15 };
    }
    await wait(5000);
  }
}
