import { readFileSync } from 'node:fs'

function fixture(name) {
  const file = new URL('./test/fixtures/' + name + '.json', import.meta.url)
  return JSON.parse(readFileSync(file, 'utf8'))
}

export function savedData() {
  const { readAt, books } = fixture('order-books')
  const pages = [fixture('groups-page-1'), fixture('groups-page-2')]
  const markets = pages.flatMap(page => page.data.flatMap(g => g.markets))
  const coverage = fixture('market-coverage')
  const fees = fixture('fee-inputs')
  const venue = {
    async fetchMarket({ marketId }) {
      const market = markets.find(m => m.marketId === marketId)
      return { outcomes: market.outcomes.map(o => ({ ...o, coverage: coverage[o.outcomeId] })) }
    },
    async fetchOrderBook({ outcomeId }) { return books[outcomeId] }
  }
  const client = {
    kalshi: { ...venue }, polymarket: { ...venue },
    router: {
      async fetchMatchedMarketClusters({ offset, limit }) {
        const { data, page } = pages[offset / limit]
        return Object.assign(data, { page })
      }
    },
    async placePaperOrder(request) {
      if (!coverage[request.outcomeId]) throw fixture('test-order-refused')
      return fixture('test-order-reply')
    }
  }
  async function fetchFees(url) {
    const id = url.split('/').at(-1)
    if (url.includes('/series/')) return { series: { fee_multiplier: fees.kalshi[id] } }
    return fees.polymarket[id]
  }
  return { client, fetchFees, now: () => Date.parse(readAt), saved: true, books, pages, coverage }
}
