# Kalshi and Polymarket Arbitrage Bot, Built Three Ways

The code from the OngPredicts video **"How to Build a Kalshi & Polymarket Arbitrage Bot with ChatGPT 6.3 ASTRA"**.

The same bot, built three ways with ChatGPT 6.3 Astra in the Codex CLI. What changes between them is how much of the work is left to you, and how long one look at the market takes.

| Folder | What it uses | What you do yourself | One look at the market (filmed 23 Dec 2026) |
| --- | --- | --- | --- |
| [`3-predictefy-arbitrage-endpoint`](3-predictefy-arbitrage-endpoint) | [Predictefy](https://predictefy.com/)'s arbitrage endpoint, Pro plan | Nothing. One call does the matching, the fees and the order book check | 338 ms, 15 credits |
| [`2-predictefy-free-plan`](2-predictefy-free-plan) | Predictefy's Free plan: matched groups, order books, fee inputs | Sort the groups, read the books, work out the fees | 22 minutes, 2,253 credits |
| [`1-venue-apis-only`](1-venue-apis-only) | Kalshi's and Polymarket's own public APIs | Everything, including deciding which markets are the same event | Title matching only, no settlement check |

Predictefy is one API, SDK and MCP server for 16+ prediction markets, including Kalshi and Polymarket.

## Quick start: the arbitrage endpoint bot

You need Node.js 22.12 or newer and a Predictefy API key on the Pro plan.

```sh
cd 3-predictefy-arbitrage-endpoint
npm install
npm run demo     # reads a saved response, no key, no credits
npm test
```

Then set your key and run it live:

```powershell
$env:PREDICTEFY_API_KEY = "your key"
npm run scan     # one live call, 15 credits
npm run watch    # asks again every 60 seconds, Ctrl+C to stop
```

On macOS or Linux use `export PREDICTEFY_API_KEY="your key"`.

The whole call is in [`arbitrage.js`](3-predictefy-arbitrage-endpoint/arbitrage.js), 20 lines:

```js
client.router.fetchArbitrage({ contracts: 100, venues: 'kalshi,polymarket', minEdge: 0, limit: 100 })
```

## How to get a Predictefy API key

1. Open <https://portal.predictefy.com/keys> and click **Sign in**.
2. Sign up with your email address or a wallet. No invite is needed.
3. Open **API keys** and choose **Create new**. Signing in does not create a key for you.
4. Give the key a name, for example `arbitrage-bot`. Leave "Allow this key to place trades" unticked for a read-only key.
5. Copy the key and keep it somewhere safe. You can show it again later with the eye icon.
6. Store it as `PREDICTEFY_API_KEY` in your terminal. Never paste a key into a prompt, a screenshot, a video or a commit.

Plans and credits are on [Predictefy's pricing page](https://predictefy.com/en/pricing).

## Build it yourself with the Predictefy skill

Install the skill so your coding agent knows how to call the endpoint and how to word the results:

```sh
npx skills add https://docs.predictefy.com/ --skill predictefy-prediction-market-arbitrage
```

The skill is listed with Predictefy's other skills on [skills.sh](https://www.skills.sh/site/docs.predictefy.com).

Then paste this prompt:

```text
Build me a Kalshi and Polymarket arbitrage bot in this folder. Use the Predictefy arbitrage skill and Predictefy's arbitrage endpoint, fetchArbitrage, so one call does the matching, the fees and the order book check. Print what comes back as a table: the executable arbitrage first, then the indicative price discrepancies with the reason each one is not executable. Add a watch mode that asks again every 60 seconds.
```

Each folder also has a `RECORDING_RULES.md`: the extra instructions the model had while the build was filmed.

## Reading the output

- Only a row with `executable: true` is arbitrage. Every other row is an **indicative price discrepancy**, and the row says why.
- Net edge is after venue taker fees and settlement costs. Network costs are not included.
- Prices move. In the filmed run, the one executable Kalshi and Polymarket pair was off the list 76 seconds later.
- Now and then the endpoint answers with `source: 'computed-fallback'` and no rows while its list refreshes. The bot waits five seconds and asks again.

## Notes on the other two folders

- `2-predictefy-free-plan` sends **test orders on the TEST balance** when you run `npm run scan`. `npm run watch` never sends orders. Read its README before running it with a key.
- In `2-predictefy-free-plan` the paging in `groups.js` was changed by hand after the filmed build so that one pass reads every matched group. The video says so.
- `1-venue-apis-only` needs no key and no install. It reads public data only.
- The files under `test/fixtures` are saved responses from 23 December 2026 (UTC), kept so the demos and tests run offline. They are not live data.

## Links

- Predictefy: <https://predictefy.com/>
- Docs: <https://docs.predictefy.com/>
- Predictefy Discord: <https://discord.gg/3vF26JSQR>
- OngPredicts on YouTube: <https://www.youtube.com/@OngPredicts>

Educational only, not financial advice. Prediction markets are not legal everywhere. Check both venues' settlement rules before relying on a match.
