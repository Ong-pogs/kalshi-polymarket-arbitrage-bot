import { lists, prices } from './venues.js'
import { match } from './match.js'
import { counts, report, preview } from './print.js'

try {
  const args = process.argv.slice(2)
  const fuzzy = args.includes('--fuzzy')
  const modes = args.filter(arg => arg !== '--fuzzy')
  const mode = modes[0]
  if (modes.length > 1 || (mode && !['--demo', '--saved'].includes(mode))) {
    throw new Error('Expected --demo or --saved with optional --fuzzy')
  }
  const data = await lists(mode)
  const pairs = match(data.k.markets, data.p.markets)
  const candidates = fuzzy ? match(data.k.markets, data.p.markets, true) : null
  counts(data, pairs, mode, candidates)
  if (fuzzy) preview(candidates)
  else report(await prices(pairs, data), data.books?.readAt)
} catch (error) {
  const message = error.code === 'ENOENT' ? 'Missing data file. Run a live scan before using --saved.' :
    /^(Kalshi|Polymarket|Expected )/.test(error.message) ? error.message : 'Could not process market data.'
  console.error(message)
  process.exitCode = 1
}
