# Kalshi and Polymarket price scanner

This bot runs on Predictefy's SDK with a Predictefy API key.
Predictefy covers 16+ prediction markets and supports non-custodial trading.
This scanner uses the TEST balance for each test order.

## Run

Use Node 22.12 or newer.

```sh
npm install @predictefy/sdk@1.0.0-beta.20 --save-exact
npm test
npm run demo
```

The demo replays saved data from 2026-12-23T13:48:56Z in test/fixtures, including one watch pass.
The fixtures use public prices and fee inputs. The grouping, verdicts, coverage and replies are examples.
The demo and tests need no key or network connection.

For live use, supply PREDICTEFY_API_KEY through the process environment.

- `npm run scan` reads the markets, prints the results and attempts two test orders.
  It writes the UTC time, counts, comparisons, quotes, replies and credits to .runtime/last-run.json.
- `npm run watch` starts immediately and repeats every 60 seconds until Ctrl+C.
  It refreshes groups every ten minutes and books every pass. After startup it prints one line
  per passing direction with UTC time. Watch never submits orders.
- Add `-- --max-pairs 50` to either command to change the default limit of 25 market pairs.

## Reading the scan

Counts refer to groups. The three verdict counts cover groups with open markets on both venues.
In a mixed group a same-event judgment takes priority, then a negative judgment.
Each individual comparison still needs an identity relation and a judged_equivalent verdict.
Stored prices determine which pairs to read first. The SDK returns up to 500 groups per page,
with a final supported offset of 10000.

K means Kalshi and P means Polymarket. Each direction buys YES on one venue and NO on the other.
Only best asks up to 30 seconds old count. Size is the smaller ask quantity rounded down.
Sum, Fees and Left are dollars per contract. Left equals $1 minus both asks and both fees.
A positive value with at least one contract is a price difference to check.
When none pass, the scan shows up to ten closest directions, cheapest last.

The bot caches public fee inputs for the run. At the available size C and ask p it uses

- Kalshi taker fee of 0.07 x C x p x (1 - p) x the series multiplier, rounded up to a
  millionth of a dollar and then up to a cent per order because account precision is unknown.
  A missing multiplier excludes that quote.
- Polymarket taker fee of C x rate x p x (1 - p). Disabled fees give zero.
  An unknown market rate uses 0.05 and is marked as an assumption.

## Test orders and credits

The scan checks coverage in increasing cost order and refreshes both asks before submitting.
A passing pair uses at most 25 contracts per side. If the first covered pair costs $1 or more
after fees, the scan prints "Order flow test, not an opportunity" and uses one contract per side.
Without coverage and fresh asks on both sides it sends nothing.

Each IOC buy limit rounds up to the next whole cent when needed. The displayed comparison uses
the original asks and available size. Rounding and smaller orders can change the cost.
Orders are separate. One can fill while the other is refused. Check the filled size in each reply.
Review both venues' settlement conditions before relying on a match.

The credit total counts SDK attempts at 5 per group page, 5 per outcome book, 1 per market
coverage check and 0 per test order. Four books per market pair cost up to 500 credits per
default pass before retries, group pages and order checks.
