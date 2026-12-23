This bot runs on Predictefy's SDK with a Predictefy API key for live scans.
The arbitrage endpoint is on the Pro plan.

## Kalshi and Polymarket scanner

Predictefy covers 16+ prediction markets. This scanner requests Kalshi and
Polymarket and displays the venues returned by the endpoint. It places no orders.

Use Node.js 22.12 or newer. Install the pinned SDK with
`npm install @predictefy/sdk@1.0.0-beta.20 --save-exact`.

| Command | What it does |
| --- | --- |
| `npm run demo` | Read the saved response offline. No credits spent. |
| `npm test` | Run the offline tests with Node's test runner. |
| `npm run scan` | Run one live scan. |
| `npm run watch` | Start immediately and repeat every 60 seconds. Press Ctrl+C to stop. |

For live commands the SDK reads `PREDICTEFY_API_KEY` from the running process.
Watch prints each start time in UTC. Passes never overlap. Check the separate
“As of” timestamp to see when Predictefy published the data.

## Reading the tables

One `client.router.fetchArbitrage` request handles matching, live asks, market
status, depth, fees and resolution checks. It requests 100 contracts with
`venues: 'kalshi,polymarket'`, `minEdge: 0` and `limit: 100`. Each pass displays
the first page and flags any further pages.

The first table pairs Kalshi with Polymarket in either YES/NO order. The
second shows pairs involving another venue. Each heading counts pairs on
the current page, including indicative rows. Empty groups show a zero count.

Within each table, only `executable === true` appears under executable arbitrage. Each other row
is an indicative price discrepancy with the reported reasons. In the saved
response all ten rows lack verified settlement equivalence. One pairs Kalshi
with Polymarket. The others include Gemini or PredictFun.

YES and NO show the volume-weighted price per contract, falling back to the
best ask when needed. Total cost, payout and net edge come from the endpoint
for 100 contracts. Net edge is after venue taker fees and settlement costs.
Network costs are not included. Missing amounts appear as `n/a`.

Each live call costs 15 credits. An empty `computed-fallback` response triggers
up to five retries, five seconds apart, for at most 90 credits per pass.
Call times exclude those waits. The demo times the local read through the
test client and shows the equivalent live credit cost.
