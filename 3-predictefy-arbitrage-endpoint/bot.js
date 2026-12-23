import Predictefy from '@predictefy/sdk';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { scan } from './arbitrage.js';
import { report } from './print.js';

export async function savedClient() {
  const { default: saved } = await import('./test/fixtures/arbitrage-response.json', { with: { type: 'json' } });
  const { rows, meta, page } = saved;
  return { router: { fetchArbitrage: async () => Object.assign([...rows], { meta, page }) } };
}

export async function watch(client, wait = sleep, log = console.log) {
  while (true) {
    const start = performance.now();
    log(new Date().toISOString() + ' UTC');
    try {
      log(report(await scan(client, wait)));
    } catch {
      log('Scan failed. Will try again on the next pass.');
    }
    await wait(Math.max(0, 60000 - (performance.now() - start)));
  }
}

async function main(command) {
  if (command === 'demo') {
    console.log('Offline demo using a saved Predictefy response. No credits spent.');
    console.log(report(await scan(await savedClient()), true));
    return;
  }
  const client = new Predictefy({ retryOn429: false });
  if (command === 'watch') return watch(client);
  if (command === 'scan') console.log(report(await scan(client)));
  else throw new Error('Unknown command');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv[2]).catch(() => {
    console.error('Scan failed. Check the command, connection and Predictefy Pro access.');
    process.exitCode = 1;
  });
}
